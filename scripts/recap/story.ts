import { annotate, explicitJobs, identify, isRole, type Character, type Guide } from "./characters";
import { coveragePlan, review, safePoint, seasonOf, type Ask, type Model, type Point, type Verdict } from "./engine";
import { completeStory, storyPoints, type Diagnostic, type Log, type Outcome, type RecordV2 } from "./pipeline";
import { names, sentences, tag, type Input } from "./sources";

// The site uses this bounded path. The research pipeline still supports the
// original paired checker experiments and their checkpoint/verdict format.
type AskFor = (purpose:Log["purpose"])=>Ask;
type Draft = {compact?:Point[];premise:string; alternative:string; points:Point[]; cast:Character[]};
type Finding = {id:number;issue:string;claims:string[]};
type Audit = {turnsComplete:boolean;verdicts:Finding[];coherent:boolean;safe:boolean;ending:boolean};
const evidence = (input:Input)=>input.sources.flatMap(s=>s.passages);

// Select prerequisite evidence from the filtered prefix alone. Never put
// a series-specific hint in a prompt before the reveal is actually available.
function dependencies(input:Input) {
  const passages = evidence(input);
  const partnership = passages.find(p=>/propose a partnership wherein/i.test(p.text));
  const start = passages.find(p=>/they begin cooking/i.test(p.text));
  const family = passages.find(p=>/grieving his wife/i.test(p.text));
  const reveal = passages.find(p=>/photo showing .+ to be /i.test(p.text));
  const mentor = passages.find(p=>/his former student [A-Z]/.test(p.text));
  const mechanism = passages.find(p=>p.id.startsWith(input.sources[0].episode+".") && /split her memories/.test(p.text));
  return { partnership, start, family, reveal, mentor, mechanism };
}

