// npx tsx scripts/recap/benchmark.ts --cap=USD [--save] [case numbers]
import { appendFileSync, mkdirSync } from "node:fs";
import { loadEvidence } from "../sources/storage";
import {cacheKey,fingerprint} from "../../src/lib/recap-key";
import {cases as choices} from "./benchmark-cases";
import { closeDatabase, database } from "../../src/lib/database";
import { generateRecap } from "../../src/lib/recap-service";
import { ProviderError, type Charge } from "./messages";
import { pool } from "./pipeline";
import { approvedCap, Ledger, maximum } from "./budget";
import { sonnet } from "./engine";
import { savePremade } from "./premade-cache";
import { prepare } from "./sources";
import { VerificationError } from "./story";

async function main(){
  const cap=approvedCap(5);
  process.loadEnvFile(".env.local");
  mkdirSync("data/recap-test",{recursive:true});
  const ledger=new Ledger("data/recap-test/story-benchmark-budget.json",cap);
  const save=process.argv.includes("--save");
  const ids=process.argv.slice(2).filter(a=>!a.startsWith("--")).map(Number);
  const selected=choices.filter((_,i)=>!ids.length || ids.includes(i+1));
  const db=database();

  await pool(selected,3,async q=>{
    const input=prepare(await loadEvidence(q.slug),{...q,show:q.slug});
    const key=cacheKey(q,fingerprint(input));
    if(save && (await db.query("select 1 from lasttime.recaps where cache_key=$1",[key])).rowCount){
      console.log(key,"cached");return;
    }
    const start=Date.now(),row=ledger.start(key,"benchmark");
    const calls:Charge[]=[];
    const events:string[]=[];
    try {
      const doc=await generateRecap(q,input,{
        signal:AbortSignal.timeout(180000),
        reserve:r=>ledger.reserve(row,Math.max(maximum(sonnet,r),maximum(r.model,r))),record:async call=>{calls.push(call);},onRetry:r=>events.push(r),
      });
      if(save) await savePremade(db,doc);
      console.log(key,doc.ms,doc.usd,events,doc.story.seasons.map(s=>s.paragraph).join(" ").split(/\s+/).length);
    } catch(e){
      const reason=e instanceof ProviderError || e instanceof VerificationError ? e.message : "Notes or storage error";
      events.push(reason);
      console.error(key,events);
      process.exitCode=1;
    } finally {
      appendFileSync("data/recap-test/story-benchmark.jsonl",JSON.stringify({key,ms:Date.now()-start,events,calls})+"\n");
    }
  });
}
main().catch(e=>{console.error(/--cap/.test(e.message)?e.message:"Benchmark failed");process.exitCode=1;}).finally(closeDatabase);
