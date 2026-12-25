# LastTime verification review

The code passed lint, typecheck, 71 unit tests, the Supabase integration test and a local production build. Model acceptance is a separate measure. The original fuller-source work was committed locally as 43c4846. Verification changes are uncommitted. Nothing was pushed or deployed.

All requests use Standard except Breaking Bad S5E8. No manual corrections were made. The output section contains spoilers through each listed stop.

**1 of 7 final requests passed.**

## Outcomes

**Do not deploy this version.**

The main failures were missing or mismatched first introductions, insufficient citations for roles and actions, and rejected premise or ending structure. Some passages use pronouns whose referents are clear only in neighbouring text. The next improvement should preserve that evidence when building each note and use it for verification. The checker should continue to reject ungrounded claims.

| Recap | Result | Time | Words | Drafts | Review calls |
| --- | --- | ---: | ---: | ---: | ---: |
| The Bear S1E8 | failed | 40.8s | 228 | 3 | 36 |
| Breaking Bad S4E10 | failed | 18.1s | 173 | 3 | 24 |
| Breaking Bad S5E8 (30s) | failed | 14.9s | 71 | 3 | 14 |
| Severance S2E7 | failed | 28.5s | — | 3 | 13 |
| Baby Reindeer S1E7 | passed | 37.6s | 234 | 3 | 39 |
| Watchmen S1E9 | failed | 31.7s | 199 | 3 | 22 |
| The Bear S1E8 (repeat) | failed | 46.8s | 185 | 3 | 33 |

The final runs bypassed finished copies and reused verified notes. S5E8 reused notes through S4E10. The repeat Bear request incurred no note charges. A failure is a paid attempt, not a delivered recap. Reading a finished copy uses no model calls.

## API calls and tokens by stage

Each cell gives **calls / input tokens / output tokens**. Input includes cache writes and reads. Notes combines extraction and verification. Each revision is another draft. Reviews count model calls, now one per sentence. A dash means no recorded calls.

### Before

The six historical totals cover 43 ledger entries, including failed attempts. None of the 74 lasttime.costs rows matched these six CLI tests. The two manually corrected records were removed after measurement.

| Recap | Notes | Draft | Check | Revision | Recheck |
| --- | --- | --- | --- | --- | --- |
| The Bear S1E8 | 1 / 3263 / 570 | 1 / 20039 / 2597 | 1 / 19883 / 786 | 2 / 41965 / 3587 | 6 / 56287 / 1126 |
| Breaking Bad S4E10 | — | 1 / 43285 / 3015 | 1 / 43393 / 929 | 1 / 45233 / 1399 | 8 / 191196 / 1963 |
| Breaking Bad S5E8 (30s) | 22 / 107950 / 17794 | 2 / 107401 / 3204 | 2 / 105965 / 1545 | 2 / 109633 / 2254 | 8 / 183252 / 812 |
| Severance S2E7 | 9 / 67006 / 7374 | 1 / 35987 / 1364 | 1 / 36198 / 748 | 1 / 38028 / 1309 | 7 / 90365 / 1428 |
| Baby Reindeer S1E7 | 10 / 13117 / 5249 | 2 / 13946 / 4080 | 2 / 14158 / 1297 | 2 / 17490 / 2213 | 4 / 25252 / 861 |
| Watchmen S1E9 | 10 / 66825 / 7797 | 2 / 68902 / 6263 | 2 / 69433 / 1543 | 2 / 73011 / 4488 | 8 / 144417 / 1636 |
| All | 52 / 258161 / 38784 | 9 / 289560 / 20523 | 9 / 289030 / 6848 | 10 / 325360 / 15250 | 41 / 690769 / 7826 |

Rechecks were the largest stage. Sonnet still writes and revises. Haiku verifies each sentence using only original passages for the cited notes. It also extracts and verifies episode notes.

### After, final writer with cached notes

