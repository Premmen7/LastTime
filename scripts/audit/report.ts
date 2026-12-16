import { threshold, type Audit } from "./collect.js";

type Row = Audit["episodes"][number];
const sources = ["tvmaze", "wikipedia", "fandom"] as const;

function stats(values: number[], usable: number) {
  const sorted = [...values].sort((a, b) => a - b);
  const n = sorted.length;
  const median = (sorted[Math.floor((n - 1) / 2)] + sorted[Math.floor(n / 2)]) / 2;
  const pct = Number((100 * usable / n).toFixed(1));
  return pct + "% · " + median;
}

function line(name: string, rows: Row[]) {
  const cells = sources.map(source => stats(rows.map(row => row.sources[source].words),
    rows.filter(row => row.sources[source].usable).length));
  const best = stats(rows.map(row => row.bestWords), rows.filter(row => row.usable).length);
  return "| " + [name, rows.length, ...cells, best].join(" | ") + " |";
}

export function report(results: Audit[]) {
  const all = results.flatMap(r => r.episodes);
  const regular = all.filter(row => row.episode !== null);
  const ready = all.filter(row => row.usable).length;
  const wiki = all.filter(row => row.sources.wikipedia.usable).length;
  const fallback = all.filter(row => !row.sources.wikipedia.usable && row.sources.fandom.usable);
  const trimmed = all.find(row => row.sources.tvmaze.plotExcerpt)?.sources.tvmaze;
  const gaps = results.flatMap(r => r.episodes.filter(ep => !ep.usable)
    .map(ep => r.show + " – " + ep.title));
  const date = results.map(r => r.retrievedAt.slice(0, 10)).sort().at(-1);
  const specials = results.filter(r => r.episodes.some(ep => ep.episode === null));
  return [
    "# LastTime episode summary audit",
    "",
    date + " · " + ready + "/" + all.length + " entries have at least " + threshold +
      " words of plot in one source. Wikipedia covers " + wiki + " by itself.",
    "",
    "**Start with Wikipedia.** Fandom fills " + fallback.length + " gaps" +
      (fallback.length ? " (" + fallback.map(row => row.title).join(", ") + ")" : "") +
      ". Use TVmaze for episode metadata. Review summaries for accuracy and later-episode spoilers before publication.",
    "",
    "Each cell shows **% usable · median words**. The last column uses the longest single summary per episode.",
    "",
    "| Show | Episodes | TVmaze | Wikipedia | Fandom | Any source |",
    "|---|---:|---:|---:|---:|---:|",
    ...results.map(r => line(r.show, r.episodes)),
    line("**All entries**", all),
    "",
    "TVmaze includes the unnumbered specials *Gary* and *El Camino: A Breaking Bad Movie*. Excluding them changes only these shows and the total.",
    "",
    "| Numbered only | Episodes | TVmaze | Wikipedia | Fandom | Any source |",
    "|---|---:|---:|---:|---:|---:|",
    ...specials.map(r => line(r.show, r.episodes.filter(ep => ep.episode !== null))),
    line("**All numbered**", regular),
    "",
    ...(gaps.length ? ["**Below threshold** – " + gaps.join(", ") + ".", ""] : []),
    "Wikipedia uses English episode tables, including linked season tables for The Bear and Breaking Bad. Fandom uses the longest plot, summary or synopsis section, excluding cast, trivia and captions. Missing plots count as zero. Hyphenated words and contractions count once.",
    "",
    ...(trimmed ? ["TVmaze’s *Gary* summary has " + trimmed.words + " words, but only the first " + trimmed.plotWords +
      " describe the episode. The median uses full summary lengths. The threshold excludes the series pitch.", ""] : []),
    "The JSON files include source URLs and license links. [TVmaze](https://www.tvmaze.com/api#licensing) and [Wikipedia](https://en.wikipedia.org/wiki/Wikipedia:Copyrights) use CC BY-SA 4.0. The five [Fandom](https://www.fandom.com/licensing) APIs report CC BY-SA without a version. Preserve attribution and check ShareAlike terms before reuse.",
    "",
    "To rerun from the repository root, run `cd scripts/audit`, `npm ci` and `npx tsx index.ts`. Add `--from-json` to rebuild this report offline.",
    "",
  ].join("\n");
}
