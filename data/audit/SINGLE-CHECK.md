# LastTime single-check benchmark

**6 of 7 passed the complete follow-up.** It cost $0.381322, or $0.054475 per attempt and $0.063554 per eligible recap, including the failed attempt. Every follow-up request cost less than $0.12. Nothing was sent to production.

Here, pass means the local publishing path returned a recap. Failure means the site would show “A full recap isn't available for this episode yet”. No hand edits or overrides were made. These pages contain plot spoilers through each stated stop.

## Latest result for each request

The latest results combine four unchanged follow-up requests with three targeted ending retests. The separately measured batches are below. All 84 surviving sentences matched their final positive verdicts and note IDs exactly. Each season is present, closing citations refer only to the stop and no episode tag goes past it. A positive verdict establishes agreement with the checked notes, subject to model error. It cannot guarantee the notes are accurate.

| Request | Result | USD | Notes USD | Time | Checks | Dropped |
|---|---|---:|---:|---:|---:|---:|
| The Bear S1E8 | Pass | $0.050098 | $0.000000 | 17.5s | 2 | 1 |
| Breaking Bad S4E10 | Pass | $0.049104 | $0.001802 | 17.7s | 1 | 0 |
| Breaking Bad S5E8 (30 seconds) | No supported paragraph for season 2 | $0.052250 | $0.005321 | 18.2s | 2 | 1 |
| Severance S2E7 | Pass | $0.062606 | $0.000461 | 23.1s | 2 | 1 |
| Baby Reindeer S1E7 | Pass | $0.049970 | $0.000261 | 18.2s | 2 | 3 |
| Watchmen S1E9 | Pass | $0.054850 | $0.000271 | 18.2s | 2 | 2 |
| The Bear S1E8 (repeat) | Pass | $0.043785 | $0.000000 | 19.4s | 2 | 0 |

6/7 eligible. $0.362663 total, $0.051809 per attempt and $0.060444 per eligible recap, including failures.

Three lines were removed for negative verdicts and five for length. The only unavailable request was Breaking Bad S5E8. The checker treated remission as full remission and removed the only Season 2 sentence. The primary source explicitly calls it remission in S2E9.15. The checker flag still controls publication.

## What changed

Sonnet reviews the whole draft in one call, reading only the referenced checked notes. A targeted edit receives the unsupported sentences. A second whole-draft review follows any repair. Unsupported sentences are removed together with their citations. A draft without a season or ending stays unavailable. Introductions and word counts no longer veto a recap. Role additions happen before review. The episode boundary, future-name and hint filters remain in place.

The first Watchmen attempt exposed a note that converted a possible transfer of powers into a certainty. The extraction and source-check instructions for uncertain endings now distinguish visible events from possible outcomes. If the checked notes omit the primary source's last eligible sentence, a separately cached closing note is requested from up to six filtered lines and checked at the note stage. The recap checker still sees notes only.

## Cost and verification

| Stage | Eligible | Spend | Per attempt | Per eligible result |
|---|---:|---:|---:|---:|
| Saved-draft replay | 12/15 | $0.145737 | $0.009716 | $0.012145 |
| First generation batch | 6/7 | $0.559388 | $0.079913 | $0.093231 |
| Full follow-up | 6/7 | $0.381322 | $0.054475 | $0.063554 |
| Targeted ending retests | 3/3 | $0.167425 | $0.055808 | $0.055808 |
| All generation, including retries and failures | 15/17 | $1.108135 | $0.065184 | $0.073876 |

Total spend across replays and generation was **$1.25387256 of $1.50**. The guard recorded zero outstanding reservations. Individual charges match the ledger. The first Breaking Bad S4E10 attempt exceeded the per-attempt target at $0.148994 including about $0.0791 of note extraction and checking. Prompt caching was enabled on the checked notes. Across all checker calls the API reported 2,921 input tokens read from cache. Changed note selections frequently missed the cache.

Local checks passed. `npm run check` ran lint, typecheck and 73 tests. `npm run test:db` passed the rolled-back Supabase integration test, including reuse of the separately checked closing note. `npm run build` passed.

## Saved-draft replay before generation

