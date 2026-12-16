# LastTime episode summary audit

2026-12-16 · 157/157 entries have at least 80 words of plot in one source. Wikipedia covers 151 by itself.

**Start with Wikipedia.** Fandom fills 6 gaps (Dogs, Pasta, Honeydew, Soubise, Gary, El Camino: A Breaking Bad Movie). Use TVmaze for episode metadata. Review summaries for accuracy and later-episode spoilers before publication.

Each cell shows **% usable · median words**. The last column uses the longest single summary per episode.

| Show | Episodes | TVmaze | Wikipedia | Fandom | Any source |
|---|---:|---:|---:|---:|---:|
| Severance | 19 | 0% · 10 | 100% · 190 | 100% · 2366 | 100% · 2366 |
| The Bear | 47 | 0% · 5 | 89.4% · 124 | 83% · 356 | 100% · 356 |
| Breaking Bad | 63 | 0% · 34 | 98.4% · 182 | 100% · 1128 | 100% · 1128 |
| Arcane | 18 | 0% · 21.5 | 100% · 158.5 | 100% · 1338 | 100% · 1338 |
| Shōgun (2024) | 10 | 0% · 15 | 100% · 206.5 | 100% · 817.5 | 100% · 817.5 |
| **All entries** | 157 | 0% · 17 | 96.2% · 170 | 94.9% · 1082 | 100% · 1082 |

TVmaze includes the unnumbered specials *Gary* and *El Camino: A Breaking Bad Movie*. Excluding them changes only these shows and the total.

| Numbered only | Episodes | TVmaze | Wikipedia | Fandom | Any source |
|---|---:|---:|---:|---:|---:|
| The Bear | 46 | 0% · 5 | 91.3% · 124 | 82.6% · 355.5 | 100% · 355.5 |
| Breaking Bad | 62 | 0% · 34 | 100% · 182 | 100% · 1122 | 100% · 1122 |
| **All numbered** | 155 | 0% · 17 | 97.4% · 170 | 94.8% · 1082 | 100% · 1082 |

Wikipedia uses English episode tables, including linked season tables for The Bear and Breaking Bad. Fandom uses the longest plot, summary or synopsis section, excluding cast, trivia and captions. Missing plots count as zero. Hyphenated words and contractions count once.

TVmaze’s *Gary* summary has 99 words, but only the first 25 describe the episode. The median uses full summary lengths. The threshold excludes the series pitch.

The JSON files include source URLs and license links. [TVmaze](https://www.tvmaze.com/api#licensing) and [Wikipedia](https://en.wikipedia.org/wiki/Wikipedia:Copyrights) use CC BY-SA 4.0. The five [Fandom](https://www.fandom.com/licensing) APIs report CC BY-SA without a version. Preserve attribution and check ShareAlike terms before reuse.

To rerun from the repository root, run `cd scripts/audit`, `npm ci` and `npx tsx index.ts`. Add `--from-json` to rebuild this report offline.
