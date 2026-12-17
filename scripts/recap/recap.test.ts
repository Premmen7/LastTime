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
import { annotate, explicitJobs, identify, introduce, inventory } from "./characters";
import { BudgetStop, Ledger, maximum } from "./budget";
import { suite } from "./suite";
import { compactDocument, presentSaved, recapDocument, storyContent } from "../../src/lib/recap-service";
import { recapVersion } from "../../src/lib/recap-version";
import { shortSelection, keepsTurns, pivotalDeaths, groundPoint, publishStory, relationships, rescueShort, selectBeats } from "./story";
import { storyRequest } from "./engine";
import { isRole } from "./characters";

const root = fileURLToPath(new URL("../../", import.meta.url));
const verdict = (id: number, evidence: string[]): Verdict => ({
  id, complete: true, likelySpoiler: false, claims: [{ claim: "test", supported: true, evidence, reason: "Fixture" }],
});

test("the Haiku cache prefix is stable and costs include reads and writes",()=>{
  const passages=[{id:"S1E1.1",text:"Mark works."}];
  const draft=storyRequest("generate","draft",{passages,through:"S1E1"},"standard");
  const roles=storyRequest("cast","verify",{passages,roles:[]},"standard");
  assert.deepEqual(draft.messages[0].content[0],roles.messages[0].content[0]);
  assert.deepEqual(draft.output_config,roles.output_config);
  assert.equal(roles.messages[0].content[0].cache_control?.type,"ephemeral");
  const usage={input_tokens:1000,output_tokens:500,cache_creation_input_tokens:2000,cache_read_input_tokens:1000};
  assert.equal(cost(usage,sonnet),0.0121);
  assert.equal(cost(usage,model),0.00061);
});

test("new stories exclude future evidence and run at most one combined repair",async()=>{
  for (const length of ["short","standard","detailed"] as const) {
    const data = await loadShow(root,"Severance");
    data.episodes[2].sources.wikipedia.text="Zorvia enters the forbidden room.";
    const input=prepare(data,{show:"Severance",season:1,episode:2,length});
    const run=fresh(input);
    const calls:string[]=[];
    const ask:Ask=async(stage,system,payload)=>{
      calls.push(stage);
      assert.doesNotMatch(JSON.stringify([system,payload]),/Zorvia|forbidden room|S1E3/);
      if(stage==="generate") return {premise:"Mark works at Lumon.",alternative:"",points:[
        {episode:"S1E1.1",text:"Mark arrives."},{episode:"S1E2",text:"Mark waits."},
        {episode:"S1E2",text:"Mark leaves."},{episode:"S1E3",text:"Zorvia comes."},
        {episode:"S1E2",text:"Zorvia waits."}],
        cast:[{name:"Mark",episode:"S1E1",aliases:["Mark Scout"],description:"a Lumon employee"}]};
      if(stage==="cast") return {roles:[{id:0,ref:"S1E1.1"}]};
      const {points}=payload as {points:{id:number;episode:string}[]};
      return {verdicts:points.map(p=>({id:p.id,claims:["Mark acts|"+p.episode+".1"],issue:"supported"})),
        coherent:false,safe:true,ending:true};
    };
    await publishStory(input,run,sonnet,()=>ask,()=>{});
    assert.equal(run.results[sonnet]?.recap,undefined);
    assert.deepEqual(calls,length==="short" ? ["generate","check"] :
      ["generate","check","cast","generate","check","cast"]);
  }
});

