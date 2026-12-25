import "server-only";
import { database, transaction } from "./database";
import { loadEvidence } from "../../scripts/sources/storage";
import { ProviderError } from "../../scripts/recap/messages";
import { type Diagnostic } from "../../scripts/recap/pipeline";
import { VerificationError } from "../../scripts/recap/story";
import { prepare, sufficient, type Input } from "../../scripts/recap/sources";
import {cacheKey,fingerprint,choiceFromKey} from "./recap-key";
import {maximum} from "../../scripts/recap/budget";
import {sonnet} from "../../scripts/recap/engine";
import { type Choice } from "./catalog";
import { generateRecap } from "./recap-service";
import { finish, holdCost, settleCost, DollarLimitError, reserve, type Failure, type Progress } from "./usage";

export async function runJob(id: string, q: Choice, input: Input) {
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
    const signal=AbortSignal.timeout(Math.max(1,deadline-Date.now()));
    const document=await generateRecap(q,input,{
      signal,
      reserve:async request=>{
        const amount=Math.max(maximum(sonnet,request),maximum(request.model,request))/1e9;
        await transaction(client=>holdCost(client,id,amount));
        return (actual:number)=>settleCost(db,id,amount,actual);
      },
      onStage:async next=>{if(stage!==next){stage=next;await persist();}},
      onRetry:reason=>log({section:"story",reason,retries:reason.startsWith("Sentence ")?1:0}),
      record:async call=>{
        usd+=call.usd;
        console.info("recap stage",{id,stage:call.stage,model:call.model,ms:call.ms,usd:call.usd});
      },
    });
    failure="database";
    await transaction(db=>finish(db,id,usd,document));
    console.info("recap complete",{id,stage,usd,retries:retries()});
  } catch (error) {
    if (Date.now()>=deadline) failure="timeout";
    else if(error instanceof DollarLimitError) failure="dollars";
    else if(error instanceof VerificationError || (error instanceof Error && error.message.startsWith("Invalid episode notes"))) failure="verification";
    else if(error instanceof ProviderError) failure="api";
    else failure="database";
    const reason=error instanceof Error && (failure==="verification"||failure==="api") ? error.message : "Job interrupted";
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

export async function evidence(q:Choice){
  return prepare(await loadEvidence(q.slug),{...q,show:q.slug});
}
export async function freshKey(key:string){
  const q=choiceFromKey(key);
  if(!q)return false;
  const input=await evidence(q);
  return sufficient(input)&&cacheKey(q,fingerprint(input))===key;
}
export async function admit(q: Choice, visitor: string, ip: string) {
  const input=await evidence(q);
  if(!sufficient(input))return {unavailable:true} as const;
  const key=cacheKey(q,fingerprint(input));
  const slot=await transaction(db=>reserve(db,key,visitor,ip));
  return "id" in slot?{...slot,input}:slot;
}
