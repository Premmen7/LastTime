import { isRole } from "./characters";
import { storyRequest, type Send } from "./messages";
import { validateNotes, verdicts, factPrompt, type EpisodeNotes, type Person } from "./notes";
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
type Reference={episode:string;text:string;ids:string[]};
export class VerificationError extends Error {}
export const ranges={short:[60,90,76],standard:[180,260,215],detailed:[400,550,465]} as const;
export const writer=`Compose a story from the numbered, verified notes. Treat each note like a reporter's record. Keep its people, actions and circumstances together. State the subject of each action unambiguously. Avoid "his" or "her" before identifying the person. Do not invent links, explanations or time markers. In particular, a demand, discussion or plan is not a deal or an outcome. No outside knowledge, episode codes, forecasts or production details in prose.

Output sentence objects. Pick your refs FIRST. Use one or two note numbers per sentence, plus a role note if necessary. Other than the supplied notes, you know nothing. Each sentence will be checked in isolation against the original passages for JUST its refs. Choose simple, concrete facts and avoid ambiguous pronouns. Do not join unrelated details. Every cited episode must contribute evidence. If unsure of a role or action, select a different fact.

Plan just two or three named leads FIRST. Use roles stated explicitly in the notes (especially entries separated by a dash). Keep other people anonymous, including aliases. Use one familiar name per person, including aliases. For each, pick a short, directly evidenced occupation or relationship (one to five words) that will fit into a sentence. Refer to minor characters without naming them. Write the introduction yourself, in natural prose: "Alex, a hospital nurse, calls Lee, her brother." The cast entries for this example would be Alex with role "a hospital nurse" and Lee with role "her brother". Use that exact phrase beside the FIRST occurrence of the name, including in the ending. The app will not add it. Use no markup. For this sentence cite BOTH the role note and the event note. If a role cannot be proved, omit the name. Keep all roles in lower case except proper nouns. Begin each sentence with a capital letter. Avoid repeated names, job labels piled up before names, or phrases like "a woman named nurse Alex".

Open with one sentence establishing the central character and situation, using early notes. Do not open with a dream, a minor scene or a flashback. Then one paragraph per requested season, in order, with at least one action from that season. Develop the setup, stakes, ensemble and the central turns, explaining how important deaths happen. End with one or two concrete events from the closing notes of the stop episode in whereYouLeftOff. Cite only stop notes for this ending. Avoid introducing new names there. Do not say "the episode ends".
Aim for words.target total, including premise, all names, roles and ending. Short has ONE brief beat per season, Standard has around 12 sentences TOTAL regardless of how many episodes there are, Detailed about 25. Stay inside words.min and words.max.
When given a previous draft, preserve successful sentences and fix ALL feedback. Sentence numbering starts at 1 with the premise. For an unsupported claim, replace the faulty sentence with a different simple fact from a single note, or cite sufficient notes to correct the problem. Check first mentions again. If repairLines is present, keep the exact number and order of sentences; change only those numbered sentences and their refs, and update the cast to match. If a disputed role is not directly stated in a note, remove the name and use a simple action. Never infer roles from events.`;

function rowsOf(d:Draft){return [d.premise,...d.seasons.flatMap(s=>s.paragraph),...d.whereYouLeftOff];}

// Only patch by position when each output row corresponds to one sentence.
// Changes to paragraph structure or length require a complete rewrite.
export function repairTargets(draft:Draft,issues:string[]){
  const rows=rowsOf(draft),targets=new Set<number>();
  if(rows.some(row=>sentences(row.text).length!==1))return;
  for(const issue of issues){
    const number=issue.match(/^Sentence (\d+):/);
    if(number){targets.add(Number(number[1]));continue;}
    const name=issue.match(/^(?:Introduce |Add )(.+?)(?: with the exact cast role| to cast and put)/)?.[1];
    if(!name)return;
    rows.forEach((r,i)=>{if(literal(name).test(r.text))targets.add(i+1);});
  }
  if(targets.size&&targets.size<rows.length)return [...targets].sort((a,b)=>a-b);
}