The only permitted operation in this phase was one Sonnet check followed by removal. No writer or revision ran. The first two rows below represent the two complete benchmark runs. The third covers the two additional saved drafts from the partial run.

| Archived batch | Eligible / replayed | Sentences dropped |
|---|---:|---:|
| Verification | 6/6 | 8 |
| Pass-rate attempt | 5/7 | 21 |
| Partial follow-up | 1/2 | 5 |

12 of 15 drafts would publish after 34 negative verdicts across 149 reviewed sentences. The old Severance structural failure had no retained safe draft. No replay was possible for an incomplete response or a request stopped before drafting.

### Spot checks against the filtered source passages

- Correct removal. The old Breaking Bad S4E10 line said Jesse revealed Walt's tracker to Gus. S4E9.19 has Walt revealing to Jesse that he put the tracker on Jesse's car.
- Likely mistaken removals. Breaking Bad S2E9.15 says the cancer was in remission and the tumor shrank by 80%. The Bear S1E8.20 says Richie handed Carmy Michael's letter. Both were rejected in at least one replay. A later Bear rejection also disputes Sydney's pre-order mistake, which S1E7.10 states directly.
- Questionable retained lines. One Breaking Bad replay grammatically attributes the confession to Skyler even though S3E1.16 says Walt admitted being a meth cook. A Severance replay calls Irving an O&D employee. S1E1.169 places him at work in MDR and S1E2.21 identifies Burt as the O&D head. The Bear's “turning point” interpretation survived even though S1E6.3–4 only establish that Carmy thought the dish was not ready and Sydney served it anyway.
- Watchmen S1E9.34–36 establishes a possibility, an egg and a cut to black as Angela's foot touches the water. The first generated version overstates the contents of the egg. The follow-up omitted the final scene. The targeted retest describes her foot touching the water without asserting that the powers transferred.
- The latest Severance ending matches S2E7.25. The discarded chair and escape line appears consistent with S2E7.16–19. Baby Reindeer's final free drink matches S1E7.11–12. These were spot checks, not an exhaustive independent source review. Length cuts sometimes remove introductions, and some remaining transitions are abrupt.

[Open the full run archive, including every replay removal, raw checker reason, both complete generation batches and all three ending retests](SINGLE-CHECK-RUNS.md).

## Published texts from the latest attempts

Each bracket lists the episode citations and the checked note numbers used by the sentence. Note numbers are local to that draft. The wording below comes directly from the generation records.

### The Bear S1E8 · $0.050098

**Premise**

Carmy Berzatto goes to work at The Original Beef in Chicago, which his brother Michael owned until his death. [S1E1 · notes 1]

**Season 1**

Carmy struggles to run the shop, especially with shipments and payments, and sells denim jackets and collects arcade quarters to make ends meet. [S1E1 · notes 2] He hires Sydney as a chef without disclosing why he is at the Beef. [S1E1 · notes 3] Nancy finds sanitation issues, including cigarettes left on the stove that Carmy blames on Richie, and gives the shop a C grade with no retest for 30 days. [S1E2 · notes 15] Uncle Cicero demands repayment of a $300,000 loan Michael never repaid, and Carmy declines to sell and promises to repay. [S1E2 · notes 17] Carmy introduces a brigade-style kitchen, and Sydney confronts him about being absent most of the day. [S1E3 · notes 23, 25] Fak reveals that Richie has been selling cocaine behind the restaurant, and Richie agrees to stop. [S1E5 · notes 45] Sydney writes about food in her notebook late that night, after the power returns. [S1E5 · notes 48] A critic praises a risotto that Sydney had given him to avoid waste, and Carmy temporarily acquiesces to her going over his head. [S1E7 · notes 61, 62] Carmy reflects on how Michael barred him from The Beef, and says he fixes the restaurant to repair his relationship with Michael. [S1E8 · notes 72, 73] Richie punches a man who is hospitalized in intensive care, and after Richie is charged with aggravated assault, Carmy bails him out. [S1E8 · notes 76]

**Where you left off**

Carmy's crew cleans up, Marcus returns and Carmy apologizes. [S1E8 · notes 77] Carmy closes The Beef, plans The Bear, and joins the crew to dine, imagining Michael smiling back. [S1E8 · notes 78]

