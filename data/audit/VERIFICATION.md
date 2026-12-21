# LastTime verification and cost review

The code passed lint, typecheck, 71 unit tests, the Supabase integration test and a local production build. Model acceptance is a separate measure. The original fuller-source work was committed locally as 43c4846. Verification changes are uncommitted. Nothing was pushed or deployed.

All requests use Standard except Breaking Bad S5E8. No manual corrections were made. The output section contains spoilers through each listed stop.

**1 of 7 final requests passed.** Those requests cost $0.489588. Earlier development attempts cost $2.149246. **Total measured Anthropic spend was $2.638833220** with another $0.02479000 reserved after an interrupted Windows ledger rename. Even including this hold, $2.663623 counts against the $3 ceiling. Amounts use returned API token usage and the repository pricing function.

## Outcomes and targets

**Do not deploy this version.** The $0.10 cached-note and $0.25 new-show targets were met per Standard attempt. With six rejections, the final batch spent $0.489588 per accepted recap, even before adding the cost of notes. This sample does not establish either target per delivered recap.

The main failures were missing or mismatched first introductions, insufficient citations for roles and actions, and rejected premise or ending structure. Some passages use pronouns whose referents are clear only in neighbouring text. The next improvement should preserve that evidence when building each note and use it for verification. The checker should continue to reject ungrounded claims.

| Recap | Result | Time | Words | Drafts | Review calls | Cached notes run | One-time notes | Combined |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| The Bear S1E8 | failed | 40.8s | 228 | 3 | 36 | $0.070065 | $0.008605 | $0.078670 |
| Breaking Bad S4E10 | failed | 18.1s | 173 | 3 | 24 | $0.081449 | $0.049793 | $0.131243 |
| Breaking Bad S5E8 (30s) | failed | 14.9s | 71 | 3 | 14 | $0.085075 | $0.013161 | $0.098236 |
| Severance S2E7 | failed | 28.5s | — | 3 | 13 | $0.066901 | $0.018172 | $0.085072 |
| Baby Reindeer S1E7 | passed | 37.6s | 234 | 3 | 39 | $0.054773 | $0.006370 | $0.061143 |
| Watchmen S1E9 | failed | 31.7s | 199 | 3 | 22 | $0.059967 | $0.017642 | $0.077609 |
| The Bear S1E8 (repeat) | failed | 46.8s | 185 | 3 | 33 | $0.071358 | $0.000000 | $0.071358 |

The final runs bypassed finished copies and reused verified notes. Combined cost adds the measured extraction and verification cost for the same notes from the earlier cold run. This reconstructs a new-show cost. S5E8 reused notes through S4E10. The repeat Bear request incurred no note charges. A failure is a paid attempt, not a delivered recap. Reading a finished copy uses no model calls.

## API calls, tokens and USD by stage

Each cell gives **calls / input tokens / output tokens / USD**. Input includes cache writes and reads. Notes combines extraction and verification. Each revision is another draft. Reviews count model calls, now one per sentence. A dash means no recorded calls. Totals use unrounded amounts.

### Before

The six historical totals cover 43 ledger entries, including failed attempts. None of the 74 lasttime.costs rows matched these six CLI tests. The test ledger and saved call records account for $2.833338 by stage. The remaining $2.051951 had no surviving stage or token breakdown, so historical stage counts are lower bounds. The two manually corrected records were removed after measurement.

