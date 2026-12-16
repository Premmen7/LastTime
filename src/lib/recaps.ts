import "server-only";
import { database } from "./database";
import type { Audit } from "../../scripts/audit/collect";
import { client, defaultChecker, model } from "../../scripts/recap/engine";
import { evaluate, fresh, verifiedRows } from "../../scripts/recap/pipeline";
import { prepare } from "../../scripts/recap/sources";
import type { Choice } from "./catalog";
import { serveRecap } from "./recap-service";

async function create(q: Choice, charge: (usd: number) => Promise<void>) {
  const { rows } = await database().query<{ audit: Audit }>(
    "select audit from lasttime.shows where slug=$1 and coverage>=0.8", [q.slug]);
  if (!rows.length) throw new Error("Missing audit");
  const input = prepare(rows[0].audit, { ...q, show: q.slug });
  const run = fresh(input);
  const key = process.env.ANTHROPIC_API_KEY ?? "";
  const outcome = await evaluate(input, run, defaultChecker, purpose => client(key, async call => {
    run.calls.push({ ...call, purpose });
    await charge(call.usd);
  }, defaultChecker), async () => {});
  if (!outcome.recap) throw new Error("Season or stop coverage failed");
  const lines = verifiedRows(input, outcome).map(p => ({ tag: p.episode, text: p.text }));
  const credits = input.sources.filter(s => lines.some(l => l.tag === s.episode))
    .map(({ provider, url, episode }) => ({ provider, url, episode }));
  const recap = { lines, credits };
  return { ...q, created: new Date().toISOString(), generator: model, checker: defaultChecker,
    calls: run.calls, usd: run.calls.reduce((sum, c) => sum + c.usd, 0), recap };
}

export const getRecap = (q: Choice, visitor: string, ip: string) =>
  serveRecap(q, visitor, ip, create);
