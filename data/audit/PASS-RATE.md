# LastTime pass-rate audit

**Hold for review.** The full seven-request generation run delivered 0/7. The baseline delivered 1/7. The goal was 6/7 or better. The average full-run attempt cost $0.16259770. With zero deliveries, cost per delivered recap is undefined. All failed attempts stayed out of the final recap cache. No recap text was edited by hand.

## Before any paid calls

[Diagnosis with sentences, reasons and original passage IDs](DIAGNOSIS.md) reconstructs 26 failures. I identified 21 real draft or structural problems and five apparent false alarms on source review. Two of the five involve Wade's occupation in Watchmen. That role is established earlier, but its proof was missing from the sentence's citations. The prose can be accurate and still fail the citation requirement. The old Severance structural rejection retained no safe final draft, so five of the six failed requests could be replayed.

## Replaying the original failed drafts

These replays happened before generation. The first context replay cleared two of the five apparent false alarms, but also cleared a real error about who revealed a GPS tracker. I added explicit actor and recipient comparisons. The stricter replay caught the tracker error and cleared none of the five apparent false alarms. All five replayable drafts still failed. Sonnet overturned 1/10 escalated judgments across both replays.

| Original request | Sentence | Source review | Context replay | Actor and context replay |
|---|---:|---|---|---|
| The Bear S1E8 | 8 | Real error | Rejected | Rejected |
| The Bear S1E8 | 12 | Apparent false alarm | Cleared | Rejected |
| Breaking Bad S4E10 | 11 | Real error | Cleared | Rejected |
| Breaking Bad S5E8 (30s) | 7 | Apparent false alarm | Rejected | Rejected |
| Watchmen S1E9 | 6 | Apparent false alarm | Rejected | Rejected |
| Watchmen S1E9 | 7 | Apparent false alarm | Cleared | Rejected |
| The Bear S1E8 (repeat) | 7 | Apparent false alarm | Rejected | Rejected |

## Final checks by failure type

Each row counts individual final reasons. Support includes actor, target, ambiguity and unsupported-claim judgments. Citation means an explicit invalid passage or missing episode verdict. Multiple reasons can apply to one recap. These are checker outcomes, not an independent count of false statements.

| Run | Support | Citation | First mention | Length | Structure or incomplete output | Budget stop |
|---|---:|---:|---:|---:|---:|---:|
| Baseline | 7 | 0 | 17 | 1 | 1 | 0 |
| Full seven | 36 | 4 | 15 | 2 | 0 | 0 |
| Partial follow-up | 4 | 3 | 1 | 1 | 1 | 1 |

## Generation results

All requests were Standard except Breaking Bad S5E8. Costs include episode notes when needed, revisions, sentence checks and escalations. A note call count of zero means no extraction was billed. The second Bear request reused notes. Overturns count individual sentence decisions, including fresh checks after edits. No sentence verdict was reused in place of a required final check.

### Full seven-request run

| Request | Result | Cost | Seconds | Note calls | Repairs | Overturned / escalated | Final reasons |
|---|---|---:|---:|---:|---:|---:|---|
| The Bear S1E8 | Failed | $0.08289130 | 27.3 | 0 | 2 | 0/0 | 5 support, 3 intro |
| Breaking Bad S4E10 | Failed | $0.28934004 | 98.5 | 44 | 2 | 0/0 | 6 support, 2 citation, 2 intro |
| Breaking Bad S5E8 (30s) | Failed | $0.22449294 | 43.1 | 11 | 2 | 0/0 | 6 support, 1 citation, 4 intro, 1 length |
| Severance S2E7 | Failed | $0.21413073 | 61.0 | 17 | 2 | 0/0 | 7 support, 4 intro, 1 length |
| Baby Reindeer S1E7 | Failed | $0.11496608 | 44.2 | 7 | 2 | 4/7 | 3 support |
| Watchmen S1E9 | Failed | $0.13180563 | 41.5 | 9 | 2 | 0/0 | 5 support, 1 citation, 1 intro |
| The Bear S1E8 (repeat) | Failed | $0.08055715 | 22.8 | 0 | 2 | 0/0 | 4 support, 1 intro |

### Follow-up after smaller evidence packets and alias handling