| Recap | Notes | Draft | Check | Revision | Recheck | Unallocated | Total |
|---|---|---|---|---|---|---:|---:|
| The Bear S1E8 | 1 / 3263 / 570 / $0.000611 | 1 / 20039 / 2597 / $0.068835 | 1 / 19883 / 786 / $0.037035 | 2 / 41965 / 3587 / $0.098619 | 6 / 56287 / 1126 / $0.123861 | $0.182784 | $0.511746 |
| Breaking Bad S4E10 | — | 1 / 43285 / 3015 / $0.132052 | 1 / 43393 / 929 / $0.037814 | 1 / 45233 / 1399 / $0.046194 | 8 / 191196 / 1963 / $0.249746 | $0.614879 | $1.080686 |
| Breaking Bad S5E8 (30s) | 22 / 107950 / 17794 / $0.019692 | 2 / 107401 / 3204 / $0.192852 | 2 / 105965 / 1545 / $0.080837 | 2 / 109633 / 2254 / $0.095263 | 8 / 183252 / 812 / $0.331050 | $0.305934 | $1.025628 |
| Severance S2E7 | 9 / 67006 / 7374 / $0.010388 | 1 / 35987 / 1364 / $0.091660 | 1 / 36198 / 748 / $0.056903 | 1 / 38028 / 1309 / $0.066173 | 7 / 90365 / 1428 / $0.142221 | $0.564267 | $0.931611 |
| Baby Reindeer S1E7 | 10 / 13117 / 5249 / $0.003936 | 2 / 13946 / 4080 / $0.062774 | 2 / 14158 / 1297 / $0.025223 | 2 / 17490 / 2213 / $0.041047 | 4 / 25252 / 861 / $0.048386 | $0.106175 | $0.287543 |
| Watchmen S1E9 | 10 / 66825 / 7797 / $0.010581 | 2 / 68902 / 6263 / $0.189899 | 2 / 69433 / 1543 / $0.125701 | 2 / 73011 / 4488 / $0.162307 | 8 / 144417 / 1636 / $0.281675 | $0.277912 | $1.048075 |
| All | 52 / 258161 / 38784 / $0.045208 | 9 / 289560 / 20523 / $0.738072 | 9 / 289030 / 6848 / $0.363514 | 10 / 325360 / 15250 / $0.509604 | 41 / 690769 / 7826 / $1.176941 | $2.051951 | $4.885289 |

Checks and rechecks accounted for $1.540455 of the $2.833338 attributed spend. Rechecks were the largest stage. Sonnet still writes and revises. Haiku verifies each sentence using only original passages for the cited notes. It also extracts and verifies episode notes.

### After, final writer with cached notes

| Recap | Notes | Draft | Check | Revision | Recheck | Unallocated | Total |
|---|---|---|---|---|---|---:|---:|
| The Bear S1E8 | — | 1 / 5032 / 707 / $0.019588 | 12 / 16239 / 979 / $0.001920 | 2 / 11952 / 4052 / $0.045777 | 24 / 32702 / 2127 / $0.002780 | — | $0.070065 |
| Breaking Bad S4E10 | — | 1 / 21692 / 655 / $0.056118 | 11 / 15701 / 1012 / $0.001642 | 2 / 44370 / 1524 / $0.022086 | 13 / 18922 / 1133 / $0.001603 | — | $0.081449 |
| Breaking Bad S5E8 (30s) | — | 1 / 26891 / 419 / $0.066754 | 7 / 10055 / 687 / $0.000952 | 2 / 54598 / 896 / $0.016517 | 7 / 10206 / 680 / $0.000852 | — | $0.085075 |
| Severance S2E7 | — | 1 / 9717 / 703 / $0.026660 | 13 / 17562 / 1328 / $0.001884 | 2 / 20499 / 3374 / $0.038357 | — | — | $0.066901 |
| Baby Reindeer S1E7 | — | 1 / 4816 / 782 / $0.015200 | 13 / 16772 / 1091 / $0.001667 | 2 / 11539 / 2984 / $0.035138 | 26 / 33156 / 2089 / $0.002768 | — | $0.054773 |
| Watchmen S1E9 | — | 1 / 5911 / 839 / $0.018508 | — | 2 / 13168 / 3418 / $0.038575 | 22 / 30694 / 2043 / $0.002884 | — | $0.059967 |
| The Bear S1E8 (repeat) | — | 1 / 5032 / 690 / $0.007641 | 11 / 14817 / 993 / $0.001243 | 2 / 12166 / 5423 / $0.059915 | 22 / 30039 / 2014 / $0.002559 | — | $0.071358 |
| All seven | — | 7 / 79091 / 4795 / $0.210469 | 67 / 91146 / 6090 / $0.009307 | 14 / 168292 / 21671 / $0.256366 | 114 / 155719 / 10086 / $0.013446 | — | $0.489588 |

The final requests used 288,508 cached input tokens. Short prefixes may receive no cache credit. The new dominant cost is writing and revision.

The Bear S1E8 archived Sonnet check cost $0.037035 with 19,883 input and 786 output tokens. Six archived rechecks cost $0.123861. On the latest first Bear attempt Haiku checks cost $0.001920 and rechecks cost $0.002780. Evidence selection and review granularity also changed.

