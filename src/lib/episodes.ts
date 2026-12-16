import "server-only";
import { loadShow } from "../../scripts/recap/sources";
import { findShow, sizes, type Choice, type Selection } from "./catalog";

export async function numbered(slug: string) {
  if (!findShow(slug)) return [];
  const audit = await loadShow(process.cwd(), slug);
  return audit.episodes.flatMap(e => e.episode === null ? [] :
    [{ season: e.season, episode: e.episode, title: e.title }]);
}

export function validSelection(v: unknown): v is Selection {
  if (!v || typeof v !== "object") return false;
  const s = v as Selection;
  return typeof s.slug === "string" && !!findShow(s.slug) &&
    Number.isSafeInteger(s.season) && s.season > 0 && Number.isSafeInteger(s.episode) && s.episode > 0;
}

export async function episodeAt(s: Selection) {
  return (await numbered(s.slug)).find(e => e.episode === s.episode && e.season === s.season);
}
export async function parseChoice(obj: unknown): Promise<Choice | null> {
  if (!validSelection(obj) || !("length" in obj) || typeof obj.length !== "string" ||
    !Object.hasOwn(sizes, obj.length) || !await episodeAt(obj)) return null;
  return { slug: obj.slug, season: obj.season, episode: obj.episode, length: obj.length as Choice["length"] };
}
