import "server-only";
import { database, transaction } from "./database";
import type { Audit } from "../../scripts/audit/collect";
import { client, defaultChecker } from "../../scripts/recap/engine";
import { evaluate, fresh, safeReason, type Diagnostic } from "../../scripts/recap/pipeline";
import { prepare } from "../../scripts/recap/sources";
import { cacheKey, type Choice } from "./catalog";
import { recapDocument } from "./recap-service";
import { finish, recordCost, reserve, type Failure, type Progress } from "./usage";

export async function runJob(id: string, q: Choice) {
  const db = database();
  const deadline = Date.now() + 265_000;
  const events: Diagnostic[] = [];
  const retries = () => new Set(events.filter(e=>e.retries > 0).map(e=>e.section)).size;
  let stage: Progress = "reading";
  let usd = 0;
  let failure: Failure = "database";
  const log = (event: Diagnostic) => {
    events.push(event);
    console.warn("recap verification", { id, ...event });
  };
  const persist = async () => {
    failure = "database";
    const updated = await db.query(`update lasttime.reservations set stage=$2,diagnostics=$3::jsonb
      where id=$1 and lease_until>now()`, [id,stage,JSON.stringify(events)]);
    if (!updated.rowCount) throw new Error("Time budget exhausted");
  };
  try {
    const { rows } = await db.query<{ audit: Audit }>(
      "select audit from lasttime.shows where slug=$1 and coverage>=0.8", [q.slug]);
    if (!rows.length) throw new Error("Missing audit");
    failure = "internal";
    const input = prepare(rows[0].audit, { ...q, show: q.slug });
    const run = fresh(input);
    const key = process.env.ANTHROPIC_API_KEY ?? "";
    stage = "writing";
    await persist();
    await evaluate(input, run, defaultChecker, purpose => async (kind,system,payload) => {
      if (stage === "writing" && kind === "check") {
        stage = "checking";
        await persist();
      }
      const remaining = deadline - Date.now();
      if (remaining < 2000) throw new Error("Time budget exhausted");
      const signal = AbortSignal.timeout(remaining);
      failure = "api";
      try {
        return await client(key, async call => {
          run.calls.push({ ...call, purpose });
          usd += call.usd;
          failure = "database";
          await recordCost(db,id,usd,"pending");
          failure = "api";
        }, defaultChecker, signal)(kind,system,payload);
      } catch (error) {
        if (signal.aborted) throw new Error("Time budget exhausted");
        throw error;
      }
    }, persist, log);
    failure = "verification";
    const document = recapDocument(q,input,run);
    failure = "database";
    await transaction(db => finish(db,id,usd,document));
    console.info("recap complete",{id,stage,usd,retries:retries()});
  } catch (error) {
    if (safeReason(error) === "Time budget exhausted") failure = "timeout";
    const reason = failure === "verification" ? "fewer than 3 verified plot sentences" : safeReason(error);
    const count = retries();
    events.push({section:stage,retries:0,reason:failure + ": " + reason});
    console.error("recap failed",{id,stage,failure,reason,usd,retries:count});
    try {
      await transaction(async db => {
        await db.query("update lasttime.reservations set diagnostics=$2::jsonb where id=$1 and lease_until>now()",
          [id,JSON.stringify(events)]);
        await finish(db,id,usd,undefined,failure);
      });
    } catch {
      console.error("recap failure could not be saved",{id,stage});
    }
  }
}

export function admit(q: Choice, visitor: string, ip: string) {
  return transaction(db => reserve(db,cacheKey(q),visitor,ip));
}
