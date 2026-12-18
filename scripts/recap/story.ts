import type { Send } from "./messages";
import { storyRequest } from "./messages";
import { validateNotes, type EpisodeNotes, type Person } from "./notes";
import { hints, names, sentences, tag, type Input } from "./sources";

export type Story={
  premise:string;
  seasons:{season:number;paragraph:string}[];
  whereYouLeftOff:string;
  cast:Person[];
  // In reading order, including premise and ending.
  sentenceEpisodes:string[][];
};
type Problem={type:string;problem:string;fix:string};
export class VerificationError extends Error {}

const writer=`Write an English TV recap for someone returning to a show. Tell a story, not a chronology of episode summaries.
Make it clear how the world of the show works before telling us what changes. Keep reveals out of the opening premise. Choose a single throughline per season. Write the way a friend would explain why the ending matters, with one decision or obstacle leading to the next. Remove side plots with no effect on that arc. If a minor incident is never mentioned again, omit it. Make every new sentence follow from the one before it. Avoid a run of sentences that start with a character's name. Focus each season on what the leads want, what stands in their way, what they risk, the decisions that change their situation and where it lands. Trace specific stakes and payoffs back to their setup. Prioritize pivotal deaths, betrayals and revelations over minor incidents. Motives and causal connections are welcome when stated in the evidence. Skip unrelated subplots.
Start with a one-sentence premise. Continue from it without repeating it. Use clear, natural prose with varied sentence lengths and transitions. Introduce people in the prose at first mention with a natural role or relationship. Use one consistent name per person. Introduce EVERY named person at first mention, even if they appear only in whereYouLeftOff. In an ensemble season weave the main characters' parallel choices, relationships and double lives into the arc. Say how a major death, betrayal or turning point happens in a few words. Prefer Wikipedia where accounts differ. Use a name only if you can introduce the person in context. No parenthetical labels. No episode numbers, meta commentary, hindsight, predictions, invented dialogue or hints of what follows.
Use one continuous paragraph per season, in order. Earlier seasons get 2–4 sentences each. Give the current season the most space. Use closingEvidence alone for the final action. Both sources start at the beginning of the same episode. Reserve the very end of the stop episode for whereYouLeftOff. In one or two sentences describe the actual last turn and resulting situation, not an earlier incident or a question. Do not repeat this ending in the body.
Cast lists the people mentioned, with the same name used in the prose and a concise, specific job or relationship supported as of the stop. Avoid stale roles, actions and circular definitions. If someone survives an attack, use language that makes their survival clear. Keep what a character claims distinct from what is true.
Write each paragraph as a continuous narrative. Return its sentences in order, each with text and a nonempty episodes array of supporting episode codes. A sentence may combine several episodes. Every whereYouLeftOff sentence must cite ONLY the stop. Use short names in cast exactly as written in prose, without adding surnames. For an ensemble, show how the main characters' distinct arcs intersect. Cut any incident that would need a detour to explain. Omit side plots that have no consequence for the main resolution, even if they happen near the end. Do not repeat an event. Prefer short, direct sentences to clauses joined by commas. Avoid dramatic filler. State exactly what people owe or risk and why they refuse an easy way out when known. When an object resolves a problem, show how the leads find it.`;
const lengths={
  short:"Override the season rule. Use ONE short paragraph across all seasons labeled with the stop season. Use about 75 words TOTAL (strictly 60–90) in five short sentences across all fields. Write a brief premise, three linked main turns and a closing sentence. Cast does not count. Compress setup and preserve major turning points. Bridge the entire history. For multiple seasons use at least one sentence about the biggest reversal of power BEFORE the final season covered, including how the main adversary dies if that happened. Do not spend all the words on the last two episodes. Use at most four named people, giving each a brief identifying relationship in the prose. Refer to others by job or relationship only. Do not spend time calculating word counts.",
  standard:"Aim for 210 words INCLUDING the premise and ending (180–260 total). Use a maximum of twelve sentences across the entire recap. Each earlier season gets two concise sentences. Connect the main ensemble through their shared stakes. Leave out isolated deaths, arrests, fights or discoveries involving minor characters when they do not affect that struggle. Preserve pivotal turns. Do not imply causality with ‘so’ unless the notes explicitly explain a cause.",
  detailed:"Aim for 470 words in total (400–550). Give a single-season story the same full 470 words. Use the space for motivations, obstacles and consequences. Develop the central conflicts in depth, giving the most detail to the current season.",
};
const polish="The last two full passages clarify details only. Plan from ALL episode notes. Re-read EVERY name from premise to closing sentence and introduce each with a job or relationship at first mention. Omit minor names. Never repeat a fact. Attribute a character's statements to them if unconfirmed. No outside knowledge.";
const checker=`Read this entire recap, including cast, as an editor. Flag missing first-mention roles or relationships, including people introduced only in whereYouLeftOff. Flag one-lead summaries of ensemble seasons and deaths with no explanation when the means are known. For each clause find explicit evidence in its cited episode. Flag inferred causes, deals, terms and concessions without direct support, even when adjacent events really happened. Prefer Wikipedia to Fandom and primary passages to notes when they differ. Check every factual claim, relationship, motive, outcome and sequence against the notes and the stop passages. Verify the sentence citations. The stop notes are secondary to closingEvidence. Do not mistake a repeated account of the opening scene for a later event. Check that the closing sentences reflect how the stop episode actually ends. Look for spoilers, swapped people, old roles, unsupported facts, dangling references, missing setup or a pivotal death, betrayal or revelation omitted in a way that makes a jump confusing. Allow reasonable compression, paraphrase and supported connections across episodes. Do not require a one-to-one passage match. Return only material errors, with a brief actionable fix for each, or an empty problems list. Avoid editorial preferences or demands to add subplots. Keep each problem and fix under 25 words. Do not suggest future events. Flag redundancies and unrelated incidents with no setup or payoff as confusing jumps. Do not add back minor incidents. Even in a short recap flag repeated events, people named without introductions (including in the ending), or a jump over the main antagonist's defeat and its mechanism. Check for cause and effect. If the recap reads like a list, suggest a clearer central thread grounded in the notes.`;

