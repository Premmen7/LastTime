import "server-only";
import { database, transaction } from "./database";
import type { Audit } from "../../scripts/audit/collect";
import { ProviderError } from "../../scripts/recap/messages";
import { type Diagnostic } from "../../scripts/recap/pipeline";
import { VerificationError } from "../../scripts/recap/story";
import { prepare } from "../../scripts/recap/sources";
import { cacheKey, type Choice } from "./catalog";
import { generateRecap } from "./recap-service";
import { finish, recordCost, reserve, type Failure, type Progress } from "./usage";

export async function runJob(id: string, q: Choice) {
  const db = database();
  const deadline = Date.now() + 180_000;
  const events: Diagnostic[] = [];
  const retries = () => Math.max(0,...events.map(e=>e.retries));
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
    const signal=AbortSignal.timeout(Math.max(1,deadline-Date.now()));
    const document=await generateRecap(q,input,{
      signal,
      onStage:async next=>{stage=next;await persist();},
      onRetry:reason=>log({section:"story",reason,retries:1}),
      record:async call=>{
        usd+=call.usd;
        console.info("recap stage",{id,stage:call.stage,model:call.model,ms:call.ms,usd:call.usd});
        await recordCost(db,id,usd,"pending");
      },
    });
    failure="database";
    await transaction(db=>finish(db,id,usd,document));
    console.info("recap complete",{id,stage,usd,retries:retries()});
  } catch (error) {
    if (Date.now()>=deadline) failure="timeout";
    else if(error instanceof VerificationError) failure="verification";
    else if(error instanceof ProviderError) failure="api";
    else failure="database";
    const reason=error instanceof VerificationError || error instanceof ProviderError ? error.message : "Job interrupted";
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
