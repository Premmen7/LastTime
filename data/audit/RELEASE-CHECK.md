# LastTime release check

**Release blocked.** All 14 attempts passed the automated check. Source review found contradictions in four Detailed recaps, leaving at most three eligible. The release requires at least five in each length. There were no manual corrections or replacement attempts.

Full text below contains spoilers through the named episodes. The Baby Reindeer section describes sexual assault. Brackets show derived episode citations and local note IDs. The sentences and checker reasons are reproduced from the local benchmark files, including mistakes.

## Results

| Stop | Detailed review | Cost | Dropped | 30-second review | Cost | Dropped |
|---|---|---:|---:|---|---:|---:|
| The Bear S1E8 | Pass | $0.043507 | 0 | Pass | $0.022815 | 0 |
| Breaking Bad S4E10 | Fail: timing, event order and disclosure | $0.101099 | 1 | Pass | $0.021720 | 0 |
| Breaking Bad S5E8 | Fail: timing and disclosure | $0.086621 | 2 | Pass | $0.026435 | 0 |
| Severance S2E7 | Pass | $0.080163 | 2 | Pass | $0.020563 | 0 |
| Baby Reindeer S1E7 | Fail: cause and event order | $0.046250 | 3 | Pass | $0.021995 | 0 |
| Watchmen S1E9 | Fail: reversed roles | $0.075659 | 3 | Pass | $0.017871 | 0 |
| The Bear S1E8 (repeat) | Pass | $0.036304 | 0 | Pass | $0.024244 | 1 |

Pass in the table means the final automated verdicts were positive and I found no definite contradiction in the source checks performed. I checked each retained line against its recorded final verdict, note IDs and episode boundaries. The additional comparison of claims with the original passages was a spot check. A passing result is not a guarantee of factual accuracy.

Detailed cost $0.46960270 and 30-second cost $0.15564160. The total was **$0.62524430 of $1.50**. The local guard had no unsettled holds. The Detailed runs removed eight unsupported lines and three for length. The 30-second runs removed one for length. All 212 retained sentences had a positive final verdict. All episode tags matched the underlying note references through the requested stop.

The Bear was freshly written and reviewed twice at each length. All runs used cached episode notes. On the repeat, Detailed cost $0.03630390 and 30-second cost $0.02424350. No finished recap was read from the site's production cache. No benchmark output was published.

## Why the release failed

The Sonnet checker accepted these claims because the same errors were already in the checked notes. Passage IDs below refer to the eligible plot text for that show. Line numbers refer to the final review before removals.

| Detailed request | Line and note | What the recap says | Source evidence |
|---|---|---|---|
| Breaking Bad S4E10 and S5E8 | Lines 12 and 7, note 182 | Walt delivers late and misses Holly's birth. | S2E12.1 says he barely makes the delivery in time. He misses the birth. |
| Breaking Bad S4E10 | Line 19, note 283 | Leonel dies after Mike discards the syringe. | S3E8.27–28 and S3E8.84–86 put the death first and disposal second. |
| Breaking Bad S4E10 and S5E8 | Lines 27 and 15, note 415 | Jesse tells Narcotics Anonymous he killed Gale. | S4E7.14–15 and S4E7.61–70 show him talking indirectly through a story about a dog. He explicitly admits using the group to sell meth. |
| Baby Reindeer S1E7 | Line 15, notes 29 and 30 | A flashback prompts Donny to report Martha. | S1E4.1–2 put the report first. The question about why he waited triggers the flashback. |
| Watchmen S1E9 | Line 16, note 64 | Angela finds Cal looking for a hammer. | S1E7.10 says Cal finds Angela looking for it. |

Other quality concerns include the repeated Hank discovery in Breaking Bad S5E8 short, the repeated opening in Watchmen Detailed and a 133-word 30-second recap. These are separate from the factual failures.

## Local verification

Lint, typecheck and all 75 tests passed with npm run check. The production build passed. The benchmark uses one persistent local ledger, with this run limited to the two requested lengths. Future default runs cover Standard, Detailed and 30-second at all seven stops.

The release condition failed. No migration, production monthly totals query, commit or push followed the benchmark.

## Detailed

The table records the automated verdict before the additional source review. The release decision above takes precedence.

| Request | Result | USD | Notes USD | Time | Checks | Dropped |
|---|---|---:|---:|---:|---:|---:|
| The Bear S1E8 | Pass | $0.043507 | $0.000000 | 16.1s | 1 | 0 |
| Breaking Bad S4E10 | Pass | $0.101099 | $0.000000 | 26.8s | 2 | 1 |
| Breaking Bad S5E8 | Pass | $0.086621 | $0.000000 | 27.3s | 2 | 2 |
| Severance S2E7 | Pass | $0.080163 | $0.000000 | 23.8s | 2 | 2 |
| Baby Reindeer S1E7 | Pass | $0.046250 | $0.000000 | 15.1s | 1 | 3 |
| Watchmen S1E9 | Pass | $0.075659 | $0.000000 | 25.8s | 2 | 3 |
| The Bear S1E8 (repeat) | Pass | $0.036304 | $0.000000 | 17.1s | 1 | 0 |

7/7 eligible. $0.469603 total, $0.067086 per attempt and $0.067086 per eligible recap, including failures.

### The Bear S1E8 · $0.043507

**Premise**