type Sentence={text:string;episodes:string[]};
type Draft={premise:Sentence;seasons:{season:number;paragraph:Sentence[]}[];whereYouLeftOff:Sentence[];cast:Person[]};

// Keep references attached during generation. Expand a multi-sentence
// span with its shared evidence rather than guessing a citation by index.
export function assemble(draft:Draft):Story{
  const sentenceEpisodes:string[][]=[];
  function prose(rows:Sentence[]){
    return rows.flatMap(row=>sentences(row.text).map(text=>{
      sentenceEpisodes.push(row.episodes);
      return text;
    })).join(" ");
  }
  return {premise:prose([draft.premise]),
    seasons:draft.seasons.map(s=>({season:s.season,paragraph:prose(s.paragraph)})),
    whereYouLeftOff:prose(draft.whereYouLeftOff),cast:draft.cast,sentenceEpisodes};
}

export function parts(story:Story){
  return [story.premise,...story.seasons.flatMap(s=>sentences(s.paragraph)),...sentences(story.whereYouLeftOff)];
}

const unsafe=(input:Input,text:string)=>typeof text!=="string" || !text.trim() || hints(text) || !!input.laterNames(text).length;
export function guard(input:Input,story:Story,checkLength=true){
  const stop=tag(input.stop);
  const short=input.stop.length==="short";
  const expected=short ? [input.stop.season] : [...new Set(input.sources.map(s=>Number(s.episode.slice(1,s.episode.indexOf("E")))))];
  if(!Array.isArray(story?.seasons) || !Array.isArray(story.cast) || !Array.isArray(story.sentenceEpisodes))
    return "Incomplete story";
  if(story.seasons.length!==expected.length || story.seasons.some((s,i)=>s.season!==expected[i]))
    return "Use only these season numbers: "+expected.join(", ");
  if(unsafe(input,story.premise) || unsafe(input,story.whereYouLeftOff) || story.seasons.some(s=>unsafe(input,s.paragraph)))
    return "Unsafe or missing prose. Use literal names and avoid episode references.";
  if(story.cast.some(c=>unsafe(input,c.name)||unsafe(input,c.role)||/[\r\n]/.test(c.role)))
    return "Unsafe or incomplete cast. Use only names from the supplied notes with brief, single-line roles.";
  const all=parts(story),end=sentences(story.whereYouLeftOff).length;
  if(sentences(story.premise).length!==1 || end<1 || end>2 || all.some(s=>unsafe(input,s))) return "Invalid premise or ending";
  if(story.sentenceEpisodes.length!==all.length) return "Sentence map needs "+all.length+" entries";
  const allowed=new Set(input.sources.filter(s=>s.passages.length).map(s=>s.episode));
  if(story.sentenceEpisodes.some((codes,i)=>!Array.isArray(codes) || !codes.length ||
    codes.some(code=>!allowed.has(code) || (i>=all.length-end && code!==stop)))) return "Invalid evidence or ending citation";
  if(checkLength && short && (all.join(" ").split(/\s+/).length>90 || all.join(" ").split(/\s+/).length<60)) return "Short recap must be 60–90 words total. Previous attempt: "+all.join(" ").split(/\s+/).length+" words. Aim at 72 words including premise and ending.";
}