// Recover a missing relationship from a pair of consecutive passages
// (a proposal followed by the action). These are draft candidates only:
// the same claim checker has to accept every word and every role.
function relationshipBeats(input:Input) {
  const {partnership,start,mentor,family,reveal,mechanism}=dependencies(input);
  let premise:string|undefined;
  const roles:Character[]=[];
  const first=input.sources[0];
  let setup:Point|undefined;
  function addRole(name:string,description:string,aliases:string[] = []) {
    const role=identify(input,{name,aliases,episode:first.episode,description});
    if (role) roles.push(role);
  }
  const pair=partnership?.text.match(/^(\w+) tracks down (\w+) to propose a partnership/);
  const action=start?.text.match(/^They begin (.+?) in a /);
  const student=mentor?.text.match(/^(\w+).*his former student (\w+ \w+)/);
  if (pair && action && first.passages.includes(partnership!) &&
      first.passages.indexOf(start!)===first.passages.indexOf(partnership!)+1) {
    const [,lead,partner]=pair;
    let other=partner;
    if (student && student[1]===lead && student[2].startsWith(partner+" ") && first.passages.includes(mentor!)) {
      other=student[2];
      addRole(other,lead+"'s former student",[partner]);
    }
    setup={episode:first.episode,text:lead+" teams up with "+other+" to "+action[1].replace(/^cooking /,"cook ")+"."};
    // Keep the inciting incident separate from the partnership. Ground the
    // opening in the pilot's introduction and diagnosis, before the proposal.
    const intro=first.passages[0].text.match(/^(\w+ \w+), a (?:milquetoast )?([a-z ]+ teacher)\b/);
    const diagnosis=first.passages[1]?.text.match(/he is diagnosed with (.+?)\.$/);
    if (intro && intro[1].startsWith(lead) && diagnosis) {
      premise=intro[1]+", a "+intro[2]+", is diagnosed with "+diagnosis[1]+".";
      addRole(intro[1],"a "+intro[2],[lead]);
    }
  }
  const loss=family?.text.match(/version of (\w+), .*grieving his wife (\w+)'s death/);
  if (loss && first.passages.includes(family!) && reveal?.text.includes("to be "+loss[2])) {
    setup={episode:first.episode,text:"Outside work, "+loss[1]+" grieves the loss of his wife "+loss[2]+"."};
    const employee=first.passages[0].text.match(/^(\w+ \w+), who works in (.+?)'s? /);
    if (employee?.[1].startsWith(loss[1]+" ")) addRole(employee[1],"an employee of "+employee[2],[loss[1]]);
    addRole(loss[2],loss[1]+"'s wife");
  }
  // The source may explain a procedure only for one employee. Extract
  // its precise scope instead of generalizing to everyone in the company.
  const procedure=mechanism?.text.match(/the "([^"]+)" procedure, which split her memories to create (.+?)\.$/);
  const employee=first.passages.find(p=>/to orient (\w+),/.test(p.text))?.text.match(/to orient (\w+),/);
  if (procedure && employee) {
    addRole(employee[1],"a severed employee");
    premise='The "'+procedure[1]+'" procedure splits '+employee[1]+"'s memories to create "+procedure[2]+".";
  }
  return {setup,roles,premise};
}

// Provide the writer a concrete outline so a long source cannot consume
// the entire word budget before the stop. Entries are evidence IDs only.
function outline(input:Input) {
  const plan = coveragePlan(input);
  const end = input.sources.at(-1)!;
  const short = input.stop.length==="short";
  const slots:string[]=[];
  const {partnership,reveal,family} = dependencies(input);
  for (const season of [...new Set(input.sources.map(s=>seasonOf(s.episode)))]) {
    const group=input.sources.filter(s=>s.episode.startsWith("S"+season+"E"));
    const previous=season<input.stop.season;
    const first=group[0];
    const last=group.at(-1)!;
    if (short) {
      if (previous) { if (season===1) slots.push(partnership?.id ?? first.episode); }
      else {
        if (group.length>1) slots.push(group.at(-2)!.episode);
        slots.push(...end.passages.slice(-2).map(p=>p.id));
      }
    } else {
      slots.push(season===1 ? partnership?.id ?? (reveal && family?.id) ?? first.episode : first.episode);
      if (previous) {
        if (group.length>3 && plan.target>=3*plan.anchors.length+4) slots.push(group.at(-2)!.episode);
        if (last!==first) slots.push(reveal?.id.startsWith(last.episode+".") ? reveal.id : last.episode);
      } else {
        slots.push(...group.slice(1).slice(-4).map(s=>s.episode));
        slots.push(end.episode);
      }
    }
  }
  return slots;
}

// A confirmed death after a fatal explosion is a hard continuity constraint.
// Derive both the victim and the episode from this stop's evidence only.
export function pivotalDeaths(input:Input) {
  return input.sources.flatMap(({episode,passages})=>passages.flatMap(p=>{
    const victim=p.text.match(/the explosion kills ([A-Z][a-z]+)\b/)?.[1];
    if(!victim || !passages.some(v=>v.text.includes(victim+"' death is confirmed") ||
      v.text.includes(victim+"'s death is confirmed"))) return [];
    return [{episode,id:p.id,victim,text:"An explosion kills "+victim+"."}];
  }));
}

export function keepsTurns(input:Input,points:Point[]) {
  return pivotalDeaths(input).every(({episode,victim})=>points.some(p=>
    p.episode===episode && new RegExp("\\b(?:kills? "+victim+"|"+victim+" (?:is killed|dies|is dead)|"+victim+"['’]s? death)\\b","i").test(p.text) &&
    !/\b(?:attempts?|tries|plans?|hopes?) to kill\b/i.test(p.text)));
}

function requirements(input:Input) {
  const {partnership,start,family,reveal,mechanism} = dependencies(input);
  const rules = pivotalDeaths(input).map(turn=>"Keep this pivotal death explicit in both edits using "+turn.id+": "+turn.text);
  if (partnership && start)
    rules.push("Premise: identify the teacher and diagnosis ONLY. Do not name the partner yet. " +
      "In ONE first plot sentence establish who teams up and begins working together using "+partnership.id+" and "+start.id+".");
  if (mechanism) rules.push("Ground the premise in "+mechanism.id+". Describe the split for this one named employee only. Do not generalize.");
  if (family && reveal)
    rules.push("Use "+family.id+" to establish the marriage in the first plot sentence. Then make the identity reveal in "+
      reveal.id+" explicit in its own season, naming both identities. Do not merge facts from different episodes.");
  return rules;
}

const draftPrompt =
  "Write a spoiler-safe English story through the stop. Return one premise sentence, chronological plot points and cast. " +
  "Premise: in 10–15 words state the show's defining dilemma or unusual rule using only the opening episode. " +
  "Alternative: a simpler standalone version of the premise supported verbatim by the pilot. " +
  "No implied motives, future goals or commentary, even familiar ones. Never add a motive for earning money. " +
  "Season one STARTS WITH THE NEXT BEAT. Do not repeat the premise, diagnosis, background or job. " +
  "Build connected paragraphs with concrete actions and consequences. Establish partnerships, relationships and " +
  "identity reveals before any later references depend on them. Never import an identity into an earlier episode. " +
  "Evidence first: choose one passage per point and copy its EXACT ID including the dot into episode. " +
  "Paraphrase in 12–19 words. One event per sentence. No incidental background or scene setting. " +
  "Use explicit subjects. Distinguish attempts, injuries, deaths and discoveries. Don't invent transitions. " +
  "Mark flashbacks as flashbacks or skip them. Preserve how things are used, hidden or discovered. " +
  "Choose an arc for each season. Introduce the conflict before the payoff, connect consecutive sentences " +
  "using recurring characters, omit isolated events and avoid unexplained scene changes. " +
  "End with a short standalone statement of where the leads stand and the immediate unresolved situation, " +
  "strictly from the last episode, without predictions. " +
  "Use short causal bridges within a sentence when the episode supports them. Introduce a relationship before a death, " +
  "a conflict before retaliation and an investigator before a pursuit. Omit side characters unless their role is documented. " +
  "Include a short linking event between the setup and the conflict at the stop. Use the same names for the leads. " +
  "Use the latest role supported through the stop, never a superseded first job. Cite the most recent direct evidence. " +
  "If a role ended, say former or use a lasting relationship. " +
  "Cast: list every named person in the text, leads first, then a few other key participants in the final episodes. " +
  "Give each a distinctive 2–7 word occupation or relationship (noun phrase completing NAME is), never an event, " +
  "action or recap paraphrase. Cite the episode explicitly supporting that role. Include both the full spelling " +
  "used in the story and all source-supported nicknames in aliases. No shared surnames as aliases. " +
  "For cast, use the exact passage ID that establishes the role. One job or relationship only, never two. " +
  "Populate cast, leave roles empty. Include every mandatoryStoryBeat in order. Use the designated source. ";

// A paraphrased timing clause can reverse the observer or attach an
// action to the wrong subject. For a short, self-contained source, use
// its original wording before review instead of letting that clause stand.
export function groundPoint(input:Input,p:Point):Point {
  const source=input.sources.find(s=>s.passages.some(v=>v.id===p.episode));
  const passage=source?.passages.find(v=>v.id===p.episode);
  if (!source || !passage) return p;
  const original=passage.text;
  // Keep an object's hiding place distinct from a proposed use.
  if (/\b(?:hides?|conceals?)\b/i.test(original) && /\b(?:by|with|using)\b/i.test(p.text) &&
      original.split(/\s+/).length<=35 && !/^(?:He|She|They|It)\b/.test(original))
    return {episode:source.episode,text:original};
  const participants=names(original).filter(name=>!name.includes(" "));
  const retain=/\b(?:as|after|before|while|when|seeing|finding|watches|witnesses)\b/i.test(p.text) &&
    original.split(/\s+/).length<=18 && !/^(?:He|She|They|It|His|Her|Their|This|However|Meanwhile)\b/.test(original) &&
    participants.filter(n=>p.text.includes(n)).length>=2;
  // Avoid extracting a pronoun that relies on omitted scene context.
  const pronoun=original.search(/\b(?:him|her)\b/);
  const unresolved=pronoun>=0 && participants.some(n=>original.indexOf(n)>pronoun);
  let text=retain && !unresolved ? original : p.text;
  const timeMarker=source.passages.slice(0,source.passages.indexOf(passage)+1)
    .findLast(v=>/\b(?:flashback|in the present)\b/i.test(v.text));
  if (timeMarker && /\bflashback\b/i.test(timeMarker.text) && !/\bflashback\b/i.test(text))
    text="In a flashback, "+text;
  text=text.replace(/^In a flashback, (At|On|During|With|When|After|Before|The|A|An|As|In|While)\b/,(_,w:string)=>"In a flashback, "+w.toLowerCase());
  return {episode:source.episode,text};
}

// Extract explicit relationships that the writer often omits. These
// candidates still need a role verdict before they can reach a reader.
export function relationships(input:Input,points:Point[]) {
  const cast:Character[]=[];
  const bridge:Point[]=[];
  const story=points.map(p=>p.text).join(" ");
  for (const {episode,passages} of input.sources) for (const {text} of passages) {
    function add(name:string,description:string) {
      if (!story.includes(name)) return;
      const c=identify(input,{episode,name,description,aliases:[]});
      if(c) cast.push(c);
    }
    const report=text.match(/([A-Z][a-z]+) reports to ([A-Z][a-z]+) that/);
    if(report) add(report[1],report[2]+"'s associate");
    const investigator=text.match(/(\w+), who sends (?:his|her|their) private investigator and cleaner (\w+)/);
    if(investigator) add(investigator[2],"a private investigator");
    const couple=text.match(/^(\w+) and (\w+) have begun a sexual relationship/);
    if (couple && story.includes(couple[2])) {
      add(couple[2],couple[1]+"'s romantic partner");
      bridge.push({episode,text:couple[1]+" and "+couple[2]+" start a relationship."});
    }
    const uncle=text.match(/^(\w+) takes .*takes care of his uncle (\w+)/);
    if (uncle) add(uncle[2],uncle[1]+"'s uncle");
    const partner=text.match(/(\w+) and his business partner (\w+)/);
    if (partner) add(partner[2],partner[1]+"'s business partner");
    const team=text.match(/to (\w+) and his associates, ([\w-]+) and ([\w-]+)/);
    if(team) for (const name of team.slice(2)) add(name,team[1]+"'s associate");
    const agent=text.match(/^(\w+) does a ride-along .*his brother-in-law, DEA Agent (\w+)/);
    if(agent) add(agent[2],agent[1]+"'s DEA agent brother-in-law");
  }
  return {cast:cast.reverse(),bridge};
}

async function write(input:Input,ask:Ask,repair:boolean) {
  const plan = coveragePlan(input);
  const short = input.stop.length==="short";
  const draft:Draft = await ask("generate",draftPrompt+
    (short ? "One compact paragraph. 60–80 words INCLUDING premise. Summarize earlier seasons in ONE opening beat. Then use one short clause connecting the original leads to the conflict at the stop. " +
      "Use 4–5 plot sentences of 9–14 words " +
      "with two from the stop: resolution of the immediate conflict, then the final situation. Maximum six cast." :
      "Use each setup and finale listed in anchors and the current season opening. Cover the key middle turn in each " +
      "completed season and prioritize the most recent four episodes. Aim for "+plan.target+" plot sentences. " +
      "Include EVERY person mentioned, even one-off characters. "+(input.stop.length==="detailed" ? "Cover every episode when possible. " : "")) +
    (input.stop.length==="standard" ?
      "Fill BOTH compact and points. First write compact, a chronological 30-second edit of the same events. Exclude premise. Write 4–8 very short complete sentences, " +
      "under 65 words in total. Each needs its own passage ID. Start with setup and end at the stop. " +
      "Keep ALL pivotal deaths, betrayals and big reveals changing the main story, including earlier seasons. Cut secondary details first. " +
      "Include these turns in points too and include people from both edits in cast. " :
      "Leave compact empty. Preserve the major deaths, betrayals and big reveals driving the story through the stop. ") +
    (repair ? "The previous pass missed verified coverage. Use simple subject-verb sentences very close to the sources. " : ""),
    {passages:evidence(input), through:tag(input.stop), mandatoryStoryBeatsInOrder:outline(input), requirements:requirements(input),
      anchors:short ? undefined : plan.anchors, setup:plan.setup});
  const {premise,roles:pinned}=relationshipBeats(input);
  const openings = (premise ? [premise,draft.alternative] : [draft.premise,draft.alternative])
    .map(text=>({episode:input.sources[0].episode,text:text.trim().replace(/([a-zA-Z])$/,"$1.")}))
    .filter((p,i,all)=>safePoint(input,p) && sentences(p.text).length===1 &&
      all.findIndex(o=>o.text===p.text)===i && !(i && premise && /cook|partner|student|meth/i.test(p.text)));
  const plot = draft.points.flatMap(p=>{
    const grounded=groundPoint(input,p);
    if (/\b(?:no memory of (?:anything|everything)|opening scene|episode opens|episode ends)\b/i.test(grounded.text)) return [];
    return sentences(grounded.text).map(text=>({episode:grounded.episode,text}));
  }).filter((p,i,all)=>safePoint(input,p) && !openings.some(o=>o.text===p.text) && all.findIndex(x=>x.text===p.text)===i);
  let compact=input.stop.length==="standard" ? (draft.compact??[]).flatMap(p=>{
    const point={episode:p.episode.split(".")[0],text:p.text.trim()};
    return safePoint(input,point) && sentences(point.text).length===1 ? [point] : [];
  }) : [];
  const order=(p:Point)=>input.sources.findIndex(s=>s.episode===p.episode);
  if(input.stop.length==="standard" && !keepsTurns(input,compact))
    for(const {episode,text} of pivotalDeaths(input)) if(safePoint(input,{episode,text})) compact.push({episode,text});
  compact.sort((a,b)=>order(a)-order(b));
  const setup=relationshipBeats(input).setup;
  const first=input.sources[0].episode;
  if(setup && compact.length) compact=[setup,...compact.filter(p=>p.episode!==first)];
  const {cast:relations,bridge}=relationships(input,[...plot,...compact]);
  const ordered = selectBeats(input,plot,openings);
  if(!short) for(const p of bridge) {
    const person=p.text.split(" ")[2];
    if(!ordered.some(row=>row.text.includes(person)) || ordered.some(row=>row.episode===p.episode && row.text.includes(person)) || !safePoint(input,p)) continue;
    const index=input.sources.findIndex(s=>s.episode===p.episode);
    const at=ordered.findIndex(row=>input.sources.findIndex(s=>s.episode===row.episode)>index);
    if(at>=0) ordered.splice(at,0,p);
  }
  // Link two consecutive actions by the same subject before verification.
  // Only assert chronology between episodes, never invent a motive.
  for (let i=1;!short && i<ordered.length;i++) {
    const prev=ordered[i-1],row=ordered[i];
    const subject=row.text.match(/^([A-Z][a-z]+(?: and [A-Z][a-z]+)?) (?=[a-z]+s?\b)/)?.[1];
    if (subject && !row.text.includes("photo showing") && prev.episode!==row.episode && seasonOf(prev.episode)===seasonOf(row.episode) &&
        prev.text.startsWith(subject+" ") && !/\b(then|later|now|already|earlier|again|flashback)\b/i.test(row.text) &&
        !prev.text.includes(" then ") && !/^(The|After|As|In|While|At|When|Before|Later|A|With|Meanwhile)$/.test(subject))
      row.text=subject+" then"+row.text.slice(subject.length);
  }
  pinned.push(...relations);
  const people = draft.cast.map(c=>{
    const name=[c.name,...c.aliases].find(n=>c.description.startsWith(n+" is "));
    const description=(name ? c.description.slice(name.length+4) : c.description).replace(/\.$/,"").trim();
    const role = description.split(/ (?:turned|and|who|where|responsible for|killed|murdered|shot|overseeing|working|trying) /i)[0].trim();
    return {...c,description:role.replace(/\b(drug lord|dealer|agent) (?:distributor|brother-in-law)$/i,"$1")};
  }).filter(c=>isRole(c.description))
    .map(c=>identify(input,{...c,episode:c.episode.split(".")[0]})).filter((c):c is Character=>!!c);
  const index=(c:Character)=>input.sources.findIndex(s=>s.episode===c.episode);
  const jobs=explicitJobs(input,[...openings,...ordered,...compact],[...pinned,...people]);
  const candidates = [...pinned,...people,...jobs].sort((a,b)=>index(b)-index(a));
  const cast = short ? candidates.filter((c,i)=>!candidates.slice(0,i).some(p=>[p.name,...p.aliases].some(n=>[c.name,...c.aliases].includes(n)))).filter(c=>[c.name,...c.aliases].some(name=>
    [...openings,...ordered].some(p=>p.text.includes(name)))) : candidates;
  if (input.stop.length==="standard" && (compact.length<3 || compact.at(-1)?.episode!==tag(input.stop) ||
      [openings[0],...compact].map(p=>p?.text).join(" ").split(/\s+/).length>90))
    compact=shortSelection(input,openings[0],ordered,compact);
  return {openings,plot:ordered,people:cast,compact};
}

// Select and order whole sentences BEFORE the joint check. Preserve setup,
// identity and finale beats if the writer exceeds the requested word budget.
export function selectBeats(input:Input,plot:Point[],openings:Point[]) {
  const {family,reveal} = dependencies(input);
  const first = input.sources[0].episode;
  const stop = tag(input.stop);
  const short = input.stop.length==="short";
  const plan = coveragePlan(input);
  const words = (text:string)=>text.trim().split(/\s+/).length;
  const premise = openings.map(p=>p.text).join(" ");
  const {setup} = relationshipBeats(input);
  const beats = input.sources.flatMap(({episode})=>{
    let group = plot.filter(p=>p.episode===episode);
    if (episode===first) {
      // Avoid the usual repetition of a diagnosis or an explanation
      // of the central device in the first paragraph.
      const repeated = /diagnos|terminal|cancer/i.test(premise) ? /diagnos|terminal|cancer/i :
        /severance|memories/i.test(premise) ? /split.*memor|memor.*split/i : null;
      if (repeated && setup) group=group.filter(p=>!repeated.test(p.text));
    }
    // A reveal often gets a speculative explanation appended to it.
    // Use the source's explicit discovery alone, still subject to review.
    if (reveal && family && setup && reveal.id.startsWith(episode+".")) {
      group=group.filter(p=>!p.text.includes("photo") && !p.text.includes(reveal.text));
      group.push({episode,text:reveal.text});
    }
    if (episode===first && setup) {
      group=group.filter(p=>!(/\b(partnership|partner|sales|together|begin cooking|former student|grieving|wife)\b/i.test(p.text)));
      group.unshift(setup);
    }
    return group;
  }).filter(p=>safePoint(input,p));
  const chosen = new Set<Point>();
  const add=(p?:Point)=>{ if(p) chosen.add(p); };
  for (const season of new Set(input.sources.map(s=>seasonOf(s.episode)))) {
    const group=beats.filter(p=>seasonOf(p.episode)===season);
    if (season===1 || !short) add(group[0]);
    if (!short) add(group.at(-1));
  }
  const last=beats.filter(p=>p.episode===stop);
  add(last.at(-1));
  add(last.at(-2));
  const before = beats.filter(p=>p.episode!==stop);
  if (short) {
    const budget=90-Math.max(...openings.map(p=>words(p.text)),0);
    for (const p of [...before.slice(-1),...last.slice(0,-2).reverse(),...before.slice(0,-1).reverse()]) {
      if (chosen.size>=5) break;
      if ([...chosen,p].reduce((n,row)=>n+words(row.text),0)<=budget) add(p);
    }
  } else {
    // Distribute spare space across the seasons before filling in detail.
    for (const source of input.sources.slice().reverse()) {
      if (chosen.size>=plan.target+2) break;
      if (![...chosen].some(p=>p.episode===source.episode))
        add(beats.filter(p=>p.episode===source.episode).at(-1));
    }
    for (const p of beats.slice().reverse()) if (chosen.size<plan.target+2) add(p);
  }
  return beats.filter(p=>chosen.has(p));
}

const auditPrompt =
  "Audit every numbered sentence independently using ONLY the matching episode. Split every fact, " +
  "modifier, family link, cause, sequence, actor, target and outcome into atomic claims. Check each against " +
  "the actual passage, resolving pronouns there. Distinguish plans, attempts, injuries and deaths. " +
  "Check who observes whom and who acts in each subordinate clause. Reject swapped observers. " +
  "Reject misleading flashbacks presented as current events or guesses about how an object is used. " +
  "Return one verdict per id. Each claims entry is a very brief subject-verb-object claim, a | and its " +
  "supporting passage IDs separated by commas, e.g. person leaves|S1E1.1. Omit evidence for unsupported facts. " +
  "Set issue=supported only when all claims have direct evidence, the review is complete and no spoiler is present. " +
  "Reject awkward, circular or action-based cast descriptions. Do not infer from other sentences. " +
  "Then read ONLY the supported story in order after cuts. Cast verdicts do not affect story quality. " +
  "The first openingCount points are ALTERNATIVE premises. Use only the first passing one. " +
  "The last story point is the closing box. Ignore rejected lines and alternatives when evaluating the retained prose. " +
  "Reject any lines left dangling or contradictory by cuts. Allow chronology jumps. Set coherent and safe only " +
  "for a readable, spoiler-free remaining story, ending only if it leaves the leads at the selected stop. " +
  "Consider roles as of through. Reject outdated jobs. For all lengths check the main turning points against the evidence through the stop. " +
  "For standard ONLY: ids >= storyCount are ALTERNATIVE short sentences. Verify each but EXCLUDE them from the main coherence and ending verdicts. " +
  "The short edit is the FIRST supported premise plus ONLY ids >= storyCount in order. Evaluate it after excluding rejected lines. " +
  "Set turnsComplete only if this exact edit reads coherently, is safe, ends at the stop and retains all pivotal deaths, " +
  "betrayals and identity reveals driving the main arc. Ignore secondary characters and subplots. " +
  "For short assess turnsComplete on the retained story itself. " +
  "For short require the immediate stakes, which may be implicit in the last action. Cast is separate from the prose.";

function unpack({id,issue,claims}:Finding):Verdict {
  const ok = issue==="supported";
  return {id,complete:ok,likelySpoiler:/spoiler|future/i.test(issue),claims:claims.map(entry=>{
    const [claim,refs,...extra] = entry.split("|");
    const evidence = refs?.split(",").map(x=>x.trim()).filter(Boolean) ?? [];
    return {claim,evidence,supported:ok && !extra.length && !!evidence.length,reason:issue};
  })};
}

const rolePoint = (c:Character)=>({episode:c.episode,text:c.name+" is "+c.description+"."});
async function roles(input:Input,people:Character[],ask:Ask,text:Point[]) {
  const claims = people.map(rolePoint);
  const payload={passages:evidence(input),roles:claims.map((p,id)=>({...p,id,
    refs:input.sources.find(s=>s.episode===p.episode)?.passages.filter(v=>v.text.includes(people[id].name)).map(v=>v.id)}))};
  const instructions=
    "Independently check each numbered character role against its tagged source episode. Return roles " +
    "with numeric id and ONE exact supporting passage ID (e.g. S1E1.3) from refs as ref only for directly stated jobs or relationships. " +
    "Review the entire timeline through the stop. Reject outdated or superseded roles even if once true. " +
    "Prefer the latest supported relationship. Give a replacement in cast if the original became stale. Leave compact empty. " +
    "Reject inferences, swapped relatives, later facts, events, tautologies and garbled labels. ";
  let result:{cast?:Character[];roles:{id:number;ref:string}[]};
  try {
    result=await ask("cast",instructions+
    "In cast return independently verified roles for ALL named people in the list without a " +
    "passing role. Use a short noun phrase, exact passage ID in episode and aliases for the same person only. " +
    "Only include explicit roles stated in that passage. Return empty premise, alternative and points.",
    {...payload,names:[...new Set(text.flatMap(p=>names(p.text)))]});
  } catch (err) {
    if (!(err instanceof Error) || err.message!=="Anthropic reached the cast token limit.") throw err;
    result=await ask("cast",instructions+"Return ONLY roles. Empty cast, points, premise and alternative.",payload);
  }
  const checked=review(input,claims,result.roles.map(({id,ref})=>({
    id,complete:true,likelySpoiler:false,claims:[{claim:claims[id]?.text??"",supported:true,evidence:[ref],reason:"role"}],
  })));
  const extra=(result.cast??[]).flatMap(c=>{
    const passage=evidence(input).find(p=>p.id===c.episode);
    if(!passage || !isRole(c.description) || !passage.text.includes(c.name) ||
        !text.some(p=>p.text.includes(c.name))) return [];
    const person=identify(input,{...c,aliases:[],episode:c.episode.split(".")[0]});
    return person ? [person] : [];
  });
  return {checked,extra};
}

async function inspect(input:Input, draft:Awaited<ReturnType<typeof write>>, ask:AskFor, checker:Model, repair:boolean) {
  const {openings,plot,people} = draft;
  const short = input.stop.length==="short";
  const text = [...openings,...plot];
  const points = short ? [...text,...people.map(rolePoint)] : [...text,...draft.compact];
  const tags = new Set(points.map(p=>p.episode));
  const main = ask(repair ? `repair-${checker}` : checker)("check",auditPrompt,{
    passages:input.sources.flatMap(s=>tags.has(s.episode) ? s.passages :
      s.passages.filter(p=>/\b(?:kill(?:ed|s)?|betray\w*|dies?|dead|death|reveal\w*|discovers?|realizes?|succumbs?)\b/i.test(p.text))),
    through:tag(input.stop),length:input.stop.length,openingCount:openings.length,storyCount:text.length,
    points:points.map((p,id)=>({...p,id})),
  });
  // Both branches read the same immutable draft. A failed check cannot
  // outlive the job or write pending costs after the job is finalized.
  const [audit,cast] = await Promise.allSettled([main,short ? Promise.resolve({checked:[],extra:[] as Character[]}) :
    roles(input,people,ask(repair ? "repair" : "characters"),points)]);
  if (audit.status==="rejected") throw audit.reason;
  if (cast.status==="rejected") throw cast.reason;
  const response:Audit = audit.value;
  const verdicts = response.verdicts.map(unpack);
  const checked = review(input,points,verdicts);
  const roleChecks = short ? checked.slice(text.length) : cast.value.checked;
  const characters=[...people.filter((_,i)=>roleChecks[i]?.kept),...cast.value.extra];
  const rank=(c:Character)=>input.sources.findIndex(s=>s.episode===c.episode);
  characters.sort((a,b)=>rank(b)-rank(a));
  const guide:Guide = {characters,reviews:[roleChecks],missing:[]};
  const result:Outcome = {verdicts,openings:checked.slice(0,openings.length),initial:checked.slice(openings.length,text.length),guide};
  // If local validation drops a claim the model marked supported, its
  // coherence verdict no longer applies to the actual remaining prose.
  const consistent = checked.slice(0,text.length).every(row=>row.verdict && (!row.verdict.complete || row.kept));
  if (input.stop.length==="standard") {
    const opening=result.openings?.find(p=>p.kept);
    const edit=checked.slice(text.length);
    const rows=opening ? [opening,...edit.filter(r=>r.kept)] : [];
    const valid=response.turnsComplete && rows.length>=4 && edit.every(row=>row.verdict && (!row.verdict.complete || row.kept));
    result.compact=valid && keepsTurns(input,rows) ? rows.map(({episode,text})=>({episode,text})) : [];
  }
  const safe=consistent && response.safe===true && (!short || (response.turnsComplete===true && keepsTurns(input,result.initial.filter(r=>r.kept))));
  return {result,safe,flow:safe && response.coherent===true && response.ending===true};
}

// When just one season boundary is missing, retain the checked prose.
// Offer a standalone sentence from that episode, then audit only the
// addition and the flow of the resulting story. This consumes the retry.
type PriorBeat=(episode:string)=>Promise<Point|undefined>;
async function restoreAnchor(input:Input,result:Outcome,checker:Model,ask:AskFor,log:(event:Diagnostic)=>void,prior?:PriorBeat) {
  const story=storyPoints(input,result);
  if (!story.hasPremise || input.stop.length==="short") return;
  const plan=coveragePlan(input);
  const required=new Set([plan.setup,tag(input.stop),...plan.anchors.flatMap(a=>[a.setup,a.finale])]);
  for (const p of story.points.slice(1)) required.delete(p.episode);
  // A rejected final line can also leave a supported but incomplete ending.
  if (!required.size && result.initial.at(-1)?.kept===false) required.add(tag(input.stop));
  if (required.size!==1) return;
  const source=input.sources.find(s=>required.has(s.episode));
  if (!source) return;
  const {episode,passages}=source;
  const known=new Set(story.points.flatMap(p=>names(p.text)));
  const options=passages.filter(p=>p.text.split(/\s+/).length<=22 && safePoint(input,{episode,text:p.text}) &&
    !/^(?:It|He|She|They|His|Her|Their|This|The|Meanwhile|However)\b/.test(p.text) &&
    names(p.text).some(name=>known.has(name)) && !result.initial.some(row=>row.text===p.text));
  const closing=episode===tag(input.stop);
  // Prefer a previously verified sentence at this exact stop, if available.
  // It still passes through the insertion audit and full story flow check.
  const existing=await prior?.(episode);
  const candidate=existing?.episode===episode && safePoint(input,existing) ? existing :
    closing ? passages.at(-1) : options.find(p=>!p.text.includes(";")) ?? options[0];
  if (!candidate) return;
  const point={episode,text:candidate.text};
  if (story.points.some(p=>p.text===point.text) || point.text.split(/\s+/).length>40) return;
  const finalStory=closing ? [...story.points,point] : [story.points[0],...input.sources.flatMap(s=>s===source ? [point] :
    story.points.slice(1).filter(p=>p.episode===s.episode))];
  if (!completeStory(input,{hasPremise:true,points:finalStory})) return;
  log({section:"story",episode,retries:1,reason:"checking missing season boundary and final flow"});
  const audit:Audit=await ask(`repair-${checker}`)("check",auditPrompt+
    " This is a single insertion. Check only numbered point 0 against the evidence. " +
    "For coherent, safe and ending, use finalStory instead of points. Its other sentences already passed. " +
    "Reject a missing antecedent or an unsafe or misleading transition.",{
      passages,through:tag(input.stop),length:input.stop.length,openingCount:0,storyCount:1,
      points:[{...point,id:0}],finalStory});
  result.repairVerdicts=audit.verdicts.map(unpack);
  const rows=review(input,[point],result.repairVerdicts);
  // Append a new ending after any other verified stop-episode text.
  if (closing) result.initial.push(...rows);
  else result.repairReview=rows;
  return rows[0].kept && audit.coherent && audit.safe && audit.ending;
}

export async function publishStory(input:Input,run:RecordV2,checker:Model,ask:AskFor,
  log:(event:Diagnostic)=>void,prior?:PriorBeat) {
  const rounds = input.stop.length==="short" ? 1 : 2;
  for (let round=0;round<rounds;round++) {
    if (round) log({section:"story",retries:round,reason:"checking one revised draft"});
    const draft = await write(input,ask(round ? "repair":"draft"),!!round);
    if (!draft.openings.length) {
      log({section:"premise",retries:round,reason:"unsafe or missing premise"});
      continue;
    }
    const {result,safe,flow} = await inspect(input,draft,ask,checker,!!round);
    run.results[checker]=result;
    run.draft=draft.plot;
    run.premises=draft.openings;
    const story = storyPoints(input,result);
    if (!story.hasPremise) log({section:"premise",retries:round,reason:"no verified opening"});
    const removed = result.initial.filter(row=>!row.kept);
    for (const row of removed) log({section:"plot",episode:row.episode,retries:round,reason:row.reasons.join(", ")});
    const {setup}=relationshipBeats(input);
    const {family,reveal}=dependencies(input);
    const required = [setup?.text, input.stop.length!=="short" && setup && family && reveal?.text];
    const connected = required.every(text=>!text || story.points.some(p=>p.text===text));
    const unchanged=story.points.length===result.initial.filter(row=>row.kept).length+1;
    const valid=safe && connected && unchanged;
    const restored=valid && !round && (!flow || !completeStory(input,story))
      ? await restoreAnchor(input,result,checker,ask,log,prior) : undefined;
    if (restored===false) {
      log({section:"story",retries:1,reason:"season insertion failed verification"});
      return;
    }
    const final=storyPoints(input,result);
    if (valid && (flow || restored) && completeStory(input,final)) {
      const display = annotate(final.points,result.guide!.characters);
      result.recap=display.lines.map(l=>l.annotated);
      return;
    }
    log({section:"story",retries:round,reason:flow?"incomplete coverage":"combined flow veto"});
  }
}

// No saved Standard and the compact draft failed. Reuse the approved
// premise, roles and setup, with brief verbatim evidence from the stop.
// One combined verification, no second writer or cast call.
export async function rescueShort(input:Input,run:RecordV2,checker:Model,ask:AskFor,log:(event:Diagnostic)=>void) {
  const previous=run.results[checker];
  if(input.stop.length!=="short" || previous?.recap) return;
  const first=input.sources[0],last=input.sources.at(-1)!;
  const approved=previous?.initial.filter(p=>p.kept).map(({episode,text})=>({episode,text}))??[];
  const opening=previous?.openings?.find(p=>p.kept)?.text ?? relationshipBeats(input).premise ?? first.passages[0]?.text;
  if(!opening) return;
  const openings=[{episode:first.episode,text:opening}].filter(p=>safePoint(input,p));
  if(!openings.length) return;
  const proposals=[...approved,...input.sources.slice(-2).flatMap(s=>s.passages.map(p=>({episode:s.episode,text:p.text})))];
  const eligible=proposals.filter(p=>safePoint(input,p) && p.text!==opening && p.text.split(/\s+/).length<=24);
  const ending=approved.filter(p=>p.episode===last.episode && eligible.includes(p)).at(-1) ??
    eligible.filter(p=>p.episode===last.episode).at(-1);
  if(!ending) return;
  const plot=[ending];
  for(const point of [approved[0],...eligible.slice().reverse()]){
    if (!point || !eligible.includes(point) || plot.some(p=>p.text===point.text)) continue;
    if([opening,point.text,...plot.map(p=>p.text)].join(" ").split(/\s+/).length<=90) plot.unshift(point);
    if(plot.length===4) break;
  }
  const ordered=input.sources.flatMap(s=>plot.filter(p=>p.episode===s.episode));
  if(ordered.length<3 || ordered.at(-1)!==ending) return;
  log({section:"short",retries:1,reason:"checking compact source fallback"});
  const {result,flow}=await inspect(input,{openings,plot:ordered,people:[],compact:[]},ask,checker,true);
  const story=storyPoints(input,result);
  if(!flow || !completeStory(input,story)) return;
  result.guide=previous?.guide ?? result.guide;
  result.recap=annotate(story.points,result.guide!.characters).lines.map(l=>l.annotated);
  run.results[checker]=result;
}

// Pick whole sentences before verification. Shorter alternatives can
// preserve turns that would otherwise lose out to a long setup or ending.
export function shortSelection(input:Input,opening:Point,plot:Point[],alternatives:Point[]=[]){
  if(!opening || plot.length<3) return [];
  const first=plot[0],last=plot.at(-1)!;
  const candidates=[...plot.slice(1,-1),...alternatives].filter(p=>
    p.episode!==first.episode && p.episode!==last.episode && safePoint(input,p) &&
    !/^(?:They|He|She|It|In a flashback|Impressed|Enraged)\b/.test(p.text));
  const score=(p:Point)=>/\b(?:kill[s]?|dies?|death|betrays?|reveals?|discovers?|realizes?|succumbs?)\b/i.test(p.text) ? 3 :
    /\b(?:shoots|fires|slits|admits|confesses|poisons|attacks|finds)\b/i.test(p.text) ? 2 : 1;
  const required=keepsTurns(input,[first,last]) ? [] : pivotalDeaths(input).map(({episode,text})=>({episode,text}));
  const chosen=[first,...required,last];
  for (const p of candidates.sort((a,b)=>score(b)-score(a)||a.text.length-b.text.length)) {
    if(chosen.some(c=>c.episode===p.episode) ||
       [opening,...chosen,p].map(c=>c.text).join(" ").split(/\s+/).length>88) continue;
    chosen.push(p);
  }
  if(chosen.length<3) chosen.splice(-1,0,plot.at(-2)!);
  return input.sources.flatMap(s=>chosen.filter(p=>p.episode===s.episode));
}

// A saved Standard may have no usable compact edit. Reuse its verified
// sentences, with one new fact and coherence verdict on the exact selection.
export async function checkSelection(input:Input,points:Point[],ask:AskFor,checker:Model){
  const [opening,...plot]=points;
  if(!completeStory({...input,stop:{...input.stop,length:"standard"}},{points,hasPremise:true})) return;
  const selected=shortSelection(input,opening,plot);
  const {result,flow}=await inspect(input,{openings:[opening],plot:selected,people:[],compact:[]},ask,checker,false);
  const story=storyPoints(input,result);
  if(flow && story.points.length===1+result.initial.filter(p=>p.kept).length && completeStory(input,story))
    return story.points;
}
