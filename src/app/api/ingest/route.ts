import {after,type NextRequest} from "next/server";
import {jsonPost,visitorIp} from "@/lib/request";
import {transaction} from "@/lib/database";
import {ingestStatus,runIngest,startIngest} from "@/lib/ingests";

export const maxDuration=300;
const reply=(value:unknown,status=200)=>Response.json(value,{status,headers:{"Cache-Control":"no-store"}});
export async function POST(req:NextRequest){
  const ip=visitorIp("127.0.0.1",req.headers.get("x-vercel-forwarded-for")??undefined);
  if(!jsonPost(req)||!ip)return reply({error:"Open LastTime to add a show."},403);
  const tv=(await req.json().catch(()=>null))?.id;
  if(!Number.isSafeInteger(tv)||tv<=0||tv>2147483647)return reply({error:"Invalid show."},400);
  const job=await transaction(db=>startIngest(db,tv,ip));
  if(job.error)return reply(job,429);
  if(job.start)after(()=>runIngest(job.id,tv));
  return reply(job,job.slug?200:202);
}
export async function GET(req:NextRequest){
  const id=req.nextUrl.searchParams.get("job");
  if(!id||!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(id))return reply({},400);
  const result=await ingestStatus(id);
  return result?reply(result):reply({error:"Import expired."},410);
}