function evidenceText(input:Input,notes:EpisodeNotes[],cited?:Set<string>){
  if(notes.length!==input.sources.length || notes.some((n,i)=>n.episode!==input.sources[i].episode))
    throw new VerificationError("Wrong notes for this stop");
  return "Episode notes:\n"+notes.flatMap((n,i)=>{
    const safe=validateNotes(input,i,n);
    if(cited&&!cited.has(n.episode))return [];
    return safe.episode+" "+safe.notes.join(" ")+"\nCast: "+safe.cast.map(c=>c.name+" — "+c.role).join(", ");
  }).join("\n");
}

// Two accounts each start at the beginning. Never treat the start of
// the second account as a continuation of the first.
export function closingEvidence(input:Input){
  const stop=input.sources.at(-1)!;
  return (["wikipedia","fandom"] as const).flatMap(provider=>{
    const tail=stop.passages.filter(p=>p.provider===provider).slice(-5);
    return tail.length?[{provider,ending:tail.map(p=>p.text).join(" ")}]:[];
  });
}

// An editorial rewrite can introduce a new claim. Verify the actual wording
// before saving. Allow one set of local, cited corrections and check it again.
export async function verifyRevision(input:Input,notes:EpisodeNotes[],story:Story,send:Send,onRetry:(reason:string)=>void=()=>{}){
  const cited=new Set(story.sentenceEpisodes.flat());
  cited.delete(tag(input.stop));
  const evidence=evidenceText(input,notes,cited);
  const passages=input.sources.filter(s=>s.episode===tag(input.stop)||cited.has(s.episode))
    .map(s=>({episode:s.episode,text:s.passages.filter(p=>p.provider==="wikipedia" || !s.passages.some(w=>w.provider==="wikipedia")).map(p=>p.provider+": "+p.text).join(" ")}));
  const task="Consider only the items array. Verify each numbered line against this episode evidence. Give one result per supplied index. Check each clause, especially who witnessed each reveal, character identities, reported versus confirmed facts, and the last event. Check the ending against the final passage: do not infer a trip, destination, arrival or return. Wikipedia prevails over Fandom. Allow compression and paraphrases. Do not penalize style or omissions. For a supported line return supported=true and an empty correction. For a material error or unsupported fact return false and a complete corrected line of similar length using ONLY the supplied evidence. One sentence per replacement, preserving names and introductions, no explanations. For a role, return just the corrected role. Never add new events. Keep the same character names and identifying phrases on first mention. Do not introduce a new proper name in a correction. When multiple selves exist, explicitly verify which self was active, including outside the workplace. Do not assume physical location implies identity. Check every named person's first appearance for an introduction, even in the closing lines. If missing, add a concise supported relationship at that mention or replace the name with an unambiguous role. Do not return false for minor omissions or stylistic preferences. Never supply an identical or empty correction if supported is false.";
  let draft=story;
  const original=parts(story);
  const end=original.length-sentences(story.whereYouLeftOff).length;
  const lines=[...original,...story.cast.map(c=>c.role)];
  let pending=lines.map((_,index)=>index);
  for(let pass=0;pass<2;pass++){
    const reason=guard(input,draft);
    if(reason)throw new VerificationError(reason);
    const items=pending.map(index=>({index,text:lines[index],person:story.cast[index-original.length]?.name,
      ending:index>=end&&index<original.length,episodes:story.sentenceEpisodes[index]}));
    type Assessment={checks:{index:number;supported:boolean;correction:string}[]};
    const normal=items.filter(i=>!i.ending),ending=items.filter(i=>i.ending);
    const checks:Assessment["checks"]=[];
    if(normal.length){
      const scope=new Set(normal.flatMap(i=>i.episodes??[]));
      const excerpts=passages.filter(p=>scope.has(p.episode));
      const recheck="Recheck these corrected facts only. Give one check per index, using supplied evidence. Allow omissions, reasonable compression and paraphrase. Do not propose stylistic changes. Return supported=true and correction empty if the claim is supported.";
      const result=await send("check",storyRequest("check",pass?recheck:task+" Use primary passages to resolve any disputed identity, plans versus completed actions, and the precise order of events. For a role only give a short phrase.",evidence,
        {through:tag(input.stop),passages:excerpts,context:lines.slice(0,end),items:normal},input.stop.length,true)) as Assessment;
      if(!Array.isArray(result?.checks))throw new VerificationError("Invalid factual review");
      checks.push(...result.checks);
    }
    // No model-generated notes or opening scenes can corroborate a fabricated ending.
    if(ending.length){
      const previous=lines.slice(0,end).join(" ");
      const introduced=names(previous);
      const cast=notes.flatMap(n=>n.cast).filter(c=>ending.some(e=>e.text.includes(c.name.split(" ")[0])));
      const result=await send("check",storyRequest("check",task+" These are the final events. Do not use any fact outside these excerpts. A sentence with even one invented action must be corrected. Preserve introductions if the identity is clear. Only verify closing actions against these excerpts. The other pass covers roles and identities. For earlier events or a fabricated action remove that clause in the corrected sentence. Keep the original subject and include no new people.",
        JSON.stringify(closingEvidence(input)),{introduced,rolesOnly:cast,items:ending},input.stop.length,true)) as Assessment;
      if(!Array.isArray(result?.checks))throw new VerificationError("Invalid ending review");
      checks.push(...result.checks);
    }
    if(!Array.isArray(checks)||checks.length!==pending.length||
      pending.some(i=>checks.filter(c=>c.index===i&&typeof c.supported==="boolean").length!==1))
      throw new VerificationError("Invalid final review");
    const errors=checks.filter(c=>!c.supported);
    if(!errors.length)return draft;
    if(pass)throw new VerificationError("Unresolved factual correction at "+errors.map(e=>e.index).join(","));
    onRetry("Final review found "+errors.length+" issues");
    pending=errors.map(c=>c.index);
    for(const {index,correction} of errors){
      if(unsafe(input,correction)||correction===lines[index]||sentences(correction).length>2)
        throw new VerificationError("Unsafe correction at "+index);
      lines[index]=correction;
    }
    let cursor=1;
    const sentenceEpisodes=story.sentenceEpisodes.flatMap((codes,i)=>sentences(lines[i]).map(()=>codes));
    draft={...story,sentenceEpisodes,premise:lines[0],whereYouLeftOff:lines.slice(end,original.length).join(" "),
      seasons:story.seasons.map(s=>({...s,paragraph:sentences(s.paragraph).map(()=>lines[cursor++]).join(" ")})),
      cast:story.cast.map((c,i)=>({...c,role:lines[original.length+i]}))};
    if(parts(draft).join(" ")!==lines.slice(0,original.length).flatMap(sentences).join(" "))throw new VerificationError("Ambiguous factual correction");
  }
  throw new VerificationError("Unverified revision");
}

