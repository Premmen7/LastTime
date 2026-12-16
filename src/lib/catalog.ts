// TVmaze /shows/{id}. Posters load directly from TVmaze, never through Next's image proxy.
export const shows = [
  { slug: "severance", name: "Severance", year: 2022, image: "548/1371406", id: 44933 },
  { slug: "the-bear", name: "The Bear", year: 2022, image: "629/1574642", id: 54198 },
  { slug: "breaking-bad", name: "Breaking Bad", year: 2008, image: "501/1253519", id: 169 },
  { slug: "arcane", name: "Arcane: League of Legends", year: 2021, image: "536/1340287", id: 55138 },
  { slug: "shogun", name: "Shōgun", year: 2024, image: "506/1265637", id: 37336 },
];
export type Show = typeof shows[number];
export const findShow = (slug: string) => shows.find(show => show.slug === slug);
export const poster = (show: Show) => "https://static.tvmaze.com/uploads/images/original_untouched/" + show.image + ".jpg";
export const maze = (show: Show) => "https://www.tvmaze.com/shows/" + show.id + "/" +
  (show.slug === "arcane" ? "arcane-league-of-legends" : show.slug);
export const sizes = { short: "30-second", standard: "Standard", detailed: "Detailed" };
export type Size = keyof typeof sizes;
export type Selection = { slug: string; season: number; episode: number };
export type Choice = Selection & { length: Size };
export const episodeId = (s: Selection) => "S" + s.season + "E" + s.episode;
export const showPath = (s: Selection) => "/show/" + s.slug + "?season=" + s.season + "&episode=" + s.episode;
export const recapPath = (s: Selection) => "/show/" + s.slug + "/" + episodeId(s).toLowerCase();
export type Recap = {
  lines: { tag: string; text: string }[];
  credits: { provider: "wikipedia" | "fandom"; url: string; episode: string }[];
};
