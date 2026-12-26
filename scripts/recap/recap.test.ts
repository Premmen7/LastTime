import { strict as assert } from "node:assert";
import { test } from "node:test";
import { existsSync, readFileSync, mkdtempSync, unlinkSync, rmdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fixtures } from "./fixtures";
import type { Probe } from "./probes";
import { fileURLToPath } from "node:url";
import { check, coveragePlan, defaultChecker, cost, generate, render, review, seasonOf, model, sonnet, type Ask, type Verdict } from "./engine";
import { loadShow, names, prepare, tag, type Input, sentences } from "./sources";
import { completeStory, evaluate, evaluatePlot, fresh, storyPoints, verifyStory } from "./pipeline";
import { annotate, identify, introduce, inventory } from "./characters";
import { approvedCap, BudgetStop, Ledger, maximum } from "./budget";
import {benchmarkCases} from "./benchmark-cases";
import { suite } from "./suite";
import { presentStory, renderStory } from "../../src/lib/recap-service";
import { fingerprint,cacheKey,choiceFromKey } from "../../src/lib/recap-key";
import { bindRoles,roster } from "./roles";
import { VerificationError,finishStory,type Decision, assemble, guard, references, verifyDraft, writeStory, filmSelection, showSelection, alike, placeLines, orderEvents, tidy, leans, parts } from "./story";
import { charged, provider, storyRequest, type Request } from "./messages";
import { fatal,extractNotes,plotNotes,closingWindow,createNotes, validateNotes } from "./notes";
import { isRole } from "./characters";

const root = fileURLToPath(new URL("../../", import.meta.url));
const verdict = (id: number, evidence: string[]): Verdict => ({
  id, complete: true, likelySpoiler: false, claims: [{ claim: "test", supported: true, evidence, reason: "Fixture" }],
});

// Older research pipeline fixtures still verify the source boundary and
// verdict logic. Feed their checked output through the current renderer.
function researchStory(input:Input,run:ReturnType<typeof fresh>){
  const outcome=run.results[defaultChecker]!;
  const [premise,...plot]=storyPoints(input,outcome).points;
  const ending=plot.pop()!;
  const story={premise:premise.text,seasons:[{season:1,paragraph:plot.map(p=>p.text).join(" ")}],
    whereYouLeftOff:ending.text,cast:outcome.guide!.characters.map(c=>({name:c.name,role:c.description})),
    sentenceEpisodes:[premise,...plot,ending].map(p=>[p.episode])};
  const recap=renderStory(input,story);
  return {...recap,lines:[...recap.lines,...recap.whereYouLeftOff!]};
}

test("role popovers span the full first name and avoid event descriptions",()=>{
  const walt={name:"Walt",aliases:["Walter White"],episode:"S1E1",first:"S1E1",description:"a chemistry teacher"};
  const result=annotate([{episode:"S1E1",text:"Walt White meets Jesse. Walter White leaves."}],[walt]);
  assert.deepEqual(result.lines[0].introductions.map(c=>c.name),["Walt White"]);
  assert.ok(isRole("Walt's partner"));
  assert.ok(!isRole("the person who meets Jesse"));
  assert.ok(!isRole("a security chief killed by Reghabi"));
});

test("recency targets reserve every season, including stops near a season boundary", async () => {
  const bear = prepare(await loadShow(root, "The Bear"), {show: "The Bear", season: 1, episode: 4, length: "short"});
  assert.equal(coveragePlan(bear).target, 4);
  assert.deepEqual(coveragePlan(bear).recent.map(r => r.points), [1, 1, 1, 1]);
  const severance = await loadShow(root, "Severance");
  for (const [length, target] of [["short", 5], ["standard", 10], ["detailed", 20]] as const) {
    const input = prepare(severance, {show: "Severance", season: 2, episode: 7, length});
    const plan = coveragePlan(input);
    assert.equal(plan.target, target);
    assert.deepEqual(plan.recent.map(g => g.episode), ["S2E4", "S2E5", "S2E6", "S2E7"]);
    assert.equal(plan.recent.reduce((sum, g) => sum + g.points, 0), length === "standard" ? 7 : target * 0.8);
    assert.ok(plan.earlier.some(g => g.season === 1));
  }
  const audit = await loadShow(root, "Breaking Bad");
  for (const ep of audit.episodes.filter(e => e.episode !== null)) {
    for (const length of ["short", "standard", "detailed"] as const) {
      const input = prepare(audit, {show: audit.show, season: ep.season, episode: ep.episode!, length});
      const plan = coveragePlan(input);
      assert.equal([...plan.earlier, ...plan.recent].reduce((sum, g) => sum + g.points, 0), plan.target);
      assert.deepEqual(new Set([...plan.earlier.map(g => g.season), ...plan.recent.map(g => seasonOf(g.episode))]),
        new Set(input.sources.map(s => seasonOf(s.episode))));
      assert.equal(plan.recent.at(-1)?.episode, tag(ep));
      for (let season = 1; season < ep.season; season++) {
        const count = (plan.earlier.find(g => g.season === season)?.points ?? 0) +
          plan.recent.filter(g => seasonOf(g.episode) === season).reduce((n, g) => n + g.points, 0);
        assert.ok(count >= (length === "short" ? 1 : 2));
      }
    }
  }
});

test("a repaired season still needs at least three verified plot lines overall", async () => {
  const input = prepare(await loadShow(root, "Severance"), {show: "Severance", season: 2, episode: 1, length: "short"});
  for (const valid of [true, false]) {
    const ask = (purpose: string): Ask => async (stage, _prompt, payload) => {
      if (purpose.startsWith("repair")) {
        assert.deepEqual((payload as {passages: unknown[]}).passages, input.sources.at(-2)!.passages);
        if (stage === "generate") return { points: [{ episode: "S1E9", text: "Mark returns." }] };
        return { verdicts: [verdict(0, valid ? ["S1E9.1"] : [])] };
      }
      if (stage === "generate") return { points: [
        { episode: "S1E1", text: "Unsupported." }, { episode: "S2E1", text: "Mark wakes." },
        { episode: "S2E1", text: "Mark walks." },
      ] };
      return { verdicts: [verdict(0, []), verdict(1, ["S2E1.1"]),verdict(2, ["S2E1.1"])] };
    };
    const {complete, rows} = await evaluatePlot(input, fresh(input), sonnet, ask, async () => {});
    assert.equal(complete, valid);
    if (complete) assert.deepEqual(render(input, rows), ["[S1E9] Mark returns.", "[S2E1] Mark wakes.", "[S2E1] Mark walks."]);
  }
});

test("20 distinct stops, no future passages, exact source choice and tagged evidence", async () => {
  assert.equal(new Set(suite.map(s => s.show + tag(s))).size, 20);
  assert.equal(new Set(suite.map(s => s.show)).size, 5);
  assert.equal(new Set(suite.map(s => s.length)).size, 3);
  for (const show of new Set(suite.map(s => s.show))) {
    const audit = await loadShow(root, show);
    for (const stop of suite.filter(s => s.show === show)) {
      const input = prepare(audit, stop);
      const eligible = audit.episodes.filter(ep => ep.episode !== null &&
        (ep.season < stop.season || ep.season === stop.season && ep.episode <= stop.episode));
      assert.deepEqual(input.sources.map(s => s.episode), eligible.map(tag));
      for (const [i, source] of input.sources.entries()) {
        const ep = eligible[i];
        assert.equal(source.provider, source.credits[0]?.provider ?? "wikipedia");
        assert.ok(source.passages.every(p => ep.sources[p.provider].text.includes(p.text)));
      }
      const last = input.sources.at(-1)!;
      const passage = last.passages[0];
      assert.ok(passage);
      const stages: string[] = [];
      // Synthetic responses test the plumbing only. Never persist them or count them as API results.
      const ask = async (stage: string, _system: string, payload: object) => {
        stages.push(stage);
        assert.deepEqual((payload as { passages: unknown[] }).passages, stage === "generate" ? input.sources.flatMap(s => s.passages) : last.passages);
        if (stage === "generate") return { points: [
          { episode: last.episode, text: passage.text },
          { episode: last.episode, text: "Zyqx arrives." },
          { episode: "S99E9", text: "Someone follows." },
        ] };
        return { verdicts: [verdict(0, [passage.id]), verdict(1, []), verdict(2, [passage.id])] };
      };
      const draft = await generate(input, ask);
      const checked = review(input, draft, await check(input, draft, ask));
      assert.deepEqual(stages, ["generate", "check"]);
      assert.equal(checked[0].kept, true);
      assert.equal(checked[1].kept, false);
      assert.equal(checked[2].kept, false);
      assert.deepEqual(render(input, checked), ["[" + tag(stop) + "] " + passage.text]);
    }
  }
});

test("later people, places, events, commentary and Fandom sections cannot enter the prompt", async () => {
  const audit = await loadShow(root, "Arcane");
  const [first, second] = audit.episodes;
  first.sources.wikipedia.text = "";
  first.sources.fandom.text = "Vi returns. Zorvia appears. She visits Port Zenda. They celebrate Lantern Day. " +
    "In season 2, a surprise awaits. This is later revealed to be false.\nBehind the scenes\nSecrets leak.";
  second.sources.wikipedia.text = "Zorvia arrives at Port Zenda on Lantern Day.";
  const input = prepare(audit, { show: "Arcane", season: 1, episode: 1, length: "short" });
  assert.deepEqual(input.sources[0].passages, [{ id: "S1E1.1", text: "Vi returns.", provider:"fandom", neighbours:[] }]);
  assert.equal(input.dropped.length, 6);
  assert.doesNotMatch(JSON.stringify(input), /Zorvia|Zenda|Lantern|Secrets leak/);
});

test("reject missing, duplicate, wrong-episode, incomplete, unsupported and spoiler verdicts", async () => {
  const input: Input = prepare(await loadShow(root, "Severance"), suite[1]);
  const point = { episode: "S1E1", text: "Mark works at Lumon." };
  const yes = verdict(0, ["S1E1.1"]);
  for (const results of [[], [yes, yes], [verdict(0, [])], [verdict(0, ["S1E2.1"])],
    [{ ...yes, complete: false }], [{ ...yes, claims: [] }],
    [{ ...yes, claims: [...yes.claims, { ...yes.claims[0], supported: false }] }], [{ ...yes, likelySpoiler: true }]]) {
    const checked = review(input, [point], results);
    assert.equal(checked[0].kept, false);
    assert.throws(() => render(input, checked), /No verified/);
  }
  assert.equal(review(input, [{ ...point, text: "Mark returns next season." }], [yes])[0].kept, false);
});

