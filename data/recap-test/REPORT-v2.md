# LastTime recap comparison

**Use v2 Sonnet for verification and Haiku for generation.** It caught all seven errors, accepted all seven true controls and covered every stop episode. It was the least expensive checker to pass all three tests.

| Checker | Supported draft sentences | Removed | Stop covered | Errors caught | True controls kept | USD / 1,000 recaps |
|---|---:|---:|---:|---:|---:|---:|
| v1 Haiku | 97.5% (119/122) | 17 | 16/20 | 5/7 | 7/7 | $3.51 |
| v2 Haiku | 90.2% (110/122) | 12 | 20/20 | 6/7 | 7/7 | $3.65 |
| v2 Sonnet | 96.7% (118/122) | 4 | 20/20 | 7/7 | 7/7 | $23.71 |

Sonnet costs $20.06 more per 1,000 recaps than v2 Haiku. The most consequential difference was the Shōgun death. Haiku attributed the fatal injury to the wrong person when resolving “the former.” Sonnet correctly distinguished the two people.

## What changed

Both v2 checkers evaluated the same new Haiku drafts for the 20 original stops. They used the same instructions and passages from the episodes cited in each draft. Each factual claim needed support from its own episode. The local name filter separates joined names and rejects only names with a first appearance after the requested stop.

Support counts draft sentences with valid evidence for every checked claim, before filtering or repair. The rate measures checker acceptance. A lenient checker can approve false claims. The v1 automated rate includes two mistakes found in manual review. After that review, v1 support was 95.9% (117/122). The v1 removal count includes 2 manual exclusions.

At claim level, Haiku accepted 97.1% (397/409) and Sonnet accepted 99.0% (386/390). Each model divided sentences into claims independently.

Only a missing stop triggers a single stop-only replacement and recheck. Removals include discarded sentences even if replaced. A failed repair blocks delivery.

- Haiku repairs — The Bear S4E10, Breaking Bad S5E16, Arcane S2E9.
- Sonnet repairs — none.

## Planted errors

The first two statements are the exact errors from the first live run. Five more introduce one wrong fact apiece. Each test included a true control in the same episode, with order alternated and labels withheld. An explicit rejection of a claim counts as a catch. The v1 checker was replayed on the same pairs. These checks are separate from the recap totals.

| Error | Show | v1 Haiku | v2 Haiku | v2 Sonnet |
|---|---|---|---|---|
| Shared parent (v1) | The Bear S1E4 | Missed | Caught | Caught |
| Wrong death (v1) | Shōgun (2024) S1E7 | Missed | Missed | Caught |
| Reversed action | Severance S1E3 | Caught | Caught | Caught |
| Wrong actor | Arcane S1E1 | Caught | Caught | Caught |
| Wrong relative | Breaking Bad S1E1 | Caught | Caught | Caught |
| Wrong loan amount | The Bear S1E2 | Caught | Caught | Caught |
| Wrong outcome | Shōgun (2024) S1E1 | Caught | Caught | Caught |

## Cost and limits

The v2 run cost $0.601357 USD, including $0.082935 for the separate error tests. Per-1,000 estimates include generation, checking and any repair for that option. Shared generations are counted in each standalone estimate and only once in actual spend. Test probes are excluded from the estimates.

Costs use returned token counts and standard [Haiku](https://www.anthropic.com/claude/haiku) and [Sonnet](https://www.anthropic.com/claude-sonnet-5-5) rates. The comparison covers five shows and seven targeted errors. A passing result cannot establish spoiler safety or general accuracy.

## Results by stop

Cells show supported initial sentences divided by the number drafted. An asterisk marks a successful stop-only repair.

| Show | Stop | Length | v1 | v2 Haiku | v2 Sonnet |
|---|---|---|---:|---:|---:|
| Severance | S1E1 | short | 3/3 | 2/3 | 2/3 |
| Severance | S1E5 | standard | 5/6 | 6/6 | 6/6 |
| Severance | S1E9 | detailed | 9/10 | 10/10 | 10/10 |
| Severance | S2E10 | standard | 6/6 | 6/6 | 6/6 |
| The Bear | S1E2 | short | 3/3 | 3/3 | 2/3 |
| The Bear | S1E4 | standard | 6/6 | 4/6 | 5/6 |
| The Bear | S2E4 | detailed | 9/10 | 10/10 | 10/10 |
| The Bear | S4E10 | short | 3/3 | 2/3* | 3/3 |
| Breaking Bad | S1E1 | standard | 6/6 | 4/6 | 6/6 |
| Breaking Bad | S1E4 | detailed | 10/10 | 10/10 | 10/10 |
| Breaking Bad | S2E13 | short | 3/3 | 2/3 | 3/3 |
| Breaking Bad | S5E16 | detailed | 10/10 | 9/10* | 10/10 |
| Arcane | S1E1 | short | 3/3 | 3/3 | 3/3 |
| Arcane | S1E5 | detailed | 10/10 | 8/10 | 10/10 |
| Arcane | S1E9 | standard | 6/6 | 5/6 | 6/6 |
| Arcane | S2E9 | short | 3/3 | 2/3* | 3/3 |
| Shōgun (2024) | S1E1 | detailed | 9/9 | 9/9 | 9/9 |
| Shōgun (2024) | S1E4 | short | 3/3 | 3/3 | 3/3 |
| Shōgun (2024) | S1E7 | standard | 6/6 | 6/6 | 6/6 |
| Shōgun (2024) | S1E10 | standard | 6/6 | 6/6 | 5/6 |

## Reproducing this comparison

From the repository root, run `npx tsx scripts/recap/index.ts --suite`, then `npx tsx scripts/recap/probes.ts`, then `npx tsx scripts/recap/compare.ts`. The first two commands resume saved results. The last reads the local v1, v2 and error-test JSON files without calling the API. The underlying audit and test JSON files are ignored by Git.

Single recaps use `claude-haiku-5-5` for generation and `claude-sonnet-5-5` for checking by default. To compare a lower-cost checker, append `haiku` to a single-stop command such as `npx tsx scripts/recap/index.ts Arcane 1 5 detailed`.
