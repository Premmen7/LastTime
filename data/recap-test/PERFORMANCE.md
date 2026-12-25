# LastTime recap performance

The five new recaps used five Sonnet calls instead of 16. All three Standard runs finished within 15 seconds. BB means Breaking Bad.

| Stop and length | Before time | Before Sonnet | After time | After Sonnet |
| --- | ---: | ---: | ---: | ---: |
| BB S2E2 30-second | 69.81s | 3 | 8.23s | 1 |
| BB S2E2 Standard | 101.72s | 3 | 12.48s | 1 |
| BB S2E2 Detailed | 142.61s | 3 | 18.57s | 1 |
| BB S4E10 Standard | 183.20s | 4 | 14.75s | 1 |
| Severance S2E7 Standard | 173.58s | 3 | 10.77s | 1 |

## How to read the numbers

These are local runs against the live Messages API using prepared audit data. The timer covers the pipeline through validated document creation. It excludes database, queue, polling and page load time. Each row uses the latest measured run for that case. The three S2E2 runs were concurrent. The last two cases were retested individually or in a pair after wording and repair changes. No saved recap was reused.

The new runs wrote 26,531 and read 77,344 prompt tokens. S2E2 started cold. The two later stops reused both models' evidence prefixes from tuning.

One measurement per case cannot establish a latency percentile. No final sample needed a repair. One retry remains possible on Standard and Detailed. The shared model deadline is 180 seconds.

## Before, by stage

Each cell gives cumulative API seconds. Cast includes writing and verifying roles. Repairs include their own generation and verification.

| Stop and length | Generate | Cast | Check | Flow | Repairs |
| --- | ---: | ---: | ---: | ---: | ---: |
| BB S2E2 30-second | 22.54s | 35.80s | 7.23s | 4.14s | — |
| BB S2E2 Standard | 46.23s | 30.29s | 20.45s | 4.74s | — |
| BB S2E2 Detailed | 59.38s | 51.41s | 26.35s | 5.46s | — |
| BB S4E10 Standard | 59.20s | 79.14s | 30.81s | 6.33s | 7.62s |
| Severance S2E7 Standard | 47.90s | 88.27s | 30.50s | 6.78s | — |

## After, by stage

Haiku drafts prose and roles together. Sonnet checks claims and flow together. Short includes roles in that same check. Other lengths verify roles on Haiku in parallel, so the stage times overlap. A dash means no separate call.

| Stop and length | Generate | Cast | Check | Flow | Repairs |
| --- | ---: | ---: | ---: | ---: | ---: |
| BB S2E2 30-second | 4.32s | — | 3.86s | — | — |
| BB S2E2 Standard | 6.38s | 1.25s | 6.09s | — | — |
| BB S2E2 Detailed | 8.93s | 1.40s | 9.59s | — | — |
| BB S4E10 Standard | 7.67s | 1.44s | 6.98s | — | — |
| Severance S2E7 Standard | 5.13s | 1.58s | 5.56s | — | — |

## Verification and reproduction

All 66 displayed sentences, including premises and endings, matched kept verdicts with in-range passage IDs. Each story includes every requested season and ends at its stop. Review found no later-episode reference. The S1 partnership precedes Tuco. The S1 marriage and photo reveal precede the S2 references to Gemma. These examples use source-specific phrase matches in addition to the general writing instructions. A change in the underlying summaries may change which beats are selected.

With local audit files and an Anthropic key in `.env.local`, these **paid** commands run the paired checks. Add case numbers 1 through 5 after the label to run a subset. Results go to ignored JSON files without touching the public recap cache.

```sh
npx tsx scripts/recap/benchmark.ts baseline --baseline
npx tsx scripts/recap/benchmark.ts revised
```
