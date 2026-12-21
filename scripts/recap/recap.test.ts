import { strict as assert } from "node:assert";
import { test } from "node:test";
import { existsSync, readFileSync, mkdtempSync, unlinkSync, rmdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fixtures } from "./fixtures";
import type { Probe } from "./probes";
import { fileURLToPath } from "node:url";
import { check, coveragePlan, defaultChecker, cost, generate, render, review, seasonOf, model, sonnet, type Ask, type Verdict } from "./engine";
import { loadShow, names, prepare, tag, type Input } from "./sources";
import { completeStory, evaluate, evaluatePlot, fresh, storyPoints, verifyStory } from "./pipeline";
import { annotate, identify, introduce, inventory } from "./characters";
import { BudgetStop, Ledger, maximum } from "./budget";
import { suite } from "./suite";
import { presentStory, renderStory } from "../../src/lib/recap-service";
import { fingerprint,cacheKey,choiceFromKey } from "../../src/lib/recap-key";
import { aliases,bindRoles,roster } from "./roles";
import { aligned,asDraft,planRepair,applyEdits,type Decision, assemble, guard, references, verifyDraft, introductions, writeStory, type Story } from "./story";
import { provider, storyRequest, type Request } from "./messages";
import { createNotes, validateNotes } from "./notes";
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

