import {closeDatabase,transaction} from "../../src/lib/database";
import {measured} from "./discover";
import {loadEvidence} from "./storage";
import {wordCount} from "./parse";
import type {Episode} from "../../src/lib/episode-options";

// Usage: share.ts [--save]
// Marks episodes whose article also covers a later part, for shows saved before
// the importer did it. Reads saved text only and is safe to rerun.
process.loadEnvFile(".env.local");
const save=process.argv.includes("--save");
transaction(async db=>{
  const {rows}=await db.query<{slug:string;name:string;year:number;episodes:(Episode&{words:number})[]}>(
    "select slug,name,year,episodes from lasttime.show_sources where ready and kind='show' order by name");
  for(const show of rows){
    const data=await loadEvidence(show.slug),before=data.episodes.flatMap(e=>e.plots);
    const plain=show.episodes.map(e=>{const copy:Episode&{words?:number}={...e};delete copy.words;delete copy.shared;return copy;});
    const found=measured({kind:"show",slug:show.slug,id:null,name:show.name,year:show.year,wiki:{title:null,method:""},
      fan:{domain:null,method:"",license:null},episodes:plain,issues:[],sources:before});
    const added=found.sources.slice(before.length),shared=found.episodes.filter(e=>e.shared);
    if(!shared.length&&!show.episodes.some(e=>e.shared))continue;
    const moved=found.episodes.filter((e,i)=>"words" in e&&e.words!==show.episodes[i].words).length;
    console.log(show.name+": off "+shared.map(e=>"S"+e.season+"E"+e.episode).join(", ")+(added.length?" | text added for "+added.map(s=>"S"+s.season+"E"+s.episode).join(", "):"")+" | counts changed "+moved);
    if(!save)continue;
    await db.query("update lasttime.show_sources set episodes=$2,coverage=$3 where slug=$1",[show.slug,JSON.stringify(found.episodes),found.coverage]);
    for(const s of added)await db.query(`insert into lasttime.episode_sources(slug,season,episode,provider,title,url,revision,license_name,license_url,plot,words)
      values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) on conflict do nothing`,
      [show.slug,s.season,s.episode,s.provider,s.page,s.url,s.revision,s.license.text,s.license.url,s.text,wordCount(s.text)]);
  }
  console.log(save?"Saved.":"Nothing written. Add --save to write.");
}).catch(e=>{console.error("Failed",e.code??e.message);process.exitCode=1;}).finally(closeDatabase);
