import {aliases,bindRoles,roster,type Ref as Reference} from "./roles";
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

export class VerificationError extends Error {}
export const ranges={short:[60,90,76],standard:[180,260,215],detailed:[400,550,465]} as const;
export const writer=`Write an English TV recap from these checked notes. Use only the evidence in a line's refs. Prefer simple concrete actions. Make a connected story by following the central leads. Each sentence should convey a single clear point anchored to ONE numbered note, with an extra role ref only where needed. Do not chain actions, invent transitions, merge scenes, infer motives, or change who acted on whom. An offer is not an agreement, and a character's assertion is not a confirmed fact. No predictions, future hints, episode codes or markup in prose.

Plan the cast before writing. Prefer two named leads, always with the same names. Refer to minor characters only with supported common nouns. In the roles table each row contains name, verified role, note ID. Pick a role explicitly stated in the notes and use those exact words beside the first mention, including the premise: "Alex, a nurse, treats Lee, her brother." Cite the note establishing the role too. No aliases or initials. Never introduce a character as a possessive.

One premise sentence establishes the situation. Then one paragraph per listed season in order. Cover the ensemble, stakes and central turns including how major deaths happen. Close with exactly one sentence about the final scene using one ID from closingRefs. Each JSON text field is a single complete sentence.
The total word limit includes the premise and closing. Standard: about 14 concise sentences of 15 words. Detailed: about 28 of 17 words. Short: budget ten words each for the premise, each season and the closing. Follow the per-section word budgets. Never exceed words.max.`;

function rowsOf(d:Draft){return [d.premise,...d.seasons.flatMap(s=>s.paragraph),...d.whereYouLeftOff];}