test("future data and invented forward references never reach subsequent calls or page props", async () => {
  const data = await loadShow(root,"Severance");
  const choice = {slug:"severance",season:1,episode:2,length:"standard"} as const;
  const later = data.episodes[2];
  for (const source of Object.values(later.sources)) {
    source.text = "Zorvia opens the Azure Observatory.";
    source.url = "https://example.org/FutureSource";
  }
  const input = prepare(data,{...choice,show:"Severance"});
  const run = fresh(input);
  const calls:string[] = [];
  const payloads:string[] = [];
  const ask = (purpose:string):Ask => async (stage,system,payload) => {
    calls.push(stage);
    payloads.push(JSON.stringify([system,payload]));
    if (purpose==="draft") return {premises:["Mark works at Lumon."],points:[
      {episode:"S1E1",text:"Mark wakes."},{episode:"S1E1",text:"Mark walks."},
      {episode:"S1E2",text:"Zorvia arrives."},{episode:"S1E3",text:"ForwardDraft."},
      {episode:"S1E2",text:"Mark returns next season."}]};
    if (stage==="generate") return {points:[{episode:"S1E2",text:"Mark leaves."}]};
    if (stage==="flow") return {coherent:true,safe:true,ending:true};
    if (stage==="cast") return {characters:[
      {name:"Mark",aliases:["Zorvia"],episode:"S1E1",description:"a Lumon employee"},
      {name:"Zorvia",aliases:[],episode:"S1E3",description:"a future arrival"}],nonPeople:[]};
    const {points} = payload as {points:{id:number;episode:string}[]};
    return {verdicts:points.map(p=>verdict(p.id,[p.episode+".1"]))};
  };
  const result = await evaluate(input,run,sonnet,ask,async()=>{},()=>{},true);
  const recap = researchStory(input,run);
  assert.deepEqual(calls,["generate","check","generate","check","flow","cast","check"]);
  assert.doesNotMatch(JSON.stringify([payloads,recap]),/Zorvia|Observatory|FutureSource|ForwardDraft|S1E3|Mark returns next season/);
  assert.equal(recap.lines.length,3);
  assert.equal(await verifyStory(input,result,async()=>({coherent:false,safe:true,ending:true})),false);
  assert.equal(await verifyStory(input,result,async()=>({coherent:true,safe:false,ending:true})),false);
});

test("publication requires the premise, every season, setup, finale, stop and a bounded short read", async () => {
  const choice = {show:"Breaking Bad",season:2,episode:2,length:"standard"} as const;
  const data = await loadShow(root,choice.show);
  const input = prepare(data,choice);
  const points = ["S1E1","S1E1","S1E3","S1E7","S2E1","S2E2"].map((episode,i)=>({episode,text:"Walt acts "+i+"."}));
  assert.ok(completeStory(input,{hasPremise:true,points}));
  assert.ok(!completeStory(input,{hasPremise:false,points}));
  for (const skip of [1,3,4,5]) assert.ok(!completeStory(input,{hasPremise:true,points:points.filter((_,i)=>i!==skip)}));
  assert.ok(!completeStory(input,{hasPremise:true,points:[...points,{episode:"S2E3",text:"More."}]}));
  const short = prepare(data,{...choice,length:"short"});
  assert.ok(!completeStory(short,{hasPremise:true,points:points.map(p=>({...p,text:"word ".repeat(18)}))}));
});

test("a coherence veto deletes only the flagged sentence and rechecks the remaining story", async () => {
  const input=prepare(await loadShow(root,"Severance"),{show:"Severance",season:1,episode:2,length:"standard"});
  const rows = ["Mark starts.","Mark waits.","Dangling fragment.","Mark turns.","Mark leaves."]
    .map((text,i)=>({text,episode:i<3 ? "S1E1" : "S1E2"}));
  const verdicts=rows.map((p,i)=>verdict(i,[p.episode+".1"]));
  const [opening,...initial]=review(input,rows,verdicts);
  const outcome={openings:[opening],initial,verdicts};
  let calls=0;
  assert.ok(await verifyStory(input,outcome,async (stage,_prompt,body)=>{
    assert.equal(stage,"flow");
    if (++calls===1) return {safe:true,coherent:false,ending:true,remove:[2]};
    assert.doesNotMatch(JSON.stringify(body),/Dangling fragment/);
    return {safe:true,coherent:true,ending:true,remove:[]};
  }));
  assert.equal(calls,2);
  assert.doesNotMatch(JSON.stringify(storyPoints(input,outcome)),/Dangling fragment/);
  assert.equal(await verifyStory(input,{openings:[opening],initial,verdicts},
    async()=>({safe:false,coherent:true,ending:true,remove:[0]})),false);
});

test("only exact in-bound passage IDs may be normalized to episode tags",async()=>{
  const input=prepare(await loadShow(root,"Severance"),{show:"Severance",season:1,episode:2,length:"short"});
  const draft=await generate(input,async()=>({points:[
    {episode:"S1E1.1",text:"Mark arrives."},{episode:"S1E3.1",text:"Unexpected."}]}));
  assert.equal(draft[0].episode,"S1E1");
  await check(input,draft,async (_stage,_system,body)=>{
    assert.doesNotMatch(JSON.stringify(body),/S1E3|Unexpected/);
    return {verdicts:[]};
  });
});

test("bad descriptions are dropped and a shared explicit alias only introduces one person", async () => {
  const input=prepare(await loadShow(root,"Breaking Bad"),{show:"Breaking Bad",season:2,episode:2,length:"standard"});
  const person={name:"Jesse",aliases:["Jesse Pinkman"],episode:"S1E1",description:"a former student"};
  for (const description of ["Jesse","Jesse's friend","Jesse's friend in recipe attempt","Walt's friend in recipe attempt","a friend of","the the cook"]) {
    assert.equal(identify(input,{...person,description}),undefined);
  }
  const {lines}=annotate([{episode:"S1E1",text:"Jesse Pinkman leaves. Jesse returns."}],
    [{...person,first:"S1E1"},{...person,name:"Jesse Pinkman",aliases:["Jesse"],first:"S1E1"}]);
  assert.deepEqual(lines[0].introductions.map(i=>i.name),["Jesse Pinkman"]);
});

test("per-request pricing changes only above 100K input tokens", () => {
  assert.equal(cost({ input_tokens: 1000, output_tokens: 1000 }, sonnet), 0.012);
  assert.equal(cost({ input_tokens: 100000, output_tokens: 1000 }), 0.0105);
  assert.equal(cost({ input_tokens: 110000, output_tokens: 1000 }), 0.0575);
});

test("joined names, earlier names and unseen tokens are allowed, future names are not", async () => {
  assert.deepEqual(names("Cobel and Mark join Luca in Copenhagen."), ["Cobel", "Mark", "Luca", "Copenhagen"]);
  const a = await loadShow(root, "Severance");
  a.episodes[0].sources.wikipedia.text = "Cobel and Mark arrive.";
  a.episodes[1].sources.wikipedia.text = "He waits.";
  a.episodes[2].sources.wikipedia.text = "Zorvia arrives.";
  const input = prepare(a, { ...suite[0], episode: 2 });
  const testName = (text: string) => review(input, [{ episode: "S1E2", text }], [verdict(0, ["S1E2.1"])])[0];
  assert.ok(testName("Cobel and Mark wait.").kept);
  assert.ok(testName("Riding alone, Mark waits.").kept);
  assert.deepEqual(testName("Cobel and Zorvia wait.").futureNames, ["Zorvia"]);
  assert.ok(!JSON.stringify(input).includes("Zorvia"));
});

test("a single shared repair sees only the final episode and each checker rechecks it", async () => {
  const input = prepare(await loadShow(root, "Severance"), suite[1]);
  for (const repairValid of [true, false]) {
    const run = fresh(input);
    const stages: string[] = [];
    const ask = (purpose: string): Ask => async (stage, _prompt, payload) => {
      stages.push(purpose);
      if (purpose.startsWith("repair")) {
        assert.deepEqual((payload as {passages: unknown[]}).passages, input.sources.at(-1)!.passages);
        if (stage === "generate") return { points: [{ episode: "S1E5", text: "Helly returns to work." }] };
        return { verdicts: [verdict(0, repairValid ? ["S1E5.1"] : [])] };
      }
      if (stage === "generate") return { points: [
        { episode: "S1E1", text: "Mark is promoted." }, { episode: "S1E5", text: "Unsupported claim." },
        { episode: "S1E1", text: "Mark works." },
      ] };
      return { verdicts: [verdict(0, ["S1E1.1"]), verdict(1, []),verdict(2, ["S1E1.1"])] };
    };
    for (const checker of [model, sonnet, model] as const) {
      const {complete, rows} = await evaluatePlot(input, run, checker, ask, async () => {});
      assert.equal(complete, repairValid);
      if (complete) assert.deepEqual(render(input, rows), ["[S1E1] Mark is promoted.", "[S1E1] Mark works.", "[S1E5] Helly returns to work."]);
    }
    assert.deepEqual(stages, ["draft", model, "repair", "repair-" + model, sonnet, "repair-" + sonnet]);
  }
});

const probePath = (i: number) => join(root, "data", "recap-test", "probe-" + i + ".json");
test("longer stories reserve setup and finale episodes for every earlier season", async () => {
  const data = await loadShow(root,"Breaking Bad");
  for (const length of ["short","standard","detailed"] as const) {
    const input = prepare(data,{show:"Breaking Bad",season:4,episode:10,length});
    assert.deepEqual(coveragePlan(input).anchors, length === "short" ? [] : [
      {season:1,setup:"S1E1",finale:"S1E7"},
      {season:2,setup:"S2E1",finale:"S2E13"},
      {season:3,setup:"S3E1",finale:"S3E13"},
    ]);
  }
});

test("check the premise separately from plot coverage and repair missing setup even with two late lines", async () => {
  const input = prepare(await loadShow(root,"Severance"),
    {show:"Severance",season:2,episode:3,length:"standard"});
  const run = fresh(input);
  const ask = (purpose:string): Ask => async (stage,_prompt,payload) => {
    if (purpose === "draft") return {
      premises:["Mark learns a secret.","Mark works at Lumon."],
      points:[{episode:"S1E8",text:"Mark runs."},{episode:"S1E9",text:"Mark wakes."},
        {episode:"S2E3",text:"Mark walks."}]};
    if (purpose === "repair") {
      assert.deepEqual((payload as {requiredEpisodes:string[]}).requiredEpisodes,["S1E1"]);
      return {points:[{episode:"S1E1",text:"Mark arrives."}]};
    }
    assert.equal(stage,"check");
    if (purpose === sonnet) return {verdicts:[verdict(0,["S1E8.1"]),verdict(1,["S1E9.1"]),
      verdict(2,["S2E3.1"]),{...verdict(3,["S1E1.1"]),likelySpoiler:true},verdict(4,["S1E1.1"])]};
    return {verdicts:[verdict(0,["S1E1.1"])]};
  };
  const {result,rows} = await evaluatePlot(input,run,sonnet,ask,async()=>{});
  assert.deepEqual(rows.map(p=>p.episode),["S1E1","S1E8","S1E9","S2E3"]);
  assert.deepEqual(storyPoints(input,result).points.map(p=>p.text),
    ["Mark works at Lumon.","Mark arrives.","Mark runs.","Mark wakes.","Mark walks."]);
});