Carmy Berzatto goes to work at The Original Beef, the Chicago shop his brother Michael owned until his death. [S1E1 · notes 1]

**Season 1**

Carmy struggles to run the shop, especially with shipments and payments, so he sells denim jackets and collects arcade quarters to make ends meet. [S1E1 · notes 2] Carmy works with manager Richie Jerimovich, baker Marcus Brooks, cooks Tina Marrero and Ebraheim, and handyman Neil Fak, and he hires chef Sydney Adamu without disclosing why he is at the Beef. [S1E1 · notes 3] Carmy tries to modernize the shop, but staff resist, and Richie fires a gun into the air to control an arcade crowd before telling Carmy to follow the system. [S1E1 · notes 4] Nancy, a health inspector whose brother Ron had passed the shop before his death, finds sanitation issues and gives the shop a C grade with no retest for 30 days. [S1E2 · notes 14, 15] Sydney drives Richie to the hardware store for caulk, and they bond after Richie reveals Michael shot himself four months earlier. [S1E2 · notes 16] Uncle Cicero demands repayment of a $300,000 loan Michael never repaid and offers to buy the restaurant back, but Carmy declines and promises to repay it. [S1E2 · notes 17] Carmy introduces a brigade-style kitchen and relies on Sydney to manage it, and after Sydney confronts him about being absent most of the day, he agrees they must collaborate and listen to each other. [S1E3 · notes 23, 25] Carmy and Richie cater Cicero's children's birthday party, where homemade Ecto-Cooler is accidentally spiked with Richie's Xanax and the children fall asleep in the yard. [S1E4 · notes 32] Carmy and Sydney agree to create a new dinner menu to raise profits after Sydney admits the low price barely covers labor. [S1E5 · notes 42, 43] Fak reveals during a fight with Richie that Richie has been selling cocaine behind the restaurant, and Richie agrees to stop. [S1E5 · notes 45] Marcus overloads the mixer and blows a fuse, and with the power out, Fak says a damaged condenser costs over $5,000, so Carmy asks Richie to sell cocaine one final time. [S1E5 · notes 46, 47] Sydney develops a cola-braised short ribs dish that Carmy calls not ready, yet she serves it to a customer anyway. [S1E6 · notes 50, 51] Natalie comes to deal with unpaid taxes, and she and Carmy fight about grief but agree they want consistency from the restaurant. [S1E6 · notes 52] Stray gunfire shoots out the windows, Richie asks local gangsters to find the shooter, and Sydney breaks up their scuffle by offering leftovers. [S1E6 · notes 53, 54] Ebraheim reads aloud a highly favorable critic review that praises a risotto Sydney had given the critic to avoid waste, unaware who he was. [S1E7 · notes 60, 61] The staff learn that Sydney left the pre-order option on, leaving hundreds of orders due in under 10 minutes. [S1E7 · notes 64] Carmy screams at staff to cook everything, and Marcus is thrown out after Carmy angrily throws his donut on the floor. [S1E7 · notes 65] Sydney quits with one minute left before opening, and Carmy destroys the receipt machine and storms out in defeat. [S1E7 · notes 66] At an Al-Anon meeting, Carmy describes his past with Michael, saying their relationship dwindled until Michael barred him from working at The Beef. [S1E8 · notes 71, 72] After inheriting The Beef, Carmy fixes the restaurant to repair his relationship with Michael. [S1E8 · notes 73] Carmy announces the restaurant will close for a bachelor party, but Richie punches a man outside who is hospitalized in intensive care, and Carmy bails Richie out after he is charged with aggravated assault. [S1E8 · notes 75, 76]

**Where you left off**

Marcus returns and Carmy apologizes, and Carmy zones out after a stove fire that Sweeps and Tina put out. [S1E8 · notes 77] Carmy closes The Beef, plans The Bear, and joins the crew to dine while imagining Michael smiling back. [S1E8 · notes 78]

No sentences dropped.

### Breaking Bad S4E10 · $0.101099

**Premise**

Walt White, a dissatisfied chemistry teacher with a pregnant wife and a son with cerebral palsy, blackmails his former student Jesse Pinkman into producing meth with him. [S1E1 · notes 1, 5]

**Season 1**

Walt proposes dissolving Emilio's corpse in hydrofluoric acid, and he and Jesse realize Krazy-8 must also die and toss a coin. [S1E2 · notes 16] Walt garrottes Krazy-8 with a bike lock after Krazy-8 stabs at him, taking a stab to the leg. [S1E3 · notes 25] Walt declines Elliott's job offer, upset that Skyler told Elliott about his cancer, and falsely tells Gretchen his insurance will cover treatment before asking Jesse to cook. [S1E5 · notes 39, 45] Jesse learns Walt is cooking to provide for his family before dying, and they agree that Walt cooks while Jesse sells. [S1E6 · notes 49, 52] Walt, as Heisenberg, stages an explosion with fulminated mercury and extracts $50,000 from Tuco, a drug lord. [S1E6 · notes 55, 58]

**Season 2**