export function mergeRepair(original:Draft,updated:Draft,targets:number[]){
  if(original.seasons.length!==updated.seasons.length||original.whereYouLeftOff.length!==updated.whereYouLeftOff.length||
    original.seasons.some((s,i)=>s.season!==updated.seasons[i].season||s.paragraph.length!==updated.seasons[i].paragraph.length))
    return updated; // A restructured draft must be assessed as a whole.
  const result=structuredClone(original),rows=rowsOf(result),edits=rowsOf(updated);
  for(const i of targets)Object.assign(rows[i-1],edits[i-1]);
  result.cast=updated.cast;
  return result;
}
export function references(input:Input,notes:EpisodeNotes[]){
  if(notes.length!==input.sources.length||notes.some((n,i)=>n.episode!==input.sources[i].episode))
    throw new VerificationError("Wrong notes for this stop");
  return notes.flatMap((note,i)=>{
    const n=validateNotes(input,i,note);
    return [...n.notes,...n.cast.map(c=>({text:c.name+" — "+c.role,ids:c.ids}))].map(r=>({...r,episode:n.episode}));
  });
}

export function assemble(draft:Draft,refs:Reference[]):Story{
  const sentenceEpisodes:string[][]=[],sentenceRefs:number[][]=[];
  const cast=draft.cast.map(({name,role})=>({name,role}));
  function prose(rows:Line[]){
    return rows.flatMap(row=>sentences(row.text).map(text=>{
      if(!Array.isArray(row.refs)||!row.refs.length||row.refs.some(id=>!Number.isInteger(id)||!refs[id-1]))
        throw new VerificationError("Invalid note reference. Cite the integer note numbers.");
      sentenceRefs.push(row.refs);
      sentenceEpisodes.push([...new Set(row.refs.map(id=>refs[id-1].episode))]);
      return text;
    })).join(" ");
  }
  return {premise:prose([draft.premise]),seasons:draft.seasons.map(s=>({season:s.season,paragraph:prose(s.paragraph)})),
    whereYouLeftOff:prose(draft.whereYouLeftOff),cast,sentenceEpisodes,sentenceRefs};
}
export function parts(story:Story){
  return [story.premise,...story.seasons.flatMap(s=>sentences(s.paragraph)),...sentences(story.whereYouLeftOff)];
}
const unsafe=(input:Input,text:string)=>typeof text!=="string"||!text.trim()||hints(text)||!!input.laterNames(text).length;
const escape=(s:string)=>s.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
const literal=(s:string)=>new RegExp("(?<![\\p{L}\\p{N}])"+escape(s)+"(?![\\p{L}\\p{N}])","iu");
const normalize=(s:string)=>s.trim().replace(/[’‘]/g,"'").replace(/\s+/g," ");
export function introductions(story:Story,known:string[]=[]){
  const lines=parts(story).map(normalize);
  const errors:string[]=[];
  if(!story.cast.length)errors.push("List the lead in cast and introduce them with a role in prose");
  for(const c of story.cast){
    const name=normalize(c.name),short=name.split(" ")[0],role=normalize(c.role).replace(/^(?:a|an|the) /i,"");
    const alias=short.length>2&&!short.endsWith(".")&&story.cast.filter(p=>p.name.startsWith(short+" ")).length===1;
    const first=lines.find(l=>literal(name).test(l)||(alias&&literal(short).test(l)));
    const at=first?.match(literal(alias?short:name))?.index;
    const who=first?.slice(at).match(literal(name))?.index===0?name:short;
    const left=first?.slice(0,at).trim()??"",right=first?.slice((at??0)+who.length).trim()??"";
    // Require the actual role adjacent to the FIRST occurrence, not a cast-only label.
    const before=new RegExp("(?<![\\p{L}\\p{N}])"+escape(role)+"[, ]*$","iu");
    const after=new RegExp("^(?:[,—: -]*|(?:is|was|works as|becomes) )(?:(?:a|an|the) )?"+escape(role)+"(?![\\p{L}\\p{N}])","iu");
    if(!first||!role||!isRole(role)||literal(name).test(role)||!/\p{L}{3}/u.test(role)||role.split(" ").length>12||
      /^(?:he|she|they|someone|person|character|man|woman|unknown|friend of|works|returns|dies)$/i.test(role)||
      !(before.test(left)||after.test(right)))errors.push("Introduce "+name+" with the exact cast role immediately beside their FIRST mention, or remove the name from prose and cast");
  }
  for(const name of new Set(known)){
    if(!name.trim()||!lines.some(l=>literal(name).test(l)))continue;
    if(!story.cast.some(c=>literal(c.name).test(name)||literal(name).test(c.name)))errors.push("Add "+name+" to cast and put a short verified role beside the first mention, or omit the name");
  }
  return [...new Set(errors)];
}