test("the cached story preserves checked wording and introduces a person once across premise and plot", async () => {
  const choice = {slug:"severance",season:1,episode:2,length:"standard"} as const;
  const input = prepare(await loadShow(root,"Severance"),{...choice,show:"Severance"});
  const run = fresh(input);
  const ask = (purpose:string): Ask => async stage => {
    if (purpose === "draft") return {
      premises:["Mark works at Lumon."],
      points:[{episode:"S1E1",text:"Mark arrives."},{episode:"S1E1",text:"Mark wakes."},
        {episode:"S1E2",text:"Mark walks."}]};
    if (stage === "cast") return {nonPeople:["Lumon"],characters:[
      {name:"Mark",aliases:[],episode:"S1E1",description:"the company owner",
        alternate:"a Lumon employee",alternateEpisode:"S1E1"}]};
    if (purpose === "characters") return {verdicts:[verdict(0,[]),verdict(1,["S1E1.1"])]};
    return {verdicts:[verdict(0,["S1E1.1"]),verdict(1,["S1E1.1"]),verdict(2,["S1E2.1"]),verdict(3,["S1E1.1"])]};
  };
  await evaluate(input,run,defaultChecker,ask,async()=>{});
  const recap = researchStory(input,run);
  assert.equal(recap.premise?.text,"Mark works at Lumon.");
  assert.deepEqual(recap.premise?.introductions,[{name:"Mark",description:"a Lumon employee",offset:0,first:"S1E1"}]);
  assert.deepEqual(recap.lines.flatMap(l=>l.introductions),[]);
  assert.deepEqual(recap.lines.map(l=>l.text),["Mark arrives.","Mark wakes.","Mark walks."]);
  assert.deepEqual([...new Set(recap.credits.map(c=>c.episode))],["S1E1","S1E2"]);
  assert.doesNotMatch(JSON.stringify(recap),/company owner/);
});

test("a rejected premise gets one pilot-only repair without altering the plot", async () => {
  const input = prepare(await loadShow(root,"Severance"),{show:"Severance",season:1,episode:2,length:"standard"});
  const run = fresh(input);
  let attempts = 0;
  const ask = (purpose:string): Ask => async (stage,_prompt,body) => {
    if (purpose === "draft") return {premises:["Unverified opening."],points:[
      {episode:"S1E1",text:"Mark arrives."},{episode:"S1E1",text:"Mark waits."},{episode:"S1E2",text:"Mark leaves."}]};
    if (purpose.startsWith("repair")) {
      assert.deepEqual((body as {passages:unknown[]}).passages,input.sources[0].passages);
      if (stage === "generate") {
        attempts++;
        return {premises:["Unsupported.","Mark works at Lumon."]};
      }
      return {verdicts:[verdict(0,[]),verdict(1,["S1E1.1"])]};
    }
    if (stage === "cast") return {characters:[],nonPeople:[]};
    return {verdicts:[verdict(0,["S1E1.1"]),verdict(1,["S1E1.1"]),verdict(2,["S1E2.1"]),verdict(3,[])]};
  };
  const outcome = await evaluate(input,run,defaultChecker,ask,async()=>{});
  assert.equal(attempts,1);
  assert.deepEqual(storyPoints(input,outcome).points.map(p=>p.text),
    ["Mark works at Lumon.","Mark arrives.","Mark waits.","Mark leaves."]);
});

test("one stop repair can recover two missing sentences without accepting an unsupported spare", async () => {
  const input = prepare(await loadShow(root,"Wednesday"),
    {show:"Wednesday",season:1,episode:3,length:"short"});
  let repairs = 0;
  const ask = (purpose:string): Ask => async (stage,prompt) => {
    if (purpose === "draft") return {points:[{episode:"S1E1",text:"Wednesday arrives."}]};
    if (purpose === "repair") {
      repairs++;
      assert.match(prompt,/Aim for 3 concise points/);
      return {points:["She walks.","She runs.","She stops."].map(text=>({episode:"S1E3",text}))};
    }
    assert.equal(stage,"check");
    if (purpose === sonnet) return {verdicts:[verdict(0,["S1E1.1"])]};
    return {verdicts:[verdict(0,["S1E3.1"]),verdict(1,[]),verdict(2,["S1E3.1"])]};
  };
  const result = await evaluatePlot(input,fresh(input),sonnet,ask,async()=>{});
  assert.equal(repairs,1);
  assert.equal(result.complete,true);
  assert.deepEqual(result.rows.map(r=>r.text),["Wednesday arrives.","She walks.","She stops."]);
});
test("three supported lines survive one-line seasons, a failed stop repair and unavailable cast", async () => {
  const input = prepare(await loadShow(root,"Severance"),
    {show:"Severance",season:2,episode:3,length:"standard"});
  const events: {section:string;retries:number;reason:string}[] = [];
  let repairs = 0, cast = 0;
  const ask = (purpose:string): Ask => async stage => {
    if (purpose === "characters") { cast++; throw new Error("Anthropic cast returned HTTP 503."); }
    if (purpose === "repair") { repairs++; throw new Error("Anthropic generate returned HTTP 503."); }
    if (stage === "generate") return {points:[
      {episode:"S1E1",text:"Mark works."}, {episode:"S2E1",text:"Mark wakes."},
      {episode:"S2E2",text:"Mark walks."}, {episode:"S2E3",text:"Unsupported."}]};
    return {verdicts:[verdict(0,["S1E1.1"]),verdict(1,["S2E1.1"]),verdict(2,["S2E2.1"]),verdict(3,[])]};
  };
  const result = await evaluate(input,fresh(input),sonnet,ask,async()=>{},e=>events.push(e));
  assert.deepEqual(result.recap,["[S1E1] Mark works.","[S2E1] Mark wakes.","[S2E2] Mark walks."]);
  assert.equal(repairs,3); // One each for the season, stop and missing premise.
  assert.ok(events.some(e=>e.section==="season-1" && e.retries===1));
  assert.equal(cast,1);
  assert.ok(events.some(e=>e.section==="plot" && e.reason.includes("missing evidence")));
  assert.ok(events.some(e=>e.section==="stop" && e.retries===1));
  assert.ok(events.some(e=>e.section==="characters" && e.retries===0));
});
test("character reminders use the first safe source mention and appear only once", async () => {
  const input = prepare(await loadShow(root, "Breaking Bad"),
    { show: "Breaking Bad", season: 4, episode: 10, length: "standard" });
  const gus = identify(input, { name: "Gus", aliases: ["Gus Fring"], episode: "S2E11",
    description: "a meth distributor who owns Los Pollos Hermanos" })!;
  const walt = identify(input, { name: "Walt", aliases: ["Walter White"], episode: "S1E1",
    description: "a high school chemistry teacher" })!;
  assert.equal(gus.first, "S2E11");
  assert.equal(walt.first, "S1E1");
  assert.equal(identify(input, {...gus, episode:"S4E11"}), undefined);
  assert.equal(identify(input, {...gus, description:"a future adversary in the next episode"}), undefined);
  const list = inventory(input, [{episode:"S1E1",text:"Walt poisons Emilio and Krazy-8."}]);
  assert.deepEqual(list.inRecap, ["Walt","Emilio","Krazy-8"]);
  for (const name of ["Skyler","Gus","Max","Mike","Ted"]) assert.ok(list.recent.includes(name));
  const {lines, others} = annotate([{episode:"S4E7",text:"Walt Jr. visits Gus Fring."},
    {episode:"S4E8",text:"Walt shows Gus the device."}], [gus,walt]);
  assert.equal(lines[0].annotated, "Walt Jr. visits Gus Fring (a meth distributor who owns Los Pollos Hermanos · first seen S2E11).");
  assert.equal(lines[1].annotated, "Walt (a high school chemistry teacher · first seen S1E1) shows Gus the device.");
  assert.deepEqual(lines.map(l=>l.introductions.map(c=>c.name)), [["Gus Fring"],["Walt"]]);
  for (const line of lines) for (const person of line.introductions)
    assert.equal(line.text.slice(person.offset, person.offset+person.name.length),person.name);
  const jr = identify(input, {name:"Walt Jr.", aliases:["Walter Jr."], description:"Walt's son", episode:"S1E1"});
  assert.equal(jr?.name, "Walter Jr.");
  assert.equal(jr?.first, "S1E1");
  assert.deepEqual(others, []);
});

test("the cast pass drops unverified descriptions without a retry", async () => {
  const input = prepare(await loadShow(root, "Breaking Bad"),
    { show:"Breaking Bad", season:4, episode:10, length:"short" });
  const plot = [{ episode:"S4E10", text:"Gus poisons the cartel." }];
  const ted = {name:"Ted", aliases:[], description:"Skyler's former boss", episode:"S2E7"};
  const gus = {name:"Gus", aliases:[], description:"a meth distributor", episode:"S2E11"};
  const {recent} = inventory(input,plot);
  let attempts = 0;
  const bad = {name:"Hank", aliases:[], description:"the owner of a hotel", episode:"S1E1"};
  const guide = await introduce(input, plot, async (stage, _system, body) => {
    if (stage === "cast") {
      attempts++;
      const payload = body as {focus:string[]; passages:unknown[]};
      assert.deepEqual(payload.focus, ["S4E7","S4E8","S4E9","S4E10"]);
      assert.deepEqual(payload.passages, input.sources.flatMap(s=>s.passages));
      return { nonPeople:recent.filter(n=>!["Hank","Gus","Ted"].includes(n)),
        characters: [gus,bad,ted] };
    }
    assert.equal(stage,"check");
    return {verdicts:[verdict(0,["S2E11.1"]),verdict(1,[]),verdict(2,["S2E7.1"])]};
  });
  assert.equal(attempts,1);
  assert.deepEqual(guide.missing,["Hank"]);
  const hidden = annotate([{episode:"S1E1",text:"Hank visits."}],guide.namesOnly!);
  assert.equal(hidden.lines[0].introductions[0].description,"");
  assert.equal(hidden.lines[0].annotated,"Hank visits.");
  assert.doesNotMatch(JSON.stringify(hidden),/hotel/);
  assert.deepEqual(annotate(plot,guide.characters).others,
    [{name:"Ted",description:"Skyler's former boss",first:"S2E7"}]);
});

test("a second earlier-season line is checked once when there are only two lines", async () => {
  const input = prepare(await loadShow(root, "Severance"),
    {show:"Severance", season:2, episode:1, length:"standard"});
  for (const valid of [true,false]) {
    const ask = (stageName:string): Ask => async (stage, _system, body) => {
      if (stage === "cast") return {nonPeople: inventory(input,[]).recent.filter(n=>n!=="Mark"),
        characters:[{name:"Mark",aliases:[],episode:"S1E1",description:"a Lumon employee"}]};
      if (stageName === "characters") return {verdicts:[verdict(0,["S1E1.1"])]};
      if (stageName.startsWith("repair")) {
        if (stage === "generate") {
          if ((body as {through:string}).through === "S2E1") return {points:[]};
          assert.equal((body as {count:number}).count,1);
          return {points:[{episode:"S1E9",text:"Mark returns."}]};
        }
        return {verdicts:[verdict(0,valid ? ["S1E9.1"] : [])]};
      }
      if (stage === "generate") return {points:[
        {episode:"S1E1",text:"Mark works."},{episode:"S1E2",text:"Unverified."},{episode:"S2E1",text:"Mark wakes."}]};
      return {verdicts:[verdict(0,["S1E1.1"]),verdict(1,[]),verdict(2,["S2E1.1"])]};
    };
    const result = await evaluate(input, fresh(input), sonnet, ask, async()=>{});
    assert.deepEqual(result.recap,valid ? ["[S1E1] Mark (a Lumon employee · first seen S1E1) works.",
      "[S1E9] Mark returns.","[S2E1] Mark wakes."] : undefined);
  }
});

