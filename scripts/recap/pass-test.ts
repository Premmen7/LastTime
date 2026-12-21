import {readFileSync,writeFileSync,openSync,closeSync,unlinkSync} from "node:fs";
import {closeDatabase} from "../../src/lib/database";
import {cases} from "./benchmark-cases";
import type {Choice} from "../../src/lib/catalog";
import {loadEvidence} from "../sources/storage";
import {prepare} from "./sources";
import {BudgetStop,Ledger,maximum} from "./budget";
import {sonnet} from "./engine";
import {provider,type Charge,type Request} from "./messages";
import {type Story,type Decision,guard,references,verifyDraft} from "./story";
import type {EpisodeNotes} from "./notes";
import {generateRecap} from "../../src/lib/recap-service";

const dir="data/recap-test/",lock=dir+"pass-test.lock.json";
const read=(file:string)=>JSON.parse(readFileSync(dir+file+".json","utf8"));
const save=(file:string,result:object)=>writeFileSync(dir+file+".json",JSON.stringify(result,null,2));
type Snapshot={q:Choice;i:number;s?:Story;notes:EpisodeNotes[];lines:{passages:{id:string;text:string}[]}[]};
async function main(){
  process.loadEnvFile(".env.local");
  const ledger=new Ledger(dir+"pass-budget.json",2);
  const replay=process.argv.includes("--replay");
  const baseline:Snapshot[]=replay?read("pass-baseline"):[];
  const batch=Number(process.argv.find(a=>a.startsWith("--batch="))?.split("=")[1]??1);
  // Run long histories first, while there is room for their full preflight holds.
  for(const i of [2,3,1,4,5,6,7]){
    const ids=process.argv.slice(2).filter(arg=>/^\d+$/.test(arg)).map(Number);
    if(ids.length&&!ids.includes(i))continue;
    const old=baseline.find(d=>d.i===i);
    if(replay&&!old?.s)continue;
    const key=replay?"replay-"+batch+"-"+i:"pass-"+batch+"-"+i;
    if(ledger.entries.some(e=>e.key===key)||ledger.held||ledger.total>=2e9)continue;
    const q=old?.q??cases[i-1];
    const input=prepare(await loadEvidence(q.slug),{show:q.slug,...q});
    const calls:Charge[]=[],feedback:string[]=[],decisions:Decision[]=[];
    const start=Date.now(),row=ledger.start(key,replay?"replay":"benchmark");
    const signal=AbortSignal.timeout(240000);
    const hooks={
      reserve:(r:Request)=>ledger.reserve(row,Math.max(maximum(sonnet,r),maximum(r.model,r))),
      record:async(c:Charge)=>{calls.push(c);save(key,{q,calls,feedback,decisions});}
    };
    let rejected:Story|undefined;
    try{
      if(replay&&old?.s){
        const s=old.s;
        for(const line of old.lines)for(const p of line.passages)
          if(!input.sources.some(e=>e.passages.some(v=>v.id===p.id&&v.text===p.text)))throw Error("Snapshot changed");
        const refs=references(input,old.notes);
        const issues=await verifyDraft(input,s,refs,provider(process.env.ANTHROPIC_API_KEY!,signal,hooks),false,
          {decisions,escalate:true,known:old.notes.flatMap(n=>n.cast.map(c=>c.name))});
        save(key,{q,calls,decisions,issues,structure:guard(input,s)});
        ledger.finish(row,"reviewed",Date.now()-start);
      }else{
        const doc=await generateRecap(q,input,{signal,...hooks,decisions,
          onRetry:(reason,story)=>{feedback.push(reason);rejected=story;console.log(key,reason.slice(0,240));}});
        save(key,{q,decisions,feedback,...doc});
        ledger.finish(row,"passed",Date.now()-start);
      }
    }catch(e){
      const failure=e instanceof BudgetStop?"budget":e instanceof Error?e.message:"unknown";
      save(key,{q,calls,decisions,feedback,failure,rejected});
      ledger.finish(row,"failed",Date.now()-start,failure);
      if(ledger.held||e instanceof BudgetStop)break;
    }
  }
}
closeSync(openSync(lock,"wx"));
main().catch(e=>{console.error(e.name,e.code);process.exitCode=1;}).finally(async()=>{unlinkSync(lock);await closeDatabase();});
