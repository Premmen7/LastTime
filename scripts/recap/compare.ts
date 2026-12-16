import { strict as assert } from "node:assert";
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { defaultChecker, model, sonnet, type Call, type Model } from "./engine";
import { fixtures } from "./fixtures";
import { models, slug, type RecordV2 } from "./pipeline";
import type { Probe } from "./probes";
import { tag, type Stop } from "./sources";
import { suite } from "./suite";

type V1 = {
  stop: Stop; calls: Call[]; recap: string[]; manualExclusions?: unknown[];
  review: { kept: boolean; reasons: string[]; verdict: { supported: boolean } | null }[];
};
const root = fileURLToPath(new URL("../../data/recap-test/", import.meta.url));
const read = async <T>(file: string): Promise<T> => JSON.parse(await readFile(join(root, file + ".json"), "utf8"));
const money = (calls: Call[]) => calls.reduce((sum, c) => sum + c.usd, 0);
const rate = (n: number, total: number) => (100 * n / total).toFixed(1) + "% (" + n + "/" + total + ")";
const tableRow = (...fields: (string | number)[]) => "| " + fields.join(" | ") + " |";
const variants = ["v1", ...models] as const;
const labels = { v1: "v1 Haiku", [model]: "v2 Haiku", [sonnet]: "v2 Sonnet" };

