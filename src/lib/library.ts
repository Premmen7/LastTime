import "server-only";
import { cache } from "react";
import { database } from "./database";
import type { Show } from "./catalog";
import { MIN_PLOT_WORDS, MIN_SHARE } from "../../scripts/sources/parse";

type Entry=Show & {seasons:number;license:string;licenseUrl:string};
// The home page lists a title only if most of it can be recapped, starting from
// its first episode. A gap there would leave nothing to choose.
export async function library(all=false,slug?:string){
  const {rows}=await database().query<Entry>(`
    select slug,tvmaze_id id,name,year,
      coalesce(wikipedia_title,'') wiki,coalesce(fandom_domain,'') fandom,
      fandom_license license,fandom_license_url "licenseUrl",slug file,
      (select count(distinct e->>'season')::int from jsonb_array_elements(episodes) e) seasons,
      (select jsonb_agg(n order by s) from (select (e->>'season')::int s,count(*)::int n from jsonb_array_elements(episodes) e group by 1) t) shape,
      case when kind='film' then (select jsonb_agg(e->>'title') from jsonb_array_elements(episodes) e) end films
    from lasttime.show_sources where ready and ($1 or coverage>=$2 and coalesce((episodes->0->>'words')::int,0)>=$4)
      and ($3::text is null or slug=$3) order by name`,[all,MIN_SHARE,slug??null,MIN_PLOT_WORDS]);
  return rows;
}
export const lookup=cache(async(slug:string)=>(await library(true,slug))[0]);