// A replay of saved answers. It proves nothing about newer Sonnet versions.
test("the recorded Sonnet 5.5 checker rejected all seven planted errors and accepted their true controls", {
  skip: !existsSync(probePath(0)) && "Run scripts/recap/probes.ts first to populate the ignored live records.",
}, () => {
  for (const [i, fixture] of fixtures.entries()) {
    const probe = JSON.parse(readFileSync(probePath(i), "utf8")) as Probe;
    assert.deepEqual(probe.fixture, fixture);
    const trial = (probe.results as Record<string, Probe["results"][typeof defaultChecker]>)["claude-sonnet-5-5"]!;
    assert.ok(trial.caught && trial.controlAccepted, fixture.issue);
    const bad = trial.verdicts.find(v => v.id === i % 2);
    assert.ok(bad && "claims" in bad && bad.claims.some(c => !c.supported), fixture.issue);
  }
});

test("budget reserves full concurrent calls before payment and counts failed attempts",()=>{
  const ledger=new Ledger();
  const first=ledger.start("one","test");
  const settle=ledger.reserve(first,1_950_000_000);
  const next=ledger.start("two","test");
  const bound=maximum(sonnet,{max_tokens:4600});
  assert.throws(()=>ledger.reserve(next,bound),BudgetStop);
  settle(1.92);
  ledger.finish(first,"failed",1);
  const second=ledger.reserve(next,bound);
  assert.throws(()=>ledger.reserve(next,bound),BudgetStop);
  second(0.04);
  assert.equal(ledger.total,1_960_000_000);
  assert.equal(ledger.held,0);
  assert.throws(()=>ledger.reserve(next,bound),BudgetStop);
});

test("resuming preserves paid costs and outstanding reservations across a restart",()=>{
  const dir=mkdtempSync(join(tmpdir(),"lasttime-budget-"));
  const path=join(dir,"budget.json");
  try {
    const ledger=new Ledger(path);
    const row=ledger.start("sample","test");
    ledger.reserve(row,1_000_000_000)(0.89);
    ledger.reserve(row,1_100_000_000);
    const restarted=new Ledger(path);
    assert.equal(restarted.total,890_000_000);
    assert.equal(restarted.held,1_100_000_000);
    assert.throws(()=>restarted.reserve(restarted.entries[0],10_000_001),BudgetStop);
  } finally {
    unlinkSync(path);
    rmdirSync(dir);
  }
});

// Narrative pipeline regressions. Model responses are local fixtures.
async function storyFixture(whole=false){
  const audit=await loadShow(root,"Severance");
  for(const source of Object.values(audit.episodes[3].sources)) source.text="Zorvia enters the Observatory.";
  const input=prepare(audit,{show:"Severance",season:1,episode:3,length:"standard"});
  input.stop.length="short";
  // The two citations in the fixture need distinct plot evidence.
  input.sources[0].passages[0].text="Mark makes a decision that changes his work.";
  input.sources[1].passages[0].text="Mark wonders why the man who ran his department no longer comes to work.";
  // Four distinct passages per episode, each cited by one note.
  if(!whole)for(const s of input.sources){
    s.passages=s.passages.slice(0,4);
    const ids=s.passages.map(p=>p.id);
    for(const p of s.passages)p.neighbours=p.neighbours.filter(id=>ids.includes(id));
  }
  const notes=input.sources.map(s=>({episode:s.episode,notes:["Mark works.","Mark waits.","Mark returns.","Mark leaves."].map((text,i)=>({text,ids:[s.passages[whole?0:i].id]})),cast:[]}));
  const draft={
    premise:{text:"Mark, a Lumon employee, works in an office.",refs:[1]},
    seasons:[{season:1,paragraph:[
      {text:"Mark's decision changes his work as he tries to find out why the man who once ran his department no longer comes to work and what has happened to his old friend in the time they have spent apart from one another.",refs:[1,5]},
      {text:"Mark returns to the office.",refs:[9]}]}],
    whereYouLeftOff:[{text:"Mark leaves the office at the end of the day.",refs:[9]}],
    cast:[{name:"Mark",role:"a Lumon employee"}],
  };
  const refs=references(input,notes);
  return {draft,input,notes,refs,story:assemble(draft,refs)};
}
function body(req:Request){return JSON.parse(req.messages[0].content[1].text.split("\n").at(-1)!);}
function reviewFixture(req:Request,bad:number[]=[]){
  return {checks:body(req).rows.map(({index}:{index:number})=>({
    index,supported:!bad.includes(index),reason:bad.includes(index)?"Wrong actor":"Directly stated"
  }))};
}

test("each note call sees just its episode, with no earlier or future passages",async()=>{
  const {input,notes}=await storyFixture();
  const result=await createNotes(input,1,async(stage,body)=>{
    assert.equal(body.model,model);
    assert.doesNotMatch(JSON.stringify(body),/Zorvia|S1E1|S1E3|S1E4/);
    if(stage==="notecheck")return {checks:[0,1,2,3].map(index=>({index,supported:true,ids:["1"]}))};
    assert.equal(stage,"notes");
    assert.equal(body.messages[0].content[0].text,input.sources[1].passages.map((p,i)=>(i+1)+" "+p.provider+": "+p.text).join("\n"));
    return {notes:notes[1].notes.map((n,i)=>({...n,ids:[i+1]})),cast:[]};
  });
  assert.deepEqual(result.notes.map(({text,ids})=>({text,ids})),notes[1].notes);
  assert.ok(result.notes[0].contextIds?.length);
});

test("unsupported notes fail twice and are never cached with supported siblings",async()=>{
  const {input}=await storyFixture();
  let checks=0;
  const result=await createNotes(input,0,async stage=>{
    if(stage==="notes")return {notes:[{text:"Mark waits.",ids:[1]},{text:"Mark flies.",ids:[1]}],cast:[]};
    checks++;
    return {checks:[{index:0,supported:true,ids:["1"]},{index:1,supported:false,ids:[],reason:"unsupported"}]};
  });
  assert.equal(checks,2);
  assert.deepEqual(result.notes.map(({text,ids})=>({text,ids})),[{text:"Mark waits.",ids:[input.sources[0].passages[0].id]}]);
});

test("invalid or out-of-range episode notes never enter a writer prompt",async()=>{
  const {input,notes}=await storyFixture();
  assert.throws(()=>validateNotes(input,1,{...notes[1],notes:[{text:"Mark waits.",ids:["S1E4.1"]}]}));
  assert.throws(()=>validateNotes(input,1,{...notes[1],cast:[{name:"Zorvia",role:"an employee",ids:[input.sources[1].passages[0].id]}]}));
  await assert.rejects(writeStory(input,[...notes,{...notes[0],episode:"S1E4"}],async()=>assert.fail()),/Wrong notes/);
});

test("two invalid note replies stop without making a third call",async()=>{
  const {input,notes}=await storyFixture();
  let n=0;
  await assert.rejects(createNotes(input,0,async()=>{n++;return {...notes[0],notes:[]};}),/Invalid episode/);
  assert.equal(n,2);
});

test("stable system and evidence use prompt caching across checks and revisions",()=>{
  const requests=(["write","check","fix"] as const).map(stage=>storyRequest(stage,stage,"evidence",{},"standard"));
  for(const request of requests){
    assert.equal(request.model,sonnet);
    assert.equal(request.thinking.type,"adaptive");
    assert.equal(request.system[0].cache_control.type,"ephemeral");
    assert.equal(request.fallbacks,"default");
    assert.equal(request.messages[0].content[0].cache_control?.type,"ephemeral");
    assert.deepEqual(request.messages[0].content[0],requests[0].messages[0].content[0]);

  }
  assert.deepEqual(requests.map(r=>r.output_config.effort),["medium","low","medium"]);
  const usage={input_tokens:1000,output_tokens:500,cache_creation_input_tokens:2000,cache_read_input_tokens:1000};
  assert.equal(cost(usage,sonnet),0.0121);
  assert.equal(cost(usage,model),0.00061);
});

test("first mentions and possessives are verbatim with no inserted role labels",async()=>{
  const {input,story}=await storyFixture();
  const result=presentStory(input,story);
  assert.equal(result.premise?.text,story.premise);
  assert.equal(result.lines.map(l=>l.text).join(" "),story.seasons[0].paragraph);
  assert.equal(result.premise?.introductions?.[0].description,story.cast[0].role);
  assert.equal(result.lines.flatMap(l=>l.introductions).length,0);
});

test("whereYouLeftOff uses the dedicated stop ending even with other stop lines",async()=>{
  const {input,story}=await storyFixture();
  const result=presentStory(input,story);
  assert.equal(result.whereYouLeftOff?.[0].text,story.whereYouLeftOff);
  assert.equal(result.lines.at(-1)?.text,"Mark returns to the office.");
  story.sentenceEpisodes[3]=["S1E2"];
  assert.throws(()=>presentStory(input,story),/citation/);
});

test("a two-sentence ending retains both sentences and their original citations",async()=>{
  const {input,draft,refs}=await storyFixture();
  draft.whereYouLeftOff.push({text:"Mark takes a walk.",refs:[9]});
  const result=presentStory(input,assemble(draft,refs));
  assert.deepEqual(result.whereYouLeftOff?.map(l=>l.text),draft.whereYouLeftOff.map(s=>s.text));
  assert.deepEqual(result.lines[0].episodes,["S1E1","S1E2"]);
});

test("the local guard rejects later characters anywhere in prose, roles or cast names",async()=>{
  const {input,story}=await storyFixture();
  for(const bad of [
    {...story,premise:"Mark visits Zorvia."},
    {...story,seasons:[{season:1,paragraph:"Zorvia arrives."}]},
    {...story,whereYouLeftOff:"Mark meets Zorvia."},
    {...story,cast:[{name:"Zorvia",role:"an employee"}]},
    {...story,cast:[{name:"Mark",role:"Zorvia's neighbor"}]},
    {...story,cast:[{name:"Mark",role:"the boss next season"}]},
  ])assert.throws(()=>presentStory(input,bad),/Unsafe/);
});

test("the guard fails closed on later episode codes and missing citation arrays",async()=>{
  const {input,story}=await storyFixture();
  for(const ids of [["S1E4"],[],["S1E2","S1E4"]]){
    story.sentenceEpisodes[1]=ids;
    assert.ok(guard(input,story));
  }
  story.sentenceEpisodes.pop();
  assert.ok(guard(input,story));
});

test("cast entries all have nonempty one-line descriptions",async()=>{
  const {input,story}=await storyFixture();
  for(const role of ["","  ","two\nlines"]){
    assert.throws(()=>presentStory(input,{...story,cast:[{name:"Mark",role}]}),/Unsafe/);
  }
  const cast=presentStory(input,story).others!;
  assert.ok(cast.length && cast.every(c=>c.description.trim()));
});

test("a paragraph is required for every season including short",async()=>{
  const {story}=await storyFixture();
  const audit=await loadShow(root,"Severance");
  const input=prepare(audit,{show:"Severance",season:2,episode:1,length:"short"});
  story.sentenceEpisodes[3]=["S2E1"];
  assert.ok(guard(input,story));
  story.seasons.push({season:2,paragraph:"Mark returns."});
  story.sentenceEpisodes.push(["S2E1"]);
  assert.equal(guard(input,story),undefined);
});

