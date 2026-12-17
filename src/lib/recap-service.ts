import { type Choice } from "./catalog";
import { compactVersion, recapVersion } from "./recap-version";
import { annotate, explicitJobs, identify, type Character, type Guide } from "../../scripts/recap/characters";
import { defaultChecker, model } from "../../scripts/recap/engine";
import { completeStory, storyPoints, type RecordV2 } from "../../scripts/recap/pipeline";
import { names, tag, type Input } from "../../scripts/recap/sources";

export function recapDocument(q: Choice, input: Input, run: RecordV2) {
  const outcome = run.results[defaultChecker];
  if (!outcome?.recap || !outcome.guide || q.season!==input.stop.season || q.episode!==input.stop.episode ||
      q.length!==input.stop.length || !completeStory(input,storyPoints(input,outcome)))
    throw new Error("Incomplete recap");
  const story=storyPoints(input,outcome);
  const cast=outcome.guide.characters;
  const characters=[...cast,...explicitJobs(input,story.points,cast)];
  return { ...q, version:q.length==="short" ? compactVersion : recapVersion,
    created: new Date().toISOString(), generator: model, checker: defaultChecker,
    calls: run.calls, usd: run.calls.reduce((sum, c) => sum + c.usd, 0),
    verified:{points:story.points,characters},
    recap: storyContent(input,story,{...outcome.guide,characters},true) };
}

export function storyContent(input: Input, {points,hasPremise}: ReturnType<typeof storyPoints>, guide: Guide, inline=false) {
  const { characters } = guide;
  const display = displayStory(points,[...characters,...(guide.namesOnly ?? [])],input.stop.length==="short");
  const lines = present(display,inline,characters);
  const used = new Set([...lines.map(l => l.tag), ...characters.flatMap(c => [c.episode, c.first])]);
  const credits = input.sources.filter(s => used.has(s.episode))
    .map(({ provider, url, episode }) => ({ provider, url, episode }));
  const plot = hasPremise ? lines.slice(1) : lines;
  return { premise:hasPremise ? lines[0] : undefined, lines:plot,
    skipsSubplots:input.stop.length==="detailed" && input.sources.some(s=>!plot.some(p=>p.tag===s.episode)),
    credits, others: display.others };
}