| Recap | Notes | Draft | Check | Revision | Recheck |
| --- | --- | --- | --- | --- | --- |
| The Bear S1E8 | — | 1 / 5032 / 707 | 12 / 16239 / 979 | 2 / 11952 / 4052 | 24 / 32702 / 2127 |
| Breaking Bad S4E10 | — | 1 / 21692 / 655 | 11 / 15701 / 1012 | 2 / 44370 / 1524 | 13 / 18922 / 1133 |
| Breaking Bad S5E8 (30s) | — | 1 / 26891 / 419 | 7 / 10055 / 687 | 2 / 54598 / 896 | 7 / 10206 / 680 |
| Severance S2E7 | — | 1 / 9717 / 703 | 13 / 17562 / 1328 | 2 / 20499 / 3374 | — |
| Baby Reindeer S1E7 | — | 1 / 4816 / 782 | 13 / 16772 / 1091 | 2 / 11539 / 2984 | 26 / 33156 / 2089 |
| Watchmen S1E9 | — | 1 / 5911 / 839 | — | 2 / 13168 / 3418 | 22 / 30694 / 2043 |
| The Bear S1E8 (repeat) | — | 1 / 5032 / 690 | 11 / 14817 / 993 | 2 / 12166 / 5423 | 22 / 30039 / 2014 |
| All seven | — | 7 / 79091 / 4795 | 67 / 91146 / 6090 | 14 / 168292 / 21671 | 114 / 155719 / 10086 |

The final requests used 288,508 cached input tokens. Short prefixes may receive no cache credit.

Evidence selection and review granularity also changed.

### Earlier run with fresh notes

| Recap | Notes | Draft | Check | Revision | Recheck |
| --- | --- | --- | --- | --- | --- |
| The Bear S1E8 | 16 / 65197 / 8821 | 1 / 4872 / 715 | 11 / 14371 / 1031 | 2 / 11328 / 3079 | 29 / 36798 / 2255 |
| Breaking Bad S4E10 | 86 / 368099 / 48051 | 1 / 21532 / 766 | 12 / 16593 / 1103 | 2 / 44638 / 3673 | 26 / 35844 / 2320 |
| Breaking Bad S5E8 (30s) | 22 / 109368 / 12067 | 1 / 26731 / 514 | 8 / 10896 / 745 | 2 / 54458 / 3353 | 16 / 21799 / 1411 |
| Severance S2E7 | 32 / 192942 / 17403 | 1 / 9557 / 857 | 14 / 18722 / 1466 | 2 / 20817 / 4109 | 28 / 37091 / 2980 |
| Baby Reindeer S1E7 | 14 / 29780 / 6355 | 1 / 4656 / 843 | — | 2 / 9400 / 1575 | 13 / 15174 / 1115 |
| Watchmen S1E9 | 20 / 110320 / 10852 | 1 / 5751 / 796 | 12 / 14906 / 995 | 2 / 13277 / 3642 | 27 / 34337 / 2182 |
| The Bear S1E8 (repeat) | — | 1 / 4872 / 781 | — | 2 / 10625 / 2873 | 25 / 32742 / 2006 |

This run used the same note extraction and verification but an earlier writer. The final writer produces plain prose. Corrections target individual lines where possible. All revisions still need full approval.

## Automatic results

### Baby Reindeer S1E7 · passed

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

### The Bear S1E8 · failed

**Rejected automatically.** Sentence 8: Passage says Sydney serves it anyway; no evidence it is a turning point or against Carmy's judgment. | Sentence 12: Letter's recipe leading to cash not stated in passages.

Carmy, an heir to the Beef, goes to work at the shop that Michael, its deceased owner, once owned.

**Season 1**

Carmy struggles to run the shop, handling shipments and payments, and raises money by selling denim jackets and arcade quarters. Carmy hires Sydney, a new chef, and the staff resist his efforts to modernize. At lunch a crowd gathers around an arcade game, and Richie, shop manager, fires a gun into the air to disperse it. Cicero, a family friend, says Michael took a $300,000 loan that was never repaid, and Carmy declines the offer to buy the restaurant back, promising to repay. Carmy introduces a brigade-style kitchen, and Sydney confronts Carmy over ignoring her reservations about the hierarchy. Fak, Richie's friend, reveals that Richie has been selling cocaine behind the restaurant, and Richie agrees to stop. Sydney serves a dish to a customer, which is a turning point against Carmy's judgment. Sydney accidentally leaves pre-orders on, leaving hundreds of orders due in under ten minutes. Sydney quits with one minute before opening, cursing Carmy, and Carmy destroys the receipt machine and storms out.

**Where you left off**

Richie is charged with aggravated assault, and Carmy bails him out. The letter's recipe leads the crew to cash hidden in tomato cans, and Carmy announces The Bear as the successor, while in the final scene the crew dines together and Carmy envisions Michael smiling.

### Breaking Bad S4E10 · failed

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

### Breaking Bad S5E8 (30s) · failed

