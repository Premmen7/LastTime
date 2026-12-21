import {bindRoles,roster,type Ref as Reference} from "./roles";
import { storyRequest, type Send } from "./messages";
import { extractNotes, validateNotes, type EpisodeNotes, type Person } from "./notes";
import { hints, sentences, tag, type Input } from "./sources";

export type Story={
  premise:string;
  seasons:{season:number;paragraph:string}[];
  whereYouLeftOff:string;
  cast:Person[];
  sentenceEpisodes:string[][];
  sentenceRefs?:number[][];
};
type Line={text:string;refs:number[]};
type Draft={premise:Line;seasons:{season:number;paragraph:Line[]}[];whereYouLeftOff:Line[];cast:Person[]};

export class VerificationError extends Error {}
export const ranges={short:[60,90,76],standard:[180,260,215],detailed:[400,550,465]} as const;
export const writer=`Tell a returning viewer the story through the specified stop, from numbered checked notes alone. Plan the main turns of each season and connect actions to consequences when stated. Cover the ensemble, stakes, major reveals and how important deaths happen. No outside information, predictions, foreshadowing, episode numbers in prose or markup. Distinguish claims, plans and offers from actual outcomes. Use names consistently, preferably as subjects. Code will add brief introductions. Don't invent labels. The roles list gives name, checked role and note ID.
Return a one-sentence premise establishing the situation, one flowing paragraph per listed season in order and a separate whereYouLeftOff ending. Each text field holds one complete sentence. Choose the refs first for EACH sentence. Cite the exact integer note IDs that state its facts, including any stated role. Use only needed IDs, usually one or two. Each paragraph must use that season's events. For the ending, use only closingRefs. End on the actual final scene stated by the notes without inventing context or repeating the preceding line.
Aim at words.target including premise and ending. Short: one brief clause per season plus a one-sentence ending, no digressions. Standard: about twelve sentences TOTAL across the entire recap. Detailed: about twenty-five. Put all earlier events in the season paragraphs. Reserve whereYouLeftOff for one or two short sentences strictly about the final scene. Use explicit subjects there, not pronouns. Each ending sentence must stand alone. If the outcome is uncertain, describe only the visible action. Do not repeat any event. The notes are exact evidence excerpts. Retell them in natural language. Avoid cast actor names in parentheses, quotation and copying long stretches. Never fill a gap from memory. If a note lacks a clear actor, use a different note. Keep the direction of each action, tense, sequence, negation and degree of certainty. A flashback during an interview does not cause the interview. Implication and indirect speech are not explicit admissions. Don't imply a causal connection just because events follow one another. Short: the entire recap must fit in 60-90 words including the ending. Budget at most 12 words per line for long histories. Never repeat the closing event in a season or the premise in the first paragraph.`;


export function references(input:Input,notes:EpisodeNotes[],archived=false):Reference[]{
  if(notes.length!==input.sources.length||notes.some((n,i)=>n.episode!==input.sources[i].episode))
    throw new VerificationError("Wrong notes for this stop");
  return notes.flatMap((note,i)=>{
    const n=archived?validateNotes(input,i,note):extractNotes(input,i,note);
    return [...n.notes,...n.cast.map(c=>({text:c.name+" — "+c.role,person:{name:c.name,role:c.role},ids:c.ids}))].map(r=>({...r,episode:n.episode}));
  });
}

