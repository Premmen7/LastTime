import {bindRoles,roster,type Ref as Reference} from "./roles";
import { storyRequest, type Send } from "./messages";
import {fatal, extractNotes, plotNotes, validateNotes, type EpisodeNotes, type Person } from "./notes";
import { hints, names, openQuote, sentences, tag, type Input } from "./sources";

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
Return a one-sentence premise establishing the situation, one flowing paragraph per listed season in order and a separate whereYouLeftOff ending. Each text field holds one complete sentence. Choose the refs first for EACH sentence. Cite the exact integer note IDs that state its facts, including any stated role. Use only needed IDs, usually one or two. A sentence that joins several events needs a note for each. Each paragraph must use that season's events: cite only notes inside its seasonNotes range. For the ending, use only closingRefs. End on the actual final scene stated by the notes without inventing context or repeating the preceding line.
Aim at words.target including premise and ending. Short: one brief clause per season plus a one-sentence ending, no digressions. Standard: about twelve sentences TOTAL across the entire recap. Detailed: about twenty-five. Put all earlier events in the season paragraphs. Reserve whereYouLeftOff for one or two short sentences strictly about the final scene. Use explicit subjects there, not pronouns. Each ending sentence must stand alone. If the outcome is uncertain, describe only the visible action. Do not repeat any event. The notes are exact evidence excerpts. Retell them in natural language. Avoid cast actor names in parentheses, quotation and copying long stretches. Never fill a gap from memory. If a note lacks a clear actor, use a different note. Keep the direction of each action, tense, sequence, negation and degree of certainty. A flashback during an interview does not cause the interview. Implication and indirect speech are not explicit admissions. Don't imply a causal connection just because events follow one another. Short: the entire recap must fit in 60-90 words including the ending. Budget at most 12 words per line for long histories. Before later events, say who the main character is and what they set out to do. The last season must also set up the ending: say who is in the final scene, how they relate to the main character and what put them there. If the story turns on a question, such as who committed a murder, give the answer once the notes do. Both matter more than any side plot. Leave side plots out to stay within the budget. Never repeat the closing event in a season or the premise in the first paragraph.`;


export function references(input:Input,notes:EpisodeNotes[],archived=false):Reference[]{
  if(notes.length!==input.sources.length||notes.some((n,i)=>n.episode!==input.sources[i].episode))
    throw new VerificationError("Wrong notes for this stop");
  return notes.flatMap((note,i)=>{
    const n=archived?validateNotes(input,i,note):input.films?plotNotes(input,i,note):extractNotes(input,i,note);
    return [...n.notes,...n.cast.map(c=>({text:c.name+" — "+c.role,person:{name:c.name,role:c.role},ids:c.ids}))].map(r=>({...r,episode:n.episode}));
  });
}

