import "server-only";
import { database } from "./database";
import type { Audit } from "../../scripts/audit/collect";
import { client, defaultChecker } from "../../scripts/recap/engine";
import { evaluate, fresh } from "../../scripts/recap/pipeline";
import { prepare } from "../../scripts/recap/sources";
import type { Choice } from "./catalog";
import { recapDocument, serveRecap } from "./recap-service";

async function create(q: Choice, charge: (usd: number) => Promise<void>) {
  const { rows } = await database().query<{ audit: Audit }>(
    "select audit from lasttime.shows where slug=$1 and coverage>=0.8", [q.slug]);
  if (!rows.length) throw new Error("Missing audit");
  const input = prepare(rows[0].audit, { ...q, show: q.slug });
  const run = fresh(input);
  const key = process.env.ANTHROPIC_API_KEY ?? "";
  await evaluate(input, run, defaultChecker, purpose => client(key, async call => {
    run.calls.push({ ...call, purpose });
    await charge(call.usd);
  }, defaultChecker), async () => {});
  return recapDocument(q, input, run);
}

export const getRecap = (q: Choice, visitor: string, ip: string) =>
  serveRecap(q, visitor, ip, create);