export function assemble(draft:Draft,refs:Reference[]):Story{
  const sentenceEpisodes:string[][]=[],sentenceRefs:number[][]=[];
  const cast=(draft.cast??[]).map(({name,role})=>({name,role}));
  function prose(rows:Line[]){
    return rows.flatMap(row=>sentences(row.text).map(text=>{
      if(!Array.isArray(row.refs)||!row.refs.length||row.refs.some(id=>!Number.isInteger(id)||!refs[id-1]))
        throw new VerificationError("Invalid note reference. Cite the integer note numbers.");
      sentenceRefs.push(row.refs);
      sentenceEpisodes.push([...new Set(row.refs.flatMap(id=>refs[id-1].ids.map(pid=>pid.split(".")[0])))]);
      return text;
    })).join(" ");
  }
  return {premise:prose([draft.premise]),seasons:draft.seasons.map(s=>({season:s.season,paragraph:prose(s.paragraph)})),
    whereYouLeftOff:prose(draft.whereYouLeftOff),cast,sentenceEpisodes,sentenceRefs};
}
export function parts(story:Story){
  return [...(story.premise?[story.premise]:[]),...story.seasons.flatMap(s=>sentences(s.paragraph)),...sentences(story.whereYouLeftOff)];
}
const unsafe=(input:Input,text:string)=>typeof text!=="string"||!text.trim()||hints(text)||!!input.laterNames(text).length;
const escape=(s:string)=>s.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
const literal=(s:string)=>new RegExp("(?<![\\p{L}\\p{N}])"+escape(s)+"(?![\\p{L}\\p{N}])","iu");
export function guard(input:Input,story:Story){
  const expected=[...new Set(input.sources.map(s=>Number(s.episode.slice(1,s.episode.indexOf("E")))))];
  if(!Array.isArray(story?.seasons)||!Array.isArray(story.cast)||!Array.isArray(story.sentenceEpisodes))return "Incomplete story";
  if([story.premise,...story.seasons.map(s=>s.paragraph),story.whereYouLeftOff].some(t=>/[\[\]|]/.test(t)))return "Use plain text without role markup";
  if((story.premise!==""&&unsafe(input,story.premise))||unsafe(input,story.whereYouLeftOff)||story.seasons.some(s=>unsafe(input,s.paragraph)))return "Unsafe or missing prose";
  if(story.cast.some(c=>unsafe(input,c.name)||unsafe(input,c.role)||/[\r\n]/.test(c.role)))return "Unsafe or incomplete cast";
  const all=parts(story),end=sentences(story.whereYouLeftOff).length;
  if(sentences(story.premise).length>1||end<1||all.some(s=>unsafe(input,s)))return "Invalid premise or ending";
  const allowed=new Set(input.sources.filter(s=>s.passages.length).map(s=>s.episode));
  if(story.sentenceEpisodes.length!==all.length||story.sentenceEpisodes.some((codes,i)=>!Array.isArray(codes)||!codes.length||
    codes.some(code=>!allowed.has(code)||(i>=all.length-end&&code!==tag(input.stop)))))return "Invalid evidence or ending citation";
  if(story.seasons.length!==expected.length||story.seasons.some((s,i)=>s.season!==expected[i]))return "Include exactly these seasons: "+expected.join(", ");
  let line=story.premise?1:0;
  for(const s of story.seasons){
    const count=sentences(s.paragraph).length;
    if(!story.sentenceEpisodes.slice(line,line+count).some(codes=>codes.some(code=>code.startsWith("S"+s.season+"E"))))
      return "Season "+s.season+" needs supporting notes from that season";
    line+=count;
  }
}

export type Decision={index:number;text:string;refs:number[];reason:string;supported:boolean;round:"check"|"recheck";dropped?:string};
const reviewRules=`Read the entire recap in order. For EACH line answer: does it say only what its own referenced checked notes say? Return exactly one verdict per supplied 1-based index. Use ONLY that line's refs as factual support. Other lines may resolve names and pronouns, never supply missing facts. An episode label is not proof. Each cited episode must contribute to the line. Accept accurate paraphrase, compression and combinations of these notes. A shortened name is fine when unambiguous. Check every actual assertion, including roles, actor, recipient, causes, deaths, intentions, time and outcomes. Do not turn an allegation into a fact, an offer into a deal or change who revealed something to whom. Do not require extra introductions, backstory, particular wording, coverage or length. Ignore omissions. No outside knowledge. Look specifically for reversals of actor and recipient, before/after, in time versus late, indirect versus explicit disclosures, and confusion between a flashback and the cause of a present event. Reject any mismatch. Never invent an antecedent for an unclear pronoun. Check each statement against the exact excerpts. For supported lines give only the proving note numbers as the reason. For unsupported lines name the specific unsupported detail in at most 15 words.`;

function packet(refs:Reference[],ids:number[]){
  return [...new Set(ids)].sort((a,b)=>a-b).map(n=>{
    const r=refs[n-1];
    if(!Number.isInteger(n)||!r)throw new VerificationError("Invalid note reference");
    return "["+n+"] "+r.episode+" "+r.text;
  }).join("\n");
}