### Earlier run with fresh notes

| Recap | Notes | Draft | Check | Revision | Recheck | Unallocated | Total |
|---|---|---|---|---|---|---:|---:|
| The Bear S1E8 | 16 / 65197 / 8821 / $0.008605 | 1 / 4872 / 715 / $0.019273 | 11 / 14371 / 1031 / $0.001775 | 2 / 11328 / 3079 / $0.035369 | 29 / 36798 / 2255 / $0.003043 | — | $0.068066 |
| Breaking Bad S4E10 | 86 / 368099 / 48051 / $0.049793 | 1 / 21532 / 766 / $0.057193 | 12 / 16593 / 1103 / $0.001744 | 2 / 44638 / 3673 / $0.044682 | 26 / 35844 / 2320 / $0.002969 | — | $0.156382 |
| Breaking Bad S5E8 (30s) | 22 / 109368 / 12067 / $0.013161 | 1 / 26731 / 514 / $0.067669 | 8 / 10896 / 745 / $0.001117 | 2 / 54458 / 3353 / $0.041377 | 16 / 21799 / 1411 / $0.001658 | — | $0.124983 |
| Severance S2E7 | 32 / 192942 / 17403 / $0.018172 | 1 / 9557 / 857 / $0.028165 | 14 / 18722 / 1466 / $0.002045 | 2 / 20817 / 4109 / $0.046913 | 28 / 37091 / 2980 / $0.003262 | — | $0.098557 |
| Baby Reindeer S1E7 | 14 / 29780 / 6355 / $0.006370 | 1 / 4656 / 843 / $0.015775 | — | 2 / 9400 / 1575 / $0.017340 | 13 / 15174 / 1115 / $0.001506 | — | $0.040991 |
| Watchmen S1E9 | 20 / 110320 / 10852 / $0.017642 | 1 / 5751 / 796 / $0.018043 | 12 / 14906 / 995 / $0.001463 | 2 / 13277 / 3642 / $0.041603 | 27 / 34337 / 2182 / $0.002885 | — | $0.081635 |
| The Bear S1E8 (repeat) | — | 1 / 4872 / 781 / $0.008516 | — | 2 / 10625 / 2873 / $0.031903 | 25 / 32742 / 2006 / $0.002692 | — | $0.043111 |

This run used the same note extraction and verification but an earlier writer. The final writer produces plain prose. Corrections target individual lines where possible. All revisions still need full approval.

## Automatic results

### Baby Reindeer S1E7 · passed · $0.054773

Donny, a struggling comedian and barman, works at a London pub.

**Season 1**

Martha, a stalker obsessed with Donny, finds his email and bombards him with explicit messages. Teri, a transgender therapist, is secretly dated by Donny, who tells her he is a builder. Teri urges Donny to go to police, but Donny refuses, believing Martha is harmless. Donny confesses his actions and identity to Teri, who angrily orders him to leave. Later Donny and Teri agree to resume their relationship, but Martha interrupts their date and tears out a clump of Teri's hair. At Edinburgh Fringe Donny meets television writer Darrien, who helps improve his routine and later assaults him repeatedly. Donny spends more time with Teri, hiding in her flat and coming out to her as bisexual for the first time. Martha harasses Donny's parents and accuses his father of being a paedophile, which gets the father in trouble at work. At the competition Donny breaks down on stage and confesses his guilt and self-hatred. In court Martha tearfully pleads guilty to all crimes and receives nine months in prison and five years probation.

**Where you left off**

At a pub Donny hears Martha's voicemail explaining she calls him baby reindeer after a soft toy she hugged during her parents' fights, and he breaks down in tears. Realising he forgot his wallet, Donny is given a free drink by the sympathetic barman, mirroring his first meeting with Martha.

<details><summary>Sources and licences · external pages may contain later spoilers</summary>

Summarised and changed from these contributors’ episode accounts.

