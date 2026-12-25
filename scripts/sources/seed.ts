import {readFileSync,renameSync,writeFileSync} from "node:fs";
import {closeDatabase,database} from "../../src/lib/database";
import {collect,saveSources,type Found} from "./discover";
import {collectSeries,type Series} from "./films";
import {cacheIn} from "./local-cache";
import {MIN_PLOT_WORDS,MIN_SHARE} from "./parse";

// Usage: seed.ts [data/seed-shows.json] [--check]
// A list holds TVmaze IDs or film series. --check reads the same sources and
// reports coverage without touching the database. No AI is called.
const folder="data/source-cache";
type Row={name:string;kind:string;slug:string;total:number;passing:number;usable:number;coverage:number;issues:string[];low:string[]};
function summary(f:Found):Row{
  const weak=f.episodes.filter(e=>e.words<MIN_PLOT_WORDS),gap=f.episodes.findIndex(e=>e.words<MIN_PLOT_WORDS);
  return {name:f.name,kind:f.kind,slug:f.slug,total:f.episodes.length,passing:f.episodes.length-weak.length,
    usable:gap<0?f.episodes.length:gap,coverage:f.coverage,issues:f.issues,
    low:weak.map(e=>e.season+"x"+e.episode+" "+e.title+": "+e.words)};
}
async function coverage(){
  // The saved share depends on the minimum, so a new minimum changes every title.
  await database().query(`update lasttime.show_sources set coverage=(select avg(case when (e->>'words')::int>=$1 then 1.0 else 0 end)
    from jsonb_array_elements(episodes) e) where ready and jsonb_array_length(episodes)>0`,[MIN_PLOT_WORDS]);
  const {rows}=await database().query<Omit<Found,"issues">&{issues:string[]}>(
    "select slug,kind,name,episodes,coverage,issues from lasttime.show_sources where ready order by kind desc,name");
  const list=rows.map(r=>summary(r)),shown=(r:Row)=>r.coverage>=MIN_SHARE&&r.usable>0,visible=list.filter(shown);
  const sum=(key:"total"|"usable")=>visible.reduce((n,r)=>n+r[key],0);
  const lines=["# Episode source coverage","",
    visible.filter(r=>r.kind==="show").length+" shows and "+visible.filter(r=>r.kind==="film").length+" film series are visible. "+
      (list.length-visible.length)+" are hidden. "+sum("usable")+" of "+sum("total")+" visible episodes and films can be chosen.","",
    "A title is visible when at least "+MIN_SHARE*100+"% of its aired episodes have "+MIN_PLOT_WORDS+" filtered words, including the first. A stop also needs every earlier episode to pass.","",
    "| Title | Kind | Episodes | Pass | Can be chosen | Library | Issues |","|---|---|---:|---:|---:|---|---:|",
    ...list.map(r=>"| "+[r.name.replaceAll("|","/"),r.kind,r.total,r.passing,r.usable,shown(r)?"Visible":"Hidden",r.issues.length].join(" | ")+" |")];
  writeFileSync("data/audit/COVERAGE.md",lines.join("\n")+"\n");
}
async function main(){
  process.loadEnvFile(".env.local");
  const file=process.argv.slice(2).find(a=>!a.startsWith("--"))??"data/seed-shows.json",check=process.argv.includes("--check");
  const list:(number|Series)[]=JSON.parse(readFileSync(file,"utf8"));
  if(!Array.isArray(list)||!list.every(v=>typeof v==="number"?Number.isSafeInteger(v)&&v>0:typeof v?.slug==="string"))
    throw Error("Expected TVmaze IDs or film series");
  cacheIn(folder);
  const report=folder+"/report-"+file.split(/[\\/]/).at(-1);
  const done:Record<string,Row|{error:string}>={};
  const queue=[...new Map(list.map(v=>[typeof v==="number"?String(v):v.slug,v]))];
  // Each host still gets one request per second. Three titles at once only
  // overlap the waits for different hosts.
  await Promise.all([1,2,3].map(async()=>{
    for(let next=queue.shift();next;next=queue.shift()){
      const [id,item]=next;
      try{
        const found=typeof item==="number"?await collect(item):await collectSeries(item);
        if(!check)await saveSources(found);
        const r=done[id]=summary(found);
        console.log(id,r.name,"|",r.passing+"/"+r.total,"pass |",r.usable,"usable |",r.coverage<MIN_SHARE||!r.usable?"HIDDEN":"visible");
      }catch(error){
        const reason=error instanceof Error?error.message:"failed";
        done[id]={error:reason};process.exitCode=1;console.warn(id,"FAILED",reason);
      }
      writeFileSync(report+".tmp",JSON.stringify(done,null,1));renameSync(report+".tmp",report);
    }
  }));
  if(!check)await coverage();
}
main().catch(e=>{console.error(e.message);process.exitCode=1;}).finally(closeDatabase);