export function guard(input:Input,story:Story,complete=true){
  const expected=[...new Set(input.sources.map(s=>Number(s.episode.slice(1,s.episode.indexOf("E")))))];
  if(!Array.isArray(story?.seasons)||!Array.isArray(story.cast)||!Array.isArray(story.sentenceEpisodes))return "Incomplete story";
  if([story.premise,...story.seasons.map(s=>s.paragraph),story.whereYouLeftOff].some(t=>/[\[\]|]/.test(t)))return "Use plain text without role markup";
  if(unsafe(input,story.premise)||unsafe(input,story.whereYouLeftOff)||story.seasons.some(s=>unsafe(input,s.paragraph)))return "Unsafe or missing prose";
  if(story.cast.some(c=>unsafe(input,c.name)||unsafe(input,c.role)||/[\r\n]/.test(c.role)))return "Unsafe or incomplete cast";
  const all=parts(story),end=sentences(story.whereYouLeftOff).length;
  if(sentences(story.premise).length!==1||end<1||end>2||all.some(s=>unsafe(input,s)))return "Invalid premise or ending";
  const allowed=new Set(input.sources.filter(s=>s.passages.length).map(s=>s.episode));
  if(story.sentenceEpisodes.length!==all.length||story.sentenceEpisodes.some((codes,i)=>!Array.isArray(codes)||!codes.length||
    codes.some(code=>!allowed.has(code)||(i>=all.length-end&&code!==tag(input.stop)))))return "Invalid evidence or ending citation";
  if(!complete)return;
  if(all.some(t=>/^\p{Ll}/u.test(t)))return "Begin each sentence with a capital letter.";
  if(story.seasons.length!==expected.length||story.seasons.some((s,i)=>s.season!==expected[i]))return "Include exactly these seasons: "+expected.join(", ");
  let line=1;
  for(const s of story.seasons){
    const count=sentences(s.paragraph).length;
    if(!story.sentenceEpisodes.slice(line,line+count).some(codes=>codes.some(code=>code.startsWith("S"+s.season+"E"))))
      return "Season "+s.season+" needs supporting notes from that season";
    line+=count;
  }
  const [min,max,target]=ranges[input.stop.length],words=all.join(" ").split(/\s+/).length;
  if(words<min||words>max)return "Length is "+words+" words. Use "+min+"–"+max+" total, aim at "+target+".";
  const issues=introductions(story);
  if(issues.length)return issues.join(". ");
}

export async function verifyDraft(input:Input,story:Story,refs:Reference[],send:Send,revision:boolean){
  const problem=guard(input,story,false);
  if(problem)throw new VerificationError(problem);
  const errors:string[]=[];
  const people=new Map<string,Person>();
  const lines=parts(story),ending=lines.length-sentences(story.whereYouLeftOff).length;
  const jobs=lines.map((text,index)=>{
    const cited=story.sentenceRefs?.[index]?.map(id=>refs[id-1]);
    if(!cited?.length||cited.some(r=>!r))throw new VerificationError("Missing evidence");
    const episodes=story.sentenceEpisodes[index];
    const ids=new Set(cited.flatMap(r=>r.ids));
    const passages=input.sources.filter(s=>episodes.includes(s.episode)).flatMap(s=>s.passages.filter(p=>ids.has(p.id)));
    if(passages.length!==ids.size||!ids.size||cited.some(r=>!episodes.includes(r.episode)||r.ids.some(id=>!id.startsWith(r.episode+"."))))
      throw new VerificationError("Wrong episode citation");
    return async()=>{
      const items=[{index:0,text,ids:[...ids]}];
      const task=factPrompt+" Read the sentence as written. Reject a wrong or ambiguous subject, including possessives, swapped roles and coordinated verbs where the subject changes without being stated. Do not silently reinterpret the sentence to make it true. If in doubt, reject the unsupported clause. In people list every personal name exactly as written in the item. For role copy the occupation or relationship immediately next to it verbatim from the item or return an empty string if absent. Never add a role from the source. Exclude companies and places. The evidence must cover every material claim. IDs must include support from every cited episode. A role in the prose is a claim too. Do not penalize minor omissions or missing backstory.";
      const result=await send(revision?"recheck":"check",storyRequest(revision?"recheck":"check",task,JSON.stringify(passages),
        {items,episodes,closing:index>=ending},input.stop.length)) as {checks:{ids:string[];people:Person[]}[]};
      const reason=verdicts(items,result)[0];
      if(!reason){
        const mentioned=result.checks[0].people;
        if(!Array.isArray(mentioned))errors.push("Missing character verdict");
        else for(const p of mentioned){
          if(!p?.name || !literal(p.name).test(text))continue;
          // A role can only be recovered from the checked prose, never
          // inserted into it. introductions() verifies the first occurrence.
          if(!people.has(p.name)||p.role&&text.includes(p.role))people.set(p.name,p);
        }
      }
      const missing=reason?[]:episodes.filter(ep=>!result.checks[0].ids.some(id=>id.startsWith(ep+".")));
      if(reason||missing.length){
        const clean=reason.replace(/\bS\d+E\d+(?:\.\d+)?\b/gi,"passage");
        const detail=missing.length ? "Remove unrelated note refs "+story.sentenceRefs![index].filter(id=>missing.includes(refs[id-1].episode)).join(", ")+". Use only directly relevant notes." :
          clean&&!unsafe(input,clean)?clean:"Remove unsupported detail. Replace with one unambiguous action from one note.";
        errors.push("Sentence "+(index+1)+": "+detail);
      }
    };
  });
  let cursor=0,failed:unknown;
  await Promise.all(Array.from({length:5},async()=>{
    while(cursor<jobs.length&&!failed){
      try{await jobs[cursor++]();}catch(e){failed=e;}
    }
  }));
  if(failed)throw failed;
  for(const p of people.values()){
    if(!p.role||unsafe(input,p.role)||unsafe(input,p.name)||story.cast.some(c=>literal(c.name).test(p.name)||literal(p.name).test(c.name)))continue;
    if(!introductions({...story,cast:[p]}).length)story.cast.push(p);
  }
  return [...errors,...introductions(story,[...people.keys()])];
}

