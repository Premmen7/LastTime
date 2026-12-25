import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { Audit } from "../audit/collect";

import { shows } from "../../src/lib/shows";
export const files = shows.map(s => s.file);
export const lengths = { short: 4, standard: 10, detailed: 20 };
export type Length = keyof typeof lengths;
export type Stop = { show: string; season: number; episode: number; length: Length };
import type { Evidence } from "../sources/storage";
import { allowed, MIN_PLOT_WORDS, wordCount } from "../sources/parse";
type Episode = Audit["episodes"][number] | Evidence["episodes"][number];
export const unavailable="A full recap isn't available up to this point yet";

export const tag = (e: { season: number; episode: number | null }) => "S" + e.season + "E" + e.episode;
const normalize = (s: string) => s.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]/g, "");
export function showFile(name: string) {
  const id = normalize(name).replace(/2024$/, "");
  const show = shows.find(s => [s.name, s.file, s.slug].some(value => normalize(value) === id));
  if (!show) throw new Error("Unknown show. Use a title or slug from the LastTime catalog.");
  return show.file;
}

const segmenter = new Intl.Segmenter("en", { granularity: "sentence" });
export function sentences(text: string) {
  // Protect common honorifics that ICU sometimes treats as sentence boundaries.
  const protectedText = text.replace(/\b(Mr|Mrs|Ms|Dr|Prof|St|Capt|Lt|Sgt|Gen)\.(?=\s+\p{Lu})/gu, "$1\uE000");
  const parts = Array.from(segmenter.segment(protectedText), x => x.segment.replaceAll("\uE000", "."));
  // Keep a quotation of several sentences in one piece. A quote mark that
  // isn't closed soon is a typo in the source, so it joins nothing.
  // Neither does one still open at the end of its paragraph.
  const whole: string[] = [];
  for (let i = 0; i < parts.length; i++) {
    let text = parts[i], end = i;
    while (openQuote(text) && !text.includes("\n") && end < parts.length - 1 && end - i < 4) text += parts[++end];
    if (end > i && !openQuote(text)) { whole.push(text); i = end; }
    else whole.push(parts[i]);
  }
  return whole.map(text => text.trim()).filter(Boolean);
}
export function openQuote(text: string) {
  const count = (mark: string) => text.split(mark).length - 1;
  return count('"') % 2 === 1 || count("“") > count("”");
}

// Only plot sections are exported by the audit. Also guard against headings embedded in text.
const unsafeHeading = /^\s*(?:#{1,6}|=+)?\s*(?:trivia|behind[- ]the[- ]scenes|production|reception|cast(?: and crew)?|gallery|references|notes|continuity|foreshadowing|spoilers?|external links|future (?:episodes?|seasons?)|season\s+\d+)\b\s*[:=\]#]*\s*$/im;
const forward = /\b(?:seasons?\s+(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)|(?:first|second|third|fourth|fifth|sixth|later|following|next|future|subsequent|upcoming|final)\s+(?:seasons?|episodes?|installments?|chapters?)|(?:in|by|during|from)\s+(?:the\s+)?(?:series|season)\s+finale|S\d+E\d+|episodes?\s+\d+|spoilers?|foreshadow\w*|will (?:later|eventually|go on to)|would (?:later|go on to)|later (?:revealed|identified|confirmed|known|shown|learned|turns out)|(?:as|we) (?:we )?(?:later learn|will see)|unbeknownst to the audience|(?:next|later|following|subsequent|upcoming) (?:films?|movies?)|in (?:the|a) (?:sequel|prequel)|behind[- ]the[- ]scenes|trivia|is dedicated to the memory)\b/i;
export const hints = (text: string) => forward.test(text) || /\b(?:sets? the stage|paves? the way|little (?:does|do|did)|yet to come|what (?:awaits|lies ahead|comes next)|only the beginning|in (?:a )?future (?:episode|season)|later in the (?:show|series|season)|will be revealed)\b/i.test(text);
function plot(text: string) {
  const at = text.search(unsafeHeading);
  return { lines: sentences(at < 0 ? text : text.slice(0, at)), clipped: at >= 0 };
}

// Track individual names and capitalized multiword places/events (e.g. Bridge of Progress).
const common = new Set(("A An The And Or But Yet So This That These Those He She It They His Her Their Its " +
  "I We You In At On As By To From For Of With After Before During Then When While Meanwhile Later " +
  "Back Once Upon Soon Now Outside Inside There However Despite Following Elsewhere Finally Another " +
  "Afterwards Instead Both Together Still Although If Unable Having With No Without Unknown Not Learning " +
  // Function words only. A word that could be a name or a place stays guarded.
  "All Along Although Any Around Because Every Everybody Everyone Everything Here How Many Most Neither Nobody " +
  "None Nothing Out Since Some Somehow Someone Something Through Throughout Thus Until What Where Whether Which Who Why " +
  "Over Under Seeking Upon Returning Determined Desperate Worried Knowing Trying Seeing " +
  "Mr Mrs Ms Dr Sgt Lt Capt Gen One Two Several Things Suddenly Eventually Initially Finally").split(" "));
export function names(text: string) {
  const terms = new Set<string>();
  for (const hit of text.matchAll(/\p{Lu}[\p{L}\p{M}\d]*(?:[-'’][\p{Lu}\d][\p{L}\d]*)*(?:\s+(?:(?:of|the|de|da)\s+)?\p{Lu}[\p{L}\p{M}\d]*(?:[-'’][\p{Lu}\d][\p{L}\d]*)*)*/gu)) {
    const parts = hit[0].split(/\s+/);
    const words = parts.filter(w => /^\p{Lu}/u.test(w) && !common.has(w));
    for (const w of words) terms.add(w);
    if (words.length > 1) terms.add(parts.slice(parts.indexOf(words[0])).join(" "));
  }
  return [...terms];
}

