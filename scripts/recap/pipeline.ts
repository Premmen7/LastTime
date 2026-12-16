import { createHash } from "node:crypto";
import { readFile, rename, writeFile } from "node:fs/promises";
import { check, client, covered, generate, model, render, review, sonnet,
  type Ask, type Call, type Model, type Point, type Review, type Verdict } from "./engine";
import { showFile, tag, type Input, type Stop } from "./sources";

export const models = [model, sonnet] as const;
export const slug = (stop: Stop) => [showFile(stop.show), tag(stop), stop.length].join("-");
type Stage = "draft" | "repair" | Model | `repair-${Model}`;
export type Log = Call & { purpose: Stage };
export type Outcome = {
  verdicts: Verdict[]; initial: Review; repairVerdicts?: Verdict[]; repairReview?: Review; recap?: string[];
};
export type RecordV2 = Omit<Input, "laterNames"> & {
  fingerprint: string; calls: Log[]; draft?: Point[]; repair?: Point[];
  results: Partial<Record<Model, Outcome>>;
};
export async function save(path: string, value: unknown) {
  await writeFile(path + ".tmp", JSON.stringify(value, null, 2) + "\n");
  await rename(path + ".tmp", path);
}

export async function restore<T>(path: string, fallback: T): Promise<T> {
  try { return JSON.parse(await readFile(path, "utf8")); }
  catch (e) { if ((e as NodeJS.ErrnoException).code === "ENOENT") return fallback; throw e; }
}

export function fresh(input: Input): RecordV2 {
  const fingerprint = createHash("sha256").update(JSON.stringify(["v2.0", input, models])).digest("hex");
  return { stop: input.stop, sources: input.sources, dropped: input.dropped, fingerprint, calls: [], results: {} };
}

// Both checkers receive one shared draft and, if needed, the same one-shot repair.
// The stop-only prompt cannot reuse claims or episode tags from earlier episodes.
export async function evaluate(input: Input, run: RecordV2, checker: Model,
  ask: (stage: Stage) => Ask, persist: () => Promise<void>) {
  if (!run.draft) {
    run.draft = await generate(input, ask("draft"));
    await persist();
  }
  let result = run.results[checker];
  if (!result) {
    const verdicts = await check(input, run.draft, ask(checker));
    result = { verdicts, initial: review(input, run.draft, verdicts) };
    run.results[checker] = result;
    await persist();
  }
  if (!covered(input, result.initial) && !result.repairReview) {
    const last = { ...input, sources: input.sources.slice(-1) };
    if (!run.repair) {
      run.repair = (await generate(last, ask("repair"), true))
        .filter(p => p.episode === tag(input.stop)).slice(0, 1);
      await persist();
    }
    result.repairVerdicts = run.repair.length ? await check(last, run.repair, ask(`repair-${checker}`)) : [];
    result.repairReview = review(last, run.repair, result.repairVerdicts);
    await persist();
  }
  const rows = [...result.initial, ...(result.repairReview ?? [])];
  if (covered(input, rows)) result.recap = render(input, rows);
  await persist();
  return result;
}

export async function runLive(input: Input, path: string, key: string, checkers: readonly Model[]) {
  const blank = fresh(input);
  const run = await restore(path, blank);
  if (run.fingerprint !== blank.fingerprint) throw new Error("Stale v2 checkpoint for " + slug(input.stop));
  const persist = () => save(path, run);
  for (const checker of checkers) {
    if (run.results[checker]?.recap) continue;
    const ask = (purpose: Stage) => client(key, async call => {
      run.calls.push({ ...call, purpose });
      await persist();
    }, checker);
    await evaluate(input, run, checker, ask, persist);
    console.log(slug(input.stop), checker, run.results[checker]?.recap?.length ?? 0, "retained");
  }
  return run;
}

// Bound simultaneous requests and finish unrelated stops if an individual call fails.
export async function pool<T>(items: T[], limit: number, work: (item: T) => Promise<void>) {
  const queue = [...items];
  const errors: unknown[] = [];
  await Promise.all(Array.from({ length: limit }, async () => {
    while (queue.length) {
      const item = queue.shift()!;
      try { await work(item); }
      catch (e) {
        errors.push(e);
        console.error(e instanceof Error ? e.message : "Request failed");
        if (e instanceof Error && /HTTP 40[0134]/.test(e.message)) queue.length = 0;
      }
    }
  }));
  if (errors.length) throw new Error(errors.length + " run(s) interrupted. Rerun to resume saved work.");
}
