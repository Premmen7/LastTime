import { boundary, check, review, type Ask, type Point, type Review } from "./engine";
import { hints, names, tag, type Input } from "./sources";

type Candidate = { name: string; aliases: string[]; description: string; episode: string };
export type Character = Candidate & { first: string };
export type Guide = { characters: Character[]; reviews: Review[]; missing: string[] };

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

// The model selects people and proposes roles. Only the ordered, filtered plot
// evidence determines the first source mention. Never use the all-episode index here.
export function identify(input: Input, candidate: Candidate): Character | undefined {
  const { episode, description } = candidate;
  if (!description.trim() || description.length > 110 ||
      hints(description) || input.laterNames(description).length) return;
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

// Use individual tokens for the inventory. Multiword names and titles are
// resolved by the cast pass, not guessed from capitalization.
export function inventory(input: Input, plot: Point[]) {
  const terms = (rows: {text: string}[]) => [...new Set(rows.flatMap(p => names(p.text)))]
    .filter(n => !n.includes(" ") && occurrences(input,n).length);
  return { inRecap: terms(plot), recent: terms(input.sources.slice(-4).flatMap(s => s.passages)) };
}

// Retry with the earliest passages for the unresolved names plus any evidence
// the verifier cited under the wrong tag. Re-check all proposals from scratch.
function repairEvidence(input: Input, missing: string[], reviews: Review[]) {
  const rejected = reviews.flat().filter(r => !r.kept);
  const ids = new Set(rejected.flatMap(r => r.claims.flatMap(c => c.evidence)));
  const selected = new Set(input.sources.flatMap(s => s.passages).filter(p => ids.has(p.id)));
  for (const name of missing) {
    const re = pattern([name]);
    for (const s of occurrences(input, name).slice(0, 4)) {
      for (const p of s.passages.filter(p => p.text.search(re) >= 0).slice(0, 3)) selected.add(p);
    }
  }
  return input.sources.flatMap(s => s.passages).filter(p => selected.has(p));
}

export async function introduce(input: Input, plot: Point[], ask: Ask, previous?: Guide): Promise<Guide> {
  const focus = input.sources.slice(-4).map(s => s.episode);
  const list = inventory(input, plot);
  const required = new Set(previous?.missing ?? [...list.inRecap, ...list.recent]);
  const characters = [...(previous?.characters ?? [])];
  const reviews = [...(previous?.reviews ?? [])];
  let missing = previous?.missing ?? [];
  const tokens = (c: Candidate) => [c.name, ...c.aliases].flatMap(n => [n, ...names(n)]);
  for (let attempt = reviews.length; attempt < 3; attempt++) {
    const task = attempt
      ? "Repair ONLY the listed missing entries. Copy the shortest explicit role or relationship from the earliest " +
        "matching passage. Use its exact spelling as name. Preserve the listed short form as an alias for the same " +
        "person. Never infer age, affiliation or motives. "
      : "Build a concise character guide for a returning viewer. Inventory EVERY named person in the verified recap, " +
      "then independently inspect EACH focus episode (three preceding episodes plus stop). Include every major participant " +
      "in its main and parallel storylines even if omitted from the recap, including decisive flashbacks. " +
      "Account for EVERY candidate token in both lists, including minor characters named in older plot lines. ";
    const response = await ask("cast", boundary + task +
      "Put only non-character tokens (places, objects, ordinary words, organizations) in nonPeople. " +
      "One entry per person. Use the exact short name in the recap " +
      "or source. Give aliases only for explicit alternative names of that same person in the passages (including full names). " +
      "Distinguish relatives with similar names. Never use a shared surname alone as an alias. " +
      "Description is a short noun phrase of 2–8 words that completes 'NAME is ...', no period. Prefer an occupation, " +
      "relationship or distinctive role at introduction. Avoid plot spoilers, later revelations, or endings. " +
      "When no job or relationship is given, identify them by a specific action, e.g. 'the witness who called for help'. " +
      "Use the earliest clear evidence. Set episode to the ONE episode (e.g. S1E3) supporting the whole identification " +
      "and containing that exact name. Do not guess.",
      { through: tag(input.stop), focus, plot,
        passages: attempt ? repairEvidence(input, missing, reviews) : input.sources.flatMap(s => s.passages),
        candidates: attempt ? {missing} : list });
    const draft: Candidate[] = response.characters;
    if (!Array.isArray(draft)) throw new Error("Missing cast response");
    for (const word of response.nonPeople) {
      if (!reviews.flat().some(r => r.text.startsWith(word + " is "))) required.delete(word);
    }
    const relevant = draft.filter(c => !attempt || tokens(c).some(n => missing.includes(n)));
    for (const c of relevant) required.add(c.name);
    const candidates = relevant.map(c => identify(input, c))
      .filter((c): c is Character => !!c);
    const claims = candidates.map(c => ({ episode: c.episode, text: c.name + " is " + c.description + "." }));
    const results = review(input, claims, claims.length ? await check(input, claims, ask) : []);
    reviews.push(results);
    results.forEach((row,i) => {
      const c = candidates[i];
      if (row.kept && !characters.some(other => other.name === c.name || other.aliases.includes(c.name)))
        characters.push(c);
    });
    missing = [...required].filter(name => !characters.some(c => tokens(c).includes(name)));
    if (!missing.length) break;
  }
  return { characters, reviews, missing };
}

export function annotate(plot: Point[], cast: Character[]) {
  const byName = new Map<string, Character>();
  for (const c of cast) for (const alias of c.aliases) byName.set(alias, c);
  for (const c of cast) byName.set(c.name, c);
  const re = pattern([...byName.keys()]);
  const seen = new Set<Character>();
  const reminder = (c: Character, name = c.name) => ({ name, description:c.description, first:c.first });
  const lines = plot.map(({episode, text}) => {
    const introductions: ReturnType<typeof reminder>[] = [];
    const annotated = cast.length ? text.replace(re, name => {
      const c = byName.get(name)!;
      if (seen.has(c)) return name;
      seen.add(c);
      introductions.push(reminder(c, name));
      return name + " (" + c.description + " · first seen " + c.first + ")";
    }) : text;
    return {tag: episode, text, annotated, introductions};
  });
  const others = cast.filter(c => !seen.has(c)).map(c => reminder(c));
  return { lines, others };
}
