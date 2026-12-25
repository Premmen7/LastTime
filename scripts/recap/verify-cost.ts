import {existsSync,openSync,closeSync,unlinkSync,writeFileSync,mkdirSync} from "node:fs";
import {closeDatabase} from "../../src/lib/database";
import {episodeId} from "../../src/lib/catalog";
import {generateRecap} from "../../src/lib/recap-service";
import {prepare} from "./sources";
import {loadEvidence} from "../sources/storage";
import {approvedCap,BudgetStop,Ledger,maximum} from "./budget";
import {sonnet} from "./engine";
import type {Story} from "./story";
import type {Charge} from "./messages";

import {cases} from "./benchmark-cases";
const dir="data/recap-test",path=dir+"/verification-budget.json",lock=path+".lock.json";
async function main(){
  const cap=approvedCap(3);
  process.loadEnvFile(".env.local");
  const ledger=new Ledger(path,cap);
  // The ledger includes all historical holds in every new per-call authorization.
  const carried=ledger.held;
  const selected=process.argv.slice(2).filter(a=>!a.startsWith("--")).map(Number);
  for(const [i,q] of cases.entries()){
    if(selected.length&&!selected.includes(i+1))continue;
    const key=[q.slug,episodeId(q),q.length,i+1].join("-");
    const file=dir+"/verification-"+(i+1)+"-"+(ledger.entries.filter(e=>e.key===key).length+1)+".json";
    const prior=ledger.entries.filter(e=>e.key===key);
    if(!process.argv.includes("--benchmark") && prior.length && (prior.at(-1)?.status!=="failed"||!process.argv.includes("--retry")))continue;
    if(existsSync(file)&&!prior.length)throw Error("Missing run ledger");
    if(ledger.held>carried||ledger.total+ledger.held>=cap*1e9)break;
    const input=prepare(await loadEvidence(q.slug),{...q,show:q.slug});
    const row=ledger.start(key,"verification");
    const calls:Charge[]=[],feedback:string[]=[];
    let rejected:Story|undefined;
    const start=Date.now();
    const persist=(result:object={})=>writeFileSync(file,JSON.stringify({q,calls,feedback,...result},null,2)+"\n");
    try{
      const doc=await generateRecap(q,input,{signal:AbortSignal.timeout(240000),
        reserve:r=>ledger.reserve(row,Math.max(maximum(sonnet,r),maximum(r.model,r))),
        record:async call=>{calls.push(call);persist();},
        onRetry:(reason,story)=>{rejected=story;feedback.push(reason);console.log(q.slug,reason.slice(0,600));persist();}});
      persist({story:doc.story,recap:doc.recap,fingerprint:doc.fingerprint,ms:doc.ms,notesMs:doc.notesMs,created:doc.created,version:doc.version});
      ledger.finish(row,"passed",Date.now()-start);
    }catch(e){
      const reason=e instanceof BudgetStop?"budget":e instanceof Error?e.message:"unknown";
      persist({failure:reason,rejected});
      ledger.finish(row,"failed",Date.now()-start,reason);
      if(e instanceof BudgetStop||ledger.held>carried)break;
    }
  }
}
mkdirSync(dir,{recursive:true});
closeSync(openSync(lock,"wx"));
main().catch(e=>{console.error(e.name,/--cap/.test(e.message)?e.message:"");process.exitCode=1;}).finally(async()=>{unlinkSync(lock);await closeDatabase();});