async function main() {
  const baseline = await Promise.all(suite.map(stop => read<V1>(slug(stop))));
  const records = await Promise.all(suite.map(stop => read<RecordV2>("v2-" + slug(stop))));
  const probes = await Promise.all(fixtures.map((_, i) => read<Probe>("probe-" + i)));
  for (const [i, probe] of probes.entries()) {
    assert.deepEqual(probe.fixture, fixtures[i]);
    for (const v of variants) assert.ok(probe.results[v], "Missing checker result");
  }
  for (const [i, r] of records.entries()) {
    assert.equal(slug(r.stop), slug(suite[i]));
    assert.equal(slug(r.stop), slug(baseline[i].stop));
    assert.ok(r.draft?.length);
    for (const m of models) {
      const check = r.results[m]!;
      assert.deepEqual(check.initial.map(x => ({ episode: x.episode, text: x.text })), r.draft);
      assert.ok(check.recap, "Missing verified final episode: " + slug(r.stop));
    }
  }
  const old = baseline.flatMap(r => r.review);
  const manual = baseline.reduce((n,r) => n + (r.manualExclusions?.length ?? 0), 0);
  const oldSupport = old.filter(p => p.verdict?.supported && !p.reasons.includes("unsupported passage") &&
    !p.reasons.includes("invalid episode")).length;
  const countStop = (stop: Stop, recap: string[]) =>
    recap.some(s => s.startsWith("[" + tag(stop) + "] ") && !s.endsWith("not covered"));
  const planted = (v: typeof variants[number]) => probes.filter(p => p.results[v]!.caught).length;
  const controls = (v: typeof variants[number]) => probes.filter(p => p.results[v]!.controlAccepted).length;
  function results(m: Model) {
    const initial = records.flatMap(r => r.results[m]!.initial);
    const repairs = records.flatMap(r => r.results[m]!.repairReview ?? []);
    const claims = initial.flatMap(x => x.claims);
    const calls = records.flatMap(r => r.calls.filter(c => c.purpose === "draft" || c.purpose === m ||
      c.purpose === "repair-" + m || (c.purpose === "repair" && r.results[m]!.repairReview)));
    return {
      support: rate(initial.filter(p => p.supported).length, initial.length),
      removed: [...initial, ...repairs].filter(p => !p.kept).length,
      covered: records.filter(r => countStop(r.stop, r.results[m]!.recap!)).length,
      claims: rate(claims.filter(c => c.valid).length, claims.length),
      repairs: records.filter(r => r.results[m]!.repairReview).map(r => r.stop.show + " " + tag(r.stop)),
      cost: money(calls),
    };
  }
  const stats = { [model]: results(model), [sonnet]: results(sonnet) };
  const total = suite.length;
  const oldCost = money(baseline.flatMap(r => r.calls));
  const costPerK = (usd: number) => "$" + (1000 * usd / total).toFixed(2);
  const v2Spend = money(records.flatMap(r => r.calls));
  const probeSpend = money(probes.flatMap(p => p.calls));
  const list = (m: Model) => stats[m].repairs.join(", ") || "none";
  const matrix = variants.map(v => tableRow(labels[v],
    v === "v1" ? rate(oldSupport, old.length) : stats[v].support,
    v === "v1" ? old.filter(p => !p.kept).length + manual : stats[v].removed,
    (v === "v1" ? baseline.filter(r => countStop(r.stop, r.recap)).length : stats[v].covered) + "/" + total,
    planted(v) + "/" + probes.length, controls(v) + "/" + probes.length,
    costPerK(v === "v1" ? oldCost : stats[v].cost)));
  const eligible = models.filter(m => planted(m) === probes.length && controls(m) === probes.length &&
    stats[m].covered === total).sort((a,b) => stats[a].cost - stats[b].cost);
  const best = eligible[0];
  const recommendation = best
    ? "**Use " + labels[best] + " for verification and Haiku for generation.** It caught all seven errors, accepted all seven true controls and covered every stop episode. " +
      "It was the least expensive checker to pass all three tests."
    : "**Neither checker passed every requirement.** Review the errors below before deployment.";
  const lines = [
    "# LastTime recap comparison",
    "",
    recommendation,
    "",
    "| Checker | Supported draft sentences | Removed | Stop covered | Errors caught | True controls kept | USD / 1,000 recaps |",
    "|---|---:|---:|---:|---:|---:|---:|",
    ...matrix,
    "",
    "Sonnet costs $" + ((stats[sonnet].cost - stats[model].cost) * 1000 / total).toFixed(2) +
      " more per 1,000 recaps than v2 Haiku. The most consequential difference was the Shōgun death. Haiku attributed the fatal injury to the wrong person when resolving “the former.” Sonnet correctly distinguished the two people.",
    "",
    "## What changed",
    "",
    "Both v2 checkers evaluated the same new Haiku drafts for the 20 original stops. They used the same instructions and passages from the episodes cited in each draft. Each factual claim needed support from its own episode. The local name filter separates joined names and rejects only names with a first appearance after the requested stop.",
    "",
    "Support counts draft sentences with valid evidence for every checked claim, before filtering or repair. The rate measures checker acceptance. A lenient checker can approve false claims. The v1 automated rate includes two mistakes found in manual review. After that review, v1 support was " + rate(oldSupport - manual, old.length) + ". The v1 removal count includes " + manual + " manual exclusions.",
    "",
    "At claim level, Haiku accepted " + stats[model].claims + " and Sonnet accepted " + stats[sonnet].claims + ". Each model divided sentences into claims independently.",
    "",
    "Only a missing stop triggers a single stop-only replacement and recheck. Removals include discarded sentences even if replaced. A failed repair blocks delivery.",
    "",
    "- Haiku repairs — " + list(model) + ".",
    "- Sonnet repairs — " + list(sonnet) + ".",
    "",
    "## Planted errors",
    "",
    "The first two statements are the exact errors from the first live run. Five more introduce one wrong fact apiece. Each test included a true control in the same episode, with order alternated and labels withheld. An explicit rejection of a claim counts as a catch. The v1 checker was replayed on the same pairs. These checks are separate from the recap totals.",
    "",
    "| Error | Show | v1 Haiku | v2 Haiku | v2 Sonnet |",
    "|---|---|---|---|---|",
    ...probes.map(p => tableRow(p.fixture.issue, records.find(r => slug(r.stop).startsWith(p.fixture.show + "-"))!.stop.show +
      " S1E" + p.fixture.episode, ...variants.map(v => p.results[v]!.caught ? "Caught" : "Missed"))),
    "",
    "## Cost and limits",
    "",
    "The v2 run cost $" + (v2Spend + probeSpend).toFixed(6) + " USD, including $" + probeSpend.toFixed(6) +
      " for the separate error tests. Per-1,000 estimates include generation, checking and any repair for that option. Shared generations are counted in each standalone estimate and only once in actual spend. Test probes are excluded from the estimates.",
    "",
    "Costs use returned token counts and standard [Haiku](https://www.anthropic.com/claude/haiku) and [Sonnet](https://www.anthropic.com/claude-sonnet-5-5) rates. The comparison covers five shows and seven targeted errors. A passing result cannot establish spoiler safety or general accuracy.",
    "",
    "## Results by stop",
    "",
    "Cells show supported initial sentences divided by the number drafted. An asterisk marks a successful stop-only repair.",
    "",
    "| Show | Stop | Length | v1 | v2 Haiku | v2 Sonnet |",
    "|---|---|---|---:|---:|---:|",
    ...records.map((r, i) => {
      const prev = baseline[i].review;
      return tableRow(r.stop.show, tag(r.stop), r.stop.length, prev.filter(p => p.verdict?.supported &&
        !p.reasons.includes("unsupported passage") && !p.reasons.includes("invalid episode")).length + "/" + prev.length,
        ...models.map(m => {
          const v = r.results[m]!;
          return v.initial.filter(p => p.supported).length + "/" + v.initial.length + (v.repairReview ? "*" : "");
        }));
    }), "",
    "## Reproducing this comparison",
    "",
    "From the repository root, run `npx tsx scripts/recap/index.ts --suite`, then `npx tsx scripts/recap/probes.ts`, then `npx tsx scripts/recap/compare.ts`. The first two commands resume saved results. The last reads the local v1, v2 and error-test JSON files without calling the API. The underlying audit and test JSON files are ignored by Git.",
    "",
    "Single recaps use `claude-haiku-5-5` for generation and `claude-sonnet-5-5` for checking by default. To compare a lower-cost checker, append `haiku` to a single-stop command such as `npx tsx scripts/recap/index.ts Arcane 1 5 detailed`.",
    "",
  ];
  await writeFile(join(root, "REPORT-v2.md"), lines.join("\n"));
  console.log(matrix.join("\n"));
  if (!eligible.includes(defaultChecker)) throw new Error("Default checker failed the error, control or coverage tests.");
}
main().catch(e => { console.error(e instanceof Error ? e.message : "Comparison failed."); process.exitCode = 1; });
