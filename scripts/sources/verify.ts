// Only the six requested cases. Keep crash reservations across restarts.
import {mkdirSync,writeFileSync,openSync,closeSync,unlinkSync} from "node:fs";
import {cacheKey,fingerprint} from "../../src/lib/recap-key";
import {episodeId,sizes,type Choice} from "../../src/lib/catalog";
import {closeDatabase,database} from "../../src/lib/database";
import {generateRecap} from "../../src/lib/recap-service";
import {approvedCap,BudgetStop,Ledger,maximum} from "../recap/budget";
import {sonnet} from "../recap/engine";
import {prepare,sufficient} from "../recap/sources";
import {savePremade} from "../recap/premade-cache";
import {loadEvidence} from "./storage";

const cases:Choice[]=[
  {slug:"the-bear",season:1,episode:8,length:"standard"},
  {slug:"breaking-bad",season:4,episode:10,length:"standard"},
  {slug:"breaking-bad",season:5,episode:8,length:"short"},
  {slug:"severance",season:2,episode:7,length:"standard"},
  {slug:"baby-reindeer-52426",season:1,episode:7,length:"standard"},
  {slug:"watchmen-29575",season:1,episode:9,length:"standard"},
];
const folder="data/recap-test",lock=folder+"/sources-test-lock.json";
async function main(){
  const cap=process.argv.includes("--dry-run")||process.argv.includes("--report-only")?5:approvedCap(5);
  process.loadEnvFile(".env.local");
  const db=database();
  const ledger=new Ledger(folder+"/sources-test.json",cap);
  async function report(){
    const lines=["# Full-source recap tests","","Spoilers through each listed stop. The totals include notes, rejected drafts, repeat checks and corrections. Elapsed times sum the recorded runs and exclude manual review. Drafts were reused during testing. These figures measure total test spend, not the price of one request.","",
      "Total charged $"+(ledger.total/1e9).toFixed(7)+" with $"+(ledger.held/1e9).toFixed(7)+" outstanding.",""];
    for(const q of cases){
      const key=cacheKey(q,fingerprint(prepare(await loadEvidence(q.slug),{...q,show:q.slug})));
      const attempts=ledger.entries.filter(e=>e.key.endsWith([q.slug,episodeId(q),q.length].join("-"))),row=attempts.at(-1);
      if(!row||row.key!==key)continue;
      const doc=(await db.query("select document from lasttime.recaps where cache_key=$1",[key])).rows[0]?.document as Awaited<ReturnType<typeof generateRecap>>|undefined;
      const name=(await db.query("select name from lasttime.show_sources where slug=$1",[q.slug])).rows[0]?.name??q.slug;
      lines.push("## "+name+" "+episodeId(q)+" · "+sizes[q.length],"","$"+(attempts.reduce((n,a)=>n+a.spent,0)/1e9).toFixed(7)+" · "+(attempts.reduce((n,a)=>n+(a.ms??0),0)/1000).toFixed(1)+"s · "+(row.status==="reviewed"?"Edited against source passages before final automated verification":row.status)+" · "+attempts.length+" recorded runs","");
      if(doc){
        lines.push(doc.story.premise,"");
        for(const s of doc.story.seasons)lines.push(...(q.length==="short"?[]:["### Season "+s.season,""]),s.paragraph,"");
        lines.push("**Where you left off**","",doc.story.whereYouLeftOff,"","Summarised and changed from the linked contributors’ plots. [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).","","<details><summary>Episode sources · may contain spoilers beyond this stop</summary>","");
        for(const c of doc.recap.credits)lines.push("- "+c.episode+" ["+c.title+"]("+c.url+") · "+c.provider+" · ["+c.license?.text+"]("+c.license?.url+")");
        lines.push("","</details>","");
      }
    }
    writeFileSync("data/audit/RECAPS.md",lines.join("\n").trimEnd()+"\n");
  }
  if(process.argv.includes("--report-only"))return report();
  for(const q of [...cases].sort((a,b)=>b.season-a.season)){
    const key=cacheKey(q,fingerprint(prepare(await loadEvidence(q.slug),{...q,show:q.slug})));
    if(ledger.entries.some(e=>e.key===key && (e.status!=="failed"||!process.argv.includes("--retry-failed"))))continue;
    if(ledger.held||ledger.total>=cap*1e9)break;
    const input=prepare(await loadEvidence(q.slug),{...q,show:q.slug});
    if(!sufficient(input)){console.log(key,"Insufficient plot");continue;}
    if(process.argv.includes("--dry-run")){console.log(key,"eligible");continue;}
    const start=Date.now(),row=ledger.start(key,"sources");
    try{
      const signal=AbortSignal.timeout(180000);
      const reserve=(r:import("../recap/messages").Request)=>ledger.reserve(row,Math.max(maximum(r.model,r),maximum(sonnet,r)));
      const onRetry=(reason:string)=>console.log(q.slug,reason);
      const doc=await generateRecap(q,input,{signal,reserve,onRetry});
      await savePremade(db,doc);
      ledger.finish(row,"saved",Date.now()-start);
    }catch(e){
      ledger.finish(row,"failed",Date.now()-start,e instanceof BudgetStop?"budget":e instanceof Error?e.message:"unknown");
      if(e instanceof BudgetStop)break;
    }
    await report();
  }
  if(!process.argv.includes("--dry-run"))await report();
}
mkdirSync(folder,{recursive:true});
closeSync(openSync(lock,"wx"));
main().catch(e=>{console.error(e.name,/--cap/.test(e.message)?e.message:"");process.exitCode=1;}).finally(async()=>{unlinkSync(lock);await closeDatabase();});