test("refusals with default server fallback are charged and fail closed",async t=>{
  let paid=0;
  t.mock.method(globalThis,"fetch",async (_url:string,options:RequestInit)=>{
    assert.equal(new Headers(options.headers).get("anthropic-beta"),"server-side-fallback-2026-07-01");
    return Response.json({stop_reason:"refusal",usage:{input_tokens:5,output_tokens:5},model:sonnet,id:"fixture"});
  });
  const send=provider("fixture",AbortSignal.timeout(1000),{record:async c=>{paid=c.usd;}});
  await assert.rejects(send("write",storyRequest("write","","",{},"standard")),/declined/);
  assert.ok(paid>0);
});

test("the earliest literal full name is preserved when it follows capitalized titles",async()=>{
  const input=prepare(await loadShow(root,"Breaking Bad"),{show:"Breaking Bad",season:1,episode:1,length:"standard"});
  assert.ok(input.sources[0].passages.some(p=>p.text.includes("DEA Agent Hank Schrader")));
  assert.deepEqual(input.laterNames("Hank Schrader"),[]);
});

test("cache fingerprint varies with eligible sources, pipeline and models",async()=>{
  const {input}=await storyFixture();
  const q={...input.stop,slug:"severance"};
  const key=cacheKey(q,fingerprint(input));
  assert.deepEqual(choiceFromKey(key),{slug:q.slug,season:q.season,episode:q.episode,length:q.length});
  assert.equal(choiceFromKey("story-v2-old"),undefined);
  assert.equal(key,cacheKey(q,fingerprint(input)));
  assert.notEqual(key,cacheKey(q,fingerprint(input,"changed prompt")));
  assert.notEqual(key,cacheKey(q,fingerprint(input,undefined,["changed model"])));
  input.sources[0].passages[0].text+=" changed";
  assert.notEqual(key,cacheKey(q,fingerprint(input)));
});

test("neighbour windows stop at a filtered sentence, a provider change and the chosen episode",async()=>{
  const audit=await loadShow(root,"Arcane");
  const [first,second]=audit.episodes;
  first.sources.wikipedia.text="Vi arrives. In the next episode, Zorvia appears. Vi walks. She waits.";
  first.sources.fandom.text="Vi looks around. She returns.";
  second.sources.wikipedia.text="Zorvia returns.";
  const input=prepare(audit,{show:"Arcane",season:1,episode:1,length:"short"});
  assert.equal(input.sources.length,1);
  const rows=input.sources[0].passages;
  assert.deepEqual(rows.map(p=>p.neighbours),[[],["S1E1.4"],["S1E1.3"],["S1E1.6"],["S1E1.5"]]);
  assert.doesNotMatch(JSON.stringify(rows),/Zorvia|S1E2/);
});
test("the writer sees source extracts, and the one checking call sees only the cited ones",async()=>{
  const {input,draft,notes}=await storyFixture();
  input.sources[0].passages[0].text="CheckedOnly decision.";
  input.sources[0].passages[1].text="RawPassageOnly.";
  notes[0].notes[0].text="BadParaphrase.";
  notes[0].notes[1].text="UnusedNote.";
  const stages:string[]=[];
  await writeStory(input,notes,async(stage,req)=>{
    stages.push(stage);
    assert.equal(req.model,sonnet);
    assert.doesNotMatch(JSON.stringify(req),/BadParaphrase|UnusedNote|Zorvia|S1E4/);
    assert.match(req.messages[0].content[0].text,/CheckedOnly/);
    if(stage==="write")return draft;
    assert.doesNotMatch(JSON.stringify(req),/RawPassageOnly/);
    assert.equal(body(req).rows.length,4);
    assert.equal(req.messages[0].content[0].cache_control?.type,"ephemeral");
    return reviewFixture(req);
  });
  assert.deepEqual(stages,["write","check"]);
});

test("one targeted edit, a full second check, then drop all remaining unsupported lines",async()=>{
  const {input,draft,notes}=await storyFixture();
  const stages:string[]=[],decisions:Decision[]=[];
  const story=await writeStory(input,notes,async(stage,req)=>{
    stages.push(stage);
    if(stage==="write")return draft;
    if(stage==="fix"){
      assert.deepEqual(body(req).targets.map((t:{index:number})=>t.index),[2]);
      assert.doesNotMatch(JSON.stringify(req),/Mark leaves the office at the end/);
      return {edits:[{index:2,text:"Mark works.",refs:[1]},{index:1,text:"Unrequested change.",refs:[1]}]};
    }
    assert.equal(body(req).rows.length,4);
    if(stage==="recheck")assert.equal(body(req).rows[1].text,"Mark works.");
    return reviewFixture(req,stage==="check"?[2]:[1,2]);
  },undefined,decisions);
  assert.deepEqual(stages,["write","check","fix","recheck"]);
  assert.equal(story.premise,"");
  assert.equal(story.seasons[0].paragraph,draft.seasons[0].paragraph[1].text);
  assert.equal(story.whereYouLeftOff,draft.whereYouLeftOff[0].text);
  assert.deepEqual(story.sentenceRefs,[[9],[9]]);
  assert.equal(decisions.filter(d=>d.dropped).length,2);
  const page=presentStory(input,story);
  assert.equal(page.premise,undefined);
  assert.equal(page.lines[0].season,1);
  assert.deepEqual(page.lines[0].episodes,["S1E3"]);
});
test("a corrected sentence is never exempt from the final check",async()=>{
  const {input,draft,notes}=await storyFixture();
  const story=await writeStory(input,notes,async(stage,req)=>{
    if(stage==="write")return draft;
    if(stage==="fix")return {edits:[{index:2,text:"Mark returns.",refs:[5]}]};
    return reviewFixture(req,[2]);
  });
  assert.equal(story.seasons[0].paragraph,"Mark returns to the office.");
});
test("the repair cannot publish a later name even with an affirmative mock reviewer",async()=>{
  const {input,draft,notes}=await storyFixture();
  const story=await writeStory(input,notes,async(stage,req)=>{
    assert.doesNotMatch(JSON.stringify(req),/Zorvia/);
    if(stage==="write")return draft;
    if(stage==="fix")return {edits:[{index:2,text:"Zorvia returns.",refs:[1]}]};
    return reviewFixture(req,[2]);
  });
  assert.doesNotMatch(JSON.stringify(story),/Zorvia/);
  assert.equal(story.seasons[0].paragraph,"Mark returns to the office.");
});
test("unsafe draft sentences are removed before review and the rest survives",async()=>{
  const {input,draft,notes}=await storyFixture();
  const reasons:string[]=[];
  const [first,second]=draft.seasons[0].paragraph;
  const story=await writeStory(input,notes,async(stage,req)=>{
    if(stage==="write")return {...draft,premise:{text:"Zorvia returns.",refs:[1]},
      seasons:[{season:1,paragraph:[first,{text:"This sets the stage for a fight.",refs:[5]},second]}]};
    assert.doesNotMatch(JSON.stringify(req),/Zorvia|sets the stage/);
    return reviewFixture(req);
  },reason=>reasons.push(reason));
  assert.deepEqual(reasons,["Removed before review: later name, forward reference"]);
  assert.equal(story.premise,"");
  assert.equal(story.seasons[0].paragraph,first.text+" "+second.text);
  assert.deepEqual(story.sentenceRefs,[[1,5],[9],[9]]);
});
test("a draft whose only ending or season is unsafe is blocked before review",async()=>{
  const {input,draft,notes}=await storyFixture();
  for(const bad of [{...draft,whereYouLeftOff:[{text:"Mark meets Zorvia.",refs:[9]}]},
    {...draft,seasons:[{season:1,paragraph:[{text:"Zorvia arrives.",refs:[1]}]}]}]){
    let kept=false;
    await assert.rejects(writeStory(input,notes,async stage=>{
      assert.equal(stage,"write");
      return bad;
    },(reason,rejected)=>{kept||=/^Draft blocked/.test(reason)&&!!rejected;}),/Unsafe/);
    assert.ok(kept);
  }
});
test("an ordinary opening word is not a later name, but a real name still is",async()=>{
  const audit=await loadShow(root,"Severance");
  audit.episodes[3].sources.wikipedia.text="Everyone leaves. Some stay. Chef arrives. Hope waits.";
  const input=prepare(audit,{show:"Severance",season:1,episode:1,length:"short"});
  assert.deepEqual(input.laterNames("Everyone works."),[]);
  assert.deepEqual(input.laterNames("Some leave."),[]);
  assert.deepEqual(input.laterNames("Hope works."),["Hope"]);
});
test("a declined attempt is charged together with the fallback that answered",()=>{
  const tries=[{type:"message",model:sonnet,input_tokens:1000,output_tokens:200},
    {type:"fallback_message",model:"claude-sonnet-5",input_tokens:900,output_tokens:300}];
  const usage={input_tokens:900,output_tokens:300,iterations:tries};
  assert.equal(charged(usage,sonnet).toFixed(6),((1900*2+500*10)/1e6).toFixed(6));
  assert.equal(charged({...usage,iterations:[tries[0]]},sonnet),cost(usage,sonnet));
});
test("an overloaded request is retried once and only the successful call is charged",async t=>{
  for(const failures of [1,2]){
    let calls=0;
    const settled:number[]=[];
    const mock=t.mock.method(globalThis,"fetch",async()=>{
      if(++calls<=failures)return new Response("{}",{status:529,headers:{"retry-after":"0.01"}});
      return Response.json({stop_reason:"end_turn",content:[{type:"text",text:"{}"}],usage:{input_tokens:5,output_tokens:5},model:sonnet,id:"fixture"});
    });
    const send=provider("fixture",AbortSignal.timeout(5000),{reserve:()=>async usd=>{settled.push(usd);}});
    const request=send("write",storyRequest("write","","",{},"standard"));
    if(failures===1)await request;else await assert.rejects(request,/HTTP 529/);
    assert.equal(calls,2);
    assert.equal(settled.length,2);
    assert.equal(settled[0],0);
    assert.equal(settled[1]>0,failures===1);
    mock.mock.restore();
  }
});
test("paid scripts refuse to start without an approved cap",()=>{
  for(const args of [[],["--cap="],["--cap=0"],["--cap=no"],["--cap=1.51"]])assert.throws(()=>approvedCap(1.5,args),/--cap/);
  assert.equal(approvedCap(1.5,["--cap=0.75"]),0.75);
});
test("checked introductions have a supporting reference and never block an unknown name",async()=>{
  const {story,input,refs}=await storyFixture();
  const newRefs=[...refs,{...refs[0],person:{name:"Mark",role:"a nurse"},text:"Mark — a nurse"}];
  input.sources[0].passages[0].text="Mark, a nurse, works in the clinic.";
  story.cast=[];
  story.premise="Mark greets Sam.";
  bindRoles(story,roster(newRefs,input),newRefs);
  assert.equal(story.premise,"Mark, a nurse, greets Sam.");
  assert.deepEqual(story.sentenceRefs![0],[1,newRefs.length]);
  assert.equal(guard(input,story),undefined);
  assert.equal(story.cast.length,1);
});
test("a mention of a role elsewhere in the passage does not establish it",async()=>{
  const {story,input,refs}=await storyFixture();
  input.sources[0].passages[0].text="Mark gives the chef a letter.";
  const all=[...refs,{...refs[0],person:{name:"Mark",role:"chef"},text:"Mark — chef"}];
  assert.deepEqual(roster(all,input),[]);
  story.premise="Mark's letter arrives.";
  bindRoles(story,[{name:"Mark",role:"a chef",ref:1,episode:"S1E1"}],all);
  assert.equal(story.premise,"Mark's letter arrives.");
});
test("removing a season or the only closing sentence blocks publication",async()=>{
  const {story,input,refs}=await storyFixture();
  for(const rejected of [[2,3],[4]]){
    const results=await verifyDraft(input,story,refs,async(_,req)=>reviewFixture(req,rejected));
    assert.throws(()=>finishStory(input,story,results,refs),VerificationError);
  }
});
test("one supported ending survives with the exact matching citations",async()=>{
  const {draft,input,refs}=await storyFixture();
  draft.whereYouLeftOff.push({text:"Mark waits outside.",refs:[10]});
  const story=assemble(draft,refs);
  const results=await verifyDraft(input,story,refs,async(_,req)=>reviewFixture(req,[4]));
  const output=finishStory(input,story,results,refs);
  assert.equal(output.whereYouLeftOff,"Mark waits outside.");
  assert.deepEqual(output.sentenceRefs!.at(-1),[10]);
});
test("missing, duplicate and stale verdicts fail closed",async()=>{
  const {story,input,refs}=await storyFixture();
  await assert.rejects(verifyDraft(input,story,refs,async()=>({checks:[]})),/Incomplete/);
  await assert.rejects(verifyDraft(input,story,refs,async(_,req)=>{
    const result=reviewFixture(req);
    result.checks[0].index=2;
    return result;
  }),/duplicate/);
  const checks=await verifyDraft(input,story,refs,async(_,req)=>reviewFixture(req));
  story.premise="A different claim.";
  assert.throws(()=>finishStory(input,story,checks,refs),/Stale/);
});
test("derived episode citations cannot be switched to another episode",async()=>{
  const {input,story,refs}=await storyFixture();
  story.sentenceEpisodes[0]=["S1E2"];
  await assert.rejects(verifyDraft(input,story,refs,async()=>assert.fail()),/Wrong episode/);
  story.sentenceEpisodes[0]=["S1E1"];
  refs[0].ids=["S1E4.1"];
  await assert.rejects(verifyDraft(input,story,refs,async()=>assert.fail()),/Invalid note/);
});
test("length is a soft target and trim never changes a retained sentence",async()=>{
  const {input,draft,refs}=await storyFixture();
  draft.seasons[0].paragraph.splice(1,0,{text:"Mark "+"waits ".repeat(105)+"here.",refs:[6]});
  const story=assemble(draft,refs);
  const results=await verifyDraft(input,story,refs,async(_,req)=>reviewFixture(req));
  const final=finishStory(input,story,results,refs);
  assert.equal(results[2].dropped,"Length trim");
  assert.equal(final.premise,story.premise);
  assert.deepEqual(final.sentenceRefs,[[1],[1,5],[9],[9]]);
  final.premise="Mark waits.";
  final.seasons[0].paragraph="Mark waits. Mark leaves.";
  assert.equal(guard(input,final),undefined);
});
test("uncertain endings preserve attribution in both note extraction and its source check",async()=>{
  const {input}=await storyFixture();
  const source=input.sources[0];
  source.passages=source.passages.slice(0,1);
  source.passages[0].text="Mark could recover his memories, but the screen cuts to black.";
  const checked=await createNotes(input,0,async(stage,req)=>{
    assert.match(JSON.stringify(req),/Preserve conditionals and attribution/);
    assert.doesNotMatch(JSON.stringify(req),/Zorvia|S1E4/);
    if(stage==="notes")return {notes:[{text:"Mark recovers his memories.",ids:[1]},
      {text:"Mark could recover his memories.",ids:[1]}],cast:[]};
    return {checks:[{index:0,supported:false,ids:[],reason:"No confirmation"},
      {index:1,supported:true,ids:["1"],reason:""}]};
  });
  assert.deepEqual(checked.notes.map(n=>n.text),["Mark could recover his memories."]);
});
test("surplus stop beats stay in order under the season heading and pass the same review",async()=>{
  const {draft,input,notes}=await storyFixture();
  draft.whereYouLeftOff.push({text:"Mark waits.",refs:[10]});
  const result=await writeStory(input,notes,async(stage,req)=>{
    if(stage==="write")return draft;
    assert.equal(body(req).rows.length,5);
    return reviewFixture(req);
  });
  assert.ok(result.seasons[0].paragraph.endsWith(draft.whereYouLeftOff[0].text));
  assert.equal(result.whereYouLeftOff,"Mark waits.");
  assert.deepEqual(result.sentenceRefs?.slice(-2),[[9],[10]]);
});
test("a negative decision cannot be treated as support because the reason sounds positive",async()=>{
  const {story,input,refs}=await storyFixture();
  const decisions=await verifyDraft(input,story,refs,async(_,req)=>{
    const verdict=reviewFixture(req,[2]);
    verdict.checks[1].reason="Looks supported.";
    return verdict;
  });
  assert.equal(finishStory(input,story,decisions,refs).seasons[0].paragraph,"Mark returns to the office.");
});
test("the supplemental note is scoped to the eligible closing window and requires final-line proof",async()=>{
  const {input,notes}=await storyFixture(true);
  const last=input.sources.at(-1)!;
  const tail=closingWindow(last,notes.at(-1)!)!;
  assert.ok(tail.passages.length<=6);
  assert.ok(tail.passages.every(p=>p.provider===last.passages[0].provider&&p.id.startsWith("S1E3.")));
  assert.ok(tail.passages.every(p=>p.neighbours.every(id=>tail.passages.some(q=>q.id===id))));
  input.sources[2]=tail;
  let calls=0;
  const result=await createNotes(input,2,async(stage,req)=>{
    assert.doesNotMatch(JSON.stringify(req),/Zorvia|S1E4/);
    if(stage==="notecheck")return {checks:[{index:0,supported:true,ids:["1"],reason:""}]};
    calls++;
    return {notes:[{text:"Mark waits.",ids:[calls===1?1:tail.passages.length]}],cast:[]};
  },true);
  assert.equal(calls,2);
  assert.equal(closingWindow(last,result),undefined);
});