| Request | Result | Cost | Seconds | Note calls | Repairs | Overturned / escalated | Final reasons |
|---|---|---:|---:|---:|---:|---:|---|
| Breaking Bad S4E10 | Incomplete | $0.05611500 | 24.9 | 0 | 0 | 0/0 | 1 output |
| Breaking Bad S5E8 (30s) | Failed | $0.06921661 | 19.3 | 0 | 2 | 0/0 | 4 support, 2 citation, 1 intro, 1 length |
| The Bear S1E8 | Failed | $0.29119670 | 74.6 | 0 | 2 | 26/34 | 1 citation |
| Severance S2E7 | Stopped | $0.04030859 | 22.4 | 0 | 0 | 0/0 | 1 budget |

The follow-up stopped during Severance. Baby Reindeer, Watchmen and the Bear repeat were not attempted again. The first Bear attempt in this follow-up had one final rejection. Its line about Richie giving Carmy the letter included an extra role and a second episode citation. The checker returned no supporting ID from that second episode. Sonnet alone cost $0.22484450 on this request, more than the delivery target.

## Cost reconciliation

| Group | Paid USD | Overturned / escalated |
|---|---:|---:|
| Both replays | $0.114687495 | 1/10 |
| Bear pilot | $0.090740345 | 0/0 |
| Full seven | $1.138183875 | 4/7 |
| Partial follow-up | $0.456836895 | 26/34 |
| Total | $1.800448610 | 31/51 |

The local $2 ledger reconciles to all recorded Anthropic charges with no outstanding holds. Each request reserves its conservative maximum before sending. The next reservation would have exceeded the cap. No further model calls were made. Totals exclude earlier tasks.

## Scope and remaining risk

Code now derives episode citations from checked note passage IDs, supplies adjacent eligible evidence from the same account, and compares actors and recipients. The repair step receives failed lines with reasons and source evidence, and preserves all other lines. Length-only edits preserve references and are checked against the original meaning. The full draft is checked again after each edit. Unsupported-only failures go to Sonnet for an independent decision before revision.

After the budget stop I removed automatic prose insertion of roles, restricted identity proof to cited windows, added per-section word budgets and note text for targeted repairs, and prevented context windows from jumping a filtered sentence. The measured batches predate those final changes. Only offline checks can establish their behavior here. The pass rate and cost of those changes remain unmeasured. The main remaining risks are incorrect role associations and repeated disagreements between Haiku and Sonnet over the same evidence.

## Verification and local files

- `npm run check` passed lint, typecheck and all 80 unit tests.
- `npm run test:db` passed the rolled-back Supabase integration test. `npm run build` passed locally.
- `scripts/recap/pass-test.ts` shares the seven cases with the cost benchmark. The replay option reads the local historical snapshot, which is excluded from Git. The script records charges and decisions in ignored files under `data/recap-test/`. The ledger is `pass-budget.json`. Preserve it across runs.
- The baseline commit is `56a24db`. This review is local and uncommitted. Nothing was pushed or deployed.

## Last recorded reasons by attempt

These are raw automated verdicts, which can be wrong. The following sections contain spoilers through the requested stops.

### Pilot · The Bear S1E8

- Sentence 1: Head chef role and Michael as older brother not directly stated in cited evidence beyond passage; cast-based role for Carmy is unsupported in passages.
- Sentence 4: Jimmy/Uncle Cicero identity and Michael's $300,000 debt as stated are not explicitly linked; "he" in passage is unresolved; the sentence names Jimmy as speaker but evidence only says Cicero; Carmy's decline is supported only as dialogue.
- Sentence 5: Sydney as kitchen manager is supported only by passage, not passage which lacks the role.
- Sentence 8: Sources do not confirm the 'hundreds of orders due' outcome beyond the staff finding orders; 'less than 10 minutes' is supported by passage but the claim that Sydney accidentally left it on is supported by passage.
- Sentence 10: Letter found behind lockers not stated as Richie's find; order of discovery unclear.
- Sentence 11: Unsupported subject, action or recipient. Use the source actor and target.
- Introduce Sydney with the exact cast role immediately beside their FIRST mention, or remove the name from prose and cast
- Introduce Cicero with the exact cast role immediately beside their FIRST mention, or remove the name from prose and cast
- Introduce Richie with the exact cast role immediately beside their FIRST mention, or remove the name from prose and cast
- Add Michael to cast and put a short verified role beside the first mention, or omit the name
- Add Jimmy to cast and put a short verified role beside the first mention, or omit the name