test("short publishes only checked story and roles in two calls, with the partnership before Tuco",async()=>{
  const q={slug:"breaking-bad",season:2,episode:2,length:"short" as const};
  const input=prepare(await loadShow(root,q.slug),{...q,show:q.slug});
  const run=fresh(input);
  const calls:string[]=[];
  const ask:Ask=async(stage,_system,payload)=>{
    calls.push(stage);
    if(stage==="generate") return {premise:"Walt starts cooking.",alternative:"",points:[
      {episode:"S1E1",text:"Walt proposes a partnership."},
      {episode:"S2E2",text:"Tuco attacks Jesse."},
      {episode:"S2E2",text:"Jesse shoots Tuco."},
      {episode:"S2E2",text:"An unverified detail."},
      {episode:"S2E2",text:"Walt and Jesse run into the desert."}],
      cast:[{name:"Tuco",episode:"S2E2",aliases:[],description:"a school teacher"}]};
    const {points}=payload as {points:{id:number;episode:string;text:string}[]};
    return {verdicts:points.map(p=>({id:p.id,claims:["test|"+p.episode+".1"],
      issue:/unverified|school teacher/.test(p.text) ? "unsupported" : "supported"})),
      coherent:true,safe:true,ending:true,turnsComplete:true};
  };
  await publishStory(input,run,sonnet,()=>ask,()=>{});
  const {recap}=recapDocument(q,input,run);
  assert.deepEqual(calls,["generate","check"]);
  assert.doesNotMatch(recap.premise!.text,/cook/);
  assert.match(recap.lines[0].text,/teams up with Jesse Pinkman/);
  assert.equal(recap.lines[0].introductions[0].description,"Walt's former student");
  assert.doesNotMatch(JSON.stringify(recap),/unverified|school teacher/);
});

test("the marriage and photo reveal are anchored only with available evidence",async()=>{
  const show=await loadShow(root,"Severance");
  for (const episode of [8,9]) {
    const input=prepare(show,{show:"Severance",season:1,episode,length:"standard"});
    const beats=selectBeats(input,[],[]);
    if(episode===8) assert.deepEqual(beats,[]);
    else {
      assert.match(beats[0].text,/wife Gemma/);
      assert.match(beats[1].text,/Ms. Casey to be Gemma/);
      assert.equal(beats[1].episode,"S1E9");
    }
  }
});

test("a short cited passage preserves the observer and the subject of an action before checking",async()=>{
  const input=prepare(await loadShow(root,"Breaking Bad"),{show:"Breaking Bad",season:2,episode:2,length:"standard"});
  const end=groundPoint(input,{episode:"S2E2.10",text:"Walt and Jesse flee as Hank watches."});
  assert.match(end.text,/^Seeing Hank from a distance, Walt and Jesse/);
  const order=groundPoint(input,{episode:"S2E1.10",text:"Tuco orders Walt into the car after finding Jesse held at gunpoint."});
  assert.equal(order.text,"Tuco orders Walt to get in the car and they drive away.");
  assert.equal(order.episode,"S2E1");
  const outside={episode:"S2E3.1",text:"Walt and Jesse leave while Hank watches."};
  assert.equal(groundPoint(input,outside),outside);
});

test("one missing season boundary gets only one local audit with the whole retained story",async()=>{
  const q={slug:"breaking-bad",season:2,episode:2,length:"standard" as const};
  const input=prepare(await loadShow(root,q.slug),{...q,show:q.slug});
  for(const accept of [true,false]){
    const run=fresh(input);
    const calls:string[]=[];
    const ask:Ask=async(stage,_system,payload)=>{
      calls.push(stage);
      if(stage==="generate") return {premise:"Walt starts cooking.",alternative:"",points:[
        {episode:"S2E1",text:"Walt and Jesse fear Tuco."},
        {episode:"S2E2",text:"Jesse shoots Tuco."},
        {episode:"S2E2",text:"Walt and Jesse run into the desert."}],cast:[]};
      if(stage==="cast") return {roles:[]};
      const {points,passages,finalStory}=payload as {points:{id:number;episode:string}[];passages:{id:string}[];finalStory?:unknown[]};
      if(finalStory) {
        assert.equal(finalStory.length,6);
        assert.equal(points.length,1);
        assert.equal(points[0].episode,"S1E7");
        assert.ok(passages.every(p=>p.id.startsWith("S1E7.")));
      }
      return {verdicts:points.map(p=>({id:p.id,claims:["test|"+p.episode+".1"],issue:"supported"})),
        coherent:!finalStory || accept,safe:true,ending:true};
    };
    await publishStory(input,run,sonnet,()=>ask,()=>{});
    assert.deepEqual(calls,["generate","check","cast","check"]);
    assert.equal(!!run.results[sonnet]!.recap,accept);
    if(accept) assert.ok(recapDocument(q,input,run).recap.lines.some(row=>row.tag==="S1E7"));
  }
});

