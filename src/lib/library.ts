import "server-only";
import { cache } from "react";
import { database } from "./database";
import type { Show } from "./catalog";
import { MIN_SHARE } from "../../scripts/sources/parse";

type Entry=Show & {seasons:number;license:string;licenseUrl:string};
export async function library(all=false,slug?:string){
  const {rows}=await database().query<Entry>(`
    select slug,tvmaze_id id,name,year,coalesce(image,'') image,
      coalesce(wikipedia_title,'') wiki,coalesce(fandom_domain,'') fandom,
      fandom_license license,fandom_license_url "licenseUrl",slug file,
      (select count(distinct e->>'season')::int from jsonb_array_elements(episodes) e) seasons,
      case when kind='film' then (select jsonb_agg(e->>'title') from jsonb_array_elements(episodes) e) end films
    from lasttime.show_sources where ready and ($1 or coverage>=$2)
      and ($3::text is null or slug=$3) order by name`,[all,MIN_SHARE,slug??null]);
  return rows;
}
export const lookup=cache(async(slug:string)=>(await library(true,slug))[0]);