function present(display:ReturnType<typeof annotate>,inline:boolean,characters:Character[]) {
  return display.lines.map(({tag, text, introductions}) => {
    if (inline) {
      // Insert only separately verified labels, after checking the narrative.
      // Work backwards so possessives and earlier offsets stay intact.
      for (let i=introductions.length-1;i>=0;i--) {
        const {name,description,offset}=introductions[i];
        const workplace=description.match(/^(?:an? )?(.+) employee$/i)?.[1];
        if (!description || text.toLowerCase().includes(description.toLowerCase()) ||
            (workplace && text.includes("works at "+workplace))) continue;
        const end=offset+name.length;
        const possessive=/^['’]s\b/.test(text.slice(end));
        const role=description.split(" ").at(-1);
        if(role && text.slice(0,offset).trimEnd().endsWith(" "+role)) continue;
        const at=possessive ? offset : end;
        const owner=description.match(/^(.+?)['’]s /)?.[1];
        const before=text.slice(0,offset);
        if(owner && before===owner+" and " && text.includes("start a relationship") &&
          description.endsWith("romantic partner")) continue;
        const repeated=owner && before.startsWith(owner+" ") && names(before).every(n=>owner.includes(n));
        const subject=characters.find(c=>c.description===description && (c.name===name || c.aliases.includes(name)));
        const shortRole=repeated ? description.slice(owner.length+3) : description;
        const prefix=repeated ? (subject?.ownerPronoun??"their")+" "+shortRole.replace(/ at (?:the |a ).+$/i,"") : description.replace(/^(a|an|the) /i,"");
        const label=possessive ? (offset ? prefix : prefix[0].toUpperCase()+prefix.slice(1))+" " : " ("+shortRole+")";
        if(possessive) introductions[i].offset+=label.length;
        text=text.slice(0,at)+label+text.slice(at);
        for(const next of introductions.slice(i+1)) next.offset+=label.length;
      }
    }
    return {tag,text,introductions};
  });
}

// Format before calculating offsets. Keep the complete checked sentences
// in the document, even if the compact view omits a trailing second action.
function displayStory(points:Verified["points"],characters:Character[],short:boolean) {
  const cast=characters.map(person=>{
    const role=person.description.replace(/ (?:replaced|replaces|works|worked|joined|joins) .+$/i,"");
    return role.split(/\s+/).length>=2 ? {...person,description:role} : person;
  });
  const lines=points.map((p,i)=>{
    if(!short || i!==2 || points.length!==4 || !p.text.startsWith("Later, ")) return p;
    return {...p,text:p.text.replace(/, and (?:the two|they|he|she) [^,.!?]+[.]$/i,".")};
  });
  return annotate(lines,cast);
}

export function presentSaved(verified:Verified,short=false) {
  const display=displayStory(verified.points,verified.characters,short);
  const [premise,...lines]=present(display,true,verified.characters);
  return {premise,lines,others:display.others};
}

export type Verified = {points:ReturnType<typeof storyPoints>["points"];characters:Character[]};

// Prefer a verified event which shares people with both the setup and
// the ending. A recent but unrelated subplot is a poor transition.
export function bridges(setup:Verified["points"][number],rest:Verified["points"],characters:Character[]) {
  const people=(text:string)=>new Set(names(text).map(n=>
    characters.find(c=>c.aliases.includes(n)||c.name.split(" ").includes(n))?.name ?? n));
  const start=people(setup.text),end=people(rest.at(-1)!.text);
  const score=(p:typeof setup)=>{
    const cast=[...people(p.text)];
    const from=cast.some(n=>start.has(n));
    const to=cast.some(n=>end.has(n) && !start.has(n));
    const linked=from && to ? 8 : from ? 3 : to ? 2 : 0;
    return linked + (p.text.split(/\s+/).length<=16 ? 1 : 0) -
      (/^(?:They|He|She|It|Impressed|Enraged|In a flashback)\b/.test(p.text) ? 5 : 0);
  };
  return rest.slice(0,-1).reverse().sort((a,b)=>score(b)-score(a));
}

// Reuse only the matching current Standard document. Keep whole verified
// sentences, reassign first mentions, and count the visible labels too.
export function compactDocument(q:Choice,input:Input,saved?:Choice & {version:string;verified?:Verified}) {
  if(q.length!=="short" || !saved?.verified || saved.version!==recapVersion || saved.length!=="standard" ||
     saved.slug!==q.slug || saved.season!==q.season || saved.episode!==q.episode) return;
  const [premise,setup,...rest]=saved.verified.points;
  const stop=rest.at(-1);
  if(!premise || !setup || !stop || stop.episode!==tag(input.stop)) return;
  const characters=saved.verified.characters.map(c=>identify(input,c)).filter((c):c is Character=>!!c);
  characters.push(...explicitJobs(input,saved.verified.points,characters));
  const guide={characters,reviews:[],missing:[]};
  const ranked=bridges(setup,rest,characters);
  for(const middle of ranked){
    const transition=middle.episode!==setup.episode && !/^(?:After|When|As|Before|Meanwhile|While|In|Later|By|Then)\b/.test(middle.text)
      ? {...middle,text:"Later, "+middle.text.replace(" then "," ")} : middle;
    const story={hasPremise:true,points:[premise,setup,transition,stop]};
    if(!completeStory(input,story)) continue;
    const recap=storyContent(input,story,guide,true);
    if([recap.premise!,...recap.lines].map(l=>l.text).join(" ").split(/\s+/).length>90 && middle!==ranked.at(-1)) continue;
    return {...q,version:compactVersion,created:new Date().toISOString(),generator:model,checker:defaultChecker,
      calls:[],usd:0,derivedFrom:saved.version,verified:{points:story.points,characters},recap};
  }
}
