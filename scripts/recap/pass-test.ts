import {readFileSync,writeFileSync,openSync,closeSync,unlinkSync,existsSync,mkdirSync} from "node:fs";
import {closeDatabase,database} from "../../src/lib/database";
import {archivedCases,benchmarkCases,filmCases} from "./benchmark-cases";
import {evidence,loadEvidence} from "../sources/storage";
import {collectSeries,type Series} from "../sources/films";
import {cacheIn} from "../sources/local-cache";
import {prepare,sufficient,type Input} from "./sources";
import {approvedCap,BudgetStop,Ledger,maximum} from "./budget";
import {sonnet,model} from "./engine";
import {provider,type Charge,type Request} from "./messages";
import {type Story,type Decision,finishStory,references,verifyDraft,VerificationError} from "./story";
import {createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
import {storyRequest} from "./messages";
import {type EpisodeNotes} from "./notes";
import {savePremade} from "./premade-cache";
import {pool} from "./pipeline";
import {cached} from "../../src/lib/usage";
import {cacheKey,fingerprint} from "../../src/lib/recap-key";
import {deepStrictEqual} from "node:assert";
import {generateRecap} from "../../src/lib/recap-service";
import {notesVersion} from "../../src/lib/recap-version";

const dir="data/recap-test/",lock=dir+"single-test.lock.json";
const read=(file:string)=>JSON.parse(readFileSync(dir+file+".json","utf8"));
const save=(file:string,result:object)=>writeFileSync(dir+file+".json",JSON.stringify(result,null,2));
type Snapshot={i:number;s?:Story;notes:EpisodeNotes[]};
async function historical(input:Input,slug:string,version:string){
  const {rows}=await database().query<{episode:string;notes:EpisodeNotes;digest:string}>(
    "select episode, notes,digest from lasttime.episode_notes where slug=$1 and version=$2 and episode=any($3::text[]) and notes is not null",
    [slug,version,input.sources.map(s=>s.episode)]);
  const v3=version.startsWith("notes-v3-");
  // Replay the archived fingerprints without executing historical code.
  const revision=v3?"56a24db":"4a538ee";
  const previous=execFileSync("git",["show",revision+":scripts/recap/notes.ts"],{encoding:"utf8"});
  const prompt=(name:string)=>previous.match(new RegExp("const "+name+'=(?:factPrompt\\+)?"([^"\\n]*)";'))?.[1]??"";
  return input.sources.map(source=>{
    const hits=rows.filter(r=>r.episode===source.episode);
    const windows=source.passages.map((p,i)=>({...p,neighbours:source.passages.slice(Math.max(0,i-2),i+3)
      .filter(q=>q.provider===p.provider&&q!==p&&Math.abs(Number(p.id.split(".")[1])-Number(q.id.split(".")[1]))<=2).map(q=>q.id)}));
    const expected=createHash("sha256").update(JSON.stringify([version,
      storyRequest("notes",prompt("notePrompt"),"",{},"standard"),
      storyRequest("notecheck",prompt("factPrompt")+prompt("noteCheckPrompt"),"",{},"standard"),
      v3?source.passages.map(({id,text,provider})=>({id,text,provider})):windows])).digest("hex");
    const row=hits.find(r=>r.digest===expected);
    if(!row)throw Error("Cannot uniquely identify "+source.episode+" from "+hits.length+" snapshots");
    return {...row.notes,episode:row.episode};
  });
}

// Exercise the real save/read path without publishing test documents or
// relying on production cache contents. The transaction is always rolled back.
async function repeat(first:string,input:Input){
  if(!existsSync(dir+first+".json"))return;
  const prior=read(first);
  if(!prior.story||!prior.recap||prior.fingerprint!==fingerprint(input))return;
  const client=await database().connect();
  try{
    await client.query("begin");
    await client.query("create temporary table saved_test (like lasttime.recaps including all) on commit drop");
    const db=Object.create(client);
    db.query=(sql:string,values:unknown[])=>client.query(sql.replaceAll("lasttime.recaps","pg_temp.saved_test"),values);
    await savePremade(db,{...prior.q,recap:prior.recap,fingerprint:prior.fingerprint});
    const hit=await cached(cacheKey(prior.q,prior.fingerprint),db);
    deepStrictEqual(hit,prior.recap);
    return prior;
  }finally{
    try{await client.query("rollback");}finally{client.release();}
  }
}

// Film plots come from the local import cache, so they can be tested before
// the series is added to the live library.
async function sourcesFor(slug:string){
  if(!filmCases.some(f=>f.slug===slug))return loadEvidence(slug);
  cacheIn("data/source-cache");
  const list:Series[]=JSON.parse(readFileSync("data/seed-films.json","utf8"));
  const found=await collectSeries(list.find(s=>s.slug===slug)!);
  return evidence(found.name,found.episodes,found.sources);
}
async function main(){
  process.loadEnvFile(".env.local");
  const replay=process.argv.includes("--replay"),dry=process.argv.includes("--dry");
  if(!replay&&!process.argv.includes("--generate"))throw Error("Select --replay or --generate");
  const run=process.argv.find(a=>a.startsWith("--run="))?.slice(6);
  if(!replay&&(!run||!/^\w[\w-]{0,40}$/.test(run)))throw Error("Provide --run=NAME to resume a guarded benchmark");
  const prefix=replay?"single":"lengths-"+run;
  const limit=dry?1.50:approvedCap(1.50);
  const ledger=new Ledger(dir+prefix+"-budget.json",limit);
  const baseline:Snapshot[]=replay?read("pass-baseline"):[];
  const order=[1,7,8,9,6,2,3,4,5];
  const matrix=benchmarkCases()
    .sort((a,b)=>order.indexOf(a.number)-order.indexOf(b.number));
  const requests=replay?[1,2,3].flatMap(batch=>archivedCases.map((q,index)=>({batch,q,i:index+1}))):
    matrix.map(({choice:q,number:i})=>({batch:0,q,i}));
  // The ledger is synchronous, so parallel requests can't exceed the cap.
  let stopped=ledger.held>0||ledger.entries.some(e=>e.reason==="budget");
  const runOne=async({batch,q,i}:typeof requests[number])=>{
    const key=replay?"single-replay-"+batch+"-"+i:prefix+"-"+q.length+"-"+i;
    if(ledger.entries.some(e=>e.key===key))return;
    if(stopped||ledger.total>=limit*1e9)return;
    if(existsSync(dir+key+".json"))throw Error("Missing ledger for "+key);
    const old=baseline.find(d=>d.i===i);
    const file=batch===1?"verification-5-5":"pass-"+batch+"-"+i;
    if(batch===3&&!existsSync(dir+file+".json"))return;
    const saved:Story|undefined=!replay?undefined:batch===1?(i===5?read(file).story:old?.s):read(file).rejected;
    if(replay&&!saved)return;
    const input=prepare(await sourcesFor(q.slug),{show:q.slug,...q});
    const notes=replay?(batch===1&&old?old.notes:await historical(input,q.slug,batch===1?"notes-v3-"+model:notesVersion)):undefined;
    const refs=notes?references(input,notes,true):[];
    if(dry){
      if(!saved)console.log(key,q.slug,q.season,q.episode,q.length,input.sources.length+" sources",sufficient(input)?"ready":"NOT READY");
      if(saved)await verifyDraft(input,saved,refs,async(_,req)=>{
        const {rows}=JSON.parse(req.messages[0].content[1].text.split("\n").at(-1)!);
        console.log(key,rows.length,refs.length);
        return {checks:rows.map(({index}:{index:number})=>({index,supported:false,reason:"dry"}))};
      });
      return;
    }
    if(!replay&&i===7){
      const started=Date.now();
      const prior=await repeat(prefix+"-"+q.length+"-1",input);
      if(prior){
        const row=ledger.start(key,"cache");
        save(key,{...prior,calls:[],cached:true});
        ledger.finish(row,"passed",Date.now()-started);
        return;
      }
    }
    const calls:Charge[]=[],decisions:Decision[]=[],removed:string[]=[];
    let rejected:Story|undefined;
    const start=Date.now(),row=ledger.start(key,replay?"replay":"benchmark");
    const signal=AbortSignal.timeout(210000);
    const hooks={
      reserve:(r:Request)=>ledger.reserve(row,Math.max(maximum(sonnet,r),maximum(r.model,r))),
      record:async(c:Charge)=>{calls.push(c);save(key,{q,calls,decisions});}
    };
    try{
      let story:Story,recap,fingerprint;
      if(saved){
        decisions.push(...await verifyDraft(input,saved,refs,provider(process.env.ANTHROPIC_API_KEY!,signal,hooks)));
        story=finishStory(input,saved,decisions,refs);
      }else{
        ({story,recap,fingerprint}=await generateRecap(q,input,{signal,...hooks,decisions,onRetry:(reason,draft)=>{
          if(/^(Removed before|Draft blocked)/.test(reason)){removed.push(reason);rejected=draft;}
        }}));
      }
      save(key,{q,decisions,calls,removed,story,notes,recap,fingerprint});
      ledger.finish(row,"passed",Date.now()-start);
    }catch(e){
      const failure=e instanceof BudgetStop?"budget":e instanceof Error?e.message:"unknown";
      save(key,{q,calls,decisions,removed,rejected,failure,notes});
      ledger.finish(row,"failed",Date.now()-start,failure);
      // An unsettled hold means the real cost is unknown, so start nothing new.
      if(row.holds.some(Boolean)||e instanceof BudgetStop){stopped=true;return;}
      if(!(e instanceof VerificationError)&&!/^Incomplete (write|check|fix|recheck) response$/.test(failure)){stopped=true;throw e;}
    }
  };
  // One show and stop per worker. The repeat at stop 7 follows stop 1, so it
  // reads the finished copy, and lengths at a stop share the prompt cache.
  const groups=new Map<string,typeof requests>();
  for(const r of requests){
    const id=[r.batch,r.q.slug,r.q.season,r.q.episode].join("-");
    groups.set(id,[...groups.get(id)??[],r]);
  }
  await pool([...groups.values()],replay||dry?1:3,async group=>{for(const r of group)await runOne(r);});
}
mkdirSync(dir,{recursive:true});
closeSync(openSync(lock,"wx"));
main().catch(e=>{console.error(e.name,e.message.slice(0,110));process.exitCode=1;}).finally(async()=>{unlinkSync(lock);await closeDatabase();});