test("the paid benchmark covers every length at each stop including the cached repeat",()=>{
  const runs=benchmarkCases();
  assert.equal(runs.length,27);
  for(let i=1;i<=9;i++){
    const rows=runs.filter(r=>r.number===i);
    assert.deepEqual(rows.map(r=>r.choice.length),["standard","detailed","short"]);
  }
  assert.deepEqual(runs.slice(0,3).map(r=>r.choice),runs.slice(18,21).map(r=>r.choice));
});
test("cached paraphrases cannot reverse facts in drafting, revision or review",async()=>{
  const {input,notes,draft}=await storyFixture();
  const evidence=[
    ["The courier arrived late.","The courier barely arrived in time."],
    ["The nurse found Lee searching.","Lee found the nurse searching."],
    ["A memory prompted the report.","During the report, a question triggered a memory."],
    ["The speaker admitted the killing.","The speaker told a story about a dog instead."]
  ];
  evidence.forEach(([bad,actual],i)=>{
    const p=input.sources[0].passages[i];
    p.text=actual;
    notes[0].notes[i]={text:bad,ids:[p.id]};
  });
  draft.premise.refs=[1,2,3,4];
  const stages:string[]=[];
  await writeStory(input,notes,async(stage,req)=>{
    const text=req.messages[0].content[0].text;
    stages.push(stage);
    for(const [bad,actual] of evidence){
      assert.ok(!text.includes(bad));
      assert.ok(text.includes(actual));
    }
    if(stage==="write")return draft;
    if(stage==="fix")return {edits:[{index:1,...draft.premise}]};
    return reviewFixture(req,stage==="check"?[1]:[]);
  });
  assert.deepEqual(stages,["write","check","fix","recheck"]);
});
test("extractive notes preserve source order and never splice disjoint or competing accounts",async()=>{
  const {input,notes}=await storyFixture(true);
  const ps=input.sources[0].passages;
  ps[0].text="Lee dies.";
  ps[1].text="The nurse then discards the syringe.";
  ps[3].text="An unrelated action follows.";
  ps[4].provider="fandom";
  ps[4].text="The order is reversed.";
  notes[0].notes[0]={text:"Lee dies after the syringe is discarded.",ids:[ps[4].id,ps[1].id,ps[3].id,ps[0].id]};
  const result=extractNotes(input,0,notes[0]).notes[0];
  assert.equal(result.text,"Lee dies. The nurse then discards the syringe.");
  assert.deepEqual(result.ids,[ps[0].id,ps[1].id]);
});
test("the ending takes precedence over a repeated beat without orphaning a season",async()=>{
  const {input,draft,refs}=await storyFixture();
  draft.seasons[0].paragraph[1]={...draft.whereYouLeftOff[0]};
  const story=assemble(draft,refs);
  const results=await verifyDraft(input,story,refs,async(_,req)=>reviewFixture(req));
  const final=finishStory(input,story,results,refs);
  assert.equal(results[2].dropped,"Repeated beat");
  assert.equal(final.whereYouLeftOff,story.whereYouLeftOff);
  assert.ok(!final.seasons[0].paragraph.includes(story.whereYouLeftOff));
});

test("a viewer reveal, a group exception and a character learning a fact need distinct proof",async()=>{
  for(const [text,proof,reject] of [
    ["Mark discovers his sister is the pilot.","A photograph reveals his sister is the pilot.",true],
    ["Mark finds that his sister is the pilot.","Mark finds the photo, revealing his sister is the pilot.",true],
    ["Mark discovers his sister is the pilot.","The photo reveals the truth and Mark learns his sister is the pilot.",false],
    ["The room emptied except for Mark.","The workers escaped and Mark was outside.",true],
    ["The room emptied except for Mark.","The room emptied except for Mark.",false],
  ] as const){
    const {draft,input,refs}=await storyFixture();
    refs[0].text=proof;
    draft.seasons[0].paragraph[0]={text,refs:[1]};
    const story=assemble(draft,refs);
    const results=await verifyDraft(input,story,refs,async(_,req)=>reviewFixture(req));
    const output=finishStory(input,story,results,refs);
    assert.equal(output.seasons[0].paragraph.includes(text),!reject);
    assert.equal(results[1].supported,!reject);
    assert.equal(output.whereYouLeftOff,story.whereYouLeftOff);
  }
});
test("an unmarked backwards jump is cut while explicit flashbacks survive",async()=>{
  for(const marker of ["","Earlier, "]){
    const {draft,input,refs}=await storyFixture();
    draft.seasons[0].paragraph=[{text:"Mark returns.",refs:[5]},{text:marker+"Mark waits.",refs:[1]}];
    const story=assemble(draft,refs);
    const results=await verifyDraft(input,story,refs,async(_,req)=>reviewFixture(req));
    const final=finishStory(input,story,results,refs);
    assert.equal(final.seasons[0].paragraph.includes("waits"),!!marker);
  }
});

