import "server-only";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { client, defaultChecker, model, readKey } from "../../scripts/recap/engine";
import { evaluate, fresh, restore, save } from "../../scripts/recap/pipeline";
import { loadShow, prepare } from "../../scripts/recap/sources";
import { episodeId, type Recap, type Choice } from "./catalog";
import { release, reserve } from "./local-store";

const root = process.cwd();
const data = join(root, "data");
const dir = join(data, "recaps");
const keyOf = (q: Choice) => [q.slug, episodeId(q), q.length].join("-");
const pathOf = (q: Choice) => join(dir, keyOf(q) + ".json");
type Saved = { recap: Recap; created: string };
export const saved = (q: Choice) => restore<Saved | null>(pathOf(q), null);

async function create(q: Choice): Promise<Recap> {
  const stop = { ...q, show: q.slug };
  const input = prepare(await loadShow(root, q.slug), stop);
  const run = fresh(input);
  const key = await readKey(root);
  const outcome = await evaluate(input, run, defaultChecker, purpose => client(key, async call => {
    run.calls.push({ ...call, purpose });
  }, defaultChecker), async () => {});
  if (!outcome.recap) throw new Error("Stop coverage failed");
  const lines = [...outcome.initial, ...(outcome.repairReview ?? [])]
    .filter(p => p.kept).map(p => ({ tag: p.episode, text: p.text }));
  const credits = input.sources.filter(s => lines.some(l => l.tag === s.episode))
    .map(({ provider, url, episode }) => ({ provider, url, episode }));
  const recap = { lines, credits };
  await mkdir(dir, { recursive: true });
  // Never persist prompts or raw model responses in the web cache.
  await save(pathOf(q), { ...q, created: new Date().toISOString(), generator: model,
    checker: defaultChecker, calls: run.calls, usd: run.calls.reduce((s,c) => s+c.usd, 0), recap });
  return recap;
}

type Result = { recap: Recap; cached: boolean } | { retry: number };
const globalStore = globalThis as typeof globalThis & { pendingRecaps?: Map<string, Promise<Recap>> };
const pending = globalStore.pendingRecaps ??= new Map<string, Promise<Recap>>();

export async function getRecap(q: Choice, visitor: string): Promise<Result> {
  const hit = await saved(q);
  if (hit) return { recap: hit.recap, cached: true };
  const id = keyOf(q);
  const running = pending.get(id);
  if (running) return { recap: await running, cached: true };
  const start = Date.now();
  const retry = reserve(data, visitor, start);
  if (retry) return { retry };
  const generation = create(q);
  pending.set(id, generation);
  try { return { recap: await generation, cached: false }; }
  catch (e) { release(data, visitor, start); throw e; }
  finally { pending.delete(id); }
}
