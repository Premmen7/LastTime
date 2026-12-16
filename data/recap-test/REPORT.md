# LastTime recap test

**20/20 stop points checked** with `claude-haiku-5-5`. All checks finished.

- Automated support before removal — 97.5% (119/122 sentences).
- Sentences removed — 17 (15 automated, 2 after review). 105 retained.
- Stop episode covered — 16/20. Missing from Severance S1E9, The Bear S2E4, The Bear S4E10, Arcane S2E9.
- Likely recap spoilers — none flagged by the checks.
- Total API cost — $0.070125 USD for 41 recorded calls, calculated from returned usage at [Haiku rates](https://www.anthropic.com/claude/haiku).

| Show | Stop | Length | Source episodes | Auto-supported | Total removed |
|---|---|---|---:|---:|---:|
| Severance | S1E1 | short | 1 | 3/3 | 0 |
| Severance | S1E5 | standard | 5 | 5/6 | 1 |
| Severance | S1E9 | detailed | 9 | 9/10 | 2 |
| Severance | S2E10 | standard | 19 | 6/6 | 0 |
| The Bear | S1E2 | short | 2 | 3/3 | 0 |
| The Bear | S1E4 | standard | 4 | 6/6 | 2 |
| The Bear | S2E4 | detailed | 12 | 9/10 | 2 |
| The Bear | S4E10 | short | 38 | 3/3 | 1 |
| Breaking Bad | S1E1 | standard | 1 | 6/6 | 1 |
| Breaking Bad | S1E4 | detailed | 4 | 10/10 | 0 |
| Breaking Bad | S2E13 | short | 20 | 3/3 | 1 |
| Breaking Bad | S5E16 | detailed | 62 | 10/10 | 1 |
| Arcane | S1E1 | short | 1 | 3/3 | 1 |
| Arcane | S1E5 | detailed | 5 | 10/10 | 0 |
| Arcane | S1E9 | standard | 9 | 6/6 | 0 |
| Arcane | S2E9 | short | 18 | 3/3 | 2 |
| Shōgun (2024) | S1E1 | detailed | 1 | 9/9 | 0 |
| Shōgun (2024) | S1E4 | short | 4 | 3/3 | 1 |
| Shōgun (2024) | S1E7 | standard | 7 | 6/6 | 1 |
| Shōgun (2024) | S1E10 | standard | 10 | 6/6 | 1 |

## Quality findings

The name filter alone removed 12 sentences with valid citations. It can mistake joined names, nicknames and capitalized words for new characters. When every point about the stop episode is removed, the engine does not generate a replacement.

Review found 2 additional unsupported statements. Excluding these leaves 117/122 (95.9%) supported by the checks and spot review. This is not an independent accuracy rating.

- The Bear S1E4, draft sentence 5 — The recap implies that Jimmy and Carmy share a father. S1E4.87–90 identifies Carmy’s father only.
- Shōgun (2024) S1E7, draft sentence 6 — The recap assigns a death to the wrong character. S1E7.8–9 distinguish the person who falls into the pond from the one who suffers the fatal injury.

The affected JSON files preserve the automated recap, original verdicts and manual exclusions separately. The recap field contains the final text.

The calls used 320,699 input tokens and 76,111 output tokens. Costs include all recorded attempts, including retries.

## Source review

Only numbered episodes through the stop are included. Wikipedia is preferred, with Fandom used below 80 words. Each JSON file holds the filtered passages and attribution. After a live run it also holds the draft, verdicts, removals and final recap.

The filter flagged 6 distinct source passages or sections across overlapping stops. Flags are precautions, not confirmed spoilers. First mentions in written summaries can differ from on-screen introductions.
- The Bear S1E4, sentence 36 – later name or event
- The Bear S1E4, sentence 37 – later name or event
- The Bear S1E4, sentence 38 – later name or event
- The Bear S1E4, sentence 39 – later name or event
- The Bear S4E2, sentence 10 – later name or event
- Shōgun (2024) S1E4, sentence 11 – forward reference or metadata

Support requires a positive verdict with valid evidence from the tagged episode. Missing or duplicate verdicts fail closed. The name and spoiler checks can also remove supported sentences. The denominator includes all draft sentences from completed checks.

Run `npx tsx scripts/recap/index.ts --suite` from the repository root to resume. Put ANTHROPIC_API_KEY in the ignored .env.local file.