### Full run · The Bear S1E8

- Sentence 1: Head chef role for Carmy not supported by passages.
- Sentence 2: Unsupported subject, action or recipient. Use the source actor and target.
- Sentence 4: Jimmy as Cicero is only in a name alias; no direct proof of identity
- Sentence 5: Unsupported: passages say Richie 'agrees to stop' only in passage; passage says side hustling got them through COVID, not explicit agreement to stop; 'Richie's friend' role for Fak is supported by passage but the cocaine reveal is attributed to Fak only in passage and passage.
- Sentence 7: Cicero's friends and party host relationship not stated in cited passages
- Introduce Cicero with the exact cast role immediately beside their FIRST mention, or remove the name from prose and cast
- Introduce Richie with the exact cast role immediately beside their FIRST mention, or remove the name from prose and cast
- Add Jimmy to cast and put a short verified role beside the first mention, or omit the name

### Full run · Breaking Bad S4E10

- Sentence 1: Former student relationship and chemist role not directly stated in evidence.
- Sentence 2: Walter White is called a chemist and not stated as a chemistry teacher in cited passages; 'Walter White' role chemist is in identity proof, not episode passages; hospital informing of cancer is by a doctor, not explicitly stated as the learning event.
- Sentence 4: Unsupported subject, action or recipient. Use the source actor and target.
- Sentence 5: wrong passage or episode
- Sentence 6: Wrong episode citation. Cite only notes contributing evidence.
- Sentence 7: Sentence says Walt drives into both dealers killing one, but source says he plows into both, injuring the other; also source says Walt tells Jesse one word run, not a clause.
- Sentence 9: Mike is labelled a cleaner but cleaner role lacks direct support for the Mexico trip; fight order sequence not stated as causing the trip.
- Sentence 10: Claims tequila poisoned by Gus and Jesse as meth cook unsupported by evidence; Gus poisoning not explicitly stated.
- Add Walt to cast and put a short verified role beside the first mention, or omit the name
- Add Victor to cast and put a short verified role beside the first mention, or omit the name

### Full run · Breaking Bad S5E8 (30s)

- Length is 187 words. Use 60–90 total, aim at 76.
- Sentence 1: Wrong episode citation. Cite only notes contributing evidence.
- Sentence 2: Theft of school supplies and asking Jesse to buy RV not stated in cited passages.
- Sentence 3: Unsupported subject, action or recipient. Use the source actor and target.
- Sentence 4: Unsupported subject, action or recipient. Use the source actor and target.
- Sentence 5: Hector is only shown as Tuco's uncle in passage, not explicitly linked to passage Hector; the claim that Walt kills Gus's henchmen is not in the cited passage wording beyond a sequence; Hector as Tuco's uncle is supported but the henchmen-kill and lab-burning wording beyond stated passages.
- Sentence 6: ambiguous verdict
- Sentence 7: Hank's DEA role is not stated in the cited passages
- Introduce Walt with the exact cast role immediately beside their FIRST mention, or remove the name from prose and cast
- Add Tyrus to cast and put a short verified role beside the first mention, or omit the name
- Add Gale to cast and put a short verified role beside the first mention, or omit the name
- Add Walter to cast and put a short verified role beside the first mention, or omit the name

### Full run · Severance S2E7