Tuco kidnaps Walt and Jesse and holds them at a desert hideout where he cares for his paralyzed uncle Hector. [S2E2 · notes 78] Hank, a DEA agent, tracks Jesse's car with LoJack and fatally shoots Tuco in self-defense, and Walt and Jesse escape. [S2E2, S1E1 · notes 81, 84, 9] Walt privately admits that he remembers everything and wanted to get away. [S2E3 · notes 94] Jesse bonds with his landlady Jane over art. [S2E7 · notes 133] Walt learns his cancer is in remission and punches a towel dispenser in rage. [S2E9 · notes 155] Walt delivers meth to Gus late and misses Holly's birth. [S2E12 · notes 182] Walt watches Jane choke on vomit and lets her die. [S2E12 · notes 187] Jesse wakes to find Jane dead and tries CPR, but she had been dead for hours. [S2E13 · notes 192]

**Season 3**

The Salamanca twins cross into the US hunting Heisenberg and kill the passengers and driver of a truck. [S3E1 · notes 208] Hank traces the RV to Combo and spots the photo of Combo and Jesse. [S3E5 · notes 249] Hank shoots Marco in the head, killing him. [S3E7 · notes 270] Leonel dies of cardiac arrest after Mike disposes of a syringe, and Bolsa is shot dead while Gus listens. [S3E8 · notes 283] Walt and Jesse produce 200 pounds of meth weekly, and Jesse resents that Walt will not let him skim the extra. [S3E9 · notes 288] Walt kills a dealer and tells the horrified Jesse to run. [S3E12 · notes 330] Jesse arrives at Gale's apartment with a gun and, tearful and shaking, reluctantly pulls the trigger, killing Gale. [S3E13 · notes 343]

**Season 4**

Gus slices Victor's throat with a box cutter and tells the others to get back to work. [S4E1 · notes 353] Walt illegally buys a revolver to kill Gus, fearing Gus will kill him first. [S4E2 · notes 359] Walt, offended by Bogdan questioning his manhood, sides with buying the car wash. [S4E3 · notes 368] Hank secures Gus's fingerprints from a cup. [S4E7 · notes 412] Jesse reveals at Narcotics Anonymous that he killed Gale. [S4E7 · notes 415] Walt confronts Jesse, who throws the tracker at Walt's head, and they brawl until Jesse wins and tells Walt to leave. [S4E9 · notes 437] Skyler persuades Saul to send $620,000 to Ted as a fake inheritance. [S4E10 · notes 443] Gus drinks the tequila first, then vomits in the bathroom before the poisoned toast takes effect and the bosses die. [S4E10 · notes 444]

**Where you left off**

Gus collapses but tells the staff the bosses are dead, Salamanca shoots Mike, and Jesse kills Salamanca. [S4E10 · notes 445] Jesse drives Gus and Mike out of the compound. [S4E10 · notes 446]

**Removed after the final review**

- Line 16 · Skyler tells her attorney that Walt is a meth manufacturer but tearfully declines to divorce or report him.
  Note says attorney advised divorce and reporting; Skyler declined, but not specifically divorce or report him as stated? Ambiguous; declines both is overreach. (notes 225)

### Breaking Bad S5E8 · $0.086621

**Premise**

Walt White, a chemistry teacher with a pregnant wife and a son with cerebral palsy, works a second job at a car wash and feels dissatisfied. [S1E1 · notes 1]

**Season 1**

Walt cannot suffocate Krazy-8 and instead gives him supplies, but when he suspects Krazy-8 plans to use a missing shard, he garrottes him to death with the bike lock. [S1E2, S1E3 · notes 18, 25] After Walt realizes Skyler told Elliott about his cancer, he declines Elliott's job offer, falsely claims his insurance will cover treatment, and asks Jesse to cook. [S1E5 · notes 39, 45] Walt, as Heisenberg, stages an explosion with fulminated mercury to extract $50,000 from Tuco, and he and Jesse then deliver 4.6 pounds of blue meth to Tuco. [S1E6, S1E7 · notes 55, 65]

**Season 2**

Tuco kidnaps Walt and Jesse and holds them at a desert hideout, where Hank, a DEA agent, fatally shoots Tuco in self-defense and Walt and Jesse escape. [S2E2, S1E1 · notes 78, 84, 9] Walt learns his cancer is in remission and punches a towel dispenser in rage. [S2E9 · notes 155] Walt delivers meth to Gus late and misses Holly's birth. [S2E12 · notes 182] Walt watches Jane choke on vomit and lets her die, and Jesse wakes to find her dead. [S2E12, S2E13 · notes 187, 192]

**Season 3**

Hank shoots Marco in the head with Leonel's gun, killing him, and the falling axe lands beside the unconscious, bleeding Hank. [S3E7 · notes 270] Skyler invents a story of Walt as a compulsive gambler so Marie will take his money for Hank's therapy. [S3E9 · notes 293] Jesse reluctantly shoots Gale, who begs for his life. [S3E13 · notes 343]

**Season 4**

Walt buys a revolver to kill Gus, fearing Gus will kill him first. [S4E2 · notes 359] Jesse reveals at Narcotics Anonymous that he killed Gale. [S4E7 · notes 415] Jesse cooks a 96 percent batch for the cartel in Mexico, and after the cartel leaders are killed, he drives Gus and wounded Mike to an emergency room. [S4E10, S4E11 · notes 439, 452] Gus senses danger and walks away from the car, so Walt's assassination plot fails. [S4E12 · notes 468] Walt is revealed to have poisoned Brock with the lily of the valley plant. [S4E13 · notes 478]

**Season 5**

