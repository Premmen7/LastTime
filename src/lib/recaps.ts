import "server-only";
import { database, transaction } from "./database";
import type { Audit } from "../../scripts/audit/collect";
import { client, defaultChecker, type Ask } from "../../scripts/recap/engine";
import { fresh, safeReason, type Diagnostic, type Log } from "../../scripts/recap/pipeline";
import { checkSelection, publishStory, rescueShort } from "../../scripts/recap/story";
import { prepare } from "../../scripts/recap/sources";
import { cacheKey, type Choice } from "./catalog";
import { compactDocument, recapDocument, type Verified } from "./recap-service";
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
    const requested = prepare(rows[0].audit, { ...q, show: q.slug });
    let existing:ReturnType<typeof recapDocument>|undefined;
    if (q.length==="short") {
      const standard=await db.query("select document from lasttime.recaps where cache_key=$1",
        [cacheKey({...q,length:"standard"})]);
      existing=standard.rows[0]?.document;
      const compact=compactDocument(q,requested,existing);
      if(compact) {
        await transaction(db=>finish(db,id,0,compact));
        return;
      }
    }
    // For a cold late stop, write and verify one Standard story, then
    // serve its compact edit. Never pay for a rejected short draft first.
    const target:Choice=q.length==="short" && !existing && q.season>=3 ? {...q,length:"standard"} : q;
    const input=target===q ? requested : {...requested,stop:{...requested.stop,length:target.length}};
    const run = fresh(input);
    const key = process.env.ANTHROPIC_API_KEY ?? "";
    stage = "writing";
    await persist();
    const ask = (purpose:Log["purpose"]):Ask => async (kind,system,payload) => {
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
          console.info("recap stage", {id, purpose, stage:kind, model:call.model, ms:call.ms, usd:call.usd, usage:call.usage});
          usd += call.usd;
          failure = "database";
          await recordCost(db,id,usd,"pending");
          failure = "api";
        }, defaultChecker, signal, target.length)(kind,system,payload);
      } catch (error) {
        if (signal.aborted) throw new Error("Time budget exhausted");
        throw error;
      }
    };
    // A saved Standard whose compact edit failed is still usable. Check a
    // different selection once on demand, without paying for another draft.
    if(existing?.verified && q.length==="short"){
      const compact=await checkSelection(requested,existing.verified.points,ask,defaultChecker);
      failure="verification";
      const doc=compact && compactDocument(q,requested,{...existing,verified:{...existing.verified,compact}});
      if(!doc) throw new Error("Incomplete recap");
      failure="database";
      const checked={...doc,calls:run.calls,usd};
      await transaction(db=>finish(db,id,usd,checked));
      return;
    }
    await publishStory(input,run,defaultChecker,ask,log,async episode=>{
      if(target.length!=="standard") return;
      const key=cacheKey({...target,length:"detailed"});
      const saved=await db.query<{verified:Verified}>(
        "select document->'verified' as verified from lasttime.recaps where cache_key=$1",[key]);
      return saved.rows[0]?.verified?.points.slice(1).findLast(p=>p.episode===episode);
    });
    await rescueShort(input,run,defaultChecker,ask,log);
    await persist();
    failure = "verification";
    const full = recapDocument(target,input,run);
    const document=target===q ? full : compactDocument(q,requested,full);
    if (!document) throw new Error("Incomplete recap");
    failure = "database";
    await transaction(async db => {
      await finish(db,id,usd,document);
      if(target!==q) await db.query(`insert into lasttime.recaps(cache_key,document)
        select $1,$2::jsonb from lasttime.reservations where id=$3 and stage='complete'
        on conflict do nothing`,[cacheKey(target),JSON.stringify(full),id]);
    });
    console.info("recap complete",{id,stage,usd,retries:retries()});
  } catch (error) {
    if (safeReason(error) === "Time budget exhausted") failure = "timeout";
    const reason = failure === "verification" ? "incomplete verified story" : safeReason(error);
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
