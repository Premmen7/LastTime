import { createHash, randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { database } from "../../src/lib/database";
import { notesVersion } from "../../src/lib/recap-version";
import { storyRequest, type Send } from "./messages";
import { hints, type Input } from "./sources";

export type Person={name:string;role:string};
export type EvidenceNote={text:string;ids:string[];contextIds?:string[]};
export type Notes={notes:EvidenceNote[];cast:(Person & {ids:string[]})[]};
export type EpisodeNotes=Notes & {episode:string};
type Source=Input["sources"][number];
export const notePrompt="Resolve pronouns against the adjacent lines. State who did what in each standalone note. Use full names from the episode cast where stated, never infer an identity. Cite the lines resolving names as well as the action. Write 6–8 precise chronological notes (about 150–200 words total). Each note should paraphrase ONE primary line or a pair of adjacent lines. Use short clauses. Always include a note about the very last event in the Wikipedia account. Include ensemble choices, stakes, turning points and how deaths happen. Distinguish proposals from outcomes. Both accounts start at the beginning: finish with the actual final scene of the primary source. Prefer Wikipedia over Fandom. Each note MUST list the exact integer line numbers directly proving ALL its claims. Use 1–4 nearby lines per note. Record up to five named people in cast with one short, explicit occupation or relationship per person (1–5 words). Use the fullest unambiguous name stated by this account. Prefer short occupation nouns, avoid pronouns. Cite a line which DIRECTLY STATES the role, not simply a mention. No actions or backstory in roles. Avoid actor names, headings or episode codes.";
export const factPrompt="Independently check every clause in every item against ONLY the passage IDs allowed for that item. Give one check per index. Copy the original index exactly. Use ONLY IDs listed in each item. Use any subset that proves the statement, ignore unrelated passages. List proving IDs first. If supported, reason MUST be empty and supported true. Otherwise explain the unsupported claim in under ten words before setting supported false. Require direct support for roles, relationships, actors, timing, motives, outcome and cause. Do not infer an agreement from a discussion, a result from a plan or a fact from a character's assertion. Prefer Wikipedia. Accept faithful compression. Mark unsupported if any part lacks evidence. Return only exact supporting passage IDs as strings, and a brief reason for false, empty reason for true.";
const noteCheckPrompt=factPrompt+" Look up context numbers in contextLines, not local IDs. The attached context may resolve identity and antecedents. Require the cited line itself to support the action. Reject unresolved subjects. Passage numbers restart at 1 for each item. Never use evidence from another item. If names differ, require the item’s passages to establish the alias.";
export type Item={index:number;text:string;ids:string[]};
type Result={index:number;supported:boolean;ids:string[];reason:string};
export function verdicts(items:Item[],value:unknown){
  const rows=(value as {checks?:Result[]})?.checks;
  if(!Array.isArray(rows))return items.map(()=>"incomplete check");
  return items.map(item=>{
    const hits=rows.filter(r=>r?.index===item.index);
    if(hits.length!==1)return "missing or duplicate verdict";
    const v=hits[0];
    if(v.supported!==true)return typeof v.reason==="string"&&v.reason.trim()?v.reason:"unsupported claim";
    if(v.reason?.trim())return "ambiguous verdict";
    if(!Array.isArray(v.ids)||!v.ids.length||v.ids.some(id=>!item.ids.includes(id)))return "wrong passage or episode";
    return "";
  });
}
function safe(input:Input,i:number,text:string){
  return typeof text==="string" && !!text.trim()&&!hints(text)&&!input.laterNames(text,i).length;
}
export function validateNotes(input:Input,index:number,value:Notes):EpisodeNotes{
  const source=input.sources[index],allowed=new Set(source.passages.map(p=>p.id));
  const valid=(ids:string[])=>Array.isArray(ids)&&ids.length>0&&ids.every(id=>allowed.has(id));
  if(!Array.isArray(value?.notes)||!value.notes.length||value.notes.length>8||!Array.isArray(value.cast)||
    value.notes.some(n=>!safe(input,index,n.text)||!valid(n.ids))||
    value.cast.some(c=>!safe(input,index,c.name)||!safe(input,index,c.role)||!valid(c.ids)))
    throw new Error("Invalid episode notes "+source.episode);
  function contextual<T extends {ids:string[]}>(n:T){
    const around=[...new Set(source.passages.filter(p=>n.ids.includes(p.id)).flatMap(p=>p.neighbours))].filter(id=>!n.ids.includes(id));
    return around.length?{...n,contextIds:around}:n;
  }
  return {episode:source.episode,notes:value.notes.map(contextual),cast:value.cast.map(contextual)};
}
type Extraction={notes:{text:string;ids:number[]}[];cast:(Person & {ids:number[]})[]};
export async function createNotes(input:Input,index:number,send:Send){
  const source=input.sources[index];
  if(!source?.passages.length)throw new Error("No eligible episode evidence");
  const text=source.passages.map((p,i)=>(i+1)+" "+p.provider+": "+p.text).join("\n");
  function ids(numbers:number[]){
    if(!Array.isArray(numbers)||!numbers.length||numbers.some(n=>!Number.isInteger(n)||!source.passages[n-1]))return [];
    return [...new Set(numbers.map(n=>source.passages[n-1].id))];
  }
  // Suggest additional local evidence when the extractor miscounts a line.
  // Only IDs actually confirmed by the checker survive into the stored note.
  const words=(v:string)=>new Set(v.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu)??[]);
  const terms=source.passages.map(p=>words(p.text));
  function candidates(n:Item){
    const keys=words(n.text);
    const closest=terms.map((set,i)=>({i,score:[...set].filter(t=>keys.has(t)).length/Math.sqrt(set.size||1)}))
      .filter(r=>r.score>0).sort((a,b)=>b.score-a.score).slice(0,2);
    return {...n,ids:[...new Set([...n.ids,...closest.map(r=>source.passages[r.i].id)])]};
  }
  let best:Notes={notes:[],cast:[]};
  for(let round=0;round<2;round++){
    const raw=await send("notes",storyRequest("notes",notePrompt,text,{attempt:round+1},input.stop.length)) as Extraction;
    if(!Array.isArray(raw?.notes)||!Array.isArray(raw.cast))continue;
    const notes=raw.notes.slice(0,8).map(n=>({text:n.text,ids:ids(n.ids)})).filter(n=>n.ids.length&&safe(input,index,n.text));
    if(!notes.length)continue;
    const cast=raw.cast.map(c=>({...c,ids:ids(c.ids)})).filter(c=>c.ids.length&&safe(input,index,c.name)&&safe(input,index,c.role));
    const items=[...notes,...cast.map(c=>({text:c.name+" is "+c.role,ids:c.ids}))].map((n,i)=>candidates({...n,index:i}));
    // Each item carries its own private numbered evidence. A model cannot
    // borrow another note's line number to create a valid citation.
    const local=items.map(item=>({...item,ids:item.ids.map((_,i)=>String(i+1)),
      passages:item.ids.map((id,i)=>{const p=source.passages.find(p=>p.id===id)!;return {id:String(i+1),provider:p.provider,text:p.text,context:p.neighbours.map(id=>source.passages.findIndex(q=>q.id===id)+1)};})}));
    const check=await send("notecheck",storyRequest("notecheck",noteCheckPrompt,
      JSON.stringify({items:local,contextLines:source.passages.map((p,i)=>[i+1,p.text])}),{count:local.length},input.stop.length)) as {checks:Result[]};
    const issues=verdicts(local,check);
    function checked<T extends {ids:string[]}>(n:T,i:number){
      if(issues[i])return [];
      const proof=check.checks.find(c=>c.index===i)!;
      return [{...n,ids:proof.ids.map(id=>items[i].ids[Number(id)-1])}];
    }
    const verified=notes.flatMap(checked);
    const people=cast.flatMap((c,i)=>checked(c,i+notes.length));
    if(verified.length>best.notes.length)best={notes:verified,cast:people};
    if(best.notes.length>=4)break;
  }
  return validateNotes(input,index,best);
}
export function digest(source:Source){
  return createHash("sha256").update(JSON.stringify([
    notesVersion,storyRequest("notes",notePrompt,"",{},"standard"),
    storyRequest("notecheck",noteCheckPrompt,"",{},"standard"),source.passages
  ])).digest("hex");
}

// Claim only the precise episode being written. No open transaction or
// connection is needed while the provider is working.
export async function episodeNotes(slug:string,input:Input,send:Send,signal:AbortSignal,db:Pick<ReturnType<typeof database>,"query">=database()) {
  const hashes=input.sources.map(digest);
  const {rows}=await db.query<{episode:string;digest:string;notes:Notes}>(
    `select episode,digest,notes from lasttime.episode_notes
     where slug=$1 and version=$2 and episode=any($3::text[]) and notes is not null`,
    [slug,notesVersion,input.sources.map(s=>s.episode)]);
  const ready=new Map(rows.map(row=>[row.digest,row]));
  const result:EpisodeNotes[]=[];
  async function load(index:number){
    const {episode}=input.sources[index];
    const cached=ready.get(hashes[index]);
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
  await Promise.all(Array.from({length:4},async()=>{
    while(cursor<input.sources.length && !error){
      const index=cursor++;
      try {result[index]=await load(index);} catch(e){error=e;}
    }
  }));
  if(error) throw error;
  return result;
}
