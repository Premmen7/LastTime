import { createHash } from "node:crypto";
import { readFile, rename, writeFile } from "node:fs/promises";
import { check, client, compose, covered, coveragePlan, generate, model, ordered, repairSeason, review, seasonMinimum, seasonOf, sonnet,
  repairPremise, type Ask, type Call, type Model, type Point, type Review, type Verdict } from "./engine";
import { showFile, tag, type Input, type Stop } from "./sources";
import { annotate, introduce } from "./characters";

export const models = [model, sonnet] as const;
export const version = "story-v2";
export const slug = (stop: Stop) => [showFile(stop.show), tag(stop), stop.length].join("-");
type Stage = "draft" | "repair" | "characters" | Model | `repair-${Model}`;
export type Diagnostic = { section: string; retries: number; reason: string; episode?: string; point?: number };
type LogEvent = (event: Diagnostic) => void;
function rejected(section: string, retries: number, rows: Review, log: LogEvent) {
  for (const row of rows) if (!row.kept) {
    const details: string[] = row.claims.filter(c => !c.valid).map(c => !c.supported ? "claim rejected" :
      !c.evidence.length ? "missing evidence" : "invalid passage ID");
    if (!row.verdict) details.push("missing or duplicate verdict");
    else if (!row.verdict.complete) details.push("incomplete verdict");
    log({section,retries,episode: /^S\d+E\d+$/.test(row.episode) ? row.episode : "invalid",
      point:row.id,reason:[...new Set([...row.reasons,...details])].join(", ")});
  }
}

export function safeReason(error: unknown) {
  const message = error instanceof Error ? error.message : "";
  if (/^Anthropic reached the (?:generate|check|cast) token limit\.$/.test(message)) return message;
  return /^(Anthropic (?:generate|check|cast) returned HTTP \d+\.|Anthropic request failed or timed out\.|Anthropic did not finish the (?:generate|check|cast) response\.|Invalid structured (?:generate|check|cast) response\.|Missing checker verdicts\.|Missing cast response\.|Time budget exhausted)$/.test(message)
    ? message : "section failed";
}
export type Log = Call & { purpose: Stage };
export type Outcome = {
  openings?: Review;
  repairedOpenings?: Review;
  verdicts: Verdict[]; initial: Review; repairVerdicts?: Verdict[]; repairReview?: Review; recap?: string[];
  seasonRepairs?: Record<number, Review>;
  guide?: Awaited<ReturnType<typeof introduce>>;
};
export type RecordV2 = Omit<Input, "laterNames"> & {
  fingerprint: string; calls: Log[]; draft?: Point[]; premises?: Point[]; repair?: Point[];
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
  return ordered(input, [...(result.repairReview ?? []), ...result.initial,
    ...Object.values(result.seasonRepairs ?? {}).flat()]);
}

// Prose is finished before verification. Only spacing and presentation may
// change afterwards. A premise is never counted toward the plot minimum.
export function storyPoints(input: Input, result: Outcome) {
  const plot = verifiedRows(input,result);
  const opening = [...(result.openings ?? []), ...(result.repairedOpenings ?? [])]
    .find(p => p.kept && !plot.some(row => row.text === p.text));
  const points = opening ? [opening,...plot] : plot;
  return { hasPremise: !!opening, points: points.map(({episode,text}) => ({episode,text})) };
}

