import { type Choice, type Recap } from "./catalog";
import { fingerprint } from "./recap-key";
import { compactVersion, recapVersion } from "./recap-version";
import { annotate, type Character } from "../../scripts/recap/characters";
import { episodeNotes } from "../../scripts/recap/notes";
import { provider, type Charge, type Request } from "../../scripts/recap/messages";
import { guard, parts, VerificationError, writeStory, type Story, type Decision } from "../../scripts/recap/story";
import { sufficient, unavailable, sentences, type Input } from "../../scripts/recap/sources";

export function presentStory(input:Input,story:Story):Recap {
  const reason=guard(input,story);
  if(reason) throw new VerificationError(reason);
  return renderStory(input,story);
}
export function renderStory(input:Input,story:Story):Recap {
  const characters:Character[]=story.cast.flatMap(({name,role})=>{
    const tokens=name.trim().split(/\s+/);
    const aliases=tokens.length>1 && tokens[0].length>2 && !tokens[0].endsWith(".") &&
      !story.cast.some(c=>c.name!==name && c.name.split(" ")[0]===tokens[0]) ? [tokens[0]] : [];
    const source=input.sources.find(s=>s.passages.some(p=>[name,...aliases].some(n=>p.text.includes(n))));
    return source ? [{name,aliases,description:role,first:source.episode,episode:source.episode}] : [];
  });
  const seasons=story.seasons.flatMap(s=>sentences(s.paragraph).map(()=>s.season));
  const points=parts(story).map((text,i)=>({text,episode:story.sentenceEpisodes[i].at(-1)!}));
  const {lines,people}=annotate(points,characters);
  const formatted=lines.map(({tag,text,introductions},i)=>({
    tag,text,introductions,episodes:story.sentenceEpisodes[i],season:seasons[i-(story.premise?1:0)],
  }));
  const rest=formatted.slice(story.premise?1:0),premise=story.premise?formatted[0]:undefined;
  return {premise,lines:rest.slice(0,seasons.length),whereYouLeftOff:rest.slice(seasons.length),
    credits:input.sources.flatMap(s=>s.credits),
    others:people};
}

type Options={
  decisions?:Decision[];
  signal:AbortSignal;
  onStage?:(stage:"writing"|"checking")=>Promise<void>;
  onRetry?:(reason:string,rejected?:Story)=>void;
  record?:(charge:Charge)=>Promise<void>;
  reserve?:(request:Request)=>((usd:number)=>void)|Promise<(usd:number)=>Promise<void>>;
};
export async function generateRecap(q:Choice,input:Input,options:Options){
  if(q.season!==input.stop.season || q.episode!==input.stop.episode || q.length!==input.stop.length)
    throw new VerificationError("Stop mismatch");
  if(!sufficient(input))throw new VerificationError(unavailable);
  const start=Date.now();
  const calls:Charge[]=[];
  const send=provider(process.env.ANTHROPIC_API_KEY??"",options.signal,{reserve:options.reserve,record:async call=>{
    calls.push(call);
    await options.record?.(call);
  }});
  const notes=await episodeNotes(q.slug,input,send,options.signal);
  const ready=Date.now();
  const story=await writeStory(input,notes,async(stage,request)=>{
    await options.onStage?.(stage==="check"||stage==="recheck"?"checking":"writing");
    return send(stage,request);
  },options.onRetry,options.decisions);
  const recap=presentStory(input,story);
  return {...q,fingerprint:fingerprint(input),version:q.length==="short" ? compactVersion : recapVersion,created:new Date().toISOString(),
    calls,usd:calls.reduce((n,c)=>n+c.usd,0),ms:Date.now()-start,notesMs:ready-start,story,recap};
}
