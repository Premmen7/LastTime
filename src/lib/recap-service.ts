import { type Choice } from "./catalog";
import { annotate } from "../../scripts/recap/characters";
import { defaultChecker, model } from "../../scripts/recap/engine";
import { verifiedRows, type RecordV2 } from "../../scripts/recap/pipeline";
import type { Input } from "../../scripts/recap/sources";

export function recapDocument(q: Choice, input: Input, run: RecordV2) {
  const outcome = run.results[defaultChecker];
  if (!outcome?.recap || !outcome.guide) throw new Error("Incomplete recap");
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
