import { randomUUID } from "node:crypto";
import type { PoolClient } from "pg";
import { database } from "./database";
import { digest } from "./usage";
import { discover } from "../../scripts/sources/discover";

export const dailyAdds=20,hourlyAdds=3;
const expire="update lasttime.ingests set stage='failed',progress='Import timed out. Please try again.' where stage='running' and expires<=now()";
export async function startIngest(db:PoolClient, tv:number, ip:string){
  await db.query("select pg_advisory_xact_lock(767791023)");
  await db.query(expire);
  const done=await db.query("select slug from lasttime.show_sources where tvmaze_id=$1 and ready",[tv]);
  if(done.rowCount)return {slug:String(done.rows[0].slug)};
  const resume=await db.query(`update lasttime.ingests set stage='running',expires=now()+interval '265 seconds'
    where tvmaze_id=$1 and stage='waiting' returning id`,[tv]);
  if(resume.rowCount)return {id:String(resume.rows[0].id),start:true};
  const current=await db.query("select id from lasttime.ingests where tvmaze_id=$1 and stage='running'",[tv]);
  if(current.rowCount)return {id:String(current.rows[0].id)};
  const hash=digest(ip.replace(/^::ffff:/i,""));
  const {rows:[counts]}=await db.query(`select
    count(*) filter(where created >= (date_trunc('day',now() at time zone 'America/Toronto') at time zone 'America/Toronto')) as daily,
    count(*) filter(where ip=$1 and created>now()-interval '1 hour') as hourly
    from lasttime.ingests where created>=now()-interval '26 hours'`,[hash]);
  if(Number(counts.daily)>=dailyAdds)return {error:"New shows are paused for today."};
  if(Number(counts.hourly)>=hourlyAdds)return {error:"This network has added three shows this hour. Please try again later."};
  // Expired source responses are never read again. The seed script clears them too.
  await db.query("delete from lasttime.source_responses where fetched_at<=now()-interval '7 days'");
  const id=randomUUID();
  await db.query(`insert into lasttime.ingests(id,tvmaze_id,ip,expires,stage,progress)
    values($1,$2,$3,now()+interval '265 seconds','running','Finding episodes')`,[id,tv,hash]);
  return {id,start:true};
}

export async function ingestStatus(id:string){
  const db=database();
  await db.query(expire+" and id=$1",[id]);
  const {rows}=await db.query("select stage,progress,slug from lasttime.ingests where id=$1",[id]);
  return rows[0];
}
export async function runIngest(id:string,tv:number){
  const db=database();
  const update=async(stage:string,progress:string,slug?:string)=>{
    const result=await db.query(`update lasttime.ingests set stage=$2,progress=$3,slug=$4
      where id=$1 and stage='running' and expires>now()`,[id,stage,progress,slug]);
    if(!result.rowCount)throw Error("Ingest lease expired");
  };
  const deadline=Date.now()+205000;
  const pause=new Error("Continue from the response cache");
  try{
    const slug=await discover(tv,async message=>{
      if(Date.now()>=deadline)throw pause;
      await update("running",message);
    });
    await update("complete","Show added",slug);
  }catch(error){
    if(error===pause)return update("waiting","Continuing the import from saved pages…");
    await update("failed","We couldn’t import this show. Please try again.").catch(()=>{});
  }
}