export async function verifyDraft(input:Input,story:Story,refs:Reference[],send:Send,revision=false){
  const invalid=guard(input,story);
  if(invalid)throw new VerificationError(invalid);
  const rows=parts(story).map((text,i)=>{
    const ids=story.sentenceRefs?.[i];
    if(!ids?.length)throw new VerificationError("Missing note references");
    const episodes=new Set<string>();
    for(const id of ids){
      const r=refs[id-1],source=input.sources.find(s=>s.episode===r?.episode);
      if(!Number.isInteger(id)||!source||!r.ids.length||r.ids.some(pid=>!source.passages.some(p=>p.id===pid))||unsafe(input,r.text))
        throw new VerificationError("Invalid note for this stop");
      episodes.add(r.episode);
    }
    const codes=story.sentenceEpisodes[i];
    if(codes.length!==episodes.size||codes.some(ep=>!episodes.has(ep)))throw new VerificationError("Wrong episode citation");
    return {index:i+1,text,refs:ids};
  });
  const round=revision?"recheck":"check";
  const result=await send(round,storyRequest(round,reviewRules,packet(refs,rows.flatMap(r=>r.refs)),{rows},input.stop.length)) as
    {checks:{index:number;supported:boolean;reason:string}[]};
  if(!Array.isArray(result?.checks)||result.checks.length!==rows.length)throw new VerificationError("Incomplete review");
  return rows.map((row):Decision=>{
    const hits=result.checks.filter(r=>r?.index===row.index),v=hits[0];
    if(hits.length!==1||typeof v.supported!=="boolean"||typeof v.reason!=="string")
      throw new VerificationError("Missing or duplicate review");
    return {...row,round,supported:v.supported,reason:v.reason.trim()};
  });
}

const words=(t:string)=>t.trim().split(/\s+/).length;
function layout(story:Story){
  return [...(story.premise?[0]:[]),...story.seasons.flatMap(s=>sentences(s.paragraph).map(()=>s.season)),
    ...sentences(story.whereYouLeftOff).map(()=>-1)];
}

// An audience reveal need not be something a character has learned. Nor
// does proximity establish that an exception belongs to a named group.
// These vetoes can only remove lines, never rescue a negative verdict.
function evidenceGap(text:string,notes:Reference[]){
  const proof=notes.map(n=>n.text).join(" ");
  const events=notes.filter(n=>!n.person);
  const episodes=new Set(events.map(n=>n.episode));
  // In a cross-episode claim a shared name alone cannot justify adding
  // another episode. Require a distinct anchor for each event source.
  if(episodes.size>1){
    const terms=(s:string)=>new Set(s.toLowerCase().match(/[\p{L}\d]{4,}/gu)??[]);
    const line=terms(text);
    for(const ep of episodes){
      const from=(same:boolean)=>terms(events.filter(n=>(n.episode===ep)===same).map(n=>n.text).join(" "));
      const here=from(true),elsewhere=from(false);
      if(![...here].some(word=>line.has(word)&&!elsewhere.has(word)))
        return "No distinct support from cited episode "+ep;
    }
  }
  const knowledge=/\b(?:discover(?:s|ed)?|learn(?:s|ed|t)?|reali[sz]e[sd]?|finds? (?:out|that)|found (?:out|that)|is told|was told)\b/i;
  if(knowledge.test(text)&&/\b(?:reveal\w*|shown|unveil\w*)\b/i.test(proof)&&!knowledge.test(proof))
    return "The evidence reveals information without establishing the character learned it";
  const exception=/\b(?:except(?:ing)?|all but|other than|sole survivor)\b/i;
  if(exception.test(text)&&!exception.test(proof))
    return "The evidence does not establish the stated exception";
}