During the tanker heist, Todd shoots the boy who waved at the crew, to Jesse's horror. [S5E5 · notes 532] Declan at first refuses Walt's proposal to distribute his blue meth for a share, then accepts after recognizing Walt as Heisenberg. [S5E7 · notes 547, 548] Walt shoots Mike, then realizes it was unnecessary and apologizes, and Mike dies. [S5E7 · notes 553, 554] Walt orders the ten men killed simultaneously, and the killings happen in under two minutes across three prisons. [S5E8 · notes 564] Walt leaves Jesse two bags of cash, and Jesse is relieved and disposes of his gun. [S5E8 · notes 565]

**Where you left off**

At the pool lunch, Hank finds Gale's inscription in Walt's Leaves of Grass and matches the handwriting and the initials. [S5E8 · notes 566] Hank realizes Walter is Heisenberg. [S5E8 · notes 567]

**Removed after the final review**

- Line 9 · The Salamanca twins cross into the US hunting Heisenberg, and Gus gives the Cousins his blessing to go after Hank instead of Walt.
  Note 208 does not say the twins are the Cousins or that Gus is involved. (notes 208, 261)
- Line 13 · Gus slices Victor's throat with the box cutter Gale used, then tells Walt and Jesse to get back to work.
  Note 353 says 'them', not specifically Walt and Jesse. (notes 353)

### Severance S2E7 · $0.080163

**Premise**

Mark cries in a parking lot, then composes himself and goes to work at Lumon Industries. [S1E1 · notes 4]

**Season 1**

Mark is promoted to department chief after Petey abruptly leaves Lumon, and Cobel and Milchick tell him so. [S1E1 · notes 5] Helly has a Lumon chip implanted in her brain and wakes in a stairwell, where Milchick calls this ordinary orientation and sends her back into the office. [S1E2 · notes 14, 15] Mark, Irving and Dylan take Helly to the Perpetuity Wing, where she breaks a window with a fire extinguisher to send a note and alerts security. [S1E3 · notes 28] Milchick makes Helly read her apology statement over and over until she finally passes after 1,072 attempts. [S1E4 · notes 35] Mark learns Petey died of an unknown ailment, and at the funeral Cobel, posing as Mrs. Selvig, secretly extracts Petey's severance chip from the corpse. [S1E4 · notes 39] Mark finds Helly hanging in the elevator and holds her up until Graner cuts the cord, and Helly survives, though Cobel blames Mark for the incident. [S1E5 · notes 42, 43] Burt takes Irving to O&D, where they find the mirrored painting. [S1E5 · notes 46] Graner tells Cobel that Reghabi is responsible for Petey's reintegration, and Cobel wears Petey's chip as a necklace. [S1E6 · notes 52] Reghabi takes Mark to her hideout and says she helped Petey reintegrate and implanted Mark's severance chip. [S1E7 · notes 63] Mark tears up Gemma's photo and reassembles it, revealing Gemma to be Ms. Casey. [S1E7 · notes 69] Natalie confronts Cobel over hiding Helly's suicide attempt, and Cobel is fired and escorted out by Milchick. [S1E8 · notes 80] Helly publicly exposes severance as torture before Natalie tackles her. [S1E9 · notes 92]

**Season 2**

Mark finds three new co-workers named Mark W., Dario R. and Gwendolyn Y., and Milchick introduces Miss Huang as the new deputy manager. [S2E1 · notes 99, 101] Milchick fires Dylan and Irving at their outies' homes, but later rehires them, and Helena sends herself back to the severed floor. [S2E2 · notes 111, 117] Mark prints missing-persons posters of Ms. Casey, and he and Helly crawl through a narrow corridor into a goat pasture where they meet Lorne. [S2E3 · notes 124, 125] In a cave the team finds a fourth appendix revealing that Kier had a twin, Dieter, and Dylan deduces the doppelgängers are their innies' twins. [S2E4 · notes 134, 135] Irving confronts Helly as a mole and holds her under water, after which Milchick orders Irving terminated and deactivated. [S2E4 · notes 137] Helly confronts Mark after Dylan tells her Ms. Casey is Mark's wife, and Mark sees Gemma alive dressed as Ms. Casey. [S2E5 · notes 146, 148] Mark confesses that he slept with Helena believing it was Helly, and Helly initiates sex with him. [S2E6 · notes 158] Mark rejects Reghabi's plan to flood the chip, then has the procedure done in his basement and collapses in a seizure. [S2E6 · notes 160] Gemma starts receiving ideographic cards, including Chikhai Bardo, which spark a fight with Mark. [S2E7 · notes 163]

**Where you left off**

Mauer tells Gemma that Mark has remarried, and Gemma knocks him out with a chair, steals his key card, escapes to the exports hall, and is returned to the testing floor in tears. [S2E7 · notes 165] Mark finally reawakens, still recalling memories of Gemma. [S2E7 · notes 166]

**Removed after the final review**

- Line 4 · Helly tries to quit with a note to her outie but the elevator code detectors stop her, so Mark takes the blame and is sent to the break room.
  Note says Graner escorted her out; 'so' causal link between detectors stopping her and Mark's blame unsupported. (notes 18)
- Line 5 · Petey tells Mark that benefactors helped him bypass the implant through reintegration and urges Mark to do the same, but Mark refuses because severance helped him after his wife's death.
  Note says Petey urges reintegration, but 'do the same' fine; Petey explains, supported? Actually 'Petey tells' matches. (notes 25, 26)

### Baby Reindeer S1E7 · $0.046250

**Premise**

