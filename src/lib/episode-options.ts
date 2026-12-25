import { MIN_PLOT_WORDS } from "../../scripts/sources/parse";

export type Episode = { season: number; episode: number; title: string; year?: number; group?: string; shared?: boolean };

// How many episodes, from the first, can be chosen as a stop. A recap needs
// enough plot text for every episode before it, so the first gap ends the run.
export function reach(episodes: { words: number }[]) {
  const gap = episodes.findIndex(e => e.words < MIN_PLOT_WORDS);
  return gap < 0 ? episodes.length : gap;
}

// A stop is off when no recap reaches it, or when its only article also tells
// the next part of the same story.
export function choices(episodes: { words: number; shared?: boolean }[]) {
  const open = reach(episodes);
  return episodes.map((e, i) => i < open && !e.shared);
}

// Only episode numbers are public past the selected point. Use the same
// boundary for initial HTML and every subsequent title request.
export function unlockedTitles(episodes: Episode[], season: number, through: number, after = 0) {
  return episodes.filter(e => e.season === season && e.episode > after && e.episode <= through)
    .map(({episode, title}) => ({episode, title}));
}
