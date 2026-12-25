export type Episode = { season: number; episode: number; title: string; year?: number; group?: string };

// Only episode numbers are public past the selected point. Use the same
// boundary for initial HTML and every subsequent title request.
export function unlockedTitles(episodes: Episode[], season: number, through: number, after = 0) {
  return episodes.filter(e => e.season === season && e.episode > after && e.episode <= through)
    .map(({episode, title}) => ({episode, title}));
}