Donny Dunn, a struggling comedian working as a barman at a London pub, meets Martha, a stalker, when he gives her a free cup of tea after she says she cannot afford anything. [S1E1 · notes 1, 8]

**Season 1**

Martha brightens up and frequents the pub daily, and Donny humours her claims of being an important lawyer and indulges her flirtations because he feels flattered. [S1E1 · notes 2] Donny secretly dates Teri, a transgender American therapist, while hiding his feelings and telling her he is a builder named Tony. [S1E2 · notes 9] Martha comments on every photo on Donny's Facebook profile and sends jealous harassing messages to his ex-girlfriend Keeley, whose mother Liz is Donny's landlady. [S1E2 · notes 10] Teri urges Donny to go to the police, but he refuses, believing Martha is harmless. [S1E2 · notes 12] Donny tries to get his co-workers to ban Martha from the pub, but one of them jokingly sends her a reply from Donny's account requesting anal sex, leading her to believe he returns her feelings. [S1E2 · notes 13] Donny confesses his actions and real identity to Teri, who angrily tells him to leave. [S1E3 · notes 19] Martha befriends Liz under a false identity and leaves a scantily-clad photo of herself in Donny's bedroom. [S1E3 · notes 20] Donny becomes sympathetic when Martha lapses into a fugue state, and he takes her home but tells her to leave him alone, framing it as a breakup for closure. [S1E3 · notes 22] Teri attends the semi-finals hoping to give Donny a second chance, but Martha heckles him from the audience and escalates into violent rage after he mocks her from the stage. [S1E3 · notes 24] Donny and Teri agree to resume their relationship, but Martha interrupts their date with xenophobic and transphobic insults at Teri and tears out a clump of her hair. [S1E3 · notes 26] Donny reports Martha to police six months after the stalking began, prompted by a flashback to Edinburgh Fringe five years earlier, where he met television writer Darrien, who helped improve his routine. [S1E4 · notes 29, 30] Darrien invited Donny to co-write a television pilot, but at Darrien's flat they took MDMA and GHB, and Darrien digitally raped Donny while patting his back. [S1E4 · notes 32, 33] Darrien told Donny a network wanted the pilot, and Donny spent weekends at the flat taking hard drugs and being groomed and repeatedly assaulted, until Darrien anally raped him while he was unconscious during a bad LSD trip. [S1E4 · notes 34] Martha is banned from the pub after causing a scene, and Liz asks Donny to move out after Martha assaults Keeley by throwing coke in her face in the street. [S1E5 · notes 39] Donny spends increasing time with Teri and comes out to her as bisexual, but their relationship suffers from her trauma and his inability to maintain an erection. [S1E5 · notes 41, 42] Teri convinces Donny to report Martha again, and the police take the case seriously after finding prior convictions, so Martha complies and ceases contact, while Donny obsesses over her photo in a way that helps him have sex with Teri. [S1E5 · notes 43, 44] Donny learns Martha has harassed his parents and accused his father of being a paedophile, and after police are unhelpful he tries to entrap Martha into violating no-contact. [S1E6 · notes 48, 49] Donny learns Martha recorded their interactions and police caution him, and as a result Teri dumps him. [S1E6 · notes 50, 51] Martha returns to the pub and mocks Donny, and when he raises her previous stalking charges, she smashes a glass into his head and he punches her in retaliation. [S1E6 · notes 52, 53] Donny's co-workers persuade him not to press charges, and at the comedy finals he abandons his act, breaks down on stage, confesses his guilt and self-hatred, and leaves the theatre. [S1E6 · notes 54, 55] Donny's confession video goes viral and boosts his career, while Martha finds his phone number and leaves him hundreds of angry voicemails. [S1E7 · notes 59, 60] Martha threatens to expose Donny's sexuality to his parents, so Donny travels to Fife and tells them everything, and his father reveals he was also sexually abused growing up in the Catholic Church. [S1E7 · notes 61, 62] After a threatening voicemail, Donny finally reports Martha, who tearfully pleads guilty in court and is sentenced to nine months in prison and five years' probation. [S1E7 · notes 63, 64]

**Where you left off**

Donny quits comedy and, at Keeley's urging, moves back into Liz's house. [S1E7 · notes 65] The barman gives Donny a drink for free after Donny breaks down in tears at the pub having forgotten his wallet. [S1E7 · notes 66]

**Removed after the final review**

- Line 3 · Martha finds Donny's email address and bombards him with sexually explicit emails, and as she grows more brazen at the pub, Donny distances himself and tells her he only sees her as a friend.
  Length trim (notes 3)
- Line 4 · Martha shows up at a comedy competition where Donny performs, and he flubs his routine at first, then pokes fun at her and unexpectedly makes the semifinals.
  Length trim (notes 5)
- Line 5 · Donny receives a Facebook friend request from Martha, searches her, and learns she was previously imprisoned for stalking, yet finds himself strangely flattered.
  Length trim (notes 6)

### Watchmen S1E9 · $0.075659

**Premise**

In 1921, O.B. and Ruth Williams put their son Will on a car leaving Tulsa during the massacre, with a note reading "Watch over this boy," and then took shelter in a nearby building. [S1E1 · notes 1]

**Season 1**