export function references(input:Input,notes:EpisodeNotes[]):Reference[]{
  if(notes.length!==input.sources.length||notes.some((n,i)=>n.episode!==input.sources[i].episode))
    throw new VerificationError("Wrong notes for this stop");
  return notes.flatMap((note,i)=>{
    const n=validateNotes(input,i,note);
    return [...n.notes,...n.cast.map(c=>({text:c.name+" — "+c.role,person:{name:c.name,role:c.role},ids:c.ids}))].map(r=>({...r,episode:n.episode}));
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
      sentenceEpisodes.push([...new Set(row.refs.flatMap(id=>refs[id-1].ids.map(pid=>pid.split(".")[0])))]);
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
export function introductions(story:Story,known:string[]=[],variants=new Map<string,string>()){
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
    const original=variants.get(name)??name;
    const introduced=story.cast.some(c=>{
      if(literal(c.name).test(name)||literal(name).test(c.name))return true;
      const identity=variants.get(c.name)??c.name;
      if(!literal(original).test(identity)&&!literal(identity).test(original))return false;
      const prose=lines.join(" ");
      return (prose.search(literal(c.name))>=0 && prose.search(literal(c.name))<prose.search(literal(name)));
    });
    if(!introduced)errors.push("Add "+name+" to cast and put a short verified role beside the first mention, or omit the name");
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

export type Decision={index:number;reason:string;escalated:boolean;overturned:boolean;first:string};
export type Action={action:string;sourceActor:string;sourceTarget:string;claimActor:string;claimTarget:string;matched:boolean};
export function aligned(actions:Action[],variants=new Map<string,string>()){
  const key=(n:string)=>normalize(variants.get(n)??n).toLowerCase();
  return Array.isArray(actions)&&actions.length>0&&actions.every(a=>a.matched===true&&a.action.trim()&&
    key(a.claimActor)===key(a.sourceActor)&&
    key(a.claimTarget)===key(a.sourceTarget));
}
type Options={decisions?:Decision[];escalate?:boolean;known?:string[];lengthEdits?:Map<number,string>};

function evidenceFor(input:Input,refs:Reference[],numbers:number[]){
  const selected=numbers.map(n=>refs[n-1]);
  if(!selected.length||selected.some(r=>!r||!r.ids.length||r.ids.some(id=>!id.startsWith(r.episode+"."))))
    throw new VerificationError("Wrong episode citation");
  const ids=new Set(selected.flatMap(r=>r.ids));
  const passages=input.sources.flatMap(s=>s.passages.filter(p=>ids.has(p.id)).map(p=>({
    id:p.id,provider:p.provider,text:p.text,
    context:s.passages.filter(q=>q.provider===p.provider&&p.neighbours.includes(q.id)&&!ids.has(q.id)).map(q=>({id:q.id,text:q.text})),
  })));
  if(!ids.size||passages.length!==ids.size)throw new VerificationError("Wrong episode citation");
  return passages;
}
const reviewRules=factPrompt+" For EACH predicate in the sentence separately record the action and the source actor and target BEFORE the claimed actor and target. Resolve pronouns only with explicit evidence. Use a SINGLE consistent identity key on both sides for the same proven person or group, blank if absent. Use the first given name if unambiguous. Do not vary name length or use pronouns in the keys. When a sentence has no human target leave BOTH target fields blank. A target is the other person affected or addressed, not an object. Mark matched ONLY if subject, direction, object and outcome all agree with the actual passage. A conversation involving both people does not support swapping who told what to whom. Returning an empty actions list fails the check. Read the sentence as written. Reject a wrong or ambiguous subject, including possessives, swapped roles and coordinated verbs where the subject changes without being stated. Do not silently reinterpret the sentence to make it true. If in doubt, reject the unsupported clause. In people list every personal name exactly as written in the item. For role copy the occupation or relationship immediately next to it verbatim from the item or return an empty string if absent. Never add a role from the source. Exclude companies and places. The evidence must cover every material claim. IDs must include support from every cited episode. A role in the prose is a claim too. Do not penalize minor omissions or missing backstory. Use the context attached to each passage for pronouns, continuity and adjacent facts. Treat each numbered passage and its context as one evidence window. Use identity.proof only for disambiguation. Every role, relationship and event in the sentence must itself be supported by a cited evidence window. Cast labels alone prove nothing. Never use a role to prove an action. Return the primary ID of each supporting window, never the surrounding IDs. Do not add claims to the item and then reject those stronger claims. If original is supplied, additionally require the same facts and meaning after length editing. A faithful synonym is the same action. For example, observes and spots mean the same thing. Derive source identity from evidence before assessing equivalence. Use concise, exact identity strings. For supported true return an empty reason, no commentary.";

export async function verifyDraft(input:Input,story:Story,refs:Reference[],send:Send,revision:boolean,options:Options={}){
  const problem=guard(input,story,false);
  if(problem)throw new VerificationError(problem);
  const lines=parts(story),ending=lines.length-sentences(story.whereYouLeftOff).length;
  const roles=roster(refs,input);
  const variants=aliases(input);
  const cast=roles.map(({name,role})=>[name,role]);
  const checks=lines.map((text,index)=>{
    const passages=evidenceFor(input,refs,story.sentenceRefs?.[index]??[]);
    const ids=passages.map(p=>p.id),episodes=story.sentenceEpisodes[index];
    if(ids.some(id=>!episodes.includes(id.split(".")[0]))||episodes.some(ep=>!ids.some(id=>id.startsWith(ep+"."))))
      throw new VerificationError("Wrong episode citation");
    const items=[{index:0,text,ids}];
    // Identify names/occupations with separately evidenced cast entries. Their
    // source cannot contribute a different event to this sentence.
    const identity=roles.filter(r=>literal(r.name).test(text)||literal(r.name.split(" ")[0]).test(text)||
      (r.role.length>3&&literal(r.role).test(text))).map(r=>({
        name:r.name,role:r.role,proof:refs[r.ref-1].ids.filter(id=>ids.includes(id))
      }));
    return async(escalate:boolean)=>{
      const stage=escalate?"escalate":revision?"recheck":"check";
      const result=await send(stage,storyRequest(stage,reviewRules,JSON.stringify(passages),
        {items,episodes,cast,aliases:Object.fromEntries(variants),identity,closing:index>=ending,original:options.lengthEdits?.get(index)},input.stop.length)) as
        {checks:{ids:string[];people:Person[];actions:Action[];supported:boolean}[]};
      let reason=verdicts(items,result)[0];
      const row=result?.checks?.[0];
      const mismatch=!reason&&!aligned(row.actions,variants);
      if(mismatch)reason="Unsupported subject, action or recipient. Use the source actor and target.";
      const missing=!reason&&episodes.some(ep=>!row.ids.some(id=>id.startsWith(ep+".")));
      if(missing)reason="Wrong episode citation. Cite only notes contributing evidence.";
      if(!reason&&!Array.isArray(row.people))reason="Missing character verdict";
      const clean=reason.replace(/\bS\d+E\d+(?:\.\d+)?\b/gi,"passage");
      return {reason:reason&&!unsafe(input,clean)?clean:reason?"Unsupported claim. Use one unambiguous action from the cited passage.":"",
        unsupported:reason==="ambiguous verdict"||mismatch||row?.supported===false&&result.checks.length===1&&reason!=="missing or duplicate verdict",
        people:Array.isArray(row?.people)?row.people:[]};
    };
  });
  type Result=Awaited<ReturnType<typeof checks[number]>>;
  const results:Result[]=[];
  async function run(selected:number[],escalate:boolean){
    let cursor=0,failed:unknown;
    await Promise.all(Array.from({length:escalate?2:5},async()=>{
      while(cursor<selected.length&&!failed){
        const i=selected[cursor++];
        try{results[i]=await checks[i](escalate);}catch(error){failed=error;}
      }
    }));
    if(failed)throw failed;
  }
  await run(checks.map((_,i)=>i),false);
  const original=results.slice();
  const known=new Set(options.known);
  function namesInProse(){
    for(const [i,r] of results.entries())for(const p of r.people){
      if(!p.name||!literal(p.name).test(lines[i]))continue;
      known.add(p.name);
      if(r.reason||!p.role||unsafe(input,p.role)||unsafe(input,p.name)||introductions({...story,cast:[p]}).length)continue;
      const existing=story.cast.find(c=>literal(c.name).test(p.name)||literal(p.name).test(c.name));
      if(!existing)story.cast.push(p);
      else if(existing.name===p.name&&introductions({...story,cast:[existing]}).length)existing.role=p.role;
    }
    return introductions(story,[...known],aliases(input));
  }
  let rolesMissing=namesInProse();
  const rejected=results.flatMap((r,i)=>r.reason?[i]:[]);
  if(options.escalate&&rejected.length&&rejected.every(i=>results[i].unsupported)&&!rolesMissing.length&&!guard(input,story)){
    await run(rejected,true);
    rolesMissing=namesInProse();
  }
  results.forEach((r,index)=>options.decisions?.push({index,reason:r.reason,first:original[index].reason,
    escalated:r!==original[index],overturned:r!==original[index]&&!r.reason}));
  return [...results.flatMap((r,i)=>r.reason?["Sentence "+(i+1)+": "+r.reason]:[]),...rolesMissing];
}
const revisionRules="Prefer one short factual sentence, one primary note number and one subject. If the rejected statement has several problems, choose a simpler proven fact from that evidence. Keep the number of words close to aim. Remove unsupported qualifiers. Never introduce an alias. Do not use names absent from the cast. Edit only each listed failing sentence once, using its given one-based index and integer note refs. Never change another sentence. Use concise natural language and only the attached source facts. Do not include episode codes in prose. Use a person's short verified role beside their first mention. Avoid new names. If the failure concerns a named person or a role without a direct source, use an anonymous reference instead. Do not keep redundant role refs or refs for dropped claims. Use the shortest plain statement that the supplied passages prove. Avoid new relationships and extra causal links. Never turn a claim into a fact or a discussion into a deal. For unsupported facts replace the assertion with an unambiguous supported action from the cited evidence. Length only means rephrase to the suggested word count without changing any facts, actors or citations. Each replacement must be one sentence.";
const count=(s:string)=>s.trim()?s.trim().split(/\s+/).length:0;
export function asDraft(story:Story):Draft{
  let pos=0;
  const line=(text:string)=>({text,refs:story.sentenceRefs![pos++]});
  return {premise:line(story.premise),seasons:story.seasons.map(s=>({season:s.season,paragraph:sentences(s.paragraph).map(line)})),
    whereYouLeftOff:sentences(story.whereYouLeftOff).map(line),cast:story.cast};
}

export function planRepair(story:Story,feedback:string[],limits:readonly number[]){
  const lines=parts(story),current=lines.reduce((n,t)=>n+count(t),0),[min,max,target]=limits;
  const failures=new Map<number,string[]>();
  const flag=(i:number,message:string)=>{
    if(i>=0&&i<lines.length)failures.set(i,[...failures.get(i)??[],message]);
  };
  for(const reason of feedback){
    const number=reason.match(/^Sentence (\d+):/);
    const name=reason.match(/^(?:Introduce |Add )(.+?)(?: with the exact cast role| to cast)/)?.[1];
    if(number)flag(Number(number[1])-1,reason);
    else if(name)flag(lines.findIndex(l=>literal(name).test(l)),reason);
    else if(reason.startsWith("Begin each"))lines.forEach((l,i)=>{if(/^\p{Ll}/u.test(l))flag(i,reason);});
    else if(!reason.startsWith("Length"))flag(0,reason);
  }
  const lengthOnly=feedback.every(m=>m.startsWith("Length"));
  const delta=current<min?Math.min(target,min+8)-current:current>max?Math.max(target,max-8)-current:0;
  if(lengthOnly){
    const longest=lines.map((t,i)=>({i,words:count(t)})).sort((a,b)=>b.words-a.words);
    let capacity=0;
    for(const {i,words} of longest){
      flag(i,feedback[0]);
      capacity+=delta>0?8:Math.max(1,Math.floor(words/2));
      if(capacity>=Math.abs(delta))break;
    }
  }
  const targets=[...failures].map(([i,reasons])=>({index:i+1,text:lines[i],refs:story.sentenceRefs![i],
    reasons,words:count(lines[i]),aim:Math.max(5,count(lines[i])+Math.round(delta/failures.size))}));
  return {current,min,max,target,lengthOnly,targets};
}
type Edit=Line&{index:number};
export function applyEdits(original:Draft,targets:number[],edits:Edit[],lengthOnly:boolean){
  if(!Array.isArray(edits)||edits.length!==targets.length)throw new VerificationError("Incomplete sentence repairs");
  const draft=structuredClone(original),rows=rowsOf(draft);
  for(const index of targets){
    const e=edits.find(e=>e.index===index);
    if(!e||!e.text.trim()||sentences(e.text).length!==1)throw new VerificationError("Invalid sentence repair");
    const row=rows[index-1];
    row.text=e.text;
    if(!lengthOnly)row.refs=e.refs;
  }
  return draft;
}

export async function writeStory(input:Input,notes:EpisodeNotes[],send:Send,onRetry:(reason:string,rejected?:Story)=>void=()=>{},decisions:Decision[]=[]){
  const refs=references(input,notes),roles=roster(refs,input);
  // Sample chronologically across long histories without omitting episodes.
  const byEpisode=new Map<string,number[]>();
  refs.forEach((r,i)=>{
    if(!r.person)byEpisode.set(r.episode,[...byEpisode.get(r.episode)??[],i+1]);
  });
  const evidence=[...byEpisode].map(([ep,ids],position)=>{
    const take=position>=byEpisode.size-2?8:Math.min(7,Math.max(1,Math.ceil(44/byEpisode.size)));
    const picks=ids.length<=take?ids:take===1?[ids[0]]:Array.from({length:take},(_,i)=>ids[Math.round(i*(ids.length-1)/(take-1))]);
    return ep+" "+picks.map(n=>"["+n+"] "+refs[n-1].text).join(" ");
  }).join("\n");
  const known=notes.flatMap(n=>n.cast.map(c=>c.name));
  const limits=ranges[input.stop.length],[min,max,target]=limits;
  const castMenu=roles.map(r=>[r.name,r.role,r.ref]);
  const request={seasons:[...new Set(input.sources.map(s=>Number(s.episode.split("E")[0].slice(1))))],
    closingRefs:refs.flatMap((r,i)=>r.episode===tag(input.stop)&&!r.person?[i+1]:[]),
    stop:tag(input.stop),length:input.stop.length,words:{current:0,min,max,target},roles:castMenu};
  const perSection=Math.floor(target/(request.seasons.length+2));
  const budget={premise:Math.min(20,perSection),closing:Math.min(20,perSection),
    perSeason:Math.floor((target-2*Math.min(20,perSection))/request.seasons.length)};
  let previous:Story|undefined,feedback:string[]=[];
  for(let attempt=0;attempt<=2;attempt++){
    let story:Story,editable:Set<number>|undefined,lengthEdits:Map<number,string>|undefined;
    try{
      let draft:Draft;
      if(!previous){
        const stage=attempt?"fix":"write";
        draft=await send(stage,storyRequest(stage,writer,evidence,{...request,budget,feedback},input.stop.length)) as Draft;
      }else{
        const plan=planRepair(previous,feedback,limits);
        const closing=parts(previous).length-sentences(previous.whereYouLeftOff).length;
        const packet=new Map<string,string>();
        const targets=plan.targets.map(t=>{
          const ending=t.index>closing;
          const ids=t.refs.filter(id=>!ending||request.closingRefs.includes(id));
          if(!ids.length)ids.push(...request.closingRefs.slice(-2));
          const windows=evidenceFor(input,refs,ids);
          for(const p of windows){
            packet.set(p.id,p.text);
            for(const q of p.context)packet.set(q.id,q.text);
          }
          return {...t,ending,notes:ids.map(n=>({id:n,text:refs[n-1].text,passages:refs[n-1].ids})),
            context:[...new Set(windows.flatMap(p=>p.context.map(q=>q.id)))]};
        });
        const context={...plan,targets,roles:castMenu,passages:Object.fromEntries(packet)};
        const patch=await send("fix",storyRequest("fix",revisionRules,"Checked cast and only failed lines follow.",context,input.stop.length)) as {edits:Edit[]};
        const indices=targets.map(t=>t.index);
        draft=applyEdits(asDraft(previous),indices,patch.edits,plan.lengthOnly);
        editable=new Set(indices.map(n=>n-1));
        if(plan.lengthOnly)lengthEdits=new Map(targets.map(t=>[t.index-1,t.text]));
      }
      story=assemble(draft,refs);
      const blocked=guard(input,story,false);
      if(blocked)throw new VerificationError(blocked);
      if(!lengthEdits)bindRoles(story,roles,refs,editable);
      const unsafeReason=guard(input,story,false);
      if(unsafeReason)throw new VerificationError(unsafeReason);
    }catch(e){
      if(!(e instanceof VerificationError))throw e;
      // Never forward an unsafe reply, even as revision context.
      if(!previous)feedback=[e.message,"One sentence for the premise and one for the ending. Use closingRefs for the ending."];
      onRetry(e.message);
      if(attempt===2)throw e;
      continue;
    }
    const issues=await verifyDraft(input,story,refs,send,attempt>0,{known,decisions,escalate:true,lengthEdits});
    const issue=guard(input,story);
    feedback=[...new Set([...(issue&&issue!==introductions(story).join(". ")?[issue]:[]),...issues])];
    if(!feedback.length)return story;
    previous=story;
    onRetry(feedback.join(" | "),story);
  }
  throw new VerificationError(feedback.join(" | ")||"Incomplete story");
}