**Rejected automatically.** Introduce Hank with the exact cast role immediately beside their FIRST mention, or remove the name from prose and cast | Add Tuco to cast and put a short verified role beside the first mention, or omit the name | Add Hector to cast and put a short verified role beside the first mention, or omit the name | Add Gus to cast and put a short verified role beside the first mention, or omit the name | Add Mike to cast and put a short verified role beside the first mention, or omit the name | Add Gale to cast and put a short verified role beside the first mention, or omit the name | Sentence 7: Passages show Walt leaves two bags, Jesse finds cash, and Hank finds Gale's note; but the bags are left by Walt, not directly given to Jesse, so the claim that Walt leaves Jesse the cash is not fully supported. | Add Tyrus to cast and put a short verified role beside the first mention, or omit the name

Walt, a high school chemistry teacher, blackmails Jesse, his former student, into producing meth together.

Walt learns he has inoperable lung cancer.

Hank shoots and kills the wounded Tuco in self-defense.

Jesse reluctantly fires and kills Gale.

An explosion kills Hector and Tyrus, and Gus collapses dead.

Walt shoots Mike, who dies by the river.

**Where you left off**

Walt leaves Jesse two bags of cash, and Hank finds Gale's note in Leaves of Grass.

### Severance S2E7 · failed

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

### Watchmen S1E9 · failed

**Rejected automatically.** Sentence 6: Source says Angela gives the items to Wade, not a detective. | Sentence 7: Detective not supported; passages say Wade, not a detective.

Angela Abar, a detective and Sister Night, mourns a fellow officer who died after the White Night attack on Tulsa officers and families.

**Season 1**

In 1921, a couple try to escape Tulsa with their son during the massacre, and a biplane bombs the building where they shelter, killing them. Will, an old man claiming to be her grandfather, is confirmed by secretly collected DNA to be related to Angela. Laurie Blake, an FBI Anti-Vigilante Task Force member, is sent to investigate Tulsa and brings only one other agent instead of a large team. At the funeral, Laurie kills a Seventh Kavalry bomber who seized a senator, and Angela smothers the blast by dragging the body into a grave. Angela gives a pill bottle and Klan robe to a detective for safekeeping. The pills are identified as Nostalgia, and a detective is captured at a 7K base. Angela's Nostalgia is flushed through tubes, and she begins reliving childhood memories in Vietnam mixed with Will's. At home, Angela bashes her husband's head in with a hammer and extracts a disk.

**Where you left off**

Frozen squid sent over Tulsa brings rain that destroys the centrifuge. Angela eats an unbroken egg and steps onto her pool water.

### The Bear S1E8 (repeat) · failed

**Rejected automatically.** Sentence 7: Passage says Sydney serves it, not her dish; no evidence of Carmy's judgment. | Add Carmy to cast and put a short verified role beside the first mention, or omit the name

Carmy dreams of releasing a caged bear, then goes to work at the Beef.

**Season 1**

Carmy struggles to run the shop, handling shipments and payments, and raises money by selling denim jackets and arcade quarters. At lunch a crowd gathers around an arcade game, and Richie, shop manager, fires a gun into the air to disperse it. Cicero, a family friend, offers to buy the restaurant back and says a $300,000 loan was never repaid, but Carmy declines and promises to repay it. Carmy introduces a brigade-style kitchen and leans on Sydney, a new chef, to run it. Fak, Richie's friend, reveals that Richie has been selling cocaine behind the restaurant, and Richie agrees to stop. Sydney serves her dish to a customer anyway, against Carmy's judgment. Sydney accidentally leaves pre-orders on, leaving hundreds of orders due in under ten minutes. Sydney quits with one minute before opening, cursing Carmy, and Carmy destroys the receipt machine and storms out.

**Where you left off**

The crew finds cash hidden in tomato cans, and Carmy announces The Bear as the successor. In the final scene the crew dines together at the restaurant.

## Development attempts

These rows cover the remaining attempts, including the interrupted reservation. Each request allowed at most two revisions. The earlier passing drafts use superseded prompts and are excluded from the current cache.