In 1921 O.B. and Ruth Williams put their son Will on a car leaving Tulsa with a note reading "Watch over this boy," and a biplane then dropped dynamite on the building where they sheltered, killing them both. [S1E1 · notes 1, 2] Will woke beside the road to find the car overturned and its occupants shot dead, so he picked up the infant girl alive in the grass and carried her away from Tulsa. [S1E1 · notes 3] In 2019 a policeman was shot during a traffic stop, Chief Judd Crawford, a Tulsa police chief, put the full force on the Kavalry investigation, and Angela Abar, as Sister Night, brought a suspect to Wade Tillman, who helped locate a farm base that police assaulted, leaving no leads. [S1E1 · notes 4, 5, 10] After dinner with Judd and his wife, Angela received a call from an unknown man who summoned her alone to a tree, where she found the old man in the wheelchair and Judd's lynched body hanging. [S1E1 · notes 6] Angela took the old man, who called himself Will, to her bakery, where he claimed to be her grandfather, and a secret DNA test confirmed it, while at Judd's wake she found a hidden room holding a Klan outfit and a sheriff's badge. [S1E2 · notes 15, 16] FBI agent Laurie Blake came to investigate Tulsa, and at Judd's funeral she shot a Kavalry member who seized Senator Keene in a bomb vest, while Angela dragged the body into the grave and pushed the casket onto it to smother the blast. [S1E3 · notes 22, 24] Laurie then confronted Angela over Judd's death, citing the empty closet space and wheelchair tracks, but Angela stayed cold to her warnings. [S1E3 · notes 25] Wade was captured by the Kavalry, and Senator Joe Keene coerced him by offering Veidt's video of his staged hoax as payment. [S1E5 · notes 44] Angela slipped into a lucid dream of Will's 1938 life, in which white officers lynched him short of death, and he later became Hooded Justice and joined the Minutemen. [S1E6 · notes 50, 52, 54] Will hypnotized Judd Crawford into hanging himself, and Angela woke in Lady Trieu's quarters. [S1E6 · notes 55] Angela broke into the locked room and found her tube connected to an unconscious elephant, not Will, and Trieu then revealed that Doctor Manhattan was in Tulsa disguised as human. [S1E7 · notes 61, 62] Angela found Cal looking for a hammer, called him Jon, and bashed his head in to extract a disk while his body glowed blue. [S1E7 · notes 64] Manhattan visited Adrian Veidt at Karnak, and Veidt offered a tachyon device to limit Manhattan's powers in exchange for a teleport to Europa. [S1E8 · notes 74] In 2019 Manhattan teleported the children to Will, Angela realized she had prompted Will to kill Judd, and after she and Manhattan killed most of the attacking Kavalry the last member captured Manhattan with a tachyon cannon. [S1E8 · notes 75, 76] Veidt, punished on Europa, found a horseshoe baked into an anniversary cake from the Game Warden and began digging his escape. [S1E8 · notes 77] Veidt's clones spelled out 'SAVE ME DAUGHTER' for a probe to capture, and Trieu recovered the craft at the Clarks' farm, kept him as a statue, and revived him an hour before the Millennium Clock activated. [S1E9 · notes 82, 83]

**Where you left off**

Veidt was appalled that Trieu had cloned her mother Bian. [S1E9 · notes 83] As the screen cuts to black, Angela's foot touches the water while she prepares to walk on water across her pool. [S1E9 · notes 84]

**Removed after the final review**

- Line 9 · Elsewhere the Blonde Man, who was Adrian Veidt, staged a play in which a Phillips clone was burned alive and tested a survival suit on another clone, which froze.
  Note 17 says nothing about the burned victim being a clone being burned; survival suit test is in 27 but only partly supported. (notes 17, 27)
- Line 10 · Lady Trieu offered the Clarks five million dollars for their house and farmland plus a baby made from their DNA.
  Note 32 says the offer was agreed; also the offer is supported, but 'Clarks agree' omitted. Actually offer is supported. (notes 32)
- Line 11 · Angela gave the pill bottle to Wade for safekeeping and asked him to have his ex-wife analyze the pills.
  Note 34 says pill bottle and Klan outfit given; omission is fine, but this is accurate. Unsupported detail: none. (notes 34)

### The Bear S1E8 (repeat) · $0.036304

**Premise**

Carmy Berzatto goes to work at The Original Beef in Chicago, which his brother Michael owned until his death. [S1E1 · notes 1]

**Season 1**

