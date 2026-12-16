import "server-only";
import { unstable_cache } from "next/cache";
import { database } from "./database";
import type { Episode } from "./episode-options";
import { findShow, sizes, type Choice, type Selection } from "./catalog";

const catalogEpisodes = unstable_cache(async (slug: string) => {
  const { rows } = await database().query<{episodes: Episode[]}>(
    "select episodes from lasttime.shows where slug=$1 and coverage>=0.8", [slug]);
  return rows[0]?.episodes ?? [];
}, ["numbered-episodes"], { revalidate: 3600 });

export async function numbered(slug: string) {
  return findShow(slug) ? catalogEpisodes(slug) : [];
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
