import { type Call, type Point, type Review, type Verdict, model } from "./engine";
import { type Input, type Stop, type Length, files, tag } from "./sources";

const stops: [number, number, Length][][] = [
  [[1,1,"short"], [1,5,"standard"], [1,9,"detailed"], [2,10,"standard"]],
  [[1,2,"short"], [1,4,"standard"], [2,4,"detailed"], [4,10,"short"]],
  [[1,1,"standard"], [1,4,"detailed"], [2,13,"short"], [5,16,"detailed"]],
  [[1,1,"short"], [1,5,"detailed"], [1,9,"standard"], [2,9,"short"]],
  [[1,1,"detailed"], [1,4,"short"], [1,7,"standard"], [1,10,"standard"]],
];
export const suite: Stop[] = stops.flatMap((group, i) => group.map(([season, episode, length]) =>
  ({ show: files[i], season, episode, length })));

export type Run = Input & {
  model: string; fingerprint: string; calls: Call[];
  draft: Point[] | null; verdicts: Verdict[] | null; review: Review | null; recap: string[] | null;
  automatedRecap?: string[];
  manualExclusions?: { id: number; reason: string }[];
};
const percent = (count: number, n: number) => n ? (100 * count / n).toFixed(1) + "%" : "N/A";
const supported = (rows: Review) => rows.filter(r => r.verdict?.supported &&
  !r.reasons.includes("unsupported passage") && !r.reasons.includes("invalid episode")).length;

export function report(runs: Run[], status: string) {
  const complete = runs.filter(r => r.review !== null);
  const rows = complete.flatMap(r => r.review!);
  const removed = rows.filter(r => !r.kept);
  const manual = complete.flatMap(r => (r.manualExclusions ?? []).map(x =>
    r.stop.show + " " + tag(r.stop) + ", draft sentence " + (x.id + 1) + " — " + x.reason));
  const missed = complete.filter(r => !r.recap?.some(line => line.startsWith("[" + tag(r.stop) + "] ") && !line.endsWith("not covered")));
  const supportedCount = supported(rows);
  const nameOnly = removed.filter(r => r.reasons.length === 1 && r.reasons[0] === "unknown name");
  const calls = runs.flatMap(r => r.calls);
  const total = calls.reduce((sum, c) => sum + c.usd, 0);
  const spoilers = complete.flatMap(r => r.review!.filter(x => x.reasons.includes("possible spoiler"))
    .map(x => r.stop.show + " " + tag(r.stop) + ", sentence " + (x.id + 1) + " (" + x.episode + ")"));
  const filtered = new Set(runs.flatMap(r => r.dropped.map(d =>
    r.stop.show + " " + d.episode + ", " + (d.sentence ? "sentence " + d.sentence : "section") + " – " + d.reason)));
  return [
    "# LastTime recap test",
    "",
    "**" + complete.length + "/" + runs.length + " stop points checked** with `" + model + "`. " + status,
    "",
    "- Automated support before removal — " + percent(supportedCount, rows.length) +
      (rows.length ? " (" + supportedCount + "/" + rows.length + " sentences)." : "."),
    "- Sentences removed — " + (removed.length + manual.length) + " (" + removed.length + " automated, " + manual.length + " after review). " +
      (rows.length - removed.length - manual.length) + " retained.",
    "- Stop episode covered — " + (complete.length - missed.length) + "/" + complete.length +
      (missed.length ? ". Missing from " + missed.map(r => r.stop.show + " " + tag(r.stop)).join(", ") : "") + ".",
    "- Likely recap spoilers — " + (!complete.length ? "not assessed" :
      spoilers.length ? spoilers.join(", ") : "none flagged by the checks") + ".",
    "- Total API cost — $" + total.toFixed(6) + " USD for " + calls.length + " recorded calls, calculated from returned usage at [Haiku rates](https://www.anthropic.com/claude/haiku).",
    "",
    "| Show | Stop | Length | Source episodes | Auto-supported | Total removed |",
    "|---|---|---|---:|---:|---:|",
    ...runs.map(r => "| " + [r.stop.show, tag(r.stop), r.stop.length, r.sources.length,
      r.review ? supported(r.review) + "/" + r.review.length : "Pending",
      r.review ? r.review.filter(x => !x.kept).length + (r.manualExclusions?.length ?? 0) : "—"].join(" | ") + " |"),
    "",
    "## Quality findings",
    "",
    "The name filter alone removed " + nameOnly.length + " sentences with valid citations. It can mistake joined names, nicknames and capitalized words for new characters. " +
      "When every point about the stop episode is removed, the engine does not generate a replacement.",
    "",
    ...(manual.length ? [
      "Review found " + manual.length + " additional unsupported statements. Excluding these leaves " +
        (supportedCount - manual.length) + "/" + rows.length + " (" + percent(supportedCount - manual.length, rows.length) +
        ") supported by the checks and spot review. This is not an independent accuracy rating.",
      "",
      ...manual.map(x => "- " + x),
      "",
      "The affected JSON files preserve the automated recap, original verdicts and manual exclusions separately. The recap field contains the final text.",
      "",
    ] : []),
    "The calls used " + calls.reduce((n,c) => n + c.usage.input_tokens, 0).toLocaleString("en-US") + " input tokens and " +
      calls.reduce((n,c) => n + c.usage.output_tokens, 0).toLocaleString("en-US") + " output tokens. " +
      "Costs include all recorded attempts, including retries.",
    "",
    "## Source review",
    "",
    "Only numbered episodes through the stop are included. Wikipedia is preferred, with Fandom used below 80 words. Each JSON file holds the filtered passages and attribution. After a live run it also holds the draft, verdicts, removals and final recap.",
    "",
    "The filter flagged " + filtered.size + " distinct source passages or sections across overlapping stops. Flags are precautions, not confirmed spoilers. First mentions in written summaries can differ from on-screen introductions.",
    ...[...filtered].map(x => "- " + x),
    "",
    "Support requires a positive verdict with valid evidence from the tagged episode. Missing or duplicate verdicts fail closed. The name and spoiler checks can also remove supported sentences. The denominator includes all draft sentences from completed checks.",
    "",
    "Run `npx tsx scripts/recap/index.ts --suite` from the repository root to resume. Put ANTHROPIC_API_KEY in the ignored .env.local file.",
    "",
  ].join("\n");
}
