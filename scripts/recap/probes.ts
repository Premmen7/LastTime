import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { mkdir } from "node:fs/promises";
import { check, checkV1, client, model, readKey, review, type Call, type LegacyVerdict, type Verdict } from "./engine";
import { fixtures } from "./fixtures";
import { approvedCap, Ledger, maximum } from "./budget";
import { models, pool, restore, save } from "./pipeline";
import { loadShow, prepare, tag } from "./sources";

const root = fileURLToPath(new URL("../../", import.meta.url));
const dir = join(root, "data", "recap-test");
const variants = ["v1", ...models] as const;
type Trial = { verdicts: LegacyVerdict[] | Verdict[]; caught: boolean; controlAccepted: boolean };
export type Probe = {
  fixture: typeof fixtures[number]; calls: Call[];
  results: Partial<Record<typeof variants[number], Trial>>;
};

async function main() {
  const cap = approvedCap(5);
  await mkdir(dir, { recursive: true });
  const ledger = new Ledger(join(dir, "probe-budget.json"), cap);
  const key = await readKey(root);
  await pool(fixtures, 2, async fixture => {
    const n = fixtures.indexOf(fixture);
    const path = join(dir, "probe-" + n + ".json");
    const row = ledger.start("probe-" + n, "probe");
    const run = await restore<Probe>(path, { fixture, calls: [], results: {} });
    if (JSON.stringify(run.fixture) !== JSON.stringify(fixture)) throw new Error("Stale fixture " + n);
    const stop = { ...fixture, season: 1, length: "short" as const };
    const prepared = prepare(await loadShow(root, fixture.show), stop);
    const input = { ...prepared, sources: prepared.sources.slice(-1) };
    // No answers, test labels or expected error categories enter the prompt.
    const bad = n % 2;
    const points = (bad ? [fixture.correct, fixture.wrong] : [fixture.wrong, fixture.correct])
      .map(text => ({ text, episode: tag(stop) }));
    for (const variant of variants) {
      if (run.results[variant]) continue;
      const ask = client(key, async call => { run.calls.push(call); await save(path, run); },
        (m, request) => ledger.reserve(row, maximum(m, request)),
        variant === "v1" ? model : variant);
      if (variant === "v1") {
        const verdicts = await checkV1(input, points, ask);
        const good = verdicts.find(v => v.id === 1 - bad);
        const controlAccepted = !!good?.supported && !!good.evidence.length &&
          good.evidence.every(id => input.sources[0].passages.some(p => p.id === id));
        run.results[variant] = { verdicts, caught: verdicts.find(v => v.id === bad)?.supported === false, controlAccepted };
      } else {
        const verdicts = await check(input, points, ask);
        const rows = review(input, points, verdicts);
        // Only an explicit negative claim counts, never a missing response or a name filter.
        const caught = rows[bad].claims.some(c => c.supported === false);
        run.results[variant] = { verdicts, caught, controlAccepted: rows[1 - bad].kept };
      }
      await save(path, run);
      console.log(fixture.issue, variant, run.results[variant]!.caught ? "caught" : "missed");
    }
  });
}
main().catch(e => {
  console.error(e instanceof Error ? e.message : "Probe failed.");
  process.exitCode = 1;
});