// Deletion is the only post-review prose operation. Never rewrite a surviving line.
export function finishStory(input:Input,story:Story,checks:Decision[],refs:Reference[]):Story{
  const blocks=layout(story),lines=parts(story);
  if(checks.length!==lines.length||checks.some((c,i)=>c.index!==i+1||c.text!==lines[i]||
    JSON.stringify(c.refs)!==JSON.stringify(story.sentenceRefs?.[i])))throw new VerificationError("Stale review");
  for(const c of checks)if(!c.supported)c.dropped=c.reason||"Unsupported";
  const kept=()=>checks.filter(c=>c.supported&&!c.dropped);
  const block=(n:number)=>kept().filter(c=>blocks[c.index-1]===n);
  const max=ranges[input.stop.length][1]*1.25;
  let size=kept().reduce((n,c)=>n+words(c.text),0);
  // When the conclusion repeats a previous sentence, keep the conclusion.
  // Never empty a season or combine claims after review.
  const terms=(text:string)=>new Set(text.toLowerCase().match(/[\p{L}\d]{3,}/gu)??[]);
  const repeats=(a:string,b:string)=>{
    const x=terms(a),y=terms(b);
    return a===b||Math.min(x.size,y.size)>=5&&
      [...x].filter(t=>y.has(t)).length>=0.82*Math.max(x.size,y.size);
  };
  for(const c of kept()){
    const section=blocks[c.index-1];
    if(section===-1||section>0&&block(section).length<=1)continue;
    if(kept().some(b=>b.index!==c.index&&(blocks[b.index-1]===-1||
        section>0&&b.index<c.index)&&repeats(b.text,c.text))){
      c.dropped="Repeated beat";
      size-=words(c.text);
    }
  }
  // Preserve setup, season turns and the ending. Prefer cutting middle beats
  // from longer, earlier seasons. Never make length a publication gate.
  for(const {season} of story.seasons){
    for(const c of block(season).slice(1,-1)){
      if(size<=max)break;
      c.dropped="Length trim";
      size-=words(c.text);
    }
  }
  if(input.stop.length==="short"&&size>max){
    for(const {season} of story.seasons){
      while(size>max&&block(season).length>1){
        const cut=block(season)[0];
        cut.dropped="Length trim";
        size-=words(cut.text);
      }
    }
  }
  for(const c of kept()){
    const notes=c.refs.map(id=>refs[id-1]);
    if(!notes.length||notes.some(n=>!n))throw new VerificationError("Missing final evidence");
    const gap=evidenceGap(c.text,notes);
    if(gap){c.supported=false;c.reason=gap;c.dropped=gap;}
  }
  // A longer sentence can subsume an earlier beat from the same
  // passage even when its extra outcome defeats full-text similarity.
  for(const c of kept()){
    const section=blocks[c.index-1];
    if(section<=0)continue;
    const content=[...terms(c.text)].filter(t=>t.length>=4);
    if(content.length<6)continue;
    if(block(section).some(b=>b.index>c.index&&b.refs.some(id=>c.refs.includes(id)&&!refs[id-1].person)&&
        content.filter(t=>terms(b.text).has(t)).length>=Math.max(6,content.length*2/3)))c.dropped="Repeated beat";
  }
  // Avoid jumping back to an earlier episode without a time cue. Cast
  // evidence isn't an event, so an introduction cannot change the order.
  for(const {season} of story.seasons){
    let latest=0;
    for(const c of block(season)){
      const ids=c.refs.map(id=>refs[id-1]).filter(r=>!r.person&&r.episode.startsWith("S"+season+"E"));
      const numbers=ids.map(r=>Number(r.episode.split("E")[1]));
      if(!numbers.length)continue;
      const event=Math.max(...numbers);
      if(event<latest&&!/\b(?:earlier|previously|before|flashback|recalls?|remember\w*|years? ago)\b/i.test(c.text))
        c.dropped="Unsignalled return to an earlier episode";
      latest=Math.max(latest,event);
    }
  }
  const paragraph=(n:number)=>block(n).map(c=>c.text).join(" ");
  const prose=kept().map(c=>c.text);
  const final:Story={premise:paragraph(0),seasons:story.seasons.map(({season})=>({season,paragraph:paragraph(season)})),
    whereYouLeftOff:paragraph(-1),cast:story.cast.filter(p=>prose.some(t=>literal(p.name).test(t))),
    sentenceRefs:kept().map(c=>c.refs),sentenceEpisodes:kept().map(c=>story.sentenceEpisodes[c.index-1])};
  if(!final.whereYouLeftOff)throw new VerificationError("No supported ending");
  const missing=final.seasons.find(s=>!s.paragraph);
  if(missing)throw new VerificationError("No supported paragraph for season "+missing.season);
  const blocked=guard(input,final);
  if(blocked)throw new VerificationError(blocked);
  if(JSON.stringify(parts(final))!==JSON.stringify(prose))throw new VerificationError("Sentence boundary changed");
  return final;
}

const revisionRules=`Repair only the indexed sentences below. Keep the same 1-based index. For each, paraphrase one clear fact directly stated in the offered notes. Remove unsupported clauses and confusing pronouns. Correct a wrong actor, time or outcome precisely. If the claim cannot be repaired, replace it with a different simple supported fact from the given notes for that season. For an ending use a named subject, one action near the end of its own original note, and no backstory. Preserve uncertainty. Never repeat an event from another ending line. Return one complete sentence per correction and only its supporting integer note IDs. Never guess. No markup or episode codes.`;