test("a shared subject alone cannot justify adding a second episode to a claim",async()=>{
  const {draft,input,refs}=await storyFixture();
  refs[0].text="Mark cooks a meal.";
  refs[4].text="Mark drives home.";
  for(const [text,expected] of [["Mark drives home.",false],["Mark cooks a meal and drives home.",true]] as const){
    draft.seasons[0].paragraph[0]={text,refs:[1,5]};
    const story=assemble(draft,refs);
    const results=await verifyDraft(input,story,refs,async(_,req)=>reviewFixture(req));
    finishStory(input,story,results,refs);
    assert.equal(results[1].supported,expected);
  }
});
test("when two lines retell the same evidence, keep the one with the outcome",async()=>{
  const {draft,input,refs}=await storyFixture();
  draft.seasons[0].paragraph=[
    {text:"Mark slowly opens the office door with a key after the workers leave.",refs:[1]},
    {text:"Mark opens the office door with a key after the workers leave and finds his lost badge on the floor.",refs:[1]}];
  const story=assemble(draft,refs);
  const results=await verifyDraft(input,story,refs,async(_,req)=>reviewFixture(req));
  const final=finishStory(input,story,results,refs);
  assert.equal(final.seasons[0].paragraph,draft.seasons[0].paragraph[1].text);
  assert.equal(results[1].dropped,"Repeated beat");
});
test("a line that jumps ahead is dropped instead of every line after it",async()=>{
  const {input,refs}=await storyFixture();
  const lines=["Mark works.","Mark waits.","Mark returns.","Mark decides.","Mark rests."];
  const at=(episode:string)=>refs.findIndex(r=>r.episode===episode&&!r.person)+1;
  const numbers=[at("S1E1"),at("S1E3"),at("S1E1"),at("S1E2"),at("S1E3")];
  const story={premise:"",seasons:[{season:1,paragraph:lines.slice(0,4).join(" ")}],whereYouLeftOff:lines[4],cast:[],
    sentenceRefs:numbers.map(n=>[n]),sentenceEpisodes:numbers.map(n=>[refs[n-1].episode])};
  const checks:Decision[]=lines.map((text,i)=>({index:i+1,text,refs:[numbers[i]],reason:"",supported:true,round:"check"}));
  assert.equal(finishStory(input,story,checks,refs).seasons[0].paragraph,"Mark works. Mark returns. Mark decides.");
  assert.equal(checks[1].dropped,"Unsignalled return to an earlier episode");
});
test("a line failing the local evidence rule is repaired before it can empty a season",async()=>{
  const {input,draft,notes}=await storyFixture();
  let repaired=false;
  const story=await writeStory(input,notes,async(stage,req)=>{
    if(stage==="write")return {...draft,seasons:[{season:1,paragraph:[{text:"Mark goes home.",refs:[1,5]}]}]};
    if(stage==="fix"){
      repaired=true;
      assert.match(JSON.stringify(req),/adds no distinct support/);
      return {edits:[{index:2,text:"Mark makes a decision that changes his work.",refs:[1]}]};
    }
    return reviewFixture(req);
  });
  assert.ok(repaired);
  assert.equal(story.seasons[0].paragraph,"Mark makes a decision that changes his work.");
});

test("a quotation with several sentences stays in one piece, and a stray quote mark joins nothing",()=>{
  assert.deepEqual(sentences('The letter says, "I love you dude. Let it rip." Carmy smiles.'),
    ['The letter says, "I love you dude. Let it rip."',"Carmy smiles."]);
  assert.deepEqual(sentences("She says “Go. Now.” He leaves."),["She says “Go. Now.”","He leaves."]);
  assert.deepEqual(sentences('He says "go. She leaves. He waits.'),['He says "go.',"She leaves.","He waits."]);
  assert.deepEqual(sentences('He says "go.\nShe says "stay.'),['He says "go.','She says "stay.']);
});
test("an unpaired quote mark in a draft line cannot join it to a later line",async()=>{
  const {draft,refs}=await storyFixture();
  const story=assemble({...draft,premise:{text:'Mark says "go.',refs:[1]},whereYouLeftOff:[{text:'Mark says "stay.',refs:[9]}]},refs);
  assert.equal(story.premise,"Mark says go.");
  assert.equal(story.whereYouLeftOff,"Mark says stay.");
  assert.equal(story.sentenceRefs?.length,4);
});
test("a film uses its whole filtered plot and keeps a pronoun with its sentence",async()=>{
  const {input,notes}=await storyFixture();
  const source=input.sources[0],main=source.passages.filter(p=>p.provider===source.passages[0].provider);
  main[0].text="Mark enters the hall.";
  main[1].text="He opens the door.";
  main[2].text="Helly wakes up.";
  const whole=plotNotes(input,0,notes[0]).notes;
  assert.deepEqual(whole[0],{text:"Mark enters the hall. He opens the door.",ids:[main[0].id,main[1].id]});
  assert.deepEqual(whole.flatMap(n=>n.ids),main.map(p=>p.id));
  input.films=true;
  const refs=references(input,notes);
  assert.ok(main.every(p=>refs.some(r=>r.ids.includes(p.id))));
});
test("a long film series keeps the stop film whole and every other film from start to finish",()=>{
  const films=Array.from({length:22},(_,f)=>Array.from({length:36},(_,i)=>f*36+i+1));
  const picked=filmSelection(films,id=>id===20?"The hero sacrifices himself.":"They talk.");
  assert.ok(picked.length<=240);
  assert.deepEqual(picked.slice(-36),films[21]);
  assert.deepEqual(picked,[...new Set(picked)].sort((a,b)=>a-b));
  assert.ok(picked.includes(1)&&picked.includes(20));
  for(const film of films){
    const own=film.filter(id=>picked.includes(id));
    assert.ok(own.includes(film.at(-1)!));
    assert.ok(own.slice(1).every((id,i)=>id-own[i]<=9));
  }
  assert.deepEqual(filmSelection([[1,2,3],[4,5]],()=>""),[1,2,3,4,5]);
});
test("the reviewer writes its reason before the verdict",()=>{
  const schema=JSON.stringify(storyRequest("check","","",{},"short").output_config.format.schema);
  assert.ok(schema.indexOf('"reason"')<schema.indexOf('"supported"'));
});
test("a rejected ending gets one more repair, which never rescues another rejected line",async()=>{
  const {input,draft,notes}=await storyFixture();
  for(const works of [true,false]){
    const stages:string[]=[];
    let round=0;
    const result=writeStory(input,notes,async(stage,req)=>{
      stages.push(stage);
      if(stage==="write")return draft;
      if(stage==="fix"){
        const targets=body(req).targets.map((t:{index:number})=>t.index);
        round++;
        assert.deepEqual(targets,round===1?[2]:[4]);
        return {edits:targets.map((index:number)=>({index,text:round===1?"Mark works.":"Mark leaves.",refs:round===1?[1]:[9]}))};
      }
      return reviewFixture(req,stage==="check"?[2]:round===1?[2,4]:works?[]:[4]);
    });
    if(works){
      const story=await result;
      assert.equal(story.whereYouLeftOff,"Mark leaves.");
      assert.equal(story.seasons[0].paragraph,"Mark returns to the office.");
    }else await assert.rejects(result,/No supported ending/);
    assert.deepEqual(stages,["write","check","fix","recheck","fix","recheck"]);
  }
});