Carmy struggles to run the shop, especially with shipments and payments, so he sells denim jackets and collects arcade quarters to make ends meet. [S1E1 · notes 2] Carmy works with manager Richie Jerimovich, baker Marcus Brooks, cooks Tina Marrero and Ebraheim, and handyman Neil Fak, and he hires chef Sydney Adamu without disclosing why he is at the Beef. [S1E1 · notes 3] Carmy tries to modernize the shop, but the staff resist, and Richie fires a gun into the air to control an arcade crowd before telling Carmy to follow the system. [S1E1 · notes 4] Carmy's past includes a fine dining kitchen in New York City, where an abusive boss insulted him and claimed he did not belong. [S1E2 · notes 10, 11] Health inspector Nancy finds sanitation issues, including cigarettes left on the stove that Carmy blames on Richie, and she gives the shop a C grade with no retest for 30 days. [S1E2 · notes 14, 15] Sydney drives Richie to the hardware store for caulk, and they bond after Richie reveals that Michael shot himself four months earlier. [S1E2 · notes 16] Uncle Cicero demands repayment of a $300,000 loan that Michael never repaid and offers to buy the restaurant back, but Carmy declines and promises to repay him. [S1E2 · notes 17] Carmy introduces a brigade-style kitchen and relies on Sydney to manage it, and after she confronts him about being absent, he agrees they must collaborate and listen to each other. [S1E3 · notes 23, 25] Carmy and Richie cater Cicero's children's birthday party, where homemade Ecto-Cooler is accidentally spiked with Richie's Xanax and the children fall asleep in the yard, and Cicero responds that he does not mind the quiet. [S1E4 · notes 32, 33] Carmy and Sydney agree to create a new dinner menu after Sydney admits the low price barely covers labor. [S1E5 · notes 42, 43] Fak reveals that Richie has been selling cocaine behind the restaurant, and Richie agrees to stop. [S1E5 · notes 45] Marcus blows a fuse by overloading the mixer while rushing to catch up on baking, and with a damaged condenser costing over $5,000, Carmy asks Richie to sell cocaine one final time. [S1E5 · notes 46, 47] Sydney develops a cola-braised short ribs and risotto dish that Carmy calls tremendous but not ready, and she serves it to a customer anyway. [S1E6 · notes 50, 51] Natalie comes to deal with unpaid taxes, and she and Carmy fight about grief but agree they want consistency from the restaurant. [S1E6 · notes 52] Stray gunfire shoots out the windows, Richie asks local gangsters to find the shooter, and Sydney breaks up their scuffle by offering leftovers while Richie is implied to have called the police on them. [S1E6 · notes 53, 54] A food critic praises Sydney's risotto, which she had given him unaware of who he was, and Carmy temporarily acquiesces to her going over the head chef's head to avoid disrupting the kitchen before the to-go launch. [S1E7 · notes 61, 62] The staff learn that Sydney left the pre-order option on, leaving hundreds of orders due in under 10 minutes, and Carmy throws Marcus's donut on the floor and has Marcus thrown out. [S1E7 · notes 64, 65] Sydney accidentally stabs Richie and then quits with one minute left before opening, and Carmy destroys the receipt machine and storms out in defeat. [S1E7 · notes 66] At an Al-Anon meeting, Carmy describes his past with Michael, including their planned restaurant, and explains that Michael barred him from working at The Beef. [S1E8 · notes 71, 72] Marcus meets Sydney at her apartment and eats one of her meals, and they discuss new journeys since both quit The Beef. [S1E8 · notes 74] Carmy announces that the restaurant will close for a bachelor party, and Richie punches a man outside who is hospitalized in intensive care, is arrested, and is later charged with aggravated assault after the man wakes, with Carmy bailing him out. [S1E8 · notes 75, 76]

**Where you left off**

Carmy's crew cleans up, Marcus returns and Carmy apologizes, and Sweeps and Tina put out a stove fire while Carmy zones out. [S1E8 · notes 77] Carmy closes The Beef, plans The Bear, and joins the crew to dine, imagining Michael smiling back. [S1E8 · notes 78]

No sentences dropped.

## 30-second

| Request | Result | USD | Notes USD | Time | Checks | Dropped |
|---|---|---:|---:|---:|---:|---:|
| The Bear S1E8 | Pass | $0.022815 | $0.000000 | 10.1s | 2 | 0 |
| Breaking Bad S4E10 | Pass | $0.021720 | $0.000000 | 10.8s | 2 | 0 |
| Breaking Bad S5E8 | Pass | $0.026435 | $0.000000 | 11.1s | 2 | 0 |
| Severance S2E7 | Pass | $0.020563 | $0.000000 | 9.2s | 2 | 0 |
| Baby Reindeer S1E7 | Pass | $0.021995 | $0.000000 | 9.7s | 2 | 0 |
| Watchmen S1E9 | Pass | $0.017871 | $0.000000 | 8.1s | 2 | 0 |
| The Bear S1E8 (repeat) | Pass | $0.024244 | $0.000000 | 10.2s | 2 | 1 |

7/7 eligible. $0.155642 total, $0.022235 per attempt and $0.022235 per eligible recap, including failures.

### The Bear S1E8 · $0.022815

**Premise**

Carmy Berzatto goes to work at The Original Beef, which his brother Michael owned until his death. [S1E1 · notes 1]

**Season 1**

Uncle Cicero (Jimmy) demands repayment of a $300,000 loan that Michael never repaid, and Carmy declines his offer to buy the restaurant back and promises to repay the loan. [S1E2 · notes 17] Carmy tastes Marcus's donut off the floor, destroys the receipt machine and storms out in defeat. [S1E7 · notes 66] Richie is charged with aggravated assault after punching a man, and Carmy bails him out. [S1E8 · notes 76] Carmy zones out after a stove fire, which Sweeps and Tina put out. [S1E8 · notes 77]

**Where you left off**

Carmy closes The Beef, plans The Bear, and joins the crew to dine. [S1E8 · notes 78]

No sentences dropped.

### Breaking Bad S4E10 · $0.021720

**Premise**

Walt White, a dissatisfied chemistry teacher with a pregnant wife and a son with cerebral palsy, blackmails his former student Jesse Pinkman into producing meth with him. [S1E1 · notes 1, 5]

**Season 1**

Walt garrottes Krazy-8 to death with a bike lock after suspecting that Krazy-8 plans to use a missing shard. [S1E3 · notes 25]

**Season 2**

