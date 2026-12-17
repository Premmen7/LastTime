# LastTime finale run

The catalogue supplied 25 season finales across 10 shows. We saved 20 Standard recaps and 14 short edits. Five Standard stories failed verification, so their short edits were skipped. Six more edits failed the compact check. Failed stories were never inserted.

The finale run cost $1.306699 including rejected attempts and three drafts resumed after truncation. Short edits used the joint verification stored with Standard and added $0. The seven refreshed samples and development attempts cost $0.535775. Total spend was **$1.842474** against a shared $2 limit. Costs use API token usage and the engine's pricing, rounded for display.

| Finale | Standard | 30-second | Cost including attempts |
| --- | --- | --- | ---: |
| breaking-bad S1E7 | saved | saved | $0.030383 |
| the-bear S1E8 | saved | saved | $0.069350 |
| severance S1E9 | saved | saved | $0.030841 |
| stranger-things S1E8 | saved | failed | $0.032311 |
| shogun S1E10 | saved | failed | $0.037828 |
| the-last-of-us S1E9 | saved | saved | $0.030252 |
| arcane S1E9 | failed | skipped | $0.053479 |
| the-queens-gambit S1E7 | saved | saved | $0.030125 |
| chernobyl S1E5 | saved | saved | $0.027362 |
| the-penguin S1E8 | saved | failed | $0.031785 |
| breaking-bad S2E13 | saved | saved | $0.034324 |
| severance S2E10 | saved | failed | $0.070007 |
| the-bear S2E10 | failed | skipped | $0.072769 |
| stranger-things S2E9 | failed | skipped | $0.043683 |
| the-last-of-us S2E7 | saved | saved | $0.069941 |
| arcane S2E9 | saved | failed | $0.076442 |
| breaking-bad S3E13 | saved | saved | $0.078298 |
| the-bear S3E10 | saved | saved | $0.036386 |
| stranger-things S3E8 | saved | failed | $0.042206 |
| breaking-bad S4E13 | saved | saved | $0.053741 |
| the-bear S4E10 | saved | saved | $0.043081 |
| stranger-things S4E9 | failed | skipped | $0.092802 |
| breaking-bad S5E16 | saved | saved | $0.062002 |
| the-bear S5E8 | saved | saved | $0.046148 |
| stranger-things S5E8 | failed | skipped | $0.111151 |

The seven refreshed samples cover Breaking Bad S2E2 and S4E10 at all three lengths plus Severance S2E7 Standard. The stop checks found no later tags, source references or future names in 464 lines across all 41 saved entries. No visitor reservations were created.

## Resuming

Run `npx tsx scripts/recap/premake.ts --finales` from this checkout with the existing environment. The list in `scripts/recap/premake.ts` selects each show's last numbered episode per season. The separate `--samples` mode uses the seven fixed choices.

Keep the ignored `data/recap-test/premake.json` ledger in place. It records costs, failures and outstanding holds before network requests. Use the same checkout for the whole run. The script skips cached entries, previous verification failures and unresolved holds. It can stop below $2 if the maximum cost of the next call exceeds the remainder. An interrupted request with unknown usage keeps its hold. Reconcile that charge before attempting it again.