test("the length trim keeps a death and the line that explains the next one",async()=>{
  const {input,refs}=await storyFixture();
  const lines=["Mark works.","Ann reads an old travel book about mountains, rivers, castles, trains and forgotten villages near the coast.","Jane dies at the clinic after a long night with a doctor, two nurses and a priest beside her bed.","Mark blames himself for her death.",
    "Bob paints the kitchen wall yellow, orders pizza, feeds three cats, waters every plant on the balcony and plays cards until the evening news starts.","Lee opens every window upstairs because smoke from burnt toast has filled each room with an awful smell.","Mark returns to the office with his badge, coat, umbrella, lunch and a letter that Bob wrote last winter, sealed twice, stamped, addressed carefully and then somehow never sent.","Mark leaves."];
  const id=refs.findIndex(r=>r.episode==="S1E3"&&!r.person)+1;
  const story={premise:"",seasons:[{season:1,paragraph:lines.slice(0,-1).join(" ")}],whereYouLeftOff:lines.at(-1)!,cast:[],
    sentenceRefs:lines.map(()=>[id]),sentenceEpisodes:lines.map(()=>["S1E3"])};
  const checks:Decision[]=lines.map((text,i)=>({index:i+1,text,refs:[id],reason:"",supported:true,round:"check"}));
  const input2={...input,stop:{...input.stop,length:"short" as const}};
  const text=finishStory(input2,story,checks,refs).seasons[0].paragraph;
  assert.ok(checks.some(c=>c.dropped==="Length trim"));
  assert.match(text,/Jane dies/);
  assert.match(text,/blames himself for her death/);
});
test("a line that needs its neighbour is recognised",()=>{
  for(const text of ["Jesse blames himself for her death.","She leaves the house.","After he wakes, Walt leaves.","At Lee's flat they drink."])assert.ok(leans(text),text);
  for(const text of ["Walt lets Jane die.","Walt tells Skyler he is sorry.","Walt leaves his house.","Walt meets Jesse and they cook.","Walt tells the workers they can leave."])assert.ok(!leans(text),text);
});
const placed=(rows:[number,number,string][],episodes:string[])=>{
  const refs=episodes.map(episode=>({text:"A fact.",episode,ids:[episode+".1"]}));
  const seasons=[...new Set(rows.map(r=>r[0]))].map(season=>({season,paragraph:rows.filter(r=>r[0]===season).map(r=>r[2]).join(" ")}));
  return placeLines({premise:"",seasons,whereYouLeftOff:"Mark rests.",cast:[],
    sentenceRefs:[...rows.map(r=>[r[1]]),[episodes.length]],sentenceEpisodes:[...rows.map(r=>[episodes[r[1]-1]]),[episodes.at(-1)!]]},refs);
};
test("a line under the wrong season moves to its own, in story order, with its citation",()=>{
  const episodes=["S1E1","S1E2","S1E3","S2E1","S2E2"];
  const story=placed([[1,1,"Mark works."],[1,3,"Mark leaves."],[2,2,"Lee returns."],[2,4,"Mark waits."]],episodes);
  assert.deepEqual(story.seasons.map(s=>s.paragraph),["Mark works. Lee returns. Mark leaves.","Mark waits."]);
  assert.deepEqual(story.sentenceRefs,[[1],[2],[3],[4],[5]]);
  assert.deepEqual(story.sentenceEpisodes,episodes.map(e=>[e]));
  assert.equal(parts(story).length,5);
  // A marked flashback belongs where the writer put it.
  const recalled=placed([[1,1,"Mark works."],[2,2,"Earlier, Lee returns."],[2,4,"Mark waits."]],episodes);
  assert.equal(recalled.seasons[1].paragraph,"Earlier, Lee returns. Mark waits.");
});
test("a line out of episode order is moved, unless a neighbour depends on it",()=>{
  const episodes=["S1E1","S1E2","S1E3","S1E4"];
  assert.equal(placed([[1,3,"Mark leaves."],[1,1,"Mark works."],[1,2,"Lee returns."]],episodes).seasons[0].paragraph,
    "Mark works. Lee returns. Mark leaves.");
  const held="Mark leaves. He sees Ann. Lee returns.";
  assert.equal(placed([[1,3,"Mark leaves."],[1,1,"He sees Ann."],[1,2,"Lee returns."]],episodes).seasons[0].paragraph,held);
});
test("events in one episode follow its plot, across the ending too",()=>{
  const order=(rows:[number,string][],end:[number,string][],notes:string[]=[],other:number[]=[])=>{
    const refs=Array.from({length:9},(_,i)=>({text:notes[i]||"A fact.",episode:"S1E1",ids:["S1E1."+(i+1)]}));
    const all=[...rows,...end],input={sources:[{passages:refs.map((r,i)=>({id:r.ids[0],provider:other.includes(i+1)?"b":"a"}))}]} as unknown as Input;
    const story=orderEvents({premise:"",seasons:[{season:1,paragraph:rows.map(r=>r[1]).join(" ")}],whereYouLeftOff:end.map(r=>r[1]).join(" "),cast:[],
      sentenceRefs:all.map(r=>[r[0]]),sentenceEpisodes:all.map(()=>["S1E1"])},refs,input);
    return [story.seasons[0].paragraph,story.whereYouLeftOff,story.sentenceRefs!.flat().join()];
  };
  const lines:[number,string][]=[[2,"Walt works."],[7,"Walt lets Jane die."]],end:[number,string][]=[[6,"Jane calls Walt."],[7,"Walt cries."]];
  assert.deepEqual(order(lines,end,["","","","","","","He briefly cries before looking on."]),["Walt works. Jane calls Walt.","Walt lets Jane die. Walt cries.","2,6,7,7"]);
  assert.deepEqual(order(lines,end.slice(0,1)),["Walt works. Jane calls Walt.","Walt lets Jane die.","2,6,7"]);
  const same=["Walt works. Walt lets Jane die.","Jane calls Walt. Walt cries.","2,7,6,7"];
  // Two accounts share no order, and a flashback stays where it was told.
  assert.deepEqual(order(lines,end,[],[6]),same);
  assert.deepEqual(order(lines,end,["","","","","","In a flashback, Jane calls."]),same);
  assert.equal(order(lines,[[6,"She calls Walt."]])[1],"She calls Walt.");
});
test("finding a body counts as a death, and a changed word ending is still support",async()=>{
  for(const text of ["Elena's body is discovered in her studio.","Elena's young son discovers her body in her studio.","Lee finds the corpse."])assert.ok(fatal.test(text),text);
  for(const text of ["Lee finds a key.","The governing body is elected.","Ann discovers a letter about his long body of work."])assert.ok(!fatal.test(text),text);
  const {input,refs}=await storyFixture();
  const a=refs.findIndex(r=>r.episode==="S1E1"&&!r.person),b=refs.findIndex(r=>r.episode==="S1E2"&&!r.person);
  const own=refs.map((r,i)=>i===a?{...r,text:"The police rule the case of Elena a murder."}:i===b?{...r,text:"Jonathan tells Elena's friend about his infidelity."}:r);
  const last=refs.findLastIndex(r=>r.episode==="S1E3"&&!r.person)+1;
  const line="After Elena is murdered, Jonathan admits infidelity.";
  const story={premise:"",seasons:[{season:1,paragraph:line}],whereYouLeftOff:"Mark rests.",cast:[],
    sentenceRefs:[[a+1,b+1],[last]],sentenceEpisodes:[["S1E1","S1E2"],["S1E3"]]};
  const checks=await verifyDraft(input,story,own,async(_,req)=>reviewFixture(req));
  assert.ok(checks[0].supported,checks[0].reason);
});
test("a death rejected after the repair gets one more, and stays out if that fails too",async()=>{
  for(const works of [true,false]){
    const {input,notes,draft}=await storyFixture();
    draft.seasons[0].paragraph=[{text:"Mark works.",refs:[1]},{text:"Petey arrives and dies.",refs:[5]}];
    const at=draft.premise?3:2;
    let fixes=0,reviews=0;
    const story=await writeStory(input,notes,async(stage,req)=>{
      if(stage==="write")return draft;
      if(stage==="fix")return {edits:[{index:at,text:++fixes===1?"Petey arrives and then dies.":"Petey dies.",refs:[5]}]};
      reviews++;
      return {checks:body(req).rows.map((r:{index:number;text:string})=>{
        const bad=/Petey/.test(r.text)&&!(works&&r.text==="Petey dies.");
        return {index:r.index,supported:!bad,reason:bad?"Arrival not stated":"1"};
      })};
    });
    assert.deepEqual([fixes,reviews],[2,3]);
    assert.equal(story.seasons[0].paragraph,works?"Mark works. Petey dies.":"Mark works.");
  }
});
test("mentions of the notes and a wrong article are corrected, but real notes stay",()=>{
  assert.equal(tidy("The notes show that Will is responsible."),"Will is responsible.");
  assert.equal(tidy("Angela mourns, and the notes say the two were close."),"Angela mourns, and the two were close.");
  assert.equal(tidy("The notes reveal a secret.","Mark finds the notes in a drawer."),"The notes reveal a secret.");
  assert.equal(tidy("Walt is a Albuquerque teacher."),"Walt is an Albuquerque teacher.");
  for(const text of ["Team A arrives.","He is a one-time winner.","She joins a European tour.","Lee takes Vitamin A only."])assert.equal(tidy(text),text);
});
test("a misplaced line is moved before the checker reads the draft",async()=>{
  const {input,notes,draft}=await storyFixture();
  draft.seasons[0].paragraph=[{text:"Mark returns to the office.",refs:[9]},{text:"Mark works.",refs:[1]},{text:"Mark waits.",refs:[5]}];
  const seen:string[][]=[];
  await writeStory(input,notes,async(stage,req)=>{
    if(stage==="write")return draft;
    seen.push(body(req).rows.map((r:{text:string})=>r.text));
    return reviewFixture(req);
  });
  assert.deepEqual(seen[0].slice(1,4),["Mark works.","Mark waits.","Mark returns to the office."]);
});
test("a long show keeps its deaths and turning points, and more than one note per episode",()=>{
  const show=Array.from({length:37},(_,e)=>Array.from({length:9},(_,i)=>e*9+i+1));
  const picked=showSelection(show,id=>id===200||id===201?"Robb is killed.":id===205?"She reveals a secret.":"They talk.");
  assert.ok(picked.includes(1)&&picked.includes(200)&&picked.includes(201)&&picked.includes(205));
  assert.deepEqual(picked,[...new Set(picked)].sort((a,b)=>a-b));
  for(const ids of show.slice(0,-2))assert.equal(ids.filter(id=>picked.includes(id)).length,6);
  assert.deepEqual(showSelection(show.slice(0,20),()=>""),show.slice(0,20).flat());
  assert.deepEqual(picked.slice(-9),show[36]);
  assert.ok(showSelection(Array.from({length:177},(_,e)=>[e*2+1,e*2+2]),()=>"").length<=240);
});
test("a repair is offered the notes that match the rejected line",()=>{
  const notes=["","Thanos watches a sunrise.","Stark steals the Stones and disintegrates Thanos.","A quiet lunch."];
  assert.deepEqual(alike([1,2,3],"Stark disintegrates Thanos with the Stones.",n=>notes[n],4),[2]);
});
test("a death the notes missed is added from the main account, and a repeated extract is kept once",async()=>{
  const {input,notes}=await storyFixture(true);
  const source=input.sources[0],text=(i:number,word:string)=>{source.passages[i].text=word;};
  source.passages.forEach((_,i)=>text(i,"Mark waits in room "+i+"."));
  source.passages=source.passages.filter(p=>p.provider===source.passages[0].provider);
  while(source.passages.length<12)source.passages.push({...source.passages[0],id:"S1E1."+(900+source.passages.length),text:"Mark reads.",neighbours:[]});
  source.passages.at(-2)!.text="Petey dies.";
  const long=extractNotes(input,0,notes[0]).notes.map(n=>n.text);
  assert.deepEqual(long,["Mark waits in room 0.","Petey dies."]);
  source.passages=source.passages.slice(0,3);
  assert.deepEqual(extractNotes(input,0,notes[0]).notes.map(n=>n.text),source.passages.map(p=>p.text));
});
test("a rejection that gives only a note number is asked again, and stays out without a clear yes",async()=>{
  for(const second of ["yes","no","number"]){
    const {input,story,refs}=await storyFixture();
    const asked:number[][]=[];
    const checks=await verifyDraft(input,story,refs,async(_,req)=>{
      const {rows}=body(req);
      asked.push(rows.map((r:{index:number})=>r.index));
      if(asked.length===1)return {checks:rows.map(({index}:{index:number})=>({index,supported:index!==2,reason:index===2?"5":"1"}))};
      return {checks:[{index:2,supported:second==="yes",reason:second==="no"?"Wrong actor":"5"}]};
    });
    assert.deepEqual(asked,[story.sentenceRefs!.map((_,i)=>i+1),[2]]);
    assert.equal(checks[1].supported,second==="yes");
    assert.ok(checks.filter((_,i)=>i!==1).every(c=>c.supported));
  }
});
test("a draft with an empty season gets one new draft, and a second one is refused",async()=>{
  for(const works of [true,false]){
    const {input,draft,notes}=await storyFixture();
    const empty={...draft,seasons:[{season:1,paragraph:[]}]};
    let writes=0;
    const result=writeStory(input,notes,async(stage,req)=>{
      if(stage!=="write")return reviewFixture(req);
      writes++;
      const {seasonNotes,lastDraft}=body(req);
      assert.deepEqual(seasonNotes,[{season:1,from:1,to:12}]);
      assert.equal(writes===2,/seasons 1/.test(lastDraft??""));
      return writes===2&&works?draft:empty;
    });
    if(works)await result;else await assert.rejects(result,/Unsafe or missing prose/);
    assert.equal(writes,2);
  }
});
test("a short recap keeps the line that introduces its main character",async()=>{
  const {input,refs}=await storyFixture();
  const lines=["Lee is questioned about a crime by the local police.",
    "Mark is sentenced to ten years in prison for a drug charge and is then offered a completely clean record if he moves to another prison and befriends Lee there.",
    "Mark earns the respect of Lee after a killing in the yard, where two rival groups fight over a radio, a chair and an old debt from the summer that nobody there can quite remember or explain.",
    "Mark hears that a guard has killed a prisoner in the next block and that everybody there has agreed to keep quiet about it until the inspectors leave in spring.",
    "Mark is terrified and gets Lee to admit that he murdered someone.","Mark leaves."];
  const id=refs.findIndex(r=>r.episode==="S1E3"&&!r.person)+1;
  const story={premise:lines[0],seasons:[{season:1,paragraph:lines.slice(1,-1).join(" ")}],whereYouLeftOff:lines.at(-1)!,cast:[],
    sentenceRefs:lines.map(()=>[id]),sentenceEpisodes:lines.map(()=>["S1E3"])};
  const checks:Decision[]=lines.map((text,i)=>({index:i+1,text,refs:[id],reason:"",supported:true,round:"check"}));
  const text=finishStory({...input,stop:{...input.stop,length:"short"}},story,checks,refs).seasons[0].paragraph;
  assert.ok(checks.some(c=>c.dropped==="Length trim"));
  assert.match(text,/offered a completely clean record/);
  assert.match(text,/admit that he murdered someone/);
});