// Both checkers receive one shared draft and, if needed, the same one-shot stop repair.
// The stop-only prompt cannot reuse claims or episode tags from earlier episodes.
export async function evaluatePlot(input: Input, run: RecordV2, checker: Model,
  ask: (stage: Stage) => Ask, persist: () => Promise<void>, log: LogEvent = () => {}) {
  if (!run.draft) {
    const story = await compose(input, ask("draft"));
    run.draft = story.points;
    run.premises = story.premises;
    await persist();
  }
  let result = run.results[checker];
  if (!result) {
    const points = [...run.draft,...(run.premises ?? [])];
    const verdicts = await check(input, points, ask(checker));
    const reviewed = review(input, points, verdicts);
    result = { verdicts, initial: reviewed.slice(0,run.draft.length), openings: reviewed.slice(run.draft.length) };
    rejected("premise",0,result.openings ?? [],log);
    rejected("plot",0,result.initial,log);
    run.results[checker] = result;
    await persist();
  }
  const seasons = new Set(input.sources.map(s => seasonOf(s.episode)));
  const { anchors } = coveragePlan(input);
  for (const season of seasons) {
    if (season === input.stop.season || result.seasonRepairs?.[season]) continue;
    const kept = result.initial.filter(p => p.kept && seasonOf(p.episode) === season)
      .map(({ episode, text }) => ({ episode, text }));
    const anchor = anchors.find(a => a.season === season);
    const missing = anchor ? [...new Set([anchor.setup,anchor.finale])]
      .filter(tag => !kept.some(p=>p.episode === tag)) : [];
    const needed = Math.max(missing.length, seasonMinimum(input, season) - kept.length);
    if (needed <= 0) continue;
    const section = "season-" + season;
    const sources = input.sources.filter(s => seasonOf(s.episode) === season && s.passages.length);
    const source = sources.at(-1);
    if (!source) continue;
    result.seasonRepairs ??= {};
    log({section,retries:1,reason:"insufficient season coverage"});
    try {
      const episode = Number(source.episode.split("E")[1]);
      const short = input.stop.length === "short";
      const one = { ...input, stop: { ...input.stop, season, episode }, sources: short ? [source] : sources };
      const proposed = short ? await generate(one, ask("repair"), true) :
        await repairSeason(one, ask("repair"), needed, kept, missing);
      const points = proposed.filter((p, i) => one.sources.some(s => s.episode === p.episode) &&
        ![...kept, ...proposed.slice(0, i)].some(prev => prev.text === p.text)).slice(0, needed);
      const verdicts = points.length ? await check(one, points, ask(`repair-${checker}`)) : [];
      result.seasonRepairs[season] = review(one, points, verdicts);
      rejected(section,1,result.seasonRepairs[season],log);
    } catch (err) {
      result.seasonRepairs[season] = [];
      log({section,retries:1,reason:safeReason(err)});
    }
    await persist();
  }
  const retained = verifiedRows(input,result);
  const missingStop = !covered(input,retained);
  if ((missingStop || retained.length < 3) && !result.repairReview) {
    log({section:"stop",retries:1,reason:missingStop ? "missing verified stop" : "too few plot lines"});
    try {
      const last = { ...input, sources: input.sources.slice(-1) };
      if (!run.repair) {
        // Request a spare candidate when the recap would otherwise fall below
        // three verified lines. Never retry the verifier or duplicate a kept line.
        const count = retained.length < 3 ? 4 - retained.length : 1;
        const kept = retained.filter(row=>row.episode===tag(input.stop)).map(row=>row.text);
        run.repair = (await generate(last, ask("repair"), true, count, kept))
          .filter(p => p.episode === tag(input.stop) && !kept.includes(p.text)).slice(0,count);
        await persist();
      }
      result.repairVerdicts = run.repair.length ? await check(last, run.repair, ask(`repair-${checker}`)) : [];
      result.repairReview = review(last, run.repair, result.repairVerdicts);
      rejected("stop",1,result.repairReview,log);
    } catch (err) {
      result.repairReview = [];
      log({section:"stop",retries:1,reason:safeReason(err)});
    }
    await persist();
  }
  const rows = verifiedRows(input, result);
  const complete = rows.length >= 3;
  if (!complete) log({section:"plot",retries:0,reason:"fewer than 3 verified plot sentences"});
  await persist();
  return { result, complete, rows };
}

export async function evaluate(input: Input, run: RecordV2, checker: Model,
  ask: (stage: Stage) => Ask, persist: () => Promise<void>, log: LogEvent = () => {}) {
  const { result, complete } = await evaluatePlot(input, run, checker, ask, persist,log);
  if (!complete) return result;
  if (run.premises?.length && !storyPoints(input,result).hasPremise && !result.repairedOpenings) {
    log({section:"premise",retries:1,reason:"no distinct verified premise"});
    try {
      const pilot = { ...input, sources: input.sources.slice(0,1) };
      const options = await repairPremise(pilot,ask("repair"));
      const verdicts = options.length ? await check(pilot,options,ask(`repair-${checker}`)) : [];
      result.repairedOpenings = review(pilot,options,verdicts);
      rejected("premise",1,result.repairedOpenings,log);
    } catch (err) {
      result.repairedOpenings = [];
      log({section:"premise",retries:1,reason:safeReason(err)});
    }
    await persist();
  }
  const {points} = storyPoints(input,result);
  if (!result.guide) {
    try {
      result.guide = await introduce(input, points, ask("characters"));
      rejected("characters",0,result.guide.reviews.flat(),log);
      if (result.guide.missing.length) log({section:"characters",retries:0,
        reason:"unverified or missing identifiers: " + result.guide.missing.length});
    } catch (err) {
      result.guide = {characters:[],reviews:[],missing:[]};
      log({section:"characters",retries:0,reason:safeReason(err)});
    }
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
