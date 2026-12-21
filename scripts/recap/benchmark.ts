// npx tsx scripts/recap/benchmark.ts --save [case numbers]
import { appendFileSync, mkdirSync } from "node:fs";
import { loadEvidence } from "../sources/storage";
import {cacheKey,fingerprint} from "../../src/lib/recap-key";
import { type Choice } from "../../src/lib/catalog";
import { closeDatabase, database } from "../../src/lib/database";
import { generateRecap } from "../../src/lib/recap-service";
import { ProviderError, type Charge } from "./messages";
import { pool } from "./pipeline";
import { savePremade } from "./premade-cache";
import { prepare } from "./sources";
import { VerificationError } from "./story";

const all=(slug:string,season:number,episode:number):Choice[]=>
  (["standard","short","detailed"] as const).map(length=>({slug,season,episode,length}));
const choices:Choice[]=[
  ...all("the-bear",1,8),...all("breaking-bad",2,2),...all("breaking-bad",4,10),
  {slug:"breaking-bad",season:5,episode:8,length:"short"},
  {slug:"severance",season:2,episode:7,length:"standard"},
];
async function main(){
  process.loadEnvFile(".env.local");
  mkdirSync("data/recap-test",{recursive:true});
  const save=process.argv.includes("--save");
  const ids=process.argv.slice(2).filter(a=>a!=="--save").map(Number);
  const selected=choices.filter((_,i)=>!ids.length || ids.includes(i+1));
  const db=database();

  await pool(selected,3,async q=>{
    const input=prepare(await loadEvidence(q.slug),{...q,show:q.slug});
    const key=cacheKey(q,fingerprint(input));
    if(save && (await db.query("select 1 from lasttime.recaps where cache_key=$1",[key])).rowCount){
      console.log(key,"cached");return;
    }
    const start=Date.now();
    const calls:Charge[]=[];
    const events:string[]=[];
    try {
      const doc=await generateRecap(q,input,{
        signal:AbortSignal.timeout(180000),record:async call=>{calls.push(call);},onRetry:r=>events.push(r),
      });
      if(save) await savePremade(db,doc);
      console.log(key,doc.ms,doc.usd,events,doc.story.seasons.map(s=>s.paragraph).join(" ").split(/\s+/).length);
    } catch(e){
      const reason=e instanceof ProviderError || e instanceof VerificationError ? e.message : "Notes or storage error";
      events.push(reason);
      console.error(key,events);
      process.exitCode=1;
    } finally {
      appendFileSync("data/recap-test/story-benchmark.jsonl.tmp",JSON.stringify({key,ms:Date.now()-start,events,calls})+"\n");
    }
  });
}
main().catch(()=>{console.error("Benchmark failed");process.exitCode=1;}).finally(closeDatabase);