**Removed after the final review**

- Line 10 · Sydney leaves the pre-order option on, leaving hundreds of orders due, and she quits before opening while Carmy storms out in defeat.
  Note 64 says staff learn pre-order was left on, not that Sydney did so in the sense stated; actually it does say Sydney left it on. Orders due fine. Quits before opening supported. (notes 64, 66)

### Breaking Bad S4E10 · $0.049104

**Premise**

Walt White, a dissatisfied chemistry teacher with a pregnant wife and a son with cerebral palsy, blackmails his former student Jesse Pinkman into producing meth with him. [S1E1 · notes 1, 5]

**Season 1**

Walt garrottes Krazy-8 to death with a bike lock after suspecting the captive plans to stab him. [S1E3 · notes 25] Walt, as Heisenberg, stages an explosion with fulminated mercury and extracts $50,000 from Tuco, a drug lord. [S1E6 · notes 55, 58]

**Season 2**

Tuco kidnaps Walt and Jesse, and Hank, a DEA agent, fatally shoots him in self-defense, which lets them escape. [S2E2, S1E1 · notes 78, 84, 9] Walt learns his cancer is in remission. [S2E9 · notes 155] Walt watches Jane choke on vomit and lets her die. [S2E12 · notes 187]

**Season 3**

Gus gives the Cousins his blessing to go after Hank, the man who actually shot Tuco. [S3E6 · notes 261] Hank shoots Marco in the head with Leonel's gun, killing him. [S3E7 · notes 270] Jesse reluctantly shoots Gale dead as Gale begs for his life. [S3E13 · notes 343]

**Season 4**

Gus slices Victor's throat with the box cutter Gale used and tells the others to get back to work. [S4E1 · notes 353] Jesse beats Walt in a brawl and tells him never to return. [S4E9 · notes 437] Gus makes peace with Eladio, drinks the tequila first, and the poisoned toast kills the bosses. [S4E10 · notes 444]

**Where you left off**

Gus collapses but tells the staff the bosses are dead, and Jesse kills Salamanca after Salamanca shoots Mike. [S4E10 · notes 445] Jesse drives Gus and Mike out of the compound. [S4E10 · notes 446]

No sentences dropped.

### Breaking Bad S5E8 (30 seconds) · $0.052250

Unavailable. No supported paragraph for season 2. No recap published.

**Removed after the final review**

- Line 3 · Walt learns his cancer is in remission, and he watches Jane choke on vomit and lets her die.
  Note 155 says 80% tumor reduction, not full remission as the line implies; the line omits that and overstates. (notes 155, 187)

### Severance S2E7 · $0.062606

**Premise**

Mark cries in a parking lot, then composes himself and goes to work at Lumon Industries. [S1E1 · notes 4]

**Season 1**

Mark is promoted to department chief after Petey abruptly leaves Lumon. [S1E1 · notes 5] Helly has a microchip implanted, then tries to quit through a note to her outie, but Graner escorts her out and Mark takes the blame. [S1E2 · notes 14, 18] Petey tells Mark that reintegration bypasses the implant, but Mark refuses it because severance helped him after his wife's death. [S1E3 · notes 25, 26] Petey dies of an unknown ailment, and Cobel, posing as Mrs. Selvig, secretly extracts his severance chip from the corpse at the funeral. [S1E4 · notes 39] Helly survives hanging herself in the elevator, and Cobel blames Mark for the incident. [S1E5 · notes 42, 43] Reghabi tells Mark she helped Petey reintegrate and that she implanted Mark's severance chip. [S1E7 · notes 63] Mark tears up Gemma's photo and Alexa leaves. [S1E7 · notes 69] Natalie confronts Cobel over hiding Helly's suicide attempt. [S1E8 · notes 80] Helly publicly exposes severance as torture before Natalie tackles her. [S1E9 · notes 92]

**Season 2**