- Length is 288 words. Use 180–260 total, aim at 215.
- Sentence 1: Claims Mark Scout is an MDR team leader and Helly is MDR employee; support is loosely indicated but MDR and the 'R.' renaming are not fully established in the cited window, and the item cites all episodes only partially.
- Sentence 2: Claim that Mark is sent to break room after Helly's note is not supported; Cobel's role as executive and Mark's severed status are unsupported in an unrelated window; passage says Graner escorts Helly, not Mark's punishment after her note.
- Sentence 3: Petey described as former Lumon employee lacks direct support; Petey's Lumon employment and manager role unsupported; Petey's death cause and funeral attendance partially supported but 'unknown ailment' and attendance details need full check
- Sentence 4: Gemma-to-Ms. Casey identity link and wife claim unsupported; photo reveal not directly shown.
- Sentence 6: Reghabi's persuasion of Mark is only inferred from his agreement; the item's claimed motive and attribution to Reghabi's basement process are not directly stated as her action
- Sentence 7: Sex with Helena and Helena's role unclear; irving's O&D role lacks direct support for relationships and timing.
- Sentence 8: ambiguous verdict
- Introduce Mark with the exact cast role immediately beside their FIRST mention, or remove the name from prose and cast
- Add Gemma to cast and put a short verified role beside the first mention, or omit the name
- Add Dr. Mauer to cast and put a short verified role beside the first mention, or omit the name
- Add Petey to cast and put a short verified role beside the first mention, or omit the name

### Full run · Baby Reindeer S1E7

- Sentence 1: Unsupported subject, action or recipient. Use the source actor and target.
- Sentence 7: Source says 'She' without naming Teri explicitly.
- Sentence 9: Unsupported subject, action or recipient. Use the source actor and target.

### Full run · Watchmen S1E9

- Sentence 1: Unsupported subject, action or recipient. Use the source actor and target.
- Sentence 2: Claimed Will is Angela's grandfather is only Will's assertion; Judd's hanging and Angela's identity as police officer not contradicted; Angela Abar as police officer supported only by passage Saigon context, and Judd Crawford as police chief supported by passage.
- Sentence 3: Angela disproving Will's psychic claim is supported, but the robe find lacks direct link to Judd's closet; wording largely supported.
- Sentence 4: wrong passage or episode
- Sentence 5: Wade's role as market research consultant is not tied to Angela's hiding of items with him; outcome of hiding is only by Wade in passage and passage asked to hold robe, but pill bottle hiding not confirmed as hidden; prompt context fine.
- Sentence 6: Doctor Manhattan being a superhuman being is not in the passages.
- Introduce Angela Abar with the exact cast role immediately beside their FIRST mention, or remove the name from prose and cast

### Full run · The Bear S1E8 (repeat)

- Sentence 1: Carmy as head chef and as opener of the shop is unsupported; father opened it and Carmy's role as head chef is not directly established.
- Sentence 4: Cicero is named as birthday party host; no passage shows Cicero as the host and the party is cited only in passage and passage, which do not mention the loan or buyback; the claimed role linking Cicero to the party is not tied to the financial exchange; also 'Michael asked him' is stated by Cicero, not confirmed as cast-role identity; claim combines Cicero's loan revelation with birthday party role without direct support linking them.
- Sentence 5: Richie agreeing to stop is not directly stated; passage covers agreement but target unclear.
- Sentence 7: Claim that Carmy tries donut is misattributed; donut tasting is supported, but 'Marcus, a passionate baker' apposition and donut ownership are not clearly stated as written.
- Introduce Richie with the exact cast role immediately beside their FIRST mention, or remove the name from prose and cast

### Follow-up · Breaking Bad S4E10

- Incomplete write response

### Follow-up · Breaking Bad S5E8 (30s)

- Length is 122 words. Use 60–90 total, aim at 76.
- Sentence 2: Wrong episode citation. Cite only notes contributing evidence.
- Sentence 3: Tuco is a drug kingpin; Walter is a chemist; roles are supported
- Sentence 4: Wrong episode citation. Cite only notes contributing evidence.
- Sentence 5: Claim places camera in superlab; passages say lab.
- Sentence 6: Mike's role as cleaner is in passage but the claim is attributed to Walt rather than Saul's messenger; sentence subject mismatch
- Sentence 7: Claim that the note was found 'at lunch by the pool' is not directly stated as the discovery setting; lunch is with Marie, while the note is found while Hank is in the bathroom, and the book is found under magazines.
- Introduce Hank with the exact cast role immediately beside their FIRST mention, or remove the name from prose and cast

### Follow-up · The Bear S1E8

- Sentence 14: Wrong episode citation. Cite only notes contributing evidence.

### Follow-up · Severance S2E7

- budget
