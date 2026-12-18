import type {NextRequest} from "next/server";
import {database} from "@/lib/database";
import {get,tvmaze} from "../../../../scripts/sources/fetch";

type Hit={show:{id:number;name:string;premiered:string|null}};
export async function GET(req:NextRequest){
  const q=req.nextUrl.searchParams.get("q")?.trim();
  if(!q||q.length>100)return Response.json([],{status:400});
  try{
    const results=await get<Hit[]>(tvmaze+"/search/shows?q="+encodeURIComponent(q));
    const {rows}=await database().query("select tvmaze_id,slug from lasttime.show_sources where ready and tvmaze_id=any($1::int[])",
      [results.map(({show})=>show.id)]);
    const saved=new Map(rows.map(r=>[r.tvmaze_id,r.slug]));
    // Never forward TVmaze synopses or unbounded episode metadata.
    return Response.json(results.map(({show:s})=>({id:s.id,name:s.name,year:s.premiered?.slice(0,4),slug:saved.get(s.id)})));
  }catch{return Response.json({error:"TVmaze search is unavailable. Try again shortly."},{status:503});}
}