- S1E1 [Episode 1 (Baby Reindeer)](https://en.wikipedia.org/wiki/Episode_1_(Baby_Reindeer)) · wikipedia · [Creative Commons Attribution-Share Alike 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.en)
- S1E2 [Baby Reindeer](https://en.wikipedia.org/wiki/Baby_Reindeer#ep2) · wikipedia · [Creative Commons Attribution-Share Alike 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.en)
- S1E3 [Baby Reindeer](https://en.wikipedia.org/wiki/Baby_Reindeer#ep3) · wikipedia · [Creative Commons Attribution-Share Alike 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.en)
- S1E4 [Episode 4 (Baby Reindeer)](https://en.wikipedia.org/wiki/Episode_4_(Baby_Reindeer)) · wikipedia · [Creative Commons Attribution-Share Alike 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.en)
- S1E5 [Baby Reindeer](https://en.wikipedia.org/wiki/Baby_Reindeer#ep5) · wikipedia · [Creative Commons Attribution-Share Alike 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.en)
- S1E6 [Baby Reindeer](https://en.wikipedia.org/wiki/Baby_Reindeer#ep6) · wikipedia · [Creative Commons Attribution-Share Alike 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.en)
- S1E7 [Baby Reindeer](https://en.wikipedia.org/wiki/Baby_Reindeer#ep7) · wikipedia · [Creative Commons Attribution-Share Alike 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.en)

</details>

## Rejected drafts for private review only

These drafts failed the publication checks and are excluded from the website. They may contain inaccuracies. Drafts blocked by the spoiler guard are withheld.

### The Bear S1E8 · failed · $0.070065

**Rejected automatically.** Sentence 8: Passage says Sydney serves it anyway; no evidence it is a turning point or against Carmy's judgment. | Sentence 12: Letter's recipe leading to cash not stated in passages.

Carmy, an heir to the Beef, goes to work at the shop that Michael, its deceased owner, once owned.

**Season 1**

Carmy struggles to run the shop, handling shipments and payments, and raises money by selling denim jackets and arcade quarters. Carmy hires Sydney, a new chef, and the staff resist his efforts to modernize. At lunch a crowd gathers around an arcade game, and Richie, shop manager, fires a gun into the air to disperse it. Cicero, a family friend, says Michael took a $300,000 loan that was never repaid, and Carmy declines the offer to buy the restaurant back, promising to repay. Carmy introduces a brigade-style kitchen, and Sydney confronts Carmy over ignoring her reservations about the hierarchy. Fak, Richie's friend, reveals that Richie has been selling cocaine behind the restaurant, and Richie agrees to stop. Sydney serves a dish to a customer, which is a turning point against Carmy's judgment. Sydney accidentally leaves pre-orders on, leaving hundreds of orders due in under ten minutes. Sydney quits with one minute before opening, cursing Carmy, and Carmy destroys the receipt machine and storms out.

**Where you left off**

Richie is charged with aggravated assault, and Carmy bails him out. The letter's recipe leads the crew to cash hidden in tomato cans, and Carmy announces The Bear as the successor, while in the final scene the crew dines together and Carmy envisions Michael smiling.

### Breaking Bad S4E10 · failed · $0.081449

**Rejected automatically.** Length is 173 words. Use 180–260 total, aim at 215. | Add Hank to cast and put a short verified role beside the first mention, or omit the name | Add Krazy-8 to cast and put a short verified role beside the first mention, or omit the name | Add Tuco to cast and put a short verified role beside the first mention, or omit the name | Add Saul to cast and put a short verified role beside the first mention, or omit the name | Add Ted to cast and put a short verified role beside the first mention, or omit the name | Add Gus to cast and put a short verified role beside the first mention, or omit the name | Add Mike to cast and put a short verified role beside the first mention, or omit the name | Add Gale to cast and put a short verified role beside the first mention, or omit the name | Add Bogdan to cast and put a short verified role beside the first mention, or omit the name | Sentence 11: Jesse never reveals the GPS tracker to Gus; the item misstates the subject.

Walt, a high school chemistry teacher, is dissatisfied, works a second job at a car wash, and has a pregnant wife and a disabled son.

**Season 1**

Walt learns he has inoperable lung cancer and decides to hide it from his family. He later blackmails Jesse, his former student, into producing meth together. Walt garrotes the captive Krazy-8 with a bike lock.

**Season 2**

Tuco kidnaps Walt and Jesse and holds them at a desert hideout. Hank shoots and kills the wounded Tuco in self-defense. Walt learns his cancer is in remission.

**Season 3**

Skyler, Walt's wife, confronts him with divorce papers and admits he is a meth cook. Jesse reluctantly fires and kills Gale at gunpoint.

**Season 4**

Walt takes the car wash from Bogdan. Jesse reveals Walt's GPS tracker to Gus, and Jesse orders Walt to leave and never return after a brawl.

**Where you left off**

Skyler has Saul send $620,000 to Ted as an inheritance, and Ted leases a Mercedes instead of paying the IRS. Jesse drives Mike and Gus out of the compound after killing the gunman who shot Mike.

### Breaking Bad S5E8 (30s) · failed · $0.085075

**Rejected automatically.** Introduce Hank with the exact cast role immediately beside their FIRST mention, or remove the name from prose and cast | Add Tuco to cast and put a short verified role beside the first mention, or omit the name | Add Hector to cast and put a short verified role beside the first mention, or omit the name | Add Gus to cast and put a short verified role beside the first mention, or omit the name | Add Mike to cast and put a short verified role beside the first mention, or omit the name | Add Gale to cast and put a short verified role beside the first mention, or omit the name | Sentence 7: Passages show Walt leaves two bags, Jesse finds cash, and Hank finds Gale's note; but the bags are left by Walt, not directly given to Jesse, so the claim that Walt leaves Jesse the cash is not fully supported. | Add Tyrus to cast and put a short verified role beside the first mention, or omit the name

Walt, a high school chemistry teacher, blackmails Jesse, his former student, into producing meth together.

Walt learns he has inoperable lung cancer.

Hank shoots and kills the wounded Tuco in self-defense.

Jesse reluctantly fires and kills Gale.

An explosion kills Hector and Tyrus, and Gus collapses dead.

Walt shoots Mike, who dies by the river.

**Where you left off**

Walt leaves Jesse two bags of cash, and Hank finds Gale's note in Leaves of Grass.

### Severance S2E7 · failed · $0.066901

**Rejected automatically.** Invalid premise or ending | Start with the situation. Use lowercase occupations, a small cast, and only closingRefs in the ending.

No eligible final draft available to display.

**Earlier rejected draft for comparison only.** This is from a superseded version, not the final attempt.

Mark Scout, a Lumon department chief, cries in a parking lot, then composes himself and goes to work at Lumon Industries.

**Season 1**

Mark is promoted after Petey, a former Lumon coworker, abruptly leaves, and must interview Helly, a new Lumon employee. Helly records her attestation video, then agrees to severance, and Milchick takes her to surgery where a chip is implanted. Petey dies from an unknown ailment, and at the funeral Cobel, a Lumon manager, secretly extracts his severance chip. Reghabi, a reintegration doctor, takes Mark to her hideout and admits she implanted his chip. Dylan switches on both switches to awaken the innies.

**Season 2**

Milchick, a Lumon manager, arrives with balloons and says five months have passed since the revolt. Mark prints missing-persons posters of Ms. Casey for the severed floor. Irving is terminated for attempted murder after he nearly drowns Helly. Mark begins to tear up after seeing Gemma alive on the severed floor. Reghabi floods the chip, and Mark has a seizure and collapses.

**Where you left off**

Police tell Mark that Gemma, his wife, has died in a car accident. Mark awakens still recalling Gemma, as Devon sees him sit up and asks where he went.

### Watchmen S1E9 · failed · $0.059967

**Rejected automatically.** Sentence 6: Source says Angela gives the items to Wade, not a detective. | Sentence 7: Detective not supported; passages say Wade, not a detective.

Angela Abar, a detective and Sister Night, mourns a fellow officer who died after the White Night attack on Tulsa officers and families.

**Season 1**

In 1921, a couple try to escape Tulsa with their son during the massacre, and a biplane bombs the building where they shelter, killing them. Will, an old man claiming to be her grandfather, is confirmed by secretly collected DNA to be related to Angela. Laurie Blake, an FBI Anti-Vigilante Task Force member, is sent to investigate Tulsa and brings only one other agent instead of a large team. At the funeral, Laurie kills a Seventh Kavalry bomber who seized a senator, and Angela smothers the blast by dragging the body into a grave. Angela gives a pill bottle and Klan robe to a detective for safekeeping. The pills are identified as Nostalgia, and a detective is captured at a 7K base. Angela's Nostalgia is flushed through tubes, and she begins reliving childhood memories in Vietnam mixed with Will's. At home, Angela bashes her husband's head in with a hammer and extracts a disk.

**Where you left off**

Frozen squid sent over Tulsa brings rain that destroys the centrifuge. Angela eats an unbroken egg and steps onto her pool water.

### The Bear S1E8 (repeat) · failed · $0.071358

**Rejected automatically.** Sentence 7: Passage says Sydney serves it, not her dish; no evidence of Carmy's judgment. | Add Carmy to cast and put a short verified role beside the first mention, or omit the name

Carmy dreams of releasing a caged bear, then goes to work at the Beef.

**Season 1**

Carmy struggles to run the shop, handling shipments and payments, and raises money by selling denim jackets and arcade quarters. At lunch a crowd gathers around an arcade game, and Richie, shop manager, fires a gun into the air to disperse it. Cicero, a family friend, offers to buy the restaurant back and says a $300,000 loan was never repaid, but Carmy declines and promises to repay it. Carmy introduces a brigade-style kitchen and leans on Sydney, a new chef, to run it. Fak, Richie's friend, reveals that Richie has been selling cocaine behind the restaurant, and Richie agrees to stop. Sydney serves her dish to a customer anyway, against Carmy's judgment. Sydney accidentally leaves pre-orders on, leaving hundreds of orders due in under ten minutes. Sydney quits with one minute before opening, cursing Carmy, and Carmy destroys the receipt machine and storms out.

**Where you left off**

The crew finds cash hidden in tomato cans, and Carmy announces The Bear as the successor. In the final scene the crew dines together at the restaurant.

## Development cost reconciliation

These rows cover the remaining attempts, including the interrupted reservation. Each request allowed at most two revisions. The earlier passing drafts use superseded prompts and are excluded from the current cache.

| Recap | Notes | Draft | Check | Revision | Recheck | Unallocated | Total |
|---|---|---|---|---|---|---:|---:|
| The Bear S1E8 #1 failed | 24 / 86593 / 18652 / $0.017868 | — | — | — | — | — | $0.017868 |
| The Bear S1E8 #2 failed | 24 / 81364 / 19386 / $0.014076 | — | — | — | — | — | $0.014076 |
| The Bear S1E8 #3 failed | 26 / 97588 / 23784 / $0.017371 | — | — | — | — | — | $0.017371 |
| The Bear S1E8 #4 failed | 22 / 88408 / 14003 / $0.012504 | 1 / 4729 / 825 / $0.019762 | — | 2 / 10472 / 1636 / $0.021690 | 22 / 24404 / 1140 / $0.002645 | — | $0.056602 |
| The Bear S1E8 #5 failed | — | 1 / 4669 / 683 / $0.018164 | — | 2 / 10099 / 1342 / $0.018448 | 24 / 26533 / 1339 / $0.002546 | — | $0.039158 |
| Breaking Bad S4E10 #1 failed | 74 / 305708 / 48658 / $0.058229 | — | — | — | — | — | $0.058229 |
| Breaking Bad S5E8 (30s) #1 failed | 52 / 253832 / 34664 / $0.044763 | 1 / 30030 / 412 / $0.077082 | 7 / 8812 / 510 / $0.001287 | 2 / 61119 / 871 / $0.019433 | 14 / 19240 / 923 / $0.001411 | — | $0.143976 |
| Severance S2E7 #1 failed | 42 / 249993 / 26456 / $0.038799 | 1 / 9273 / 1034 / $0.031412 | 18 / 22582 / 1172 / $0.003223 | 2 / 21032 / 1744 / $0.026847 | 29 / 36565 / 1876 / $0.003425 | — | $0.103706 |
| Baby Reindeer S1E7 #1 failed | 14 / 29272 / 7049 / $0.006677 | 1 / 4735 / 832 / $0.018048 | 14 / 14369 / 777 / $0.002024 | 2 / 11417 / 1591 / $0.023324 | 25 / 26348 / 1417 / $0.002350 | — | $0.052422 |
| Watchmen S1E9 #1 failed | 20 / 113068 / 13359 / $0.019432 | 1 / 6221 / 942 / $0.022863 | — | 2 / 12466 / 1814 / $0.022005 | — | — | $0.064299 |
| The Bear S1E8 (repeat) #1 failed | — | 1 / 4669 / 865 / $0.010403 | 15 / 15932 / 791 / $0.001743 | 2 / 11311 / 1712 / $0.024572 | 15 / 15931 / 768 / $0.001073 | — | $0.037792 |
| The Bear S1E8 #6 failed | 16 / 65087 / 8481 / $0.011777 | 1 / 4917 / 595 / $0.016035 | — | 2 / 9856 / 1350 / $0.017845 | — | — | $0.045657 |
| Breaking Bad S4E10 #2 failed | 86 / 361358 / 47250 / $0.048581 | 1 / 21916 / 738 / $0.059958 | 14 / 16813 / 1006 / $0.002427 | 2 / 44817 / 1427 / $0.023971 | 13 / 15100 / 867 / $0.001526 | — | $0.136463 |
| Breaking Bad S5E8 (30s) #2 failed | 22 / 108037 / 12100 / $0.013019 | 1 / 27437 / 443 / $0.070808 | 7 / 9177 / 521 / $0.001063 | 2 / 56074 / 959 / $0.020844 | 14 / 19979 / 1023 / $0.001827 | — | $0.107562 |
| Severance S2E7 #2 failed | 32 / 192280 / 17009 / $0.017904 | 1 / 9187 / 860 / $0.029357 | 16 / 19355 / 1129 / $0.002780 | 2 / 20388 / 1312 / $0.022326 | 24 / 28631 / 1572 / $0.002639 | — | $0.075005 |
| Baby Reindeer S1E7 #2 passed | 14 / 30156 / 6059 / $0.005824 | 1 / 4552 / 667 / $0.015840 | 13 / 13701 / 788 / $0.001956 | 1 / 5295 / 677 / $0.010377 | 13 / 13724 / 777 / $0.001220 | — | $0.035219 |
| Watchmen S1E9 #2 failed | 18 / 100988 / 9931 / $0.010477 | 1 / 5721 / 759 / $0.019682 | — | 2 / 12422 / 1373 / $0.020174 | 26 / 29463 / 1657 / $0.003304 | — | $0.053638 |
| The Bear S1E8 (repeat) #2 failed | — | 1 / 4917 / 631 / $0.008460 | — | 2 / 9856 / 1441 / $0.018755 | — | — | $0.027215 |
| The Bear S1E8 #8 failed | — | 1 / 4909 / 808 / $0.020290 | 8 / 10746 / 654 / $0.001372 | — | — | — | $0.021662 |
| The Bear S1E8 #9 failed | — | 1 / 4909 / 896 / $0.009688 | 13 / 17673 / 1215 / $0.001764 | 2 / 11793 / 2592 / $0.031327 | 24 / 32913 / 2221 / $0.002761 | — | $0.045540 |
| Breaking Bad S4E10 #4 failed | — | 1 / 21569 / 824 / $0.057796 | — | 2 / 44391 / 1871 / $0.026066 | 15 / 21830 / 1305 / $0.002254 | — | $0.086115 |
| Breaking Bad S5E8 (30s) #4 failed | — | 1 / 26768 / 620 / $0.068752 | 8 / 12201 / 791 / $0.001186 | 2 / 55026 / 2747 / $0.036351 | 16 / 24095 / 1569 / $0.002229 | — | $0.108518 |
| Severance S2E7 #4 failed | — | 1 / 9594 / 930 / $0.028917 | — | 2 / 19276 / 1648 / $0.019118 | 13 / 17721 / 1309 / $0.001893 | — | $0.049929 |
| Baby Reindeer S1E7 #4 failed | — | 1 / 4693 / 779 / $0.015158 | 12 / 15279 / 1041 / $0.001531 | 2 / 11256 / 2704 / $0.032239 | 26 / 32782 / 2182 / $0.002791 | — | $0.051719 |
| Watchmen S1E9 #4 failed | — | 1 / 5788 / 955 / $0.019655 | 13 / 18067 / 1325 / $0.001942 | 2 / 14181 / 1896 / $0.025848 | 23 / 32752 / 2276 / $0.003006 | — | $0.050452 |
| The Bear S1E8 (repeat) #4 failed | — | 1 / 4909 / 838 / $0.009108 | 13 / 17570 / 1227 / $0.001547 | 2 / 11872 / 1622 / $0.021785 | 24 / 32729 / 2573 / $0.002886 | — | $0.035326 |

## Scope

Only episode evidence through the selected stop was eligible for model calls. Local checks ran before a draft could reach the reviewer. Each revision had to clear the same checks. An automated pass is not an independent guarantee of accuracy.
