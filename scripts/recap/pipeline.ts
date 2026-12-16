import { createHash } from "node:crypto";
import { readFile, rename, writeFile } from "node:fs/promises";
import { check, client, covered, generate, model, ordered, repairSeason, review, seasonMinimum, seasonOf, sonnet,
  type Ask, type Call, type Model, type Point, type Review, type Verdict } from "./engine";
import { showFile, tag, type Input, type Stop } from "./sources";
import { annotate, introduce } from "./characters";

export const models = [model, sonnet] as const;
export const version = "characters-v1";
export const slug = (stop: Stop) => [showFile(stop.show), tag(stop), stop.length].join("-");
type Stage = "draft" | "repair" | "characters" | Model | `repair-${Model}`;
export type Log = Call & { purpose: Stage };
export type Outcome = {
  verdicts: Verdict[]; initial: Review; repairVerdicts?: Verdict[]; repairReview?: Review; recap?: string[];
  seasonRepairs?: Record<number, Review>;
  guide?: Awaited<ReturnType<typeof introduce>>;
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
  const fingerprint = createHash("sha256").update(JSON.stringify([version, input, models])).digest("hex");
  return { stop: input.stop, sources: input.sources, dropped: input.dropped, fingerprint, calls: [], results: {} };
}

export function verifiedRows(input: Input, result: Outcome) {
  return ordered(input, [...result.initial, ...(result.repairReview ?? []),
    ...Object.values(result.seasonRepairs ?? {}).flat()]);
}

// Both checkers receive one shared draft and, if needed, the same one-shot stop repair.
// The stop-only prompt cannot reuse claims or episode tags from earlier episodes.
export async function evaluatePlot(input: Input, run: RecordV2, checker: Model,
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
  const seasons = new Set(input.sources.map(s => seasonOf(s.episode)));
  for (const season of seasons) {
    if (season === input.stop.season || result.seasonRepairs?.[season]) continue;
    const kept = result.initial.filter(p => p.kept && seasonOf(p.episode) === season)
      .map(({ episode, text }) => ({ episode, text }));
    const needed = seasonMinimum(input, season) - kept.length;
    if (needed <= 0) continue;
    const sources = input.sources.filter(s => seasonOf(s.episode) === season && s.passages.length);
    const source = sources.at(-1);
    if (!source) continue;
    const episode = Number(source.episode.split("E")[1]);
    const short = input.stop.length === "short";
    const one = { ...input, stop: { ...input.stop, season, episode }, sources: short ? [source] : sources };
    const proposed = short ? await generate(one, ask("repair"), true) :
      await repairSeason(one, ask("repair"), needed, kept);
    const points = proposed.filter((p, i) => one.sources.some(s => s.episode === p.episode) &&
      ![...kept, ...proposed.slice(0, i)].some(prev => prev.text === p.text)).slice(0, needed);
    const verdicts = points.length ? await check(one, points, ask(`repair-${checker}`)) : [];
    result.seasonRepairs ??= {};
    result.seasonRepairs[season] = review(one, points, verdicts);
    await persist();
  }
  const rows = verifiedRows(input, result);
  const complete = covered(input, rows) && [...seasons].every(season =>
    rows.filter(r => seasonOf(r.episode) === season).length >= seasonMinimum(input, season));
  await persist();
  return { result, complete, rows };
}

export async function evaluate(input: Input, run: RecordV2, checker: Model,
  ask: (stage: Stage) => Ask, persist: () => Promise<void>) {
  const { result, complete, rows } = await evaluatePlot(input, run, checker, ask, persist);
  if (!complete) return result;
  const points = rows.map(({ episode, text }) => ({episode, text}));
  if (!result.guide || result.guide.missing.length)
    result.guide = await introduce(input, points, ask("characters"), result.guide);
  if (result.guide.missing.length) {
    await persist();
    return result;
  }
  const { lines, others } = annotate(points, result.guide.characters);
  result.recap = lines.map(p => "[" + p.tag + "] " + p.annotated);
  for (const c of others) result.recap.push(c.name + " (" + c.description + " · first seen " + c.first + ")");
  await persist();
  return result;
}

export async function runLive(input: Input, path: string, key: string, checkers: readonly Model[]) {
  const blank = fresh(input);
  const run = await restore(path, blank);
  if (run.fingerprint !== blank.fingerprint) throw new Error("Stale recap checkpoint for " + slug(input.stop));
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
