import { strict as assert } from "node:assert";
import { test } from "node:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fixtures } from "./fixtures";
import type { Probe } from "./probes";
import { fileURLToPath } from "node:url";
import { check, coveragePlan, defaultChecker, cost, generate, render, review, seasonOf, model, sonnet, type Ask, type Verdict } from "./engine";
import { loadShow, names, prepare, tag, type Input } from "./sources";
import { evaluate, evaluatePlot, fresh } from "./pipeline";
import { annotate, identify, introduce, inventory } from "./characters";
import { suite } from "./suite";

const root = fileURLToPath(new URL("../../", import.meta.url));
const verdict = (id: number, evidence: string[]): Verdict => ({
  id, complete: true, likelySpoiler: false, claims: [{ claim: "test", supported: true, evidence, reason: "Fixture" }],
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
    assert.equal(plan.recent.reduce((sum, g) => sum + g.points, 0), target * 0.8);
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
  assert.equal(repairs,1);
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