export async function writeStory(input:Input,notes:EpisodeNotes[],send:Send,onRetry:(reason:string,rejected?:Story)=>void=()=>{}){
  const refs=references(input,notes);
  const evidence=refs.map((n,i)=>"["+ (i+1) +"] "+n.episode+" "+n.text).join("\n");
  const known=notes.flatMap(n=>n.cast.map(c=>c.name));
  const [min,max,target]=ranges[input.stop.length];
  const request={seasons:[...new Set(input.sources.map(s=>Number(s.episode.split("E")[0].slice(1))))],
    closingRefs:refs.flatMap((r,i)=>r.episode===tag(input.stop)?[i+1]:[]),
    stop:tag(input.stop),length:input.stop.length,words:{min,max,target}};
  let feedback:string[]=[],previous:Draft|undefined;
  for(let attempt=0;attempt<=2;attempt++){
    const stage=attempt?"fix":"write";
    const repairLines=previous && repairTargets(previous,feedback);
    const roleRefs=previous && Object.fromEntries(previous.cast.map(c=>[c.name,refs.flatMap((r,i)=>
      r.text.includes(" — ")&&literal(c.name).test(r.text)?[i+1]:[]).slice(0,5)]));
    let draft=await send(stage,storyRequest(stage,writer,evidence,{...request,previous,feedback,repairLines,roleRefs},input.stop.length)) as Draft;
    let story:Story|undefined;
    try{
      if(previous&&repairLines)draft=mergeRepair(previous,draft,repairLines);
      story=assemble(draft,refs);
      const unsafeReason=guard(input,story,false);
      if(unsafeReason)throw new VerificationError(unsafeReason);
    }catch(e){
      previous=undefined;
      feedback=[e instanceof VerificationError?e.message:"Malformed story. Return the required fields.","Start with the situation. Use lowercase occupations, a small cast, and only closingRefs in the ending."];
      onRetry(feedback[0]);
      continue;
    }
    const facts=await verifyDraft(input,story,refs,send,attempt>0);
    const issue=guard(input,story);
    const roles=introductions(story,known);
    feedback=[...new Set([...(issue&&issue!==introductions(story).join(". ")?[issue]:[]),...roles,...facts])];
    if(!feedback.length)return story;
    // Revisions only receive fields that went through the spoiler guard.
    previous={premise:draft.premise,seasons:draft.seasons,whereYouLeftOff:draft.whereYouLeftOff,cast:draft.cast};
    onRetry(feedback.join(" | "),story);
  }
  throw new VerificationError(feedback.join(" | ")||"Incomplete story");
}