| Recap | Notes | Draft | Check | Revision | Recheck |
| --- | --- | --- | --- | --- | --- |
| The Bear S1E8 #1 failed | 24 / 86593 / 18652 | — | — | — | — |
| The Bear S1E8 #2 failed | 24 / 81364 / 19386 | — | — | — | — |
| The Bear S1E8 #3 failed | 26 / 97588 / 23784 | — | — | — | — |
| The Bear S1E8 #4 failed | 22 / 88408 / 14003 | 1 / 4729 / 825 | — | 2 / 10472 / 1636 | 22 / 24404 / 1140 |
| The Bear S1E8 #5 failed | — | 1 / 4669 / 683 | — | 2 / 10099 / 1342 | 24 / 26533 / 1339 |
| Breaking Bad S4E10 #1 failed | 74 / 305708 / 48658 | — | — | — | — |
| Breaking Bad S5E8 (30s) #1 failed | 52 / 253832 / 34664 | 1 / 30030 / 412 | 7 / 8812 / 510 | 2 / 61119 / 871 | 14 / 19240 / 923 |
| Severance S2E7 #1 failed | 42 / 249993 / 26456 | 1 / 9273 / 1034 | 18 / 22582 / 1172 | 2 / 21032 / 1744 | 29 / 36565 / 1876 |
| Baby Reindeer S1E7 #1 failed | 14 / 29272 / 7049 | 1 / 4735 / 832 | 14 / 14369 / 777 | 2 / 11417 / 1591 | 25 / 26348 / 1417 |
| Watchmen S1E9 #1 failed | 20 / 113068 / 13359 | 1 / 6221 / 942 | — | 2 / 12466 / 1814 | — |
| The Bear S1E8 (repeat) #1 failed | — | 1 / 4669 / 865 | 15 / 15932 / 791 | 2 / 11311 / 1712 | 15 / 15931 / 768 |
| The Bear S1E8 #6 failed | 16 / 65087 / 8481 | 1 / 4917 / 595 | — | 2 / 9856 / 1350 | — |
| Breaking Bad S4E10 #2 failed | 86 / 361358 / 47250 | 1 / 21916 / 738 | 14 / 16813 / 1006 | 2 / 44817 / 1427 | 13 / 15100 / 867 |
| Breaking Bad S5E8 (30s) #2 failed | 22 / 108037 / 12100 | 1 / 27437 / 443 | 7 / 9177 / 521 | 2 / 56074 / 959 | 14 / 19979 / 1023 |
| Severance S2E7 #2 failed | 32 / 192280 / 17009 | 1 / 9187 / 860 | 16 / 19355 / 1129 | 2 / 20388 / 1312 | 24 / 28631 / 1572 |
| Baby Reindeer S1E7 #2 passed | 14 / 30156 / 6059 | 1 / 4552 / 667 | 13 / 13701 / 788 | 1 / 5295 / 677 | 13 / 13724 / 777 |
| Watchmen S1E9 #2 failed | 18 / 100988 / 9931 | 1 / 5721 / 759 | — | 2 / 12422 / 1373 | 26 / 29463 / 1657 |
| The Bear S1E8 (repeat) #2 failed | — | 1 / 4917 / 631 | — | 2 / 9856 / 1441 | — |
| The Bear S1E8 #8 failed | — | 1 / 4909 / 808 | 8 / 10746 / 654 | — | — |
| The Bear S1E8 #9 failed | — | 1 / 4909 / 896 | 13 / 17673 / 1215 | 2 / 11793 / 2592 | 24 / 32913 / 2221 |
| Breaking Bad S4E10 #4 failed | — | 1 / 21569 / 824 | — | 2 / 44391 / 1871 | 15 / 21830 / 1305 |
| Breaking Bad S5E8 (30s) #4 failed | — | 1 / 26768 / 620 | 8 / 12201 / 791 | 2 / 55026 / 2747 | 16 / 24095 / 1569 |
| Severance S2E7 #4 failed | — | 1 / 9594 / 930 | — | 2 / 19276 / 1648 | 13 / 17721 / 1309 |
| Baby Reindeer S1E7 #4 failed | — | 1 / 4693 / 779 | 12 / 15279 / 1041 | 2 / 11256 / 2704 | 26 / 32782 / 2182 |
| Watchmen S1E9 #4 failed | — | 1 / 5788 / 955 | 13 / 18067 / 1325 | 2 / 14181 / 1896 | 23 / 32752 / 2276 |
| The Bear S1E8 (repeat) #4 failed | — | 1 / 4909 / 838 | 13 / 17570 / 1227 | 2 / 11872 / 1622 | 24 / 32729 / 2573 |

## Scope

Only episode evidence through the selected stop was eligible for model calls. Local checks ran before a draft could reach the reviewer. Each revision had to clear the same checks. An automated pass is not an independent guarantee of accuracy.
