# LastTime recap performance

Five new recaps cost **$0.10555** versus **$0.75208** on `dd48e8e`. They used five Sonnet calls instead of 16. All three Standard runs finished within 15 seconds. BB means Breaking Bad.

| Stop and length | Before USD | Before time | Before Sonnet | After USD | After time | After Sonnet |
|---|---:|---:|---:|---:|---:|---:|
| BB S2E2 30-second | $0.07408 | 69.81s | 3 | $0.01677 | 8.23s | 1 |
| BB S2E2 Standard | $0.10621 | 101.72s | 3 | $0.02187 | 12.48s | 1 |
| BB S2E2 Detailed | $0.15114 | 142.61s | 3 | $0.03681 | 18.57s | 1 |
| BB S4E10 Standard | $0.23676 | 183.20s | 4 | $0.01751 | 14.75s | 1 |
| Severance S2E7 Standard | $0.18388 | 173.58s | 3 | $0.01259 | 10.77s | 1 |

## How to read the numbers

These are local runs against the live Messages API using prepared audit data. The timer covers the pipeline through validated document creation. It excludes database, queue, polling and page load time. Each row uses the latest measured run for that case. The three S2E2 runs were concurrent. The last two cases were retested individually or in a pair after wording and repair changes. No saved recap was reused.

Costs use API token counts and [Anthropic cache pricing](https://platform.claude.com/docs/en/build-with-claude/prompt-caching). The new runs wrote 26,531 and read 77,344 prompt tokens. S2E2 started cold. The two later stops reused both models' evidence prefixes from tuning. Charging the first reads of each model as five-minute writes instead, while keeping the parallel Haiku role check cached, gives estimated cold costs of **$0.03642** for BB S4E10 and **$0.02294** for Severance. The estimated cold total is **$0.13480**.

One measurement per case cannot establish a latency percentile or price ceiling. No final sample needed a repair. During tuning, one S4E10 redraft raised that run to $0.06821. One retry remains possible on Standard and Detailed. The shared model deadline is 180 seconds. All 56 benchmark records including baseline, tuning, unsuccessful runs and verification total $2.46589 in reported usage.

## Before, by stage

Each cell gives USD and cumulative API seconds. Cast includes writing and verifying roles. Repairs include their own generation and verification.

| Stop and length | Generate | Cast | Check | Flow | Repairs |
|---|---:|---:|---:|---:|---:|
| BB S2E2 30-second | $0.00335 / 22.54s | $0.03326 / 35.80s | $0.02036 / 7.23s | $0.01711 / 4.14s | — |
| BB S2E2 Standard | $0.00653 / 46.23s | $0.03177 / 30.29s | $0.04901 / 20.45s | $0.01890 / 4.74s | — |
| BB S2E2 Detailed | $0.00860 / 59.38s | $0.05655 / 51.41s | $0.06400 / 26.35s | $0.02199 / 5.46s | — |
| BB S4E10 Standard | $0.00976 / 59.20s | $0.08495 / 79.14s | $0.07880 / 30.81s | $0.05533 / 6.33s | $0.00792 / 7.62s |
| Severance S2E7 Standard | $0.00692 / 47.90s | $0.08330 / 88.27s | $0.06361 / 30.50s | $0.03005 / 6.78s | — |

## After, by stage

Haiku drafts prose and roles together. Sonnet checks claims and flow together. Short includes roles in that same check. Other lengths verify roles on Haiku in parallel, so the stage times overlap. A dash means no separate call.

| Stop and length | Generate | Cast | Check | Flow | Repairs |
|---|---:|---:|---:|---:|---:|
| BB S2E2 30-second | $0.00124 / 4.32s | — | $0.01553 / 3.86s | — | — |
| BB S2E2 Standard | $0.00153 / 6.38s | $0.00022 / 1.25s | $0.02011 / 6.09s | — | — |
| BB S2E2 Detailed | $0.00200 / 8.93s | $0.00023 / 1.40s | $0.03458 / 9.59s | — | — |
| BB S4E10 Standard | $0.00125 / 7.67s | $0.00039 / 1.44s | $0.01587 / 6.98s | — | — |
| Severance S2E7 Standard | $0.00082 / 5.13s | $0.00028 / 1.58s | $0.01149 / 5.56s | — | — |

## Verification and reproduction

All 66 displayed sentences, including premises and endings, matched kept verdicts with in-range passage IDs. Each story includes every requested season and ends at its stop. Review found no later-episode reference. The S1 partnership precedes Tuco. The S1 marriage and photo reveal precede the S2 references to Gemma. These examples use source-specific phrase matches in addition to the general writing instructions. A change in the underlying summaries may change which beats are selected.

With local audit files and an Anthropic key in `.env.local`, these **paid** commands run the paired checks. Add case numbers 1 through 5 after the label to run a subset. Results go to ignored JSON files without touching the public recap cache.

```sh
npx tsx scripts/recap/benchmark.ts baseline --baseline
npx tsx scripts/recap/benchmark.ts revised
```