export async function writeStory(input:Input,notes:EpisodeNotes[],send:Send,onRetry:(reason:string)=>void=()=>{}){
  const source=evidenceText(input,notes);
  const {length}=input.stop;
  const through=tag(input.stop);
  const context={through,closingEvidence:closingEvidence(input),format:length==="standard" ? "210 words total including ending. Give the main ensemble their own turning points." : lengths[length],passages:input.sources.slice(-2).flatMap(s=>s.passages)};
  let retry:{draft:Story;problems:Problem[]}|undefined;
  let rejected:string|undefined;
  // At most one editorial revision and one independent code-guard retry.
  for(let pass=0;pass<3;pass++){
    const stage=pass ? "fix" : "write";
    const draft=assemble(await send(stage,storyRequest(stage,writer+"\n"+polish+"\n"+lengths[length]+
      (pass?" Apply the feedback. Repair every issue without introducing new claims. Edit the result for clarity, removing repetition and irrelevant digressions. Avoid comma splices. Repair unsupported claims by focusing on the main plot, not by adding details about side characters. Length takes priority over incidental detail. Return the whole corrected recap.":""),
      source,{...context,retry,rejected,seasonNumbers:length==="short" ? [input.stop.season] : undefined,
        finalInstructions:polish+" "+lengths[length]},length)) as Draft);
    // A short recap is one paragraph even if the model grouped it by
    // season. Only combine real, chronological seasons inside the stop.
    if(length==="short" && draft.seasons.length && draft.seasons.every((s,i)=>
      input.sources.some(p=>p.episode.startsWith("S"+s.season+"E")) &&
      (!i || s.season>=draft.seasons[i-1].season))){
      draft.seasons=[{season:input.stop.season,paragraph:draft.seasons.map(s=>s.paragraph).join(" ")}];
    }
    const reason=guard(input,draft,!!retry);
    if(reason){
      if(rejected) throw new VerificationError(reason);
      // Never forward a potentially unsafe draft to another model.
      onRetry(reason);
      rejected=reason;
      continue;
    }
    if(retry) {
      if(parts(draft).join(" ")===parts(retry.draft).join(" ") &&
        JSON.stringify(draft.cast)===JSON.stringify(retry.draft.cast) &&
        JSON.stringify(draft.sentenceEpisodes)===JSON.stringify(retry.draft.sentenceEpisodes))
        throw new VerificationError("Unchanged revision");
      return draft;
    }
    const review=await send("check",storyRequest("check",checker,source,
      {through,length,passages:context.passages,closingEvidence:context.closingEvidence,draft},length)) as {problems:Problem[]};
    if(!Array.isArray(review?.problems)) throw new VerificationError("Invalid review");
    const words=parts(draft).join(" ").split(/\s+/).length;
    const [min,max,target]={short:[60,90,75],standard:[180,260,220],detailed:[400,550,470]}[length];
    if(words<min || words>max) review.problems.push({type:"length",
      problem:"This draft is "+words+" words long.",fix:"Revise the total to "+target+" words, including the premise and ending."});
    if(!review.problems.length) return draft;

    onRetry("Review found "+review.problems.length+" problems");
    // Never put a later name or episode mentioned by the critic into a fix prompt.
    const problems=review.problems.map(({type,problem,fix})=>{
      const clean=(value:string)=>value.replace(/\bS\d+E\d+\b/g,t=>input.sources.some(s=>s.episode===t)?"the cited episode":t);
      return [type,problem,fix].some(t=>unsafe(input,clean(t))) ?
        {type:"unsupported fact",problem:"Unusable feedback",fix:"Rewrite from the supplied notes alone."}:{type,problem,fix};
    });
    retry={draft,problems};
  }
  throw new VerificationError("No safe story");
}