test("a rejected ending gets a checked replacement after the last supported event",async()=>{
  const q={slug:"breaking-bad",season:2,episode:2,length:"standard" as const};
  const input=prepare(await loadShow(root,q.slug),{...q,show:q.slug});
  const run=fresh(input);
  const calls:string[]=[];
  const ask:Ask=async(stage,_system,payload)=>{
    calls.push(stage);
    if(stage==="generate") return {premise:"",alternative:"",points:[
      {episode:"S1E7",text:"Walt and Jesse steal methylamine."},
      {episode:"S2E1",text:"Walt and Jesse fear Tuco."},
      {episode:"S2E2",text:"Jesse shoots Tuco."},
      {episode:"S2E2",text:"Unverified ending."}],cast:[]};
    if(stage==="cast") return {roles:[]};
    const {points,finalStory}=payload as {points:{id:number;episode:string;text:string}[];finalStory?:unknown[]};
    if (finalStory) assert.doesNotMatch(JSON.stringify(finalStory),/Unverified/);
    return {verdicts:points.map(p=>({id:p.id,claims:["test|"+p.episode+".1"],
      issue:p.text.includes("Unverified")?"unsupported":"supported"})),
      coherent:true,safe:true,ending:!!finalStory};
  };
  await publishStory(input,run,sonnet,()=>ask,()=>{});
  const {recap}=recapDocument(q,input,run);
  assert.deepEqual(calls,["generate","check","cast","check"]);
  assert.equal(recap.lines.at(-2)!.text,"Jesse shoots Tuco.");
  assert.equal(recap.lines.at(-1)!.text,input.sources.at(-1)!.passages.at(-1)!.text);
});

test("a late short can reuse a matching Standard without a sentence per old season",async()=>{
  const q={slug:"breaking-bad",season:4,episode:10,length:"short" as const};
  const input=prepare(await loadShow(root,q.slug),{...q,show:q.slug});
  const points=["S1E1","S1E1","S4E9","S4E10"].map((episode,i)=>({episode,text:["Walt teaches.","Walt and Jesse team up.","Jesse fights Walt.","Jesse helps Mike escape."][i]}));
  const standard={...q,length:"standard" as const,version:recapVersion,verified:{points,compact:points,characters:[]}};
  const compact=compactDocument(q,input,standard);
  assert.equal(compact?.recap.lines.at(-1)?.tag,"S4E10");
  assert.equal(compact?.usd,0);
  assert.equal(compactDocument(q,input,{...standard,episode:11}),undefined);
  assert.equal(compactDocument(q,input,{...standard,version:"old"}),undefined);
  assert.equal(compactDocument(q,input,{...standard,verified:{points:[...points,{episode:"S4E11",text:"Future."}],characters:[]}}),undefined);
});

test("a missing late short ending can be checked without a second draft",async()=>{
  const q={slug:"breaking-bad",season:4,episode:10,length:"short" as const};
  const input=prepare(await loadShow(root,q.slug),{...q,show:q.slug});
  const run=fresh(input);
  const calls:string[]=[];
  await rescueShort(input,run,sonnet,()=>async(stage,_,payload)=>{
    calls.push(stage);
    assert.doesNotMatch(JSON.stringify(payload),/S4E11|S5E1/);
    const {points}=payload as {points:{episode:string;id:number}[]};
    return {verdicts:points.map(p=>({id:p.id,claims:["test|"+p.episode+".1"],issue:"supported"})),
      coherent:true,safe:true,ending:true,turnsComplete:true};
  },()=>{});
  assert.deepEqual(calls,["check"]);
  assert.equal(recapDocument(q,input,run).recap.lines.at(-1)?.tag,"S4E10");
});

