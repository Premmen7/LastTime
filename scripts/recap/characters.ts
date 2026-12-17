import { boundary, check, review, type Ask, type Point, type Review } from "./engine";
import { hints, names, tag, type Input } from "./sources";

type Candidate = { name: string; aliases: string[]; description: string; episode: string };
export type Character = Candidate & { first: string; ownerPronoun?: string };
export type Guide = { characters: Character[]; reviews: Review[]; missing: string[]; namesOnly?: Character[] };

function pattern(names: string[]) {
  const terms = [...new Set(names)].sort((a,b) => b.length - a.length)
    .map(n => n.replace(/[.*+?^$()|[\]\\]/g, "\\$&"));
  // A parent's short name must not match the child, even if the parent is listed first.
  return new RegExp("(?<![\\p{L}\\p{M}\\d])(?:" + terms.join("|") +
    ")(?![\\p{L}\\p{M}\\d]|\\s+(?:Jr|Sr|II|III)\\b)", "gu");
}

function occurrences(input: Input, name: string) {
  const re = pattern([name]);
  return input.sources.filter(s => s.passages.some(p => p.text.search(re) !== -1));
}

// Reject circular definitions and clipped noun strings even if the
// underlying relationship is supported. The checker also reviews fluency.
function clearRole(description: string, forms: string[]) {
  const words = description.trim().split(/\s+/);
  if (/[\r\n]/.test(description) || words.length < 2 || words.length > 12 || /\b(?:unknown|unnamed|character named|person named|someone|not covered)\b/i.test(description) ||
      /\b(?:in|during|for) [a-z]+ (?:attempt|incident|situation|event)$/u.test(description) ||
      /\b(\w+)\s+\1\b|\b(?:of|to|the|a|an|in|with|and|who|for|by)$|[{}<>]/i.test(description)) return false;
  const role = description.trim().replace(/^(?:a|an|the)\s+/i,"").replaceAll("’","'").toLowerCase();
  return !forms.some(form => form && (role === form.toLowerCase() ||
    role.startsWith(form.toLowerCase()+"'s ")));
}

// A popover should identify a person without retelling an event. Keep the
// legacy audit's action-based candidates out of published stories.
export function isRole(description:string) {
  return !/\b(?:who|whom|whose|that|which|after|before|during|seen|appears|involved|responsible for|replacement|person|someone|individual|killed|kills|shot|injured|died|dies|murders?|murdered|arrested|attacks?|betrays?|escapes?|meets|helps|reveals?|finds|tries|asks|says|works|goes|visits)\b/i.test(description)
    && !/[.!?;:]$/.test(description.trim());
}

// Keep an evidenced spelling for bold text even if its role must be dropped.
function identity(input: Input, candidate: Candidate): Character | undefined {
  const { episode, description } = candidate;
  const forms = [...new Set([candidate.name, ...candidate.aliases])].filter(a => a.trim() &&
    !hints(a) && !input.laterNames(a).length && occurrences(input, a).length);
  // Check the exact form used by the supporting passage, e.g. Walter Jr.
  // even when the recent episode calls him Walt Jr.
  const name = forms.find(form => occurrences(input, form).some(s => s.episode === episode));
  if (!name) return;
  const aliases = forms.filter(form => form !== name);
  const re = pattern([name, ...aliases]);
  const first = input.sources.find(s => s.passages.some(p => p.text.search(re) >= 0))!;
  return { name, aliases, episode, description, first: first.episode };
}