Mark returns to the MDR office and finds three new co-workers, and Milchick says he is replacing Cobel as manager. [S2E1 · notes 99, 101] Milchick rehires Irving and Dylan, and Mark confronts Cobel, who drives off without saying whether she knows about Gemma. [S2E2 · notes 117] Irving confronts Helly as a mole and holds her under water, and Milchick orders Irving terminated and deactivated after he is led into the forest. [S2E4 · notes 137] Mark later sees Gemma alive, dressed as Ms. Casey. [S2E5 · notes 148] Mark rejects Reghabi's proposal to flood his chip, but later has the procedure done in his basement and collapses in a seizure. [S2E6 · notes 160] Gemma and Mark marry after meeting as professors, and she later suffers a miscarriage. [S2E7 · notes 161, 162]

**Where you left off**

Mark finally reawakens, still recalling memories of Gemma. [S2E7 · notes 166]

**Removed after the final review**

- Line 17 · Gemma knocks Mauer out with a chair, steals his key card, escapes to the exports hall, and is returned to the testing floor where she breaks down in tears.
  Note 165 says she knocks him out after Mauer says Mark remarried; the line also changes who is knocked out. (notes 165)

### Baby Reindeer S1E7 · $0.049970

**Premise**

Donny Dunn, a struggling comedian working as a barman at a London pub, gives a free cup of tea to Martha, a stalker, after she says she cannot afford anything. [S1E1 · notes 1, 8]

**Season 1**

Martha frequents the pub daily, Donny humours her claims and flirtations, and then she bombards him with explicit emails, which leads him to tell her he sees her only as a friend. [S1E1 · notes 2, 3] Donny confesses his real identity to Teri, who angrily tells him to leave, while Martha befriends his landlady Liz under a false identity. [S1E3 · notes 19, 20] Martha heckles Donny at the semi-finals, and after he and Teri resume their relationship she interrupts their date with insults and tears out a clump of Teri's hair. [S1E3 · notes 24, 26] Five years earlier at the Edinburgh Fringe, Donny met television writer Darrien, who helped improve his routine. [S1E4 · notes 30] Darrien then groomed Donny with weekend drug use and repeated assaults, including raping him while he was unconscious. [S1E4 · notes 34] Martha is banned from the pub, and Liz asks Donny to move out after Martha throws coke in Keeley's face. [S1E5 · notes 39] Police take the case seriously once they find Martha's convictions, and she ceases contact, though Donny obsesses over her. [S1E5 · notes 43, 44] Donny tries to entrap Martha, learns she recorded their interactions, is cautioned by police, and is dumped by Teri. [S1E6 · notes 49, 50, 51] After Martha smashes a glass into his head and he punches her, Donny breaks down on stage at the finals and leaves the theatre. [S1E6 · notes 53, 55] His confession video goes viral, but Martha leaves hundreds of angry voicemails and threatens to expose his sexuality, so Donny travels to Fife and tells his parents everything. [S1E7 · notes 59, 60, 61] Donny finally reports Martha after a threatening voicemail, and she pleads guilty in court and is sentenced to nine months in prison and five years' probation. [S1E7 · notes 63, 64]

**Where you left off**

Donny quits comedy and moves back into Liz's house at Keeley's urging. [S1E7 · notes 65] The barman gives Donny a drink for free after Donny breaks down in tears at the pub, having forgotten his wallet. [S1E7 · notes 66]

**Removed after the final review**

- Line 3 · Donny learns through Facebook that Martha was previously imprisoned for stalking, yet he finds himself strangely flattered.
  Length trim (notes 6)
- Line 4 · Martha's stalking intensifies as she comments on all his photos, harasses his ex-girlfriend Keeley, and follows Donny home from work.
  Length trim (notes 10, 11)
- Line 5 · Donny secretly dates the therapist Teri under the name Tony, then abandons her on the Underground when she asks him to kiss her in public.
  Length trim (notes 9, 14)

### Watchmen S1E9 · $0.054850

**Premise**

In 2019 Tulsa, police wear masks to avoid recognition by the Seventh Kavalry, and after a policeman is shot, Chief Judd Crawford, a Tulsa police chief, puts the full force on the investigation. [S1E1 · notes 4, 10]

**Season 1**

