import { cacheKey, type Choice, type Recap } from "./catalog";
import { database, transaction } from "./database";
import { cached, finish, recordCost, reserve } from "./usage";
import { annotate } from "../../scripts/recap/characters";
import { defaultChecker, model } from "../../scripts/recap/engine";
import { verifiedRows, type RecordV2 } from "../../scripts/recap/pipeline";
import type { Input } from "../../scripts/recap/sources";

type Generate = (choice: Choice, charge: (usd: number) => Promise<void>) => Promise<{ recap: Recap }>;

export function recapDocument(q: Choice, input: Input, run: RecordV2) {
  const outcome = run.results[defaultChecker];
  if (!outcome?.recap || !outcome.guide || outcome.guide.missing.length) throw new Error("Incomplete recap");
  const { characters } = outcome.guide;
  const display = annotate(verifiedRows(input, outcome), characters);
  const lines = display.lines.map(({tag, text, introductions}) => ({tag, text, introductions}));
  const used = new Set([...lines.map(l => l.tag), ...characters.flatMap(c => [c.episode, c.first])]);
  const credits = input.sources.filter(s => used.has(s.episode))
    .map(({ provider, url, episode }) => ({ provider, url, episode }));
  return { ...q, created: new Date().toISOString(), generator: model, checker: defaultChecker,
    calls: run.calls, usd: run.calls.reduce((sum, c) => sum + c.usd, 0),
    recap: { lines, credits, others: display.others } };
}

export async function serveRecap(q: Choice, visitor: string, ip: string, generate: Generate) {
  const key = cacheKey(q);
  const hit = await cached(key);
  if (hit) return { recap: hit, cached: true };
  const slot = await transaction(db => reserve(db, key, visitor, ip));
  if ("hit" in slot) return { recap: slot.hit, cached: true };
  if (!("id" in slot)) return slot;

  let usd = 0;
  try {
    const document = await generate(q, async amount => {
      usd += amount;
      await recordCost(database(), slot.id, usd, "pending");
    });
    await transaction(db => finish(db, slot.id, usd, document));
    return { recap: document.recap, cached: false };
  } catch (error) {
    await transaction(db => finish(db, slot.id, usd));
    throw error;
  }
}
