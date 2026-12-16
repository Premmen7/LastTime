import "server-only";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { client, defaultChecker, model, readKey } from "../../scripts/recap/engine";
import { evaluate, fresh, save } from "../../scripts/recap/pipeline";
import { loadShow, prepare } from "../../scripts/recap/sources";
import type { Recap, Choice } from "./catalog";
import { cached, cachePath, serveRecap } from "./recap-service";

const root = process.cwd();
const data = join(root, "data");
const dir = join(data, "recaps");
export const saved = (q: Choice) => cached(data, q);

async function create(q: Choice, charge: (usd: number) => void): Promise<Recap> {
  const stop = { ...q, show: q.slug };
  const input = prepare(await loadShow(root, q.slug), stop);
  const run = fresh(input);
  const key = await readKey(root);
  const outcome = await evaluate(input, run, defaultChecker, purpose => client(key, async call => {
    run.calls.push({ ...call, purpose });
    charge(call.usd);
  }, defaultChecker), async () => {});
  if (!outcome.recap) throw new Error("Stop coverage failed");
  const lines = [...outcome.initial, ...(outcome.repairReview ?? [])]
    .filter(p => p.kept).map(p => ({ tag: p.episode, text: p.text }));
  const credits = input.sources.filter(s => lines.some(l => l.tag === s.episode))
    .map(({ provider, url, episode }) => ({ provider, url, episode }));
  const recap = { lines, credits };
  await mkdir(dir, { recursive: true });
  // Never persist prompts or raw model responses in the web cache.
  await save(cachePath(data, q), { ...q, created: new Date().toISOString(), generator: model,
    checker: defaultChecker, calls: run.calls, usd: run.calls.reduce((s,c) => s+c.usd, 0), recap });
  return recap;
}

export const getRecap = (q: Choice, visitor: string, ip: string) =>
  serveRecap(data, q, visitor, ip, create);
