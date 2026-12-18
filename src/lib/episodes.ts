import "server-only";
import { unstable_cache } from "next/cache";
import { database } from "./database";
import type { Episode } from "./episode-options";
import { MIN_PLOT_WORDS } from "../../scripts/sources/parse";
import { sizes, type Choice, type Selection } from "./catalog";

const catalogEpisodes = unstable_cache(async (slug: string) => {
  const { rows } = await database().query<{episodes: (Episode & {words:number})[]}>(
    "select episodes from lasttime.show_sources where slug=$1 and ready", [slug]);
  return rows[0]?.episodes ?? [];
}, ["numbered-sources-v1"], { revalidate: 3600 });

export async function numbered(slug: string) {
  return /^[a-z0-9-]{1,100}$/.test(slug) ? catalogEpisodes(slug) : [];
}

export async function available(s:Selection){
  const rows=await numbered(s.slug);
  const stop=rows.findIndex(e=>e.season===s.season&&e.episode===s.episode);
  return stop>=0&&rows.slice(0,stop+1).every(e=>e.words>=MIN_PLOT_WORDS);
}

export function validSelection(v: unknown): v is Selection {
  if (!v || typeof v !== "object") return false;
  const s = v as Selection;
  return typeof s.slug === "string" && /^[a-z0-9-]{1,100}$/.test(s.slug) &&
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
