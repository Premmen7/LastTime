import {database} from "../../src/lib/database";
import {prepare} from "../recap/sources";
import {wordCount,type Episode,type Source} from "./parse";

export type Evidence={show:string;episodes:(Episode & {plots:Source[]})[]};
export function evidence(name:string,episodes:Episode[],plots:Source[]):Evidence{
  return {show:name,episodes:episodes.map(e=>({...e,plots:plots.filter(p=>p.season===e.season&&p.episode===e.episode)}))};
}
// prepare filters each passage at its own episode, independent of the user's later stop.
export function countsFor(data:Evidence){
  const last=data.episodes.at(-1)!;
  const result=prepare(data,{show:data.show,season:last.season,episode:last.episode,length:"standard"});
  return result.sources.map(s=>wordCount(s.passages.map(p=>p.text).join(" ")));
}
export async function loadEvidence(slug:string):Promise<Evidence>{
  const {rows}=await database().query<{name:string;episodes:Episode[];plots:Source[]}>(`
    select name,episodes,coalesce((select jsonb_agg(jsonb_build_object(
      'season',season,'episode',episode,'provider',provider,'page',title,'url',url,
      'revision',revision,'license',jsonb_build_object('text',license_name,'url',license_url),'text',plot))
      from lasttime.episode_sources e where e.slug=s.slug),'[]') plots
    from lasttime.show_sources s where slug=$1 and ready`,[slug]);
  if(!rows.length)throw Error("Show has not been ingested");
  const {name,episodes,plots}=rows[0];
  return evidence(name,episodes,plots);
}