Hank, a DEA agent, fatally shoots Tuco, a drug kingpin, in self-defense, and Walt and Jesse escape. [S2E2, S1E1, S2E1 · notes 84, 9, 75]

**Season 3**

Jesse reluctantly shoots Gale dead at his apartment. [S3E13 · notes 343]

**Season 4**

Gus slices Victor's throat with a box cutter and tells the others to get back to work. [S4E1 · notes 353] Gus collapses but tells the staff the bosses are dead, and Jesse kills Salamanca after Salamanca shoots Mike. [S4E10 · notes 445]

**Where you left off**

Jesse drives Gus and Mike out of the compound. [S4E10 · notes 446]

No sentences dropped.

### Breaking Bad S5E8 · $0.026435

**Premise**

Walt White, a chemistry teacher with a pregnant wife and a son with cerebral palsy, works a second job at a car wash and feels dissatisfied. [S1E1 · notes 1]

**Season 1**

Walt garrottes Krazy-8 with a bike lock, then agrees with Jesse that Walt will cook while Jesse sells. [S1E3, S1E6 · notes 25, 49]

**Season 2**

Hank confronts the wounded Tuco, who fires first, and Hank fatally shoots him in self-defense. [S2E2 · notes 84]

**Season 3**

Jesse shoots Gale Boetticher to death at Gale's apartment. [S3E13 · notes 343]

**Season 4**

Walt's plot against Gus fails when Gus walks away from the car, and Walt's backyard lily of the valley plant reveals he poisoned Brock. [S4E12, S4E13 · notes 468, 478]

**Season 5**

Hank finds Gale's inscription in Walt's copy of Leaves of Grass, matches the handwriting and the initials, and realizes Walter is Heisenberg. [S5E8 · notes 566]

**Where you left off**

Hank finds Gale's inscription in Walt's copy of Leaves of Grass, matches the handwriting, and realizes Walter is Heisenberg. [S5E8 · notes 566, 567]

No sentences dropped.

### Severance S2E7 · $0.020563

**Premise**

Mark cries in a parking lot, then composes himself and goes to work at Lumon Industries. [S1E1 · notes 4]

**Season 1**

Milchick tackles Dylan, ending the overtime contingency, while Helly has just told the crowd the innies are prisoners. [S1E9 · notes 93]

**Season 2**

Mark rejects Reghabi's proposal to flood the chip and storms off, then later returns home, has the procedure done in his basement, and collapses in a seizure. [S2E6 · notes 160] After Mauer tells Gemma that Mark has remarried, she knocks him out with a chair, steals his key card and escapes to the exports hall, but is returned to the testing floor and breaks down in tears. [S2E7 · notes 165]

**Where you left off**

Mark finally reawakens, still recalling memories of Gemma. [S2E7 · notes 166]

No sentences dropped.

### Baby Reindeer S1E7 · $0.021995

**Premise**

Donny Dunn, a struggling comedian working as a London barman, gives Martha, a stalker, a free cup of tea. [S1E1 · notes 1, 8]

**Season 1**

Martha interrupts Donny and Teri's date with insults aimed at Teri and tears out a clump of her hair. [S1E3 · notes 26] At the competition Donny abandons his act after a joke fails, breaks down on stage, confesses his guilt and self-hatred, and leaves the theatre. [S1E6 · notes 55] Donny finally reports Martha, and she is sentenced to nine months in prison. [S1E7 · notes 63, 64] Donny quits comedy and moves back into Liz's house at Keeley's urging. [S1E7 · notes 65]

**Where you left off**

The barman gives Donny a free drink after Donny breaks down in tears at the pub, having forgotten his wallet. [S1E7 · notes 66]

No sentences dropped.

### Watchmen S1E9 · $0.017871

**Premise**

In 1921, O.B. and Ruth Williams put their son Will on a car leaving Tulsa during the massacre. [S1E1 · notes 1]

**Season 1**

A biplane drops dynamite on the building where O.B. and Ruth Williams have taken shelter, and the explosion kills them. [S1E1 · notes 2] Doctor Manhattan is captured by a Kavalry tachyon cannon after Angela and he kill most of the attackers. [S1E8 · notes 76] Trieu revives Veidt an hour before the Millennium Clock activates. [S1E9 · notes 83]

**Where you left off**

Angela's foot touches the water as she prepares to walk across her pool. [S1E9 · notes 84]

No sentences dropped.

### The Bear S1E8 (repeat) · $0.024244

**Premise**

Carmy Berzatto has a dream of releasing a caged bear, then goes to work at The Original Beef, which his brother Michael owned until his death. [S1E1 · notes 1]

**Season 1**

Uncle Cicero (Jimmy) demands repayment of a $300,000 loan that Michael never repaid, and Carmy declines his offer to buy the restaurant back and promises to repay. [S1E2 · notes 17] Richie's punch hospitalizes a man and gets him arrested, Carmy bails him out, and Carmy apologizes to Marcus when he returns. [S1E8 · notes 76, 77] Carmy zones out after a stove fire, which Sweeps and Tina put out. [S1E8 · notes 77]

**Where you left off**

Carmy closes The Beef, plans The Bear, and joins the crew to dine, imagining Michael smiling back. [S1E8 · notes 78]

**Removed after the final review**

- Line 3 · Carmy introduces a brigade-style kitchen and relies on the ill-prepared, frustrated Sydney to manage it.
  Length trim (notes 23)