test("the default live checker rejects all seven planted errors and accepts their true controls", {
  skip: !existsSync(probePath(0)) && "Run scripts/recap/probes.ts first to populate the ignored live records.",
}, () => {
  for (const [i, fixture] of fixtures.entries()) {
    const probe = JSON.parse(readFileSync(probePath(i), "utf8")) as Probe;
    assert.deepEqual(probe.fixture, fixture);
    const trial = probe.results[defaultChecker]!;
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
async function storyFixture(){
  const audit=await loadShow(root,"Severance");
  for(const source of Object.values(audit.episodes[3].sources)) source.text="Zorvia enters the Observatory.";
  const input=prepare(audit,{show:"Severance",season:1,episode:3,length:"standard"});
  input.stop.length="short";
  const notes=input.sources.map(s=>({episode:s.episode,notes:["Mark works.","Mark waits.","Mark returns.","Mark leaves."].map(text=>({text,ids:[s.passages[0].id]})),cast:[]}));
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
function reviewFixture(request:Request,supported=true){
  const {items}=JSON.parse(request.messages[0].content[1].text.split("\n").at(-1)!);
  return {checks:items.map((item:{index:number;ids:string[]})=>({...item,actions:[{action:"works",sourceActor:"Mark",claimActor:"Mark",sourceTarget:"",claimTarget:"",matched:true}],people:[{name:"Mark",role:""}],supported,reason:supported?"":"Wrong person"}))};
}

test("each note call sees just its episode, with no earlier or future passages",async()=>{
  const {input,notes}=await storyFixture();
  const result=await createNotes(input,1,async(stage,body)=>{
    assert.equal(body.model,model);
    assert.doesNotMatch(JSON.stringify(body),/Zorvia|S1E1|S1E3|S1E4/);
    if(stage==="notecheck")return {checks:[0,1,2,3].map(index=>({index,supported:true,ids:["1"]}))};
    assert.equal(stage,"notes");
    assert.equal(body.messages[0].content[0].text,input.sources[1].passages.map((p,i)=>(i+1)+" "+p.provider+": "+p.text).join("\n"));
    return {notes:notes[1].notes.map(n=>({...n,ids:[1]})),cast:[]};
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
    assert.equal(request.model,request===requests[1]?model:sonnet);
    assert.equal(request.thinking.type,request===requests[1]?"disabled":"adaptive");
    assert.equal(request.system[0].cache_control.type,"ephemeral");
    assert.equal(request.fallbacks,"default");
    assert.equal(request.messages[0].content[0].cache_control?.type,"ephemeral");
    assert.deepEqual(request.messages[0].content[0],requests[0].messages[0].content[0]);
    if(request!==requests[1])assert.deepEqual(request.output_config.format,requests[0].output_config.format);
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

test("a spoiler retries once without forwarding the rejected text",async()=>{
  const {input,draft,notes}=await storyFixture();
  const stages:string[]=[];
  const result=await writeStory(input,notes,async(stage,request)=>{
    stages.push(stage);
    assert.doesNotMatch(JSON.stringify(request),/Zorvia|S1E4|Observatory/);
    if(stage==="write") return {...draft,cast:[{name:"Zorvia",role:"a manager"}]};
    return stage==="fix"?draft:reviewFixture(request);
  });
  assert.deepEqual(stages,["write","fix",...Array(4).fill("recheck")]);
  assert.equal(result.premise,draft.premise.text);
});

test("three unsafe drafts fail without a checker call or cacheable result",async()=>{
  const {input,notes,draft}=await storyFixture();
  let n=0;
  await assert.rejects(writeStory(input,notes,async()=>{
    n++;return {...draft,premise:{text:"Zorvia returns.",refs:[1]}};
  }),/Unsafe/);
  assert.equal(n,3);
});

test("a whole-story correction receives the supported context without deleting lines",async()=>{
  const {input,notes,draft}=await storyFixture();
  const stages:string[]=[];
  const result=await writeStory(input,notes,async(stage,request)=>{
    stages.push(stage);
    const context=JSON.parse(request.messages[0].content[1].text.split("\n").at(-1)!);
    assert.doesNotMatch(JSON.stringify(request),/Zorvia|S1E4/);
    if(stage==="write"||stage==="fix"){
      if(stage==="write")assert.equal(context.passages,undefined);
      if(stage==="fix"){
        assert.ok(Object.keys(context.passages).length);
        assert.equal(context.previous,undefined);
        assert.equal(context.targets.length,4);
        return {edits:context.targets};
      }
      return draft;
    }
    const passages=JSON.parse(request.messages[0].content[0].text);
    assert.deepEqual(passages.map((p:{id:string})=>p.id),context.items[0].ids);
    return reviewFixture(request,stage==="recheck");
  });
  assert.deepEqual(stages,["write",...Array(4).fill("check"),...Array(4).fill("escalate"),"fix",...Array(4).fill("recheck")]);
  assert.deepEqual(result.seasons,(await storyFixture()).story.seasons);
});

test("a correction with a later character cannot be published",async()=>{
  const {input,draft,notes}=await storyFixture();
  await assert.rejects(writeStory(input,notes,async stage=>{
    if(stage==="check")return {checks:[{index:0,supported:true,ids:[],reason:""}]};
    return stage==="write" ? draft : {edits:[1,2,3,4].map(index=>({index,text:"Zorvia is here.",refs:[1]}))};
  }),/Unsafe/);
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

test("the 30-second word budget includes both premise and stop box",async()=>{
  const {input,story}=await storyFixture();
  input.stop.length="short";
  for(const count of [59,60,90,91]){
    const body="Word "+Array(count-1-(story.premise+" "+story.whereYouLeftOff).split(" ").length).fill("word").join(" ")+".";
    const short:Story={...story,seasons:[{season:1,paragraph:body}],sentenceEpisodes:[["S1E1"],["S1E2"],["S1E3"]]};
    assert.equal(!guard(input,short),count>=60 && count<=90);
  }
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

test("after a flagged correction the guard can retry once without sharing the flagged text",async()=>{
  const {input,notes,draft}=await storyFixture();
  const calls:string[]=[];
  const edited=await writeStory(input,notes,async(stage,request)=>{
    calls.push(stage);
    assert.doesNotMatch(JSON.stringify(request),/Zorvia/);
    if(stage==="write")return draft;
    const data=JSON.parse(request.messages[0].content[1].text.split("\n").at(-1)!);
    if(stage!=="fix")return reviewFixture(request,stage==="recheck"||data.items[0].text!==draft.premise.text);
    const text=calls.filter(s=>s==="fix").length===1?"Zorvia returns.":"Mark is a Lumon employee.";
    return {edits:[{index:1,text,refs:[1]}]};
  });
  assert.equal(edited.premise,"Mark is a Lumon employee.");
  assert.deepEqual(calls,["write",...Array(4).fill("check"),"escalate","fix","fix",...Array(4).fill("recheck")]);
});

test("a supported multi-episode story needs just a writer and a single pass of isolated checks",async()=>{
  const {draft,notes,input}=await storyFixture();
  input.stop.length="short";
  const calls:string[]=[];
  draft.seasons[0].paragraph[0].text="Mark works with a small team whose members only remember their time at the office when they are inside. Outside the office, they remember nothing of what they spend their days doing. Mark has to find out how to keep his new colleague from leaving and what has happened to his old friend.";
  const story=await writeStory(input,notes,async(stage,request)=>{
    calls.push(stage);
    if(stage==="write")assert.match(request.messages[0].content[0].text,/S1E3/);
    return stage==="check"?reviewFixture(request):draft;
  });
  assert.deepEqual(calls,["write",...Array(6).fill("check")]);
  assert.deepEqual(story.sentenceEpisodes[2],["S1E1","S1E2"]);
});

test("the earliest literal full name is preserved when it follows capitalized titles",async()=>{
  const input=prepare(await loadShow(root,"Breaking Bad"),{show:"Breaking Bad",season:1,episode:1,length:"standard"});
  assert.ok(input.sources[0].passages.some(p=>p.text.includes("DEA Agent Hank Schrader")));
  assert.deepEqual(input.laterNames("Hank Schrader"),[]);
});

test("a rewrite is rechecked and cannot publish a new unsupported ending",async()=>{
  const {input,draft,notes}=await storyFixture();
  const calls:string[]=[];
  await assert.rejects(writeStory(input,notes,async(stage,request)=>{
    calls.push(stage);
    assert.doesNotMatch(JSON.stringify(request),/Zorvia|S1E4/);
    if(stage==="write")return draft;
    if(stage==="fix")return {edits:[{index:4,text:"Mark takes a flight to the other side of the country.",refs:[9]}]};
    const closing=JSON.parse(request.messages[0].content[1].text.split("\n").at(-1)!).closing;
    if(closing)assert.doesNotMatch(request.messages[0].content[0].text,/S1E[12]\./);
    return reviewFixture(request,!closing);
  }),/Wrong person/);
  assert.equal(calls.filter(s=>s==="fix").length,2);
  assert.equal(calls.filter(s=>s==="recheck").length,8);
});

test("a claim supported only in another episode fails even with an affirmative verdict",async()=>{
  const {input,story,refs}=await storyFixture();
  const errors=await verifyDraft(input,story,refs,async(_,req)=>{
    const result=reviewFixture(req);
    result.checks[0].ids=[input.sources[1].passages[0].id];
    return result;
  },false);
  assert.equal(errors.length,4);
  story.sentenceEpisodes[0]=["S1E2"];
  await assert.rejects(verifyDraft(input,story,refs,async()=>assert.fail(),false),/Wrong episode/);
});

test("first mention is checked even in the ending, and a later introduction cannot repair it",async()=>{
  const {story,draft,refs}=await storyFixture();
  assert.deepEqual(introductions(story),[]);
  story.cast.push({name:"Sam",role:"a nurse"});
  story.whereYouLeftOff="Sam arrives. Sam is a nurse.";
  assert.match(introductions(story).join(" "),/Sam/);
  story.whereYouLeftOff="A nurse Sam arrives.";
  assert.deepEqual(introductions(story),[]);
  assert.match(introductions({...story,cast:story.cast.slice(0,1)},["Sam"]).join(" "),/Sam/);
  const marked=assemble({...draft,premise:{text:"Mark, a Lumon employee, walks.",refs:[1]}},refs);
  assert.equal(marked.premise,"Mark, a Lumon employee, walks.");
  assert.ok(guard((await storyFixture()).input,{...marked,premise:"[[role|Mark]] walks."}));
  assert.deepEqual(introductions(marked),[]);
});

test("standard and detailed ranges include the premise and ending",async()=>{
  const {story,input}=await storyFixture();
  for(const [length,min,max] of [["standard",180,260],["detailed",400,550]] as const){
    input.stop.length=length;
    for(const n of [min-1,min,max,max+1]){
      story.seasons[0].paragraph="Word "+"word ".repeat(n-1-(story.premise+" "+story.whereYouLeftOff).split(" ").length).trim()+".";
      story.sentenceEpisodes=[["S1E1"],["S1E2"],["S1E3"]];
      assert.equal(!guard(input,story),n>=min&&n<=max);
    }
  }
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

test("a supported sentence must prove every cited episode, not just one",async()=>{
  const {story,input,refs}=await storyFixture();
  const issues=await verifyDraft(input,story,refs,async(_,req)=>{
    const reply=reviewFixture(req);
    const ids=reply.checks[0].ids;
    if(ids.length>1)reply.checks[0].ids=ids.slice(0,1);
    return reply;
  },false);
  assert.equal(issues.length,1);
  assert.match(issues[0],/Wrong episode/);
});

test("the checker cannot add a cast description absent from the prose",async()=>{
  const {story,input,refs}=await storyFixture();
  story.whereYouLeftOff="Mark and Sam leave at the end of the day.";
  const errors=await verifyDraft(input,story,refs,async(_,req)=>{
    const result=reviewFixture(req);
    result.checks[0].people.push({name:"Sam",role:"the owner"});
    return result;
  },false);
  assert.match(errors.join(" "),/Sam/);
  assert.equal(story.cast.length,1);
});

test("the writer only gets checked notes and the reviewer gets cited text and eligible neighbours only",async()=>{
  const {input,draft,notes}=await storyFixture();
  input.sources[0].passages[0].text="SourceOnly.";
  input.sources[0].passages[1].text="ContextOnly.";
  input.sources[0].passages[3].text="UncitedPassage.";
  notes[0].notes[0].text="CheckedNoteOnly.";
  await writeStory(input,notes,async(stage,request)=>{
    const text=JSON.stringify(request);
    assert.doesNotMatch(text,/UncitedPassage/);
    if(stage==="write"){
      assert.match(text,/CheckedNoteOnly/);
      assert.doesNotMatch(text,/SourceOnly|ContextOnly/);
      return draft;
    }
    assert.doesNotMatch(text,/CheckedNoteOnly/);
    if(text.includes("S1E1")){assert.match(text,/SourceOnly/);assert.match(text,/ContextOnly/);}
    return reviewFixture(request);
  });
});
test("localized fixes preserve every unflagged line and citation",async()=>{
  const {draft,story}=await storyFixture();
  const targets=planRepair(story,["Sentence 2: wrong action"],[60,90,76]).targets.map(t=>t.index);
  assert.deepEqual(targets,[2]);
  const result=applyEdits(draft,targets,[{index:2,text:"Corrected action.",refs:[1]}],false);
  assert.deepEqual(result.premise,draft.premise);
  assert.deepEqual(result.whereYouLeftOff,draft.whereYouLeftOff);
  assert.equal(result.seasons[0].paragraph[0].text,"Corrected action.");
  assert.throws(()=>applyEdits(draft,targets,[{index:1,text:"Unrequested change.",refs:[2]}],false));
});

test("identity alignment blocks reversed actors and targets",()=>{
  assert.equal(aligned([{action:"reveals",claimActor:"Jesse",claimTarget:"Gus",sourceActor:"Walt",sourceTarget:"Jesse",matched:true}]),false);
});
test("length-only changes preserve citations and unselected lines",async()=>{
  const {story}=await storyFixture();
  const plan=planRepair(story,["Length is incorrect"],[80,100,90]);
  assert.ok(plan.lengthOnly);
  const original=asDraft(story);
  const result=applyEdits(original,[2],[{index:2,text:"Mark works at the office.",refs:[99]}],true);
  assert.deepEqual(result.premise,original.premise);
  assert.deepEqual(result.seasons[0].paragraph[0].refs,original.seasons[0].paragraph[0].refs);
  assert.throws(()=>applyEdits(original,[2],[{index:3,text:"Changed.",refs:[1]}],false));
});
test("roles bind before validation and carry the verified passage citation",async()=>{
  const {story,refs}=await storyFixture();
  const role={...refs[4],person:{name:"Mark",role:"employee"}};
  const all=[...refs,role];
  story.premise="Mark, an employee, works at the office.";
  bindRoles(story,roster(all),all);
  assert.equal(story.premise,"Mark, an employee, works at the office.");
  assert.deepEqual(story.sentenceEpisodes[0],["S1E1","S1E2"]);
});
test("role evidence never inserts a label or papers over a missing introduction",async()=>{
  const {story,refs}=await storyFixture();
  const all=[...refs,{...refs[4],person:{name:"Mark",role:"a chef"}}];
  story.premise="Mark gives the owner a letter.";
  bindRoles(story,roster(all),all);
  assert.equal(story.premise,"Mark gives the owner a letter.");
  assert.deepEqual(story.sentenceEpisodes[0],["S1E1"]);
  assert.match(introductions(story,["Mark"]).join(" "),/Mark/);
});
test("only a nickname explicitly stated in eligible passages resolves an alias",async()=>{
  const {input}=await storyFixture();
  input.sources[0].passages[0].text='Walter "Walt" White arrives.';
  const names=aliases(input);
  assert.equal(names.get("Walt"),"Walter");
  assert.equal(names.get("Walt White"),"Walter White");
  assert.equal(names.has("Zorvia"),false);
});
test("only unsupported lines go to Sonnet, and only on an otherwise valid story",async()=>{
  const {input,story,refs}=await storyFixture();
  const decisions:Decision[]=[];
  const errors=await verifyDraft(input,story,refs,async(stage,req)=>{
    const data=JSON.parse(req.messages[0].content[1].text.split("\n").at(-1)!);
    if(stage==="escalate"){
      assert.ok(data.closing);
      assert.equal(req.model,sonnet);
      assert.doesNotMatch(JSON.stringify(req),/Zorvia|S1E4|Mark's decision/);
    }
    return reviewFixture(req,stage==="escalate"||!data.closing);
  },false,{escalate:true,decisions});
  assert.deepEqual(errors,[]);
  assert.deepEqual(decisions.filter(d=>d.escalated).map(d=>[d.index,d.overturned]),[[3,true]]);
  story.seasons[0].paragraph="Mark waits. Mark returns.";
  await verifyDraft(input,story,refs,async(stage,req)=>{
    assert.equal(stage,"check");
    return reviewFixture(req,false);
  },false,{escalate:true});
});
test("length repair only changes selected lines and rechecks every sentence and original meaning",async()=>{
  const {input,notes,draft}=await storyFixture();
  draft.seasons[0].paragraph[0].text="Mark waits. ";
  let checks=0,originals=0;
  await writeStory(input,notes,async(stage,req)=>{
    const data=JSON.parse(req.messages[0].content[1].text.split("\n").at(-1)!);
    if(stage==="write")return draft;
    if(stage==="fix"){
      assert.equal(data.lengthOnly,true);
      assert.equal(data.min,60);
      assert.equal(data.max,90);
      assert.ok(data.current<60);
      return {edits:data.targets.map((t:{index:number;text:string})=>({...t,
        text:t.index===2?"Mark waits in the office for a long time and tries to find out why the man who ran his department has left and has not returned to work in all the time they have spent apart.":t.text,
        refs:[999]}))};
    }
    if(stage==="recheck"){checks++;if(data.original)originals++;}
    return reviewFixture(req);
  });
  assert.equal(checks,4);
  assert.equal(originals,4);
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
test("a localized repair sees only the rejected sentence and its evidence, then rechecks all lines",async()=>{
  const {input,draft,notes}=await storyFixture();
  let reviewed=0;
  const story=await writeStory(input,notes,async(stage,req)=>{
    if(stage==="write")return draft;
    const data=JSON.parse(req.messages[0].content[1].text.split("\n").at(-1)!);
    if(stage==="fix"){
      assert.equal(data.targets.length,1);
      assert.equal(data.targets[0].index,4);
      assert.equal(data.targets[0].text,draft.whereYouLeftOff[0].text);
      assert.ok(data.targets[0].reasons[0].includes("Wrong person"));
      assert.ok(Object.keys(data.passages).every(id=>id.startsWith("S1E3.")));
      assert.doesNotMatch(JSON.stringify(req),/Mark's decision|Mark returns to the office|S1E4|Zorvia/);
      return {edits:[{index:4,text:"Mark leaves the office and goes back to his home.",refs:[9]}]};
    }
    if(stage==="recheck")reviewed++;
    return reviewFixture(req,stage==="recheck"||!data.closing);
  });
  assert.equal(reviewed,4);
  assert.equal(story.premise,draft.premise.text);
  assert.equal(story.seasons[0].paragraph,draft.seasons[0].paragraph.map(l=>l.text).join(" "));
});