test("first mention roles preserve offsets and flashbacks use sentence case",async()=>{
  const input=prepare(await loadShow(root,"Breaking Bad"),{show:"Breaking Bad",season:4,episode:10,length:"standard"});
  const points=[{episode:"S4E10",text:"Hank, Jane, No-Doze, Hector and Max."}];
  const {cast,bridge}=relationships(input,points);
  assert.match(bridge[0].text,/Jesse and Jane/);
  const line=storyContent(input,{hasPremise:false,points},{characters:cast,missing:[],reviews:[]},true).lines[0];
  assert.equal(line.introductions.length,5);
  for(const p of line.introductions){
    assert.equal(line.text.slice(p.offset,p.offset+p.name.length),p.name);
    assert.ok(line.text.includes(p.description));
  }
  assert.match(groundPoint(input,{episode:"S4E8.8",text:"At Don Eladio's instruction, Hector shoots Max."}).text,/In a flashback, at Don/);
});

test("explicit occupations fill gaps only after the supporting passage",async()=>{
  const audit=await loadShow(root,"Breaking Bad");
  const points=[{episode:"S2E8",text:"Saul helps Walt."}];
  for(const episode of [7,8]){
    const input=prepare(audit,{show:"Breaking Bad",season:2,episode,length:"standard"});
    const jobs=explicitJobs(input,points,[]);
    assert.deepEqual(jobs.map(c=>c.description),episode===7?[]:["a lawyer"]);
    assert.deepEqual(explicitJobs(input,points,jobs),[]);
  }
});