// An unpaired quote mark would join its line to a later one.
const paired=(text:string)=>openQuote(text)?text.replace(/["“”]/g,""):text;
const proof=(ids:number[],refs:Reference[])=>Array.isArray(ids)?ids.map(id=>refs[id-1]?.text??"").join(" "):"";
// Slips that need no judgement. This runs before review, so the checker reads
// the corrected line. A story can contain real notes, so check the evidence.
export function tidy(text:string,evidence=""){
  const line=paired(text)
    .replace(/(?<![\p{L}\p{N}.'’-])a(?= (?!(?:one|once|eu\p{L}*|ewes?|ouija)\b)[aeio]\p{L})/giu,(a,at:number)=>
      a==="a"?"an":at===0?"An":a);
  if(/\bnotes\b/i.test(evidence))return line;
  const plain=line.replace(/\b(?:the|these) notes (?:also )?(?:say|show|state|indicate|reveal|confirm|mention)(?: that)? /gi,"")
    .replace(/\baccording to the notes, /gi,"");
  return plain===line?line:plain.replace(/^\p{Ll}/u,c=>c.toUpperCase());
}
export function assemble(draft:Draft,refs:Reference[]):Story{
  const sentenceEpisodes:string[][]=[],sentenceRefs:number[][]=[];
  const cast=(draft.cast??[]).map(({name,role})=>({name,role}));
  function prose(rows:Line[]){
    return rows.flatMap(row=>sentences(tidy(row.text,proof(row.refs,refs))).map(text=>{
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

// Take out only the sentences that fail the spoiler filter, before any reviewer
// or reader sees them. If that empties a season or the ending, the guard still
// rejects the draft.
function withoutUnsafe(input:Input,story:Story){
  const rows=parts(story),blocks=layout(story);
  const why=rows.map(text=>/[\[\]|]/.test(text)?"markup":hints(text)?"forward reference":input.laterNames(text).length?"later name":"");
  if(rows.length!==story.sentenceRefs?.length||!why.some(Boolean))return {story,removed:[] as string[]};
  const paragraph=(n:number)=>rows.filter((_,i)=>blocks[i]===n&&!why[i]).join(" ");
  const keep=<T,>(values:T[])=>values.filter((_,i)=>!why[i]);
  return {removed:why.filter(Boolean),story:{...story,premise:paragraph(0),whereYouLeftOff:paragraph(-1),
    seasons:story.seasons.map(({season})=>({season,paragraph:paragraph(season)})),
    sentenceRefs:keep(story.sentenceRefs),sentenceEpisodes:keep(story.sentenceEpisodes)}};
}

const flashback=/\b(?:earlier|previously|before|flashback|recalls?|remember\w*|years? ago)\b/i;
// Lines that jump to another episode without a time cue. Cast evidence isn't an
// event, so an introduction cannot change the order. Keep the largest set already
// in order, so one line that jumps ahead is picked instead of every line after it.
function jumps<T extends {text:string;refs:number[]}>(lines:T[],season:number,refs:Reference[]){
  const beats=lines.flatMap(line=>{
    const numbers=line.refs.map(id=>refs[id-1]).filter(r=>!r.person&&r.episode.startsWith("S"+season+"E"))
      .map(r=>Number(r.episode.split("E")[1]));
    if(!numbers.length||flashback.test(line.text))return [];
    return [{line,event:Math.max(...numbers),count:1,from:-1}];
  });
  beats.forEach((beat,i)=>beats.slice(0,i).forEach((prior,j)=>{
    if(prior.event<=beat.event&&prior.count+1>beat.count){beat.count=prior.count+1;beat.from=j;}
  }));
  const ordered=new Set<T>();
  for(let i=beats.findIndex(b=>b.count===Math.max(...beats.map(x=>x.count)));i>=0;i=beats[i].from)ordered.add(beats[i].line);
  return beats.map(b=>b.line).filter(line=>!ordered.has(line));
}
// A line belongs to the season its events come from, in story order. Move a
// misplaced one before review, so the checker reads the final arrangement. Within
// a season, leave a line alone if it or the next one needs its neighbour.
export function placeLines(story:Story,refs:Reference[]):Story{
  const blocks=layout(story);
  const rows=parts(story).map((text,i)=>{
    const ids=story.sentenceRefs![i],events=ids.filter(id=>!refs[id-1].person);
    return {text,refs:ids,codes:story.sentenceEpisodes[i],block:blocks[i],last:Math.max(0,...events),
      seasons:events.map(id=>Number(refs[id-1].episode.slice(1).split("E")[0]))};
  });
  const strays=rows.filter(r=>r.block>0&&r.seasons.length&&!r.seasons.includes(r.block)&&!flashback.test(r.text)&&
    story.seasons.some(s=>s.season===Math.max(...r.seasons)));
  for(const {season} of story.seasons){
    const own=rows.filter(r=>r.block===season&&!strays.includes(r));
    strays.push(...jumps(own,season,refs).filter(r=>{
      const next=own[own.indexOf(r)+1];
      return !leans(r.text)&&!(next&&leans(next.text));
    }));
  }
  if(!strays.length)return story;
  const stay=rows.filter(r=>!strays.includes(r));
  const block=(n:number)=>stay.filter(r=>r.block===n);
  for(const stray of strays){
    if(!stray.seasons.includes(stray.block))stray.block=Math.max(...stray.seasons);
    const home=block(stray.block),next=home.find(r=>r.last>stray.last);
    stay.splice(next?stay.indexOf(next):home.length?stay.indexOf(home.at(-1)!)+1:stay.length,0,stray);
  }
  const ordered=[0,...story.seasons.map(s=>s.season),-1].flatMap(block);
  const paragraph=(n:number)=>block(n).map(r=>r.text).join(" ");
  return {...story,premise:paragraph(0),whereYouLeftOff:paragraph(-1),
    seasons:story.seasons.map(({season})=>({season,paragraph:paragraph(season)})),
    sentenceRefs:ordered.map(r=>r.refs),sentenceEpisodes:ordered.map(r=>r.codes)};
}

// Put events from one episode in the order its plot tells them, so nobody phones
// after dying. Compare only lines from one account of one episode, because two
// accounts share no order. The ending keeps its number of lines. Leave flashbacks
// and lines that need their neighbour where the writer put them. "Before" alone is
// no flashback: a man can cry before he looks on.
const recalled=/\b(?:flashbacks?|earlier|previously|recalls?|remember\w*|years? ago)\b/i;
export function orderEvents(story:Story,refs:Reference[],input?:Input):Story{
  const account=new Map(input?.sources.flatMap(s=>s.passages.map(p=>[p.id,p.provider] as const)));
  const blocks=layout(story);
  const rows=parts(story).map((text,i)=>{
    const ids=story.sentenceRefs![i],events=ids.map(id=>refs[id-1]).filter(r=>!r.person);
    const passages=events.flatMap(r=>r.ids),from=new Set(passages.map(id=>id.split(".")[0]+" "+(account.get(id)??"")));
    const places=passages.map(id=>Number(id.split(".")[1]));
    return {text,refs:ids,codes:story.sentenceEpisodes[i],scene:blocks[i]&&from.size===1?[...from][0]:"",
      first:Math.min(...places),last:Math.max(...places),
      fixed:leans(text)||recalled.test(text)||events.some(r=>recalled.test(r.text))};
  });
  const before=rows.map(r=>r.text).join(" ");
  for(let i=1;i<rows.length;i++){
    const row=rows[i];
    if(!row.scene||row.fixed||rows[i+1]&&leans(rows[i+1].text))continue;
    let to=i;
    for(let j=i-1;j>=0&&rows[j].scene===row.scene&&!rows[j].fixed;j--)if(rows[j].first>row.last)to=j;
    if(to<i)rows.splice(to,0,...rows.splice(i,1));
  }
  if(rows.map(r=>r.text).join(" ")===before)return story;
  // Lines trade places, so each section keeps its size.
  const paragraph=(n:number)=>rows.filter((_,i)=>blocks[i]===n).map(r=>r.text).join(" ");
  return {...story,premise:paragraph(0),whereYouLeftOff:paragraph(-1),
    seasons:story.seasons.map(({season})=>({season,paragraph:paragraph(season)})),
    sentenceRefs:rows.map(r=>r.refs),sentenceEpisodes:rows.map(r=>r.codes)};
}

export type Decision={index:number;text:string;refs:number[];reason:string;supported:boolean;round:"check"|"recheck";dropped?:string};
const reviewRules=`Read the entire recap in order. For EACH line answer: does it say only what its own referenced checked notes say? Return exactly one verdict per supplied 1-based index. Use ONLY that line's refs as factual support. Other lines may resolve names and pronouns, never supply missing facts. An episode label is not proof. Each cited episode must contribute to the line. Accept accurate paraphrase, compression and combinations of these notes. A shortened name is fine when unambiguous. Check every actual assertion, including roles, actor, recipient, causes, deaths, intentions, time and outcomes. Do not turn an allegation into a fact, an offer into a deal or change who revealed something to whom. Do not require extra introductions, backstory, particular wording, coverage or length. Ignore omissions. No outside knowledge. Look specifically for reversals of actor and recipient, before/after, in time versus late, indirect versus explicit disclosures, and confusion between a flashback and the cause of a present event. Reject any mismatch. Never invent an antecedent for an unclear pronoun. Check each statement against the exact excerpts. Write the reason first, then set supported to match it. For supported lines give only the proving note numbers as the reason. For unsupported lines name the specific unsupported detail in at most 15 words. If you cannot name one, the line is supported.`;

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
  type Review={checks:{index:number;supported:boolean;reason:string}[]};
  const result=await send(round,storyRequest(round,reviewRules,packet(refs,rows.flatMap(r=>r.refs)),{rows},input.stop.length)) as Review;
  if(!Array.isArray(result?.checks)||result.checks.length!==rows.length)throw new VerificationError("Incomplete review");
  // Note numbers alone are the reason for a supported line, so a rejection that
  // gives only those contradicts itself. Ask once more about just those lines.
  // They stay rejected unless the second answer clearly supports them.
  const unclear=rows.filter(row=>result.checks.some(c=>c?.index===row.index&&c.supported===false&&
    typeof c.reason==="string"&&/^[\d\s,;.[\]]*$/.test(c.reason)));
  if(unclear.length){
    const again=await send(round,storyRequest(round,reviewRules,packet(refs,unclear.flatMap(r=>r.refs)),
      {rows:unclear,otherLines:rows.filter(r=>!unclear.includes(r)).map(({index,text})=>({index,text}))},input.stop.length)) as Review;
    for(const row of unclear){
      const hits=Array.isArray(again?.checks)?again.checks.filter(c=>c?.index===row.index):[];
      if(hits.length===1&&typeof hits[0].supported==="boolean"&&typeof hits[0].reason==="string")
        result.checks=result.checks.map(c=>c.index===row.index?hits[0]:c);
    }
  }
  return rows.map((row):Decision=>{
    const hits=result.checks.filter(r=>r?.index===row.index),v=hits[0];
    if(hits.length!==1||typeof v.supported!=="boolean"||typeof v.reason!=="string")
      throw new VerificationError("Missing or duplicate review");
    // Apply the local evidence rules here too, while a repair is still possible.
    const gap=v.supported?evidenceGap(row.text,row.refs.map(id=>refs[id-1])):undefined;
    return {...row,round,supported:v.supported&&!gap,reason:gap??v.reason.trim()};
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
    // Compare word stems, so "murdered" matches "murder".
    const terms=(s:string)=>new Set(s.toLowerCase().match(/[\p{L}\d]{4,}/gu)?.map(w=>w.slice(0,6)));
    const line=terms(text);
    for(const ep of episodes){
      const from=(same:boolean)=>terms(events.filter(n=>(n.episode===ep)===same).map(n=>n.text).join(" "));
      const here=from(true),elsewhere=from(false);
      if(![...here].some(word=>line.has(word)&&!elsewhere.has(word)))
        return "A cited episode adds no distinct support";
    }
  }
  const knowledge=/\b(?:discover(?:s|ed)?|learn(?:s|ed|t)?|reali[sz]e[sd]?|finds? (?:out|that)|found (?:out|that)|is told|was told)\b/i;
  if(knowledge.test(text)&&/\b(?:reveal\w*|shown|unveil\w*)\b/i.test(proof)&&!knowledge.test(proof))
    return "The evidence reveals information without establishing the character learned it";
  const exception=/\b(?:except(?:ing)?|all but|other than|sole survivor)\b/i;
  if(exception.test(text)&&!exception.test(proof))
    return "The evidence does not establish the stated exception";
}

// What a line is worth when the recap is too long: deaths and rape first, then
// other turning points. What happened most recently counts for a little more (the
// season at the stop, or the second half of an only season), and so does the
// line that introduces someone a later line mentions.
const turn=/\b(?:dies?|dying|death|killed|kills?|killing|murders?|sacrific\w+|destroys?|destroyed|defeats?|defeated|decapitates?|disintegrat\w+|erases?|escapes?|reveals?|discovers?|learns?|betrays?|captured?|captures|marry|marries|joins?|becomes?|surrenders?)\b/i;
const event=/\b(?:confess\w*|arrest(?:s|ed)?|attack\w*|assault\w*|shoots?|shot|hang(?:s|ed|ing)|awaken\w*|activates?|reports?|reveal\w*|discover\w*|quits?|resigns?|gropes?|wounds|abandons?|expos(?:es?|ed|ing)|dumps)\b/i;
const worth=(text:string,recent:boolean,introduces:boolean)=>
  (fatal.test(text)?4:turn.test(text)||event.test(text)?2:0)+(recent?1:0)+(introduces?1:0);
// Whether a line needs the one before it to say who "he" or "her" is: the
// pronoun comes before any name, one name is left to explain both, or "they"
// follows a single name and no group.
export function leans(text:string){
  const he=/\b(?:he|him|his|himself)\b/i,she=/\b(?:she|hers?|herself)\b/i;
  const first=text.search(/\b(?:he|him|his|himself|she|hers?|herself|they|them|their|themselves)\b/i);
  if(first<0)return false;
  const people=names(text),whole=people.filter(n=>!people.some(o=>o!==n&&o.split(" ").includes(n)));
  const named=Math.min(...whole.map(n=>text.indexOf(n)));
  const they=text.search(/\bthey\b/i),before=text.slice(0,Math.max(0,they));
  const alone=they>=0&&whole.filter(n=>before.includes(n)).length<2&&!/\b(?:and|both|two|\p{Ll}+s)\b/u.test(before);
  return first<named||alone||he.test(text)&&she.test(text)&&whole.length<2;
}

// Deletion is the only post-review prose operation. Never rewrite a surviving line.
export function finishStory(input:Input,story:Story,checks:Decision[],refs:Reference[]):Story{
  const blocks=layout(story),lines=parts(story);
  if(checks.length!==lines.length||checks.some((c,i)=>c.index!==i+1||c.text!==lines[i]||
    JSON.stringify(c.refs)!==JSON.stringify(story.sentenceRefs?.[i])))throw new VerificationError("Stale review");
  for(const c of checks)if(!c.supported)c.dropped=c.reason||"Unsupported";
  const kept=()=>checks.filter(c=>c.supported&&!c.dropped);
  const block=(n:number)=>kept().filter(c=>blocks[c.index-1]===n);
  const max=ranges[input.stop.length][1]*(input.stop.length==="short"?1.3:1.25);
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
  // placeLines already moved what it safely could. Drop any jump that is left.
  for(const {season} of story.seasons)for(const line of jumps(block(season),season,refs))
    line.dropped="Unsignalled return to an earlier episode";
  // Trim last, so nothing is cut for length that another rule already made room
  // for. Take the least important line first, from the fullest season, spreading the
  // cuts out (or the earliest line, in the shortest recap), and never the one that says who the next line is about. Keep each season's first and
  // last lines, except in the shortest recap. Length never blocks publication.
  const latest=story.seasons.at(-1)?.season;
  const recent=(c:Decision)=>story.seasons.length>1?blocks[c.index-1]===latest:c.index>lines.length/2;
  const introduces=(c:Decision)=>names(c.text).some(n=>kept().some(o=>o.index>c.index&&literal(n).test(o.text))&&
    !kept().some(o=>o.index<c.index&&literal(n).test(o.text)));
  // The first line about the main character, whoever most later lines mention,
  // says who they are. Without it the shortest recap makes no sense. Protect only
  // that one line: guarding every character's debut pushed out the plot.
  const later=(c:Decision)=>Math.max(0,...names(c.text).filter(n=>!kept().some(o=>o.index<c.index&&literal(n).test(o.text)))
    .map(n=>kept().filter(o=>o.index>c.index&&literal(n).test(o.text)).length));
  const debut=input.stop.length==="short"?[...kept()].sort((a,b)=>later(b)-later(a)||a.index-b.index)[0]:undefined;
  const opening=debut&&later(debut)>=3?debut:undefined;
  const size=()=>kept().reduce((n,c)=>n+words(c.text),0),trimmed:Decision[]=[];
  while(size()>max){
    const cuts=story.seasons.flatMap(({season})=>{
      const row=block(season);
      const free=input.stop.length==="short"?row.length>1?row:[]:row.slice(1,-1);
      return free.filter(c=>{const next=row[row.indexOf(c)+1];return !next||!leans(next.text);})
        .map(c=>({c,size:row.length,value:worth(c.text,recent(c),introduces(c))+(c===opening?5:0),
          beside:[c.index-2,c.index].filter(i=>checks[i]?.dropped==="Length trim").length}));
    });
    cuts.sort((a,b)=>a.value-b.value||b.size-a.size||
      (input.stop.length==="short"?0:a.beside-b.beside)||a.c.index-b.c.index);
    if(!cuts.length)break;
    cuts[0].c.dropped="Length trim";
    trimmed.unshift(cuts[0].c);
  }
  // A later, longer cut can leave room for an earlier one. Put back what fits.
  for(const c of trimmed)if(size()+words(c.text)<=max)c.dropped=undefined;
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

const revisionRules=`Repair only the indexed sentences below. Keep the same 1-based index. The reason names what is wrong. Keep the sentence's main event and take out only the unsupported detail, clause or confusing pronoun, citing the offered notes that state what remains. If it joins several events, keep the most important supported one. Correct a wrong actor, time or outcome precisely. Only if no event in it is supported, replace it with a different simple supported fact from the given notes for that season. For an ending use a named subject, one action near the end of its own original note, and no backstory. Preserve uncertainty. Never repeat an event from another ending line. Return one complete sentence per correction and only its supporting integer note IDs. Never guess. No markup or episode codes.`;

// The writer sometimes cites only one of the notes a line uses. Offer the notes
// that share the most words with it, or the repair can only change the subject.
export function alike(options:number[],line:string,text:(id:number)=>string,count:number){
  const terms=(s:string)=>new Set(s.toLowerCase().match(/[\p{L}\d]{4,}/gu)??[]);
  const wanted=terms(line),score=new Map(options.map(n=>[n,[...terms(text(n))].filter(t=>wanted.has(t)).length]));
  return options.filter(n=>score.get(n)!>1).sort((a,b)=>score.get(b)!-score.get(a)!||a-b).slice(0,count);
}
// A film has many more notes than a repair needs. Offer those around the cited ones.
function nearest(options:number[],refs:number[],count:number){
  const gap=(n:number)=>Math.min(...refs.map(r=>Math.abs(r-n)));
  return [...options].sort((a,b)=>gap(a)-gap(b)).slice(0,count).sort((a,b)=>a-b);
}

// One edit round. Passing sentences and their exact references never enter
// the patch and cannot be changed by it.
async function revise(input:Input,story:Story,refs:Reference[],failures:Decision[],send:Send){
  const blocks=layout(story);
  const targets=failures.map(c=>{
    const section=blocks[c.index-1];
    const options=refs.flatMap((r,i)=>!r.person&&(section===-1?r.episode===tag(input.stop):
      story.sentenceEpisodes[c.index-1].includes(r.episode))?[i+1]:[]);
    const season=refs.flatMap((r,i)=>!r.person&&(section?r.episode.startsWith("S"+section+"E"):options.includes(i+1))?[i+1]:[]);
    return {index:c.index,text:c.text,section:section===-1?"ending":section||"premise",
      reason:unsafe(input,c.reason)?"Use one directly supported fact.":c.reason,refs:c.refs,
      choices:[...new Set([...c.refs,...section===-1?options.slice(-2):[...nearest(options,c.refs,8),...alike(season,c.text,n=>refs[n-1].text,4)]])]};
  });
  const result=await send("fix",storyRequest("fix",revisionRules,packet(refs,targets.flatMap(t=>t.choices)),
    {targets},input.stop.length)) as {edits:(Line&{index:number})[]};
  if(!Array.isArray(result?.edits))throw new VerificationError("Missing revision");
  const updated=structuredClone(story);
  const rows=parts(story);
  for(const target of targets){
    const matches=result.edits.filter(e=>e.index===target.index);
    const edit=matches[0]&&{...matches[0],text:tidy(matches[0].text??"",proof(matches[0].refs,refs))};
    if(matches.length!==1||!edit.text||!Array.isArray(edit.refs)||!edit.refs.length||
      edit.refs.some(n=>!target.choices.includes(n))||sentences(edit.text).length!==1)continue;
    // Keep the rejected original. The final check removes it.
    if(unsafe(input,edit.text))continue;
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

// A whole plot per film is too much for a long series. The film at the stop
// keeps everything. The rest share what is left, one note from each stretch of
// the plot, preferring its latest turning point, and always the last one.
const filmNotes=240;
export function filmSelection(films:number[][],text:(id:number)=>string){
  const stop=films.at(-1)??[];
  const share=Math.max(4,Math.floor((filmNotes-stop.length)/Math.max(1,films.length-1)));
  return films.flatMap((ids,film)=>{
    if(ids===stop||ids.length<=share)return ids;
    const early=ids.slice(0,-1),size=early.length/(share-1);
    return [...Array.from({length:share-1},(_,i)=>{
      const stretch=early.slice(Math.floor(i*size),Math.floor((i+1)*size));
      if(!film&&!i)return stretch[0];
      return stretch.findLast(id=>turn.test(text(id)))??stretch[Math.floor(stretch.length/2)];
    }),ids.at(-1)!];
  });
}

// Decisions start a story as often as deaths do.
const choice=/\b(?:agrees?|partner\w*|proposes?|decides?|accepts?|refuses?|offers?|reali[sz]es?|diagnos\w+|pregnant)\b/i;
// Offer every note while they fit. A longer show shares the space between its
// episodes, with extra detail at the stop. One note each was too few: it left
// out the largest events of whole seasons.
export function showSelection(episodes:number[][],text:(id:number)=>string){
  const size=episodes.length;
  if(episodes.flat().length<=filmNotes)return episodes.flat();
  return episodes.flatMap((ids,i)=>{
    const take=Math.max(i>=size-2?12:1,Math.floor(filmNotes/size));
    if(ids.length<=take)return ids;
    // The first note of the show sets the scene. After that keep the deaths, then
    // the most important note from each stretch, and the later one on a tie.
    const first=i?[]:[ids[0]],room=take-first.length;
    const deaths=ids.filter(id=>!first.includes(id)&&fatal.test(text(id))).slice(-room);
    const rest=ids.filter(id=>!first.includes(id)&&!deaths.includes(id)),count=Math.min(room-deaths.length,rest.length);
    const value=(id:number)=>worth(text(id),false,false)+(choice.test(text(id))?1:0);
    return [...first,...deaths,...Array.from({length:count},(_,j)=>
      rest.slice(Math.floor(j*rest.length/count),Math.floor((j+1)*rest.length/count))
        .reduce((best,id)=>value(id)>=value(best)?id:best))].sort((a,b)=>a-b);
  });
}

export async function writeStory(input:Input,notes:EpisodeNotes[],send:Send,onRetry:(reason:string,rejected?:Story)=>void=()=>{},decisions:Decision[]=[]){
  const refs=references(input,notes),roles=roster(refs,input);
  const byEpisode=new Map<string,number[]>();
  refs.forEach((r,i)=>{
    if(!r.person)byEpisode.set(r.episode,[...byEpisode.get(r.episode)??[],i+1]);
  });
  // Reuse the same cached source prefix for every length at this stop.
  const selected=(input.films?filmSelection:showSelection)([...byEpisode.values()],id=>refs[id-1].text);
  const seasons=[...new Set(input.sources.map(s=>Number(s.episode.split("E")[0].slice(1))))];
  const [min,max,target]=ranges[input.stop.length];
  const seasonNotes=seasons.map(season=>{
    const own=selected.filter(id=>refs[id-1].episode.startsWith("S"+season+"E"));
    return {season,from:own[0],to:own.at(-1)};
  });
  const request={seasons,seasonNotes,stop:tag(input.stop),closingRefs:byEpisode.get(tag(input.stop))?.slice(-2),
    length:input.stop.length,words:{min,max,target},roles:roles.map(r=>[r.name,r.role,r.ref]),
    ...(input.films?{films:"This is a film series. Each season number stands for one film or a named group of films. Never write season or episode in the prose. The latest film matters most: its season paragraph must reach the climax and say how it is resolved, including who wins and which main characters die, not only its opening. Put that ahead of early setup."}:{})};
  // A draft that leaves a season or the ending without its own events can't be
  // repaired line by line. Ask for one new draft before giving up.
  let story:Story|undefined,retry:object={};
  for(let attempt=0;!story;attempt++){
    const result=await send("write",storyRequest("write",writer,packet(refs,selected),{...request,...retry},input.stop.length)) as Draft;
    const draft=assemble(result,refs);
    const safe=withoutUnsafe(input,draft),removed=safe.removed;
    let next=safe.story;
    // Log only the reason. The removed text may contain a spoiler.
    if(removed.length)onRetry("Removed before review: "+removed.join(", "));
    // Keep overflow in the season paragraph, without losing any refs or
    // changing the order of the sentences the checker will see.
    const closing=sentences(next.whereYouLeftOff);
    const limit=input.stop.length==="short"?1:2;
    if(closing.length>limit&&next.seasons.length){
      next.seasons.at(-1)!.paragraph+=" "+closing.slice(0,-limit).join(" ");
      next.whereYouLeftOff=closing.slice(-limit).join(" ");
    }
    if(next.sentenceRefs?.length===parts(next).length)next=orderEvents(placeLines(next,refs),refs,input);
    const blocked=guard(input,next);
    if(!blocked){story=next;break;}
    onRetry("Draft blocked: "+blocked,draft);
    const empty=next.seasons.filter(s=>!s.paragraph).map(s=>s.season);
    if(attempt||!empty.length&&next.whereYouLeftOff)throw new VerificationError(blocked);
    retry={lastDraft:empty.length?"Rejected: no events of their own in seasons "+empty.join(", ")+". Check seasonNotes.":"Rejected: no ending from closingRefs."};
  }
  story.cast=[];
  bindRoles(story,roles,refs);
  const first=await verifyDraft(input,story,refs,send);
  decisions.push(...first);
  const bad=first.filter(c=>!c.supported);
  if(!bad.length)return finishStory(input,story,first,refs);
  onRetry(bad.map(c=>"Sentence "+c.index+": "+c.reason).join(" | "),story);
  let revised=orderEvents(await revise(input,story,refs,bad,send),refs,input);
  let final=await verifyDraft(input,revised,refs,send,true);
  decisions.push(...final);
  // Deleting the only lines of a season or the ending would lose the whole
  // recap, and a lost death leaves a hole in the story, so repair those once more.
  // Only the new lines take the new verdict.
  const blocks=layout(revised);
  const needed=final.filter(c=>!c.supported&&blocks[c.index-1]!==0&&(
    !final.some(o=>o.supported&&blocks[o.index-1]===blocks[c.index-1])||
    fatal.test(c.text)&&!final.some(o=>o.supported&&fatal.test(o.text)&&o.refs.some(id=>c.refs.includes(id)))));
  if(needed.length){
    onRetry("Second repair: "+needed.map(c=>c.index).join(", "),revised);
    revised=await revise(input,revised,refs,needed,send);
    const last=await verifyDraft(input,revised,refs,send,true);
    final=final.map((c,i)=>needed.includes(c)?last[i]:c);
    decisions.push(...final);
  }
  return finishStory(input,revised,final,refs);
}