// One edit round. Passing sentences and their exact references never enter
// the patch and cannot be changed by it.
async function revise(input:Input,story:Story,refs:Reference[],failures:Decision[],send:Send){
  const blocks=layout(story);
  const targets=failures.map(c=>{
    const section=blocks[c.index-1];
    const options=refs.flatMap((r,i)=>!r.person&&(section===-1?r.episode===tag(input.stop):
      story.sentenceEpisodes[c.index-1].includes(r.episode))?[i+1]:[]);
    return {index:c.index,text:c.text,section:section===-1?"ending":section||"premise",
      reason:unsafe(input,c.reason)?"Use one directly supported fact.":c.reason,refs:c.refs,
      choices:[...new Set([...c.refs,...options.slice(section===-1?-2:-8)])]};
  });
  const result=await send("fix",storyRequest("fix",revisionRules,packet(refs,targets.flatMap(t=>t.choices)),
    {targets},input.stop.length)) as {edits:(Line&{index:number})[]};
  if(!Array.isArray(result?.edits))throw new VerificationError("Missing revision");
  const updated=structuredClone(story);
  const rows=parts(story);
  for(const target of targets){
    const matches=result.edits.filter(e=>e.index===target.index);
    const edit=matches[0];
    if(matches.length!==1||!edit.text||!Array.isArray(edit.refs)||!edit.refs.length||
      edit.refs.some(n=>!target.choices.includes(n))||sentences(edit.text).length!==1)continue;
    if(unsafe(input,edit.text))throw new VerificationError("Unsafe revision");
    rows[target.index-1]=edit.text.trim();
    updated.sentenceRefs![target.index-1]=edit.refs;
    updated.sentenceEpisodes[target.index-1]=[...new Set(edit.refs.flatMap(n=>refs[n-1].ids.map(id=>id.split(".")[0])))];
  }
  const paragraph=(section:number)=>rows.filter((_,i)=>blocks[i]===section).join(" ");
  updated.premise=paragraph(0);
  for(const s of updated.seasons)s.paragraph=paragraph(s.season);
  updated.whereYouLeftOff=paragraph(-1);
  return updated;
}

export async function writeStory(input:Input,notes:EpisodeNotes[],send:Send,onRetry:(reason:string,rejected?:Story)=>void=()=>{},decisions:Decision[]=[]){
  const refs=references(input,notes),roles=roster(refs,input);
  const byEpisode=new Map<string,number[]>();
  refs.forEach((r,i)=>{
    if(!r.person)byEpisode.set(r.episode,[...byEpisode.get(r.episode)??[],i+1]);
  });
  // Reuse the same cached source prefix for every length at this stop.
  const allotment=45;
  const selected=[...byEpisode.values()].flatMap((ids,i)=>{
    // Retain notes across the whole history, with extra detail at the stop.
    const take=i>=byEpisode.size-2?8:Math.max(1,Math.round(allotment/byEpisode.size));
    if(take===1){
      if(i===0)return [ids[0]];
      const turn=ids.find(id=>/\b(?:dies?|killed|kills?|shoots?|discovers?|reveals?|confesses?|arrested|realizes?|betrays?|agrees?|partners?)\b/i.test(refs[id-1].text));
      return [turn??ids[Math.floor(ids.length/2)]];
    }
    return ids.length<=take?ids:Array.from({length:take},(_,j)=>ids[Math.round(j*(ids.length-1)/(take-1))]);
  });
  const seasons=[...new Set(input.sources.map(s=>Number(s.episode.split("E")[0].slice(1))))];
  const [min,max,target]=ranges[input.stop.length];
  const request={seasons,stop:tag(input.stop),closingRefs:byEpisode.get(tag(input.stop))?.slice(-2),
    length:input.stop.length,words:{min,max,target},roles:roles.map(r=>[r.name,r.role,r.ref])};
  const result=await send("write",storyRequest("write",writer,packet(refs,selected),request,input.stop.length)) as Draft;
  const story=assemble(result,refs);
  // Keep overflow in the season paragraph, without losing any refs or
  // changing the order of the sentences the checker will see.
  const closing=sentences(story.whereYouLeftOff);
  const limit=input.stop.length==="short"?1:2;
  if(closing.length>limit&&story.seasons.length){
    story.seasons.at(-1)!.paragraph+=" "+closing.slice(0,-limit).join(" ");
    story.whereYouLeftOff=closing.slice(-limit).join(" ");
  }
  const blocked=guard(input,story);
  if(blocked)throw new VerificationError(blocked);
  story.cast=[];
  bindRoles(story,roles,refs);
  const first=await verifyDraft(input,story,refs,send);
  decisions.push(...first);
  const bad=first.filter(c=>!c.supported);
  if(!bad.length)return finishStory(input,story,first,refs);
  onRetry(bad.map(c=>"Sentence "+c.index+": "+c.reason).join(" | "),story);
  const revised=await revise(input,story,refs,bad,send);
  const final=await verifyDraft(input,revised,refs,send,true);
  decisions.push(...final);
  return finishStory(input,revised,final,refs);
}
