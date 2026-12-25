# LastTime finale run

The catalogue supplied 25 season finales across 10 shows. We saved 20 Standard recaps and 14 short edits. Five Standard stories failed verification, so their short edits were skipped. Six more edits failed the compact check. Failed stories were never inserted.

Short edits used the joint verification stored with Standard.

| Finale | Standard | 30-second |
| --- | --- | --- |
| breaking-bad S1E7 | saved | saved |
| the-bear S1E8 | saved | saved |
| severance S1E9 | saved | saved |
| stranger-things S1E8 | saved | failed |
| shogun S1E10 | saved | failed |
| the-last-of-us S1E9 | saved | saved |
| arcane S1E9 | failed | skipped |
| the-queens-gambit S1E7 | saved | saved |
| chernobyl S1E5 | saved | saved |
| the-penguin S1E8 | saved | failed |
| breaking-bad S2E13 | saved | saved |
| severance S2E10 | saved | failed |
| the-bear S2E10 | failed | skipped |
| stranger-things S2E9 | failed | skipped |
| the-last-of-us S2E7 | saved | saved |
| arcane S2E9 | saved | failed |
| breaking-bad S3E13 | saved | saved |
| the-bear S3E10 | saved | saved |
| stranger-things S3E8 | saved | failed |
| breaking-bad S4E13 | saved | saved |
| the-bear S4E10 | saved | saved |
| stranger-things S4E9 | failed | skipped |
| breaking-bad S5E16 | saved | saved |
| the-bear S5E8 | saved | saved |
| stranger-things S5E8 | failed | skipped |

The seven refreshed samples cover Breaking Bad S2E2 and S4E10 at all three lengths plus Severance S2E7 Standard. The stop checks found no later tags, source references or future names in 464 lines across all 41 saved entries. No visitor reservations were created.

## Resuming

Run `npx tsx scripts/recap/premake.ts --finales` from this checkout with the existing environment. The list in `scripts/recap/premake.ts` selects each show's last numbered episode per season. The separate `--samples` mode uses the seven fixed choices.

Keep the ignored `data/recap-test/premake.json` ledger in place. It records costs, failures and outstanding holds before network requests. Use the same checkout for the whole run. The script skips cached entries, previous verification failures and unresolved holds. It can stop early if the maximum cost of the next call exceeds the remainder. An interrupted request with unknown usage keeps its hold. Reconcile that charge before attempting it again.
