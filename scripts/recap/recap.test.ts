import { strict as assert } from "node:assert";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { check, cost, generate, render, review, type Verdict } from "./engine";
import { loadShow, prepare, tag, type Input } from "./sources";
import { suite } from "./suite";

const root = fileURLToPath(new URL("../../", import.meta.url));
const verdict = (id: number, evidence: string[]): Verdict => ({
  id, supported: true, evidence, unknownNames: [], likelySpoiler: false, reason: "Test fixture",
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
        assert.deepEqual((payload as { passages: unknown[] }).passages, input.sources.flatMap(s => s.passages));
        if (stage === "generate") return { points: [
          { episode: last.episode, text: passage.text },
          { episode: last.episode, text: "Zyqx arrives." },
          { episode: "S99E9", text: "Someone follows." },
        ] };
        return { verdicts: [verdict(0, [passage.id]), verdict(1, [passage.id]), verdict(2, [passage.id])] };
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

test("reject missing, duplicate, wrong-episode, unsupported, partial name and spoiler verdicts", async () => {
  const input: Input = prepare(await loadShow(root, "Severance"), suite[1]);
  const point = { episode: "S1E1", text: "Mark works at Lumon." };
  const yes = verdict(0, ["S1E1.1"]);
  for (const results of [[], [yes, yes], [verdict(0, [])], [verdict(0, ["S1E2.1"])],
    [{ ...yes, supported: false }], [{ ...yes, unknownNames: ["Zyqx"] }], [{ ...yes, likelySpoiler: true }]]) {
    const checked = review(input, [point], results);
    assert.equal(checked[0].kept, false);
    assert.deepEqual(render(input, checked), ["[S1E5] not covered"]);
  }
  for (const text of ["Mar works at Lumon.", "Mark returns next season."]) {
    assert.equal(review(input, [{ ...point, text }], [yes])[0].kept, false);
  }
});

test("per-request pricing changes only above 100K input tokens", () => {
  assert.equal(cost({ input_tokens: 100000, output_tokens: 1000 }), 0.0105);
  assert.equal(cost({ input_tokens: 110000, output_tokens: 1000 }), 0.0575);
});