test("short first mentions restore Mike from in-range evidence and connect the leads to the stop",async()=>{
  const q={slug:"breaking-bad",season:5,episode:8,length:"short" as const};
  const data=await loadShow(root,q.slug);
  const input=prepare(data,{...q,show:q.slug});
  const points=[
    {episode:"S1E1",text:"Walter White teaches chemistry."},
    {episode:"S1E1",text:"Walt and Jesse team up."},
    {episode:"S5E7",text:"Walt meets Mike."},
    {episode:"S5E8",text:"Skyler returns."},
    {episode:"S5E8",text:"Walt talks about Mike."}];
  const compact=[points[0],points[1],{episode:"S4E13",text:"An explosion kills Gus."},
    {...points[2],text:"Later, Walt meets Mike."},points[4]];
  const characters=[{name:"Mike",aliases:[],first:"S2E13",description:"Walt's former associate",episode:"S5E7"}];
  const result=compactDocument(q,input,{...q,length:"standard",version:recapVersion,verified:{points,compact,characters}});
  assert.equal(compactDocument(q,input,{...q,length:"standard",version:recapVersion,
    verified:{points,compact:compact.filter(p=>p.episode!=="S4E13"),characters}}),undefined);
  assert.match(result!.recap.lines[2].text,/Later, Walt meets Mike \(Walt's former associate\)/);
  assert.equal(result!.recap.lines.flatMap(l=>l.introductions).filter(c=>c.name==="Mike").length,1);
  const earlier=prepare(data,{...q,season:2,episode:12,show:q.slug});
  assert.equal(explicitJobs(earlier,points,[]).some(c=>c.name==="Mike"),false);
});

test("possessive introductions keep the verified role and avoid repeating the subject",async()=>{
  const input=prepare(await loadShow(root,"Breaking Bad"),{show:"Breaking Bad",season:4,episode:10,length:"standard"});
  const victor=identify(input,{name:"Victor",aliases:[],episode:"S4E1",description:"Gus's henchman"})!;
  const points=[{episode:"S4E1",text:"Gus slits Victor's throat."}];
  const line=storyContent(input,{hasPremise:false,points},{characters:[victor],missing:[],reviews:[]},true).lines[0];
  assert.equal(line.text,"Gus slits his henchman Victor's throat.");
  assert.equal(line.introductions[0].description,"Gus's henchman");
  assert.equal(line.text.slice(line.introductions[0].offset).startsWith("Victor"),true);
});

test("explicit first mentions include named occupations, appositives and relationships",async()=>{
  const input=prepare(await loadShow(root,"Breaking Bad"),{show:"Breaking Bad",season:4,episode:10,length:"detailed"});
  const people=explicitJobs(input,[{episode:"S4E10",text:"Emilio, Gretchen, Elliott, and Jane."}],[]);
  assert.deepEqual(people.map(p=>p.description),["a cook/dealer","Walt's former colleague","Walt's former fiancée","Jesse's romantic partner"]);
});

test("a saved boundary sentence still needs a new passage and flow verdict",async()=>{
  const q={slug:"breaking-bad",season:2,episode:2,length:"standard" as const};
  const input=prepare(await loadShow(root,q.slug),{...q,show:q.slug});
  const run=fresh(input);
  const prior={episode:"S1E7",text:"Walt and Jesse steal methylamine."};
  let checked=false;
  const ask:Ask=async(stage,_system,payload)=>{
    if(stage==="generate") return {premise:"",alternative:"",points:[
      {episode:"S2E1",text:"Walt and Jesse fear Tuco."},
      {episode:"S2E2",text:"Jesse shoots Tuco."},
      {episode:"S2E2",text:"Walt and Jesse run into the desert."}],cast:[]};
    if(stage==="cast") return {roles:[]};
    const {points,finalStory}=payload as {points:{id:number;episode:string;text:string}[];finalStory?:unknown[]};
    if(finalStory) {
      assert.equal(points[0].text,prior.text);
      checked=true;
    }
    return {verdicts:points.map(p=>({id:p.id,claims:["test|"+p.episode+".1"],issue:"supported"})),
      coherent:true,safe:!finalStory,ending:true};
  };
  await publishStory(input,run,sonnet,()=>ask,()=>{},async episode=>episode===prior.episode?prior:undefined);
  assert.ok(checked);
  assert.equal(run.results[sonnet]?.recap,undefined);
});

test("saved and fresh introductions keep only the role and compact bridges omit secondary actions",()=>{
  const points=["Walt teaches.","Walt joins Jesse.","Later, Walt confronts Jesse, and the two fight.","Jesse visits Gale."].map(text=>({text,episode:"S1E1"}));
  const characters=[{name:"Gale",aliases:[],episode:"S1E1",first:"S1E1",description:"lab assistant replaced Walt's team"}];
  const short=presentSaved({points,characters},true);
  assert.equal(short.lines[1].text,"Later, Walt confronts Jesse.");
  const withDeath=points.map((p,i)=>i===2 ? {...p,text:"Later, Walt confronts Jesse, and he kills Gus."} : p);
  assert.equal(presentSaved({points:withDeath,characters},true).lines[1].text,withDeath[2].text);
  assert.equal(short.lines[2].text,"Jesse visits Gale (lab assistant).");
  assert.equal(presentSaved({points,characters}).lines[1].text,points[2].text);
});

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
        assert.equal(source.provider, ep.sources.wikipedia.words >= 80 ? "wikipedia" : "fandom");
        assert.ok(source.passages.every(p => ep.sources[source.provider].text.includes(p.text)));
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
  first.sources.wikipedia.words = 79;
  first.sources.fandom.text = "Vi returns. Zorvia appears. She visits Port Zenda. They celebrate Lantern Day. " +
    "In season 2, a surprise awaits. This is later revealed to be false.\nBehind the scenes\nSecrets leak.";
  second.sources.wikipedia.text = "Zorvia arrives at Port Zenda on Lantern Day.";
  const input = prepare(audit, { show: "Arcane", season: 1, episode: 1, length: "short" });
  assert.deepEqual(input.sources[0].passages, [{ id: "S1E1.1", text: "Vi returns." }]);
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
  const {recap} = recapDocument(choice,input,run);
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
  const {recap} = recapDocument(choice,input,run);
  assert.equal(recap.premise?.text,"Mark works at Lumon.");
  assert.deepEqual(recap.premise?.introductions,[{name:"Mark",description:"a Lumon employee",offset:0,first:"S1E1"}]);
  assert.deepEqual(recap.lines.flatMap(l=>l.introductions),[]);
  assert.deepEqual(recap.lines.map(l=>l.text),["Mark arrives.","Mark wakes.","Mark walks."]);
  assert.deepEqual(recap.credits.map(c=>c.episode),["S1E1","S1E2"]);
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

test("cast list includes introduced Jane and only one-line, nonempty roles at the stop",async()=>{
  const audit=await loadShow(root,"Breaking Bad");
  const points=[{episode:"S4E10",text:"Jane and Mike."}];
  for(const [season,episode,expected] of [[2,13,"a private investigator"],[4,10,"Gus's associate"]] as const){
    const input=prepare(audit,{show:"Breaking Bad",season,episode,length:"standard"});
    const characters=relationships(input,points).cast;
    const {others}=presentSaved({points,characters});
    assert.equal(others.find(c=>c.name==="Mike")?.description,expected);
    assert.match(others.find(c=>c.name==="Jane")!.description,/Jesse/);
    for(const person of others) assert.match(person.description,/^[^\r\n]*\S[^\r\n]*$/);
  }
});

test("a verified edit must retain the pivotal death between Gale and Hank, only after the explosion",async()=>{
  const audit=await loadShow(root,"Breaking Bad");
  const earlier=prepare(audit,{show:"Breaking Bad",season:4,episode:10,length:"short"});
  assert.deepEqual(pivotalDeaths(earlier),[]);
  const input=prepare(audit,{show:"Breaking Bad",season:5,episode:8,length:"short"});
  const plot=[{episode:"S3E13",text:"Jesse shoots Gale."},{episode:"S5E8",text:"Hank realizes Walt is Heisenberg."}];
  assert.ok(!keepsTurns(input,plot));
  assert.ok(!keepsTurns(input,[{episode:"S4E13",text:"Walt attempts to kill Gus."}]));
  const selected=shortSelection(input,{episode:"S1E1",text:"Walt teaches."},[
    {episode:"S1E1",text:"Walt and Jesse cook meth."},...plot]);
  assert.deepEqual(selected.map(p=>p.episode),["S1E1","S3E13","S4E13","S5E8"]);
  assert.match(selected[2].text,/kills Gus/);
  assert.ok(keepsTurns(input,[plot[0],{episode:"S4E13",text:"The explosion kills Gus."},plot[1]]));
});

test("combined review can veto the short edit without discarding a supported Standard",async()=>{
  const q={slug:"breaking-bad",season:2,episode:2,length:"standard" as const};
  const input=prepare(await loadShow(root,q.slug),{...q,show:q.slug});
  for(const turnsComplete of [false,true]) {
    const run=fresh(input);
    const ask:Ask=async(stage,system,payload)=>{
      assert.doesNotMatch(JSON.stringify(payload),/S2E3|S4E13/);
      if(stage==="generate") return {premise:"",alternative:"",compact:[
        {episode:"S1E1",text:"Walt and Jesse team up."},
        {episode:"S2E1",text:"Walt and Jesse fear Tuco."},
        {episode:"S2E2",text:"Walt and Jesse run into the desert."}],points:[
        {episode:"S1E7",text:"Walt and Jesse steal methylamine."},
        {episode:"S2E1",text:"Walt and Jesse fear Tuco."},
        {episode:"S2E2",text:"Walt and Jesse run into the desert."}],cast:[]};
      if(stage==="cast") return {roles:[]};
      assert.match(system,/deaths, betrayals and identity reveals/);
      const {points}=payload as {points:{id:number;episode:string}[]};
      return {verdicts:points.map(p=>({id:p.id,claims:["test|"+p.episode+".1"],issue:"supported"})),
        coherent:true,safe:true,ending:true,turnsComplete};
    };
    await publishStory(input,run,sonnet,()=>ask,()=>{});
    const saved=recapDocument(q,input,run);
    const short=compactDocument({...q,length:"short"},{...input,stop:{...input.stop,length:"short"}},saved);
    assert.equal(!!short,turnsComplete);
    if(short) assert.equal(short.usd,0);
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