// Legacy audit fixtures still run offline. Live sources always carry a revision and licence.
export function combined(ep:Episode){
  if("plots" in ep){
    const pick=(kind:string)=>ep.plots.find(p=>p.provider===kind&&p.text.trim()&&allowed(p.license));
    return [pick("wikipedia_article")??pick("wikipedia_table"),pick("fandom")].flatMap(p=>p?[{
      provider:p.provider==="fandom"?"fandom" as const:"wikipedia" as const,
      title:p.page,url:p.url,license:p.license,revision:p.revision,text:p.text,
    }]:[]);
  }
  return (["wikipedia","fandom"] as const).flatMap(provider=>{
    const p=ep.sources[provider];
    return p.text.trim() && allowed(p.license)?[{provider,title:ep.title,url:p.url,license:p.license,
      revision:"revision" in p?p.revision:null,text:p.text}]:[];
  });
}

export function firstAppearances(episodes: Episode[]) {
  const first = new Map<string, number>();
  function indexText(text: string, index: number) {
    for (const line of plot(text).lines) {
      if (hints(line)) continue;
      for (const term of names(line)) {
        if (!first.has(term)) first.set(term,index);
        // A title or employer can be part of the capitalized span. Index
        // the literal full name inside it too, without guessing aliases.
        const words=term.split(" ");
        for(let i=1;i<words.length-1;i++){
          const suffix=words.slice(i).join(" ");
          if(!first.has(suffix)) first.set(suffix,index);
        }
      }
    }
  }
  episodes.forEach((ep, i) => {
    if("sources" in ep)indexText(ep.sources.tvmaze.text,i);
    for(const p of combined(ep))if(p.provider==="wikipedia")indexText(p.text,i);
  });
  // Fandom is secondary. A retrospective fan edit cannot move a documented debut earlier.
  episodes.forEach((ep,i)=>{
    for(const p of combined(ep))if(p.provider==="fandom")indexText(p.text,i);
  });
  return first;
}

const timelines = new WeakMap<Audit|Evidence, Map<string, number>>();

export function prepare(audit: Audit|Evidence, stop: Stop) {
  // No episode number means no unambiguous stop position (Gary or El Camino).
  const episodes = audit.episodes.filter(ep => ep.episode !== null)
    .sort((a,b) => a.season - b.season || a.episode! - b.episode!);
  const end = episodes.findIndex(ep => tag(ep) === tag(stop));
  if (end < 0 || !Object.hasOwn(lengths, stop.length)) throw new Error("Invalid stop point or length.");
  const first = timelines.get(audit) ?? firstAppearances(episodes);
  timelines.set(audit, first);
  // This predicate stays local. Future names never enter JSON or a model prompt.
  const laterNames = (text: string, at = end) => names(text).filter(term => (first.get(term) ?? -1) > Math.min(at,end));
  const dropped: { episode: string; reason: string; sentence?: number }[] = [];
  const sources = episodes.slice(0, end + 1).map((ep,i) => {
    const episode = tag(ep);
    const items=combined(ep);
    const credits=[];
    const seen=new Set<string>();
    const passages:{id:string;text:string;provider:"wikipedia"|"fandom"}[]=[];
    let n=0;
    for(const item of items){
      const {lines,clipped}=plot(item.text);
      if (clipped) dropped.push({episode,reason:"non-plot section"});
      const start=passages.length;
      for(const text of lines){
        n++;
        const reason=hints(text)?"forward reference or metadata":laterNames(text,i).length?"later name or event":"";
        if(reason){dropped.push({episode,sentence:n,reason});continue;}
        if(seen.has(text))continue;
        seen.add(text);
        passages.push({id:episode+"."+n,text,provider:item.provider});
      }
      if(passages.length>start)credits.push({episode,provider:item.provider,url:item.url,title:item.title,
        license:item.license,revision:item.revision});
    }
    // Neighbours are computed after spoiler filtering. Never join accounts
    // or hop over a removed source line.
    const windows=passages.map((p,i)=>({...p,neighbours:[-2,-1,1,2].flatMap(offset=>{
      const q=passages[i+offset];
      return q?.provider===p.provider && Number(q.id.split(".")[1])-Number(p.id.split(".")[1])===offset?[q.id]:[];
    })}));
    const primary=credits[0];
    return {episode,provider:primary?.provider??"wikipedia",url:primary?.url??"",license:primary?.license,
      revision:primary?.revision??null,credits,passages:windows};
  });
  const films = audit.episodes.some(ep => "year" in ep);
  return { stop: { ...stop, show: audit.show }, films, sources, dropped, laterNames };
}
export type Input = ReturnType<typeof prepare>;

export function sufficient(input:Input){
  return !!input.sources.length && input.sources.every(s=>wordCount(s.passages.map(p=>p.text).join(" "))>=MIN_PLOT_WORDS);
}

export async function loadShow(root: string, show: string): Promise<Audit> {
  const file = showFile(show);
  const audit = JSON.parse(await readFile(join(root, "data", "audit", file + ".json"), "utf8")) as Audit;
  if (showFile(audit.show) !== file) throw new Error("Audit file does not match requested show.");
  return audit;
}
