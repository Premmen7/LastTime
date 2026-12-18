import {readFile,writeFile} from "node:fs/promises";
import {closeDatabase,database} from "../../src/lib/database";
import {discover} from "./discover";
import {MIN_PLOT_WORDS,MIN_SHARE} from "./parse";

async function report(ids:number[],failed:Map<number,string>){
  const {rows}=await database().query(`select tvmaze_id,name,coverage,jsonb_array_length(episodes) total,
    (select count(*)::int from jsonb_array_elements(episodes) e where (e->>'words')::int >= $2) passing,
    (select percentile_cont(.5) within group(order by (e->>'words')::int) from jsonb_array_elements(episodes) e) median,
    count(*) filter(where provider='wikipedia_article') articles,count(*) filter(where provider='wikipedia_table') tables,
    count(*) filter(where provider='fandom') fandom,jsonb_array_length(issues) issues
    from lasttime.show_sources s left join lasttime.episode_sources using(slug)
    where tvmaze_id=any($1) and ready group by s.slug`,[ids,MIN_PLOT_WORDS]);
  const hidden=rows.filter(r=>r.coverage<MIN_SHARE).length;
  const sum=(column:string)=>rows.reduce((n,r)=>n+Number(r[column]),0);
  const lines=["# Episode source coverage","",rows.length+" of "+ids.length+" ingested · "+hidden+" hidden · "+failed.size+" failed.",
    "",(rows.length-hidden)+" visible shows. "+sum("passing")+" of "+sum("total")+" episodes pass after filtering. Sources include "+sum("articles")+" Wikipedia article plots, "+sum("tables")+" table summaries and "+sum("fandom")+" Fandom plots. Counts overlap.","",
    "Library threshold: "+MIN_SHARE*100+"% of numbered episodes with at least "+MIN_PLOT_WORDS+" filtered words. Article replaces table, licensed Fandom supplements it. Individual stops also require every earlier episode to pass. Issues include skipped wikis and unmatched titles.","",
    "| Show | Episodes | Article | Table | Fandom | Median words | Pass | Library | Issues |","|---|---:|---:|---:|---:|---:|---:|---|---:|"];
  for(const id of ids){
    const r=rows.find(r=>r.tvmaze_id===id);
    lines.push(r?[ "",r.name,r.total,r.articles,r.tables,r.fandom,r.median,(100*r.coverage).toFixed(1)+"%",r.coverage<MIN_SHARE?"Hidden":"Visible",r.issues,""].join(" | ").trim():
      "| TVmaze "+id+" | — | — | — | — | — | — | "+(failed.get(id)??"Pending")+" | — |");
  }
  await writeFile("data/audit/COVERAGE.md",lines.join("\n")+"\n");
}
async function main(){
  process.loadEnvFile(".env.local");
  const ids:number[]=JSON.parse(await readFile(process.argv.slice(2).find(a=>!a.startsWith("--"))??"data/seed-shows.json","utf8"));
  if(!Array.isArray(ids)||!ids.every(id=>Number.isSafeInteger(id)&&id>0))throw Error("Expected an array of TVmaze IDs");
  // Clear expired response blobs, including one-off TVmaze searches.
  await database().query("delete from lasttime.source_responses where fetched_at<=now()-interval '7 days'");
  const failed=new Map<number,string>();
  for(const id of new Set(ids)){
    try{console.log(id,await discover(id,async message=>{console.log(id,message);},process.argv.includes("--reparse")));}
    catch(error){const reason=error instanceof Error?error.message:"ingest failed";failed.set(id,"Failed");console.warn(id,reason); }
    await report(ids,failed);
  }
  if(failed.size)process.exitCode=1;
}
main().catch(e=>{console.error(e.message);process.exitCode=1;}).finally(closeDatabase);
