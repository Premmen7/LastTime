// TVmaze /shows/{id}. Posters load directly from TVmaze, never through Next's image proxy.
import { shows, type Show } from "./shows";
import { compactVersion, recapVersion } from "./recap-version";
export { shows, type Show };
export const findShow = (slug: string) => shows.find(show => show.slug === slug);
export const poster = (show: Show) => "https://static.tvmaze.com/uploads/images/medium_portrait/" + show.image + ".jpg";
export const maze = (show: Show) => "https://www.tvmaze.com/shows/" + show.id + "/" +
  (show.slug === "arcane" ? "arcane-league-of-legends" : show.slug.replace(/-\d+$/,""));
export const sizes = { short: "30-second", standard: "Standard", detailed: "Detailed" };
export type Size = keyof typeof sizes;
export type Selection = { slug: string; season: number; episode: number };
export type Choice = Selection & { length: Size };
export const episodeId = (s: Selection) => "S" + s.season + "E" + s.episode;
export const cacheKey = (q: Choice) => [q.length==="short" ? compactVersion : recapVersion,
  q.slug, episodeId(q), q.length].join("-");
export const showPath = (s: Selection) => "/show/" + s.slug + "?season=" + s.season + "&episode=" + s.episode;
export const recapPath = (s: Selection) => "/show/" + s.slug + "/" + episodeId(s).toLowerCase();
export type Reminder = { name: string; description: string; first: string };
export type StoryLine = { tag: string; episodes?:string[]; season?:number; text: string; introductions?: (Reminder & {offset:number})[] };
export type Recap = {
  whereYouLeftOff?: StoryLine[];
  premise?: StoryLine;
  others?: Reminder[];
  lines: StoryLine[];
  credits: { provider: "wikipedia" | "fandom"; url: string; episode: string; title?:string; revision?:number|null; license?:{text:string;url:string} }[];
};
