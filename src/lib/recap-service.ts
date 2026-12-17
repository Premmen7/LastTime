import { type Choice } from "./catalog";
import { compactVersion, recapVersion } from "./recap-version";
import { annotate, identify, type Character, type Guide } from "../../scripts/recap/characters";
import { defaultChecker, model } from "../../scripts/recap/engine";
import { completeStory, storyPoints, type RecordV2 } from "../../scripts/recap/pipeline";
import { keepsTurns } from "../../scripts/recap/story";
import { names, tag, type Input } from "../../scripts/recap/sources";

export function recapDocument(q: Choice, input: Input, run: RecordV2) {
  const outcome = run.results[defaultChecker];
  if (!outcome?.recap || !outcome.guide || q.season!==input.stop.season || q.episode!==input.stop.episode ||
      q.length!==input.stop.length || !completeStory(input,storyPoints(input,outcome)))
    throw new Error("Incomplete recap");
  const story=storyPoints(input,outcome);
  const characters=outcome.guide.characters;
  return { ...q, version:q.length==="short" ? compactVersion : recapVersion,
    created: new Date().toISOString(), generator: model, checker: defaultChecker,
    calls: run.calls, usd: run.calls.reduce((sum, c) => sum + c.usd, 0),
    verified:{points:story.points,characters,compact:outcome.compact},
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
    credits, others: display.people };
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
    if(!short || i!==2 || points.length!==4 || !p.text.startsWith("Later, ") ||
      /\b(?:kill\w*|dies?|dead|death|betray\w*|reveal\w*|discovers?|realizes?)\b/i.test(p.text)) return p;
    return {...p,text:p.text.replace(/, and (?:the two|they|he|she) [^,.!?]+[.]$/i,".")};
  });
  return annotate(lines,cast);
}

export function presentSaved(verified:Verified,short=false) {
  const display=displayStory(verified.points,verified.characters,short);
  const [premise,...lines]=present(display,true,verified.characters);
  return {premise,lines,others:display.people};
}

export type Verified = {compact?:ReturnType<typeof storyPoints>["points"];points:ReturnType<typeof storyPoints>["points"];characters:Character[]};

// Reuse only the matching current Standard document. Keep whole verified
// sentences and reassign first mentions for the shorter reading order.
export function compactDocument(q:Choice,input:Input,saved?:Choice & {version:string;verified?:Verified}) {
  if(q.length!=="short" || !saved?.verified || saved.version!==recapVersion || saved.length!=="standard" ||
     saved.slug!==q.slug || saved.season!==q.season || saved.episode!==q.episode) return;
  const points=saved.verified.compact;
  if(!points || saved.verified.points.at(-1)?.episode!==tag(input.stop) ||
     points[0]?.text!==saved.verified.points[0]?.text) return;
  const story={hasPremise:true,points};
  if(!completeStory(input,story) || !keepsTurns(input,points)) return;
  const characters=saved.verified.characters.map(c=>identify(input,c)).filter((c):c is Character=>!!c);
  const recap=storyContent(input,story,{characters,reviews:[],missing:[]},true);
  return {...q,version:compactVersion,created:new Date().toISOString(),generator:model,checker:defaultChecker,
    calls:[],usd:0,derivedFrom:saved.version,verified:{points,characters},recap};
}