export function identify(input: Input, candidate: Candidate): Character | undefined {
  const { description } = candidate;
  if (!clearRole(description,[candidate.name,...candidate.aliases]) || description.length > 110 ||
      hints(description) || input.laterNames(description).length) return;
  const character=identity(input,candidate);
  const owner=description.match(/^(.+?)['’]s /)?.[1];
  if(character && owner) {
    const pronouns=new Set<string>();
    for(const source of input.sources) for(const {text} of source.passages) {
      const phrase=text.split(owner+" and ")[1]?.match(/^(his|her|their) /);
      if(phrase) pronouns.add(phrase[1]);
    }
    if(pronouns.size===1) character.ownerPronoun=[...pronouns][0];
  }
  return character;
}

// Use individual tokens for the inventory. Multiword names and titles are
// resolved by the cast pass, not guessed from capitalization.
export function inventory(input: Input, plot: Point[]) {
  const terms = (rows: {text: string}[]) => [...new Set(rows.flatMap(p => names(p.text)))]
    .filter(n => !n.includes(" ") && occurrences(input,n).length);
  return { inRecap: terms(plot), recent: terms(input.sources.slice(-4).flatMap(s => s.passages)) };
}

export async function introduce(input: Input, plot: Point[], ask: Ask): Promise<Guide> {
  const focus = input.sources.slice(-4).map(s => s.episode);
  const list = inventory(input, plot);
  const required = new Set([...list.inRecap, ...list.recent]);
  const characters: Character[] = [];
  const tokens = (c: Candidate) => [c.name, ...c.aliases].flatMap(n => [n, ...names(n)]);
  const task = "Build a concise character guide for a returning viewer. Inventory EVERY named person in the verified recap, " +
      "then independently inspect EACH focus episode (three preceding episodes plus stop). Include every major participant " +
      "in its main and parallel storylines even if omitted from the recap, including decisive flashbacks. " +
      "Account for EVERY candidate token in both lists, including minor characters named in older plot lines. ";
  const response = await ask("cast", boundary + task +
    "Put only non-character tokens (places, objects, ordinary words, organizations) in nonPeople. " +
    "Rank by importance to the current story, leads and recent major characters first. " +
    "Never produce circular labels or awkward compressed fragments. Use plain English. " +
    "One entry per person. Use the exact short name in the recap " +
    "or source. Give aliases only for explicit alternative names of that same person in the passages (including full names). " +
    "Distinguish relatives with similar names. Never use a shared surname alone as an alias. " +
    "Description is a short noun phrase of 2–8 words that completes 'NAME is ...', no period. Prefer an occupation, " +
    "relationship or distinctive role at introduction. Avoid plot spoilers, later revelations, or endings. " +
    "When no job or relationship is given, identify them by a specific action, e.g. 'the witness who called for help'. " +
    "Use the earliest clear evidence. Set episode to the ONE episode supporting the whole identification " +
    "and containing that exact name. Do not guess. For characters named in the recap only, give an alternate " +
    "description and alternateEpisode in the same response. Use a simple explicit action from a source sentence " +
    "where the person is the named subject, e.g. 'the person who calls the police'. No inferred roles. " +
    "Leave both alternate fields empty for people absent from the recap. " +
    "Prioritize the verified plot's named characters, then major participants in the focus episodes. " +
    "Do not inventory characters from older passages unless named in the recap or focus episodes.",
    { through: tag(input.stop), focus, plot,
      passages: input.sources.flatMap(s => s.passages), candidates: list });
  const draft: (Candidate & {alternate?: string; alternateEpisode?: string})[] = response.characters;
  if (!Array.isArray(draft)) throw new Error("Missing cast response");
  for (const word of response.nonPeople) required.delete(word);
  for (const c of draft) required.add(c.name);
  // Verify both options in the same pass. Never retry a rejected description.
  const options = draft.flatMap(c => c.alternate && c.alternateEpisode
    ? [c, {...c, episode:c.alternateEpisode, description:c.alternate}] : [c]);
  const candidates = options.map(c => identify(input,c)).filter((c): c is Character => !!c);
  const claims = candidates.map(c => ({ episode: c.episode, text: c.name + " is " + c.description + "." }));
  const results = review(input, claims, claims.length ? await check(input, claims, ask) : []);
  results.forEach((row,i) => {
    const c = candidates[i];
    if (row.kept && !characters.some(other => other.name === c.name || other.aliases.includes(c.name) || c.aliases.includes(other.name)))
      characters.push(c);
  });
  const missing = [...required].filter(name => !characters.some(c => tokens(c).includes(name)));
  // A rejected role must not erase the first mention from an already
  // verified sentence. Keep spelling only, never the rejected description.
  const known = new Set(characters.flatMap(c => [c.name,...c.aliases]));
  const namesOnly = draft.map(c=>identity(input,c)).filter((c): c is Character =>
    !!c && ![c.name,...c.aliases].some(n=>known.has(n)))
    .map(c=>({...c,description:""}));
  return { characters, reviews: [results], missing, namesOnly };
}

export function annotate(plot: Point[], cast: Character[]) {
  const byName = new Map<string, Character>();
  for (const c of cast) for (const alias of c.aliases) byName.set(alias, c);
  for (const c of cast) byName.set(c.name, c);
  // Different entries may use an alias as the canonical name. Share one
  // identity for explicit matches, without guessing from family surnames.
  const canonical = new Map<Character,Character>();
  for (const c of cast) {
    const same = cast.find(other=>other===c || other.name===c.name ||
      (!/\b(?:Jr|Sr|II|III)\b/.test(c.name+" "+other.name) && (c.name.startsWith(other.name+" ") || other.name.startsWith(c.name+" "))) ||
      other.aliases.includes(c.name) || c.aliases.includes(other.name) ||
      other.aliases.some(alias=>c.aliases.includes(alias)));
    canonical.set(c,canonical.get(same!) ?? same!);
  }
  for (const [form,c] of byName) byName.set(form,canonical.get(c)!);
  // The shorter form may be the only spelling in a role's source even
  // when the checked prose uses the full name (Walt vs. Walter White).
  for (const {text} of plot) for (const name of names(text)) {
    const parts = name.split(" ");
    if (parts.length!==2 || byName.has(name) || /^(Jr|Sr|II|III)$/.test(parts[1])) continue;
    const person = byName.get(parts[0]);
    if (person && [person.name,...person.aliases].some(n=>n.endsWith(" "+parts[1]))) byName.set(name,person);
  }
  const re = pattern([...byName.keys()]);
  const seen = new Set<Character>();
  const reminder = (c: Character, name = c.name) => ({ name, description:c.description, first:c.first });
  const lines = plot.map(({episode, text}) => {
    const introductions: (ReturnType<typeof reminder> & {offset:number})[] = [];
    const annotated = cast.length ? text.replace(re, (name, offset: number) => {
      const c = byName.get(name)!;
      if (seen.has(c)) return name;
      seen.add(c);
      introductions.push({...reminder(c, name),offset});
      if (!c.description) return name;
      return name + " (" + c.description + " · first seen " + c.first + ")";
    }) : text;
    return {tag: episode, text, annotated, introductions};
  });
  const others = cast.filter(c => canonical.get(c)===c && c.description && !seen.has(c)).map(c => reminder(c));
  const people = [...lines.flatMap(l=>l.introductions.map(({name,first,description})=>({name,first,description}))),...others]
    .filter(c=>c.description.trim() && !/[\r\n]/.test(c.description));
  return { lines, others, people };
}

// A literal occupational title immediately followed by a name is
// usable even if the cast pass missed the person. Never infer a surname
// or assign the same first name to two different people.
export function explicitJobs(input:Input,points:Point[],cast:Character[]) {
  const matches=new Map<string,Character>();
  const ambiguous=new Set<string>();
  const known=new Set(cast.flatMap(c=>[c.name,...c.aliases]));
  const words=new Set(points.flatMap(p=>names(p.text)));
  for(const source of input.sources) for(const {text} of source.passages) {
    // Also accept explicit appositives, named occupations and relationship
    // clauses. The evidence has to contain the exact name at this stop.
    const add=(first:string,description:string,full=first)=>{
      if(!words.has(first) || known.has(first) || known.has(full) || !isRole(description)) return;
      const c=identify(input,{name:full,aliases:first===full?[]:[first],description,episode:source.episode});
      if(!c) return;
      const earlier=matches.get(first);
      if(earlier && earlier.name!==full && earlier.name!==first && first!==full) ambiguous.add(first);
      if(!earlier || (earlier.name===first && first!==full)) matches.set(first,c);
    };
    const apposition=text.match(/(\p{Lu}\p{Ll}+) (\p{Lu}\p{Ll}+), (\p{Lu}\p{Ll}+['’]s (?:former |current )?(?:colleague|partner|friend|wife|husband|assistant|boss|neighbor))\b/u);
    if(apposition) add(apposition[1],apposition[3],apposition[1]+" "+apposition[2]);
    const reunion=text.match(/^(\w+) (?:also )?reunites with (\w+) (\w+), (?:his|her|their) (former (?:fiancée?|partner|colleague|friend))(?= |,|\.)/u);
    if(reunion) add(reunion[2],reunion[1]+"'s "+reunion[4],reunion[2]+" "+reunion[3]);
    const couple=text.match(/^(\w+) and (\w+) have begun a sexual relationship/);
    if(couple) add(couple[2],couple[1]+"'s romantic partner");
    const identity=text.match(/^(\w+) .*?learns that (?:her|his|their) (outie|innie) is (\w+)/);
    if(identity) add(identity[3],identity[1]+"'s "+identity[2]);
    for(const hit of text.matchAll(/\b(cook\/dealer|lawyer|attorney|doctor|detective|officer|nurse|teacher|counselor|professor|(?:private )?investigator|agent|journalist|lab assistant|henchman|drug lord|drug kingpin|meth distributor|security chief)(?: and cleaner)?(?: named|,)? (\p{Lu}\p{Ll}+)(?: (\p{Lu}\p{Ll}+))?\b/gu)) {
      const [,role,first,last]=hit;
      add(first,(/^[aeiou]/.test(role)?"an ":"a ")+role,last ? first+" "+last : first);
    }
  }
  return [...matches].filter(([first])=>!ambiguous.has(first)).map(([,person])=>person);
}
