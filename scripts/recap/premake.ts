// npx tsx scripts/recap/premake.ts --samples | --finales --cap=USD [--retry-failed]
// Uses the site's versioned cache, never the public route or its quotas.
import { mkdirSync, openSync, readFileSync, writeFileSync, closeSync, unlinkSync } from "node:fs";
import { loadEvidence } from "../sources/storage";
import {cacheKey,fingerprint} from "../../src/lib/recap-key";
import { type Choice, type Selection, type Size } from "../../src/lib/catalog";
import { database, closeDatabase } from "../../src/lib/database";
import { generateRecap } from "../../src/lib/recap-service";
import { ProviderError } from "./messages";
import { pool } from "./pipeline";
import { prepare } from "./sources";
import { VerificationError } from "./story";
import { savePremade } from "./premade-cache";
import { approvedCap, BudgetStop, Ledger, maximum } from "./budget";

const shows=["breaking-bad","severance","the-bear","stranger-things","shogun",
  "the-last-of-us","arcane","the-queens-gambit","chernobyl","the-penguin"];
const samples=[
  {slug:"breaking-bad",season:2,episode:2},
  {slug:"breaking-bad",season:4,episode:10},
  {slug:"severance",season:2,episode:7},
];
const group=process.argv[2];
const retry=group==="--samples" && process.argv.includes("--retry-failed");
const folder="data/recap-test";
const lock=folder+"/premake-lock.json";

function acquire(){
  mkdirSync(folder,{recursive:true});
  try {
    const fd=openSync(lock,"wx");
    try { writeFileSync(fd,String(process.pid)); } finally { closeSync(fd); }
  } catch {
    const pid=Number(readFileSync(lock,"utf8"));
    if(!Number.isSafeInteger(pid)||pid<=0) throw new Error("Invalid lock");
    try { process.kill(pid,0); }
    catch(e) {
      if((e as NodeJS.ErrnoException).code==="ESRCH"){unlinkSync(lock);return acquire();}
    }
    throw new Error("Already running");
  }
}

async function main(){
  if(group!=="--samples" && group!=="--finales") throw new Error("Specify --samples or --finales");
  const cap=approvedCap(2);
  process.loadEnvFile(".env.local");
  if(!process.env.ANTHROPIC_API_KEY) throw new Error("Missing API key");
  const ledger=new Ledger(folder+"/premake.json",cap);
  const db=database();
  const slugs=group==="--samples" ? [...new Set(samples.map(q=>q.slug))] : shows;
  const rows=await Promise.all(slugs.map(async slug=>({slug,audit:await loadEvidence(slug)})));
  const data=new Map(rows.map(r=>[r.slug,r.audit]));
  if(data.size!==slugs.length) throw new Error("Incomplete catalogue");
  const plan:Selection[]=group==="--samples" ? samples : slugs.flatMap(slug=>{
    const seasons=new Map<number,number>();
    for(const {season,episode} of data.get(slug)!.episodes) if(season>0 && episode)
      seasons.set(season,Math.max(seasons.get(season)??0,episode));
    return [...seasons].map(([season,episode])=>({slug,season,episode}));
  });
  // Visit one finale per show before moving on to longer histories.
  plan.sort((a,b)=>a.season-b.season);
  let stopped=false;
  const saved=async(key:string)=>(await db.query("select document from lasttime.recaps where cache_key=$1",
    [key])).rows[0]?.document;
  async function make(q:Choice){
    const input=prepare(data.get(q.slug)!,{...q,show:q.slug});
    const key=cacheKey(q,fingerprint(input));
    if(stopped) return;
    if(await saved(key)){console.log("cached",key);return;}
    if(!retry && ledger.entries.some(e=>e.key===key && (e.status==="failed" || e.holds.some(Boolean)))){
      console.log("previously failed or unresolved",key);return;
    }
    if(stopped) return;
    const row=ledger.start(key,group);
    const start=Date.now();
    const finish=(status:string,reason?:string)=>ledger.finish(row,status,Date.now()-start,reason);
    try {
      const doc=await generateRecap(q,input,{
        signal:AbortSignal.timeout(180000),
        reserve:request=>ledger.reserve(row,maximum(request.model,request)),
      });
      finish(await savePremade(db,doc)?"saved":"cached");
    } catch(e) {
      if(e instanceof BudgetStop){stopped=true;finish("paused","budget");return;}
      if(e instanceof VerificationError) return finish("failed",e.message);
      const reason=e instanceof ProviderError ? e.message : "section failed";
      finish("error",reason);
      if(reason==="section failed" || /HTTP (401|403|400)/.test(reason)) stopped=true;
      process.exitCode=1;
    }
  }
  // Reduce concurrent holds near the cap when resuming.
  await pool(plan,ledger.total>1e9 ? 1 : 3,async stop=>{
    const lengths:Size[]=group==="--finales" ? ["standard","short"] :
      stop.slug==="severance" ? ["standard"] : ["standard","short","detailed"];
    for(const length of lengths) await make({...stop,length});
  });
  console.log(stopped?"Paused":"Finished",plan.length,"stops. Total $"+ledger.total/1e9,"held $"+ledger.held/1e9);
}

acquire();
main().catch(err=>{console.error("Pre-generation stopped",err.code??(/--cap/.test(err.message)?err.message:"check configuration or budget"));process.exitCode=1;})
  .finally(async()=>{await closeDatabase();unlinkSync(lock);});