In 1921, O.B. and Ruth Williams put their son Will on a car leaving Tulsa during the massacre, and a biplane then drops dynamite on their shelter, killing them. [S1E1 · notes 1, 2] Summoned alone to a tree, Angela finds the old man in the wheelchair and Judd's lynched body. [S1E1 · notes 6] The old man calls himself Will and claims to be her grandfather, which Angela's secret DNA test confirms, and he says Judd has skeletons in his closet, so she finds a Klan outfit and sheriff's badge in a hidden room. [S1E2 · notes 15, 16] When a Kavalry member in a bomb vest seizes Senator Keene at the funeral, Laurie Blake shoots him dead and Angela smothers the blast in Judd's grave. [S1E3 · notes 24] Laurie bugs Wade's desk, and Cynthia, a biomedical researcher, identifies the pills as Nostalgia, an illegal memory drug. [S1E5 · notes 43, 49] Other white officers abduct Will, hood him, and lynch him, stopping short of death and warning him away from white folks' business. [S1E6 · notes 52] Lady Trieu reveals that Doctor Manhattan is in Tulsa disguised as human and that the Kavalry plan to capture him. [S1E7 · notes 62, 63] Angela calls Cal Jon, bashes his head in and extracts a disk. [S1E7 · notes 64] Manhattan teleports the children to Will, and Angela realizes she prompted Will to kill Judd, but a Kavalry tachyon cannon captures Manhattan. [S1E8 · notes 75, 76] Trieu visits Veidt at Karnak in 2008 and asks him to fund a quantum centrifuge to extract Doctor Manhattan's powers, but Veidt refuses to help or acknowledge her as his daughter. [S1E9 · notes 80, 81] Trieu later revives Veidt an hour before the Millennium Clock activates, and he is appalled she cloned her mother Bian. [S1E9 · notes 83]

**Where you left off**

Angela's foot touches the water as she prepares to walk across her pool after eating an unbroken egg she found. [S1E9 · notes 84]

**Removed after the final review**

- Line 3 · Will finds the car's occupants shot dead and carries an infant girl away from the city.
  Length trim (notes 3)
- Line 4 · In the present, Angela Abar, as Sister Night, brings a suspected Kavalry member to Wade Tillman, who helps locate a farm base, but the police assault leaves no leads.
  Length trim (notes 5)

### The Bear S1E8 (repeat) · $0.043785

**Premise**

Carmy Berzatto goes to work at The Original Beef, the Chicago shop his brother Michael owned until his death. [S1E1 · notes 1]

**Season 1**

Carmy struggles with shipments and payments, sells belongings to get by, and hires chef Sydney Adamu without telling her why he is at the Beef. [S1E1 · notes 2, 3] Nancy the health inspector gives the shop a C grade after finding sanitation problems, and Richie tells Sydney that Michael shot himself four months earlier. [S1E2 · notes 15, 16] Uncle Cicero demands repayment of a $300,000 loan Michael never repaid, and Carmy declines his offer to buy the restaurant back and promises to repay him. [S1E2 · notes 17] Carmy introduces a brigade-style kitchen and relies on Sydney to run it, but she confronts him for being absent most of the day, and he agrees they must collaborate. [S1E3 · notes 23, 25] After Fak says a damaged condenser costs over $5,000, Carmy asks Richie to sell cocaine one final time. [S1E5 · notes 47] Sydney serves a cola-braised short ribs dish to a customer even though Carmy judged it not ready. [S1E6 · notes 50, 51] A critic praises Sydney's risotto, and she then leaves the pre-order option on, which leaves hundreds of orders due in under ten minutes. [S1E7 · notes 61, 64] Carmy tastes Marcus's donut off the floor, destroys the receipt machine and storms out in defeat. [S1E7 · notes 66] Richie punches a man who loses consciousness and is hospitalized in intensive care, and Carmy bails Richie out after he is arrested. [S1E8 · notes 76] After inheriting The Beef, Carmy fixes the restaurant to repair his relationship with Michael. [S1E8 · notes 73]

**Where you left off**

Carmy's crew cleans up, Marcus returns and Carmy apologizes, and Sweeps and Tina put out a stove fire. [S1E8 · notes 77] Carmy closes The Beef, plans The Bear, and joins the crew to dine, imagining Michael smiling back. [S1E8 · notes 78]

No sentences dropped.
