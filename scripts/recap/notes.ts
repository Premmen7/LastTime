import { createHash, randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { database } from "../../src/lib/database";
import { notesVersion } from "../../src/lib/recap-version";
import { storyRequest, type Send } from "./messages";
import { hints, type Input } from "./sources";

export type Person={name:string;role:string};
export type Notes={notes:string[];cast:Person[]};
export type EpisodeNotes=Notes & {episode:string};
type Source=Input["sources"][number];
const instructions="Distill this single episode into exactly four short chronological notes (never more than six). Preserve precise causes, stakes, " +
  "reveals, deaths, relationships, obligations and the actual ending. Explain why each turn matters only if the passages say so. " +
  "Name the people involved, distinguish plans and attempts from completed outcomes, label flashbacks. Never turn an interrupted attack into a death. Preserve what the victim does afterward. Cover the main arc in at most 80 words total. " +
  "In cast give the 2–5 main people named here and their explicit roles or relationships as of this episode, 2–7 words each. "+
  "No deductions or episode codes. Don't complete fragments with outside knowledge.";

export function validateNotes(input:Input,index:number,value:Notes){
  if(!Array.isArray(value?.notes) || !Array.isArray(value.cast) || value.notes.length<3 || value.notes.length>6 ||
    [...value.notes,...value.cast.flatMap(p=>[p.name,p.role])].some(t=>typeof t!=="string" ||
      !t.trim() || hints(t) || input.laterNames(t,index).length))
    throw new Error("Invalid episode notes "+input.sources[index].episode+" count="+value?.notes?.length);
  return {episode:input.sources[index].episode,notes:value.notes,cast:value.cast};
}

export async function createNotes(input:Input,index:number,send:Send){
  const source=input.sources[index];
  if(!source?.passages.length) throw new Error("No eligible episode evidence");
  const text=source.passages.map(p=>p.text).join("\n");
  for(let i=0;i<2;i++){
    const task=instructions+" Use exact name spellings from this one episode only, without adding surnames. Begin each note with a name used in the passages."+
      (i ? " Previous output was unsafe or malformed. Use three brief notes and only directly stated names and roles." : "");
    const result=await send("notes",storyRequest("notes",task,text,{},input.stop.length)) as Notes;
    try {return validateNotes(input,index,result);}
    catch(e){if(i) throw e;}
  }
  throw new Error("Invalid notes");
}
export function digest(source:Source){
  return createHash("sha256").update(JSON.stringify(source.passages)).digest("hex");
}

// Claim only the precise episode being written. No open transaction or
// connection is needed while the provider is working.
export async function episodeNotes(slug:string,input:Input,send:Send,signal:AbortSignal,db:Pick<ReturnType<typeof database>,"query">=database()) {
  const hashes=input.sources.map(digest);
  const {rows}=await db.query<{episode:string;digest:string;notes:Notes}>(
    `select episode,digest,notes from lasttime.episode_notes
     where slug=$1 and version=$2 and episode=any($3::text[]) and notes is not null`,
    [slug,notesVersion,input.sources.map(s=>s.episode)]);
  const ready=new Map(rows.map(row=>[row.episode,row]));
  const result:EpisodeNotes[]=[];
  async function load(index:number){
    const {episode}=input.sources[index];
    const cached=ready.get(episode);
    if(cached?.digest===hashes[index]) return validateNotes(input,index,cached.notes);
    const key=[slug,episode,notesVersion,hashes[index],randomUUID()];
    for(;;){
      signal.throwIfAborted();
      const claim=await db.query(`insert into lasttime.episode_notes(slug,episode,version,digest,owner,expires)
        values ($1,$2,$3,$4,$5,now()+interval '90 seconds') on conflict(slug,episode,version,digest)
        do update set owner=$5,expires=excluded.expires where episode_notes.notes is null and episode_notes.expires<now()`,key);
      if(claim.rowCount){
        try{
          const notes=await createNotes(input,index,send);
          await db.query(`update lasttime.episode_notes set notes=$6,owner=null,expires=null
            where slug=$1 and episode=$2 and version=$3 and digest=$4 and owner=$5`,[...key,notes]);
          return notes;
        }catch(e){
          await db.query("delete from lasttime.episode_notes where slug=$1 and episode=$2 and version=$3 and digest=$4 and owner=$5 and notes is null",key);
          throw e;
        }
      }
      const hit=await db.query("select notes from lasttime.episode_notes where slug=$1 and episode=$2 and version=$3 and digest=$4",key.slice(0,4));
      if(hit.rows[0]?.notes) return validateNotes(input,index,hit.rows[0].notes);
      await delay(700,undefined,{signal});
    }
  }
  let cursor=0;
  let error:unknown;
  await Promise.all(Array.from({length:6},async()=>{
    while(cursor<input.sources.length && !error){
      const index=cursor++;
      try {result[index]=await load(index);} catch(e){error=e;}
    }
  }));
  if(error) throw error;
  return result;
}
