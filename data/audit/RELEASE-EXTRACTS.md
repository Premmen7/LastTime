# LastTime release verification

Spoilers through the listed stops. All text below comes from the benchmark, without editorial changes. The citations show the episodes and the checked note numbers for each sentence.

## Decision

Standard passed 6 of 7 requests, Detailed 5 of 7 and 30-second 7 of 7. The release minimum was five passes in each of the last two lengths and zero known unsupported sentences. The 18 passing responses retained 247 sentences including cache hits. Each has a positive verdict, an in-bounds citation and supporting evidence. This checks consistency with the available sources. The summaries themselves can contain errors.

Watchmen Standard and both attempts at The Bear Detailed stopped at the prose guard before review. The guard reports unsafe or missing prose. It did not retain the rejected drafts, so the exact trigger is unknown. No rejected text was published. Detailed therefore has no cached repeat for The Bear. The other two repeats returned identical responses via the real save and read functions inside rolled-back database transactions. No test document was published to the live cache.

The 21 requests cost $0.7470653, including the three failures. The earlier [release check](RELEASE-CHECK.md) cost $0.6252443. Combined testing cost $1.3723096 of $1.50. No open reservations remain in either release ledger. All episode notes were cached. These local charges are separate from the website's monthly cost table.

## Review method

Verified passage IDs now select the original, spoiler-filtered evidence in source order. Both models use the same excerpts. I checked the disputed timing, drug delivery, disclosure, hammer scene and police report against the stored passages. The earlier errors were absent from the accepted responses. Some events were omitted rather than retold.

After generation, I replayed the final deterministic filters on the unchanged reviewed sentences. Each excerpt matched the source snapshot for that stop. There were no additional model calls. This removed nine more lines across the matrix, including a viewer reveal attributed to a character, an unsupported group exception, an extra episode citation, chronology jumps and repetition. Every retained sentence and its citations matched a positive final verdict exactly. Across all requests the final pass removed 67 lines, including 30 for support and 37 for length, order or repetition. Counts include the original decisions reused by cache hits.

Descriptions and coverage can still be sparse. For example, the short Breaking Bad S5E8 skips the circumstances of Gus's death, and the Severance photo reveal is omitted when the draft incorrectly attributes it to Mark. Length is a soft target. The evidence checks favour omissions over invention.

Lint, TypeScript, 82 tests, a rolled-back Supabase integration test and the production build passed.

## Standard

| Request | Result | USD | Notes USD | Time | Checks | Dropped |
|---|---|---:|---:|---:|---:|---:|
| The Bear S1E8 | Pass | $0.052446 | $0.000000 | 17.5s | 2 | 9 |
| Breaking Bad S4E10 | Pass | $0.052183 | $0.000000 | 15.5s | 2 | 3 |
| Breaking Bad S5E8 | Pass | $0.061277 | $0.000000 | 16.4s | 2 | 4 |
| Severance S2E7 | Pass | $0.062049 | $0.000000 | 16.9s | 2 | 7 |
| Baby Reindeer S1E7 | Pass | $0.059618 | $0.000000 | 21.5s | 2 | 9 |
| Watchmen S1E9 | Unsafe or missing prose | $0.020394 | $0.000000 | 8.3s | 0 | 0 |
| The Bear S1E8 (repeat) | Pass (cache) | $0.000000 | $0.000000 | 0.1s | 0 | 9 |

6/7 eligible. $0.307966 total, $0.043995 per attempt and $0.051328 per eligible recap, including failures.

### The Bear S1E8 · $0.052446

**Premise**

Carmy Berzatto goes to work at The Original Beef of Chicagoland, the sandwich shop opened by his absentee father and owned by his older brother Michael until Michael's death several weeks earlier. [S1E1 · notes 1]

**Season 1**

Carmy finds the shop hard to run after returning to Chicago, so he sells denim jackets from his collection and collects quarters from the arcade games to make ends meet. [S1E1 · notes 2] When Fak says a damaged condenser will cost over $5,000 to replace, Carmy asks Richie to get the money by selling cocaine one final time. [S1E5 · notes 47] Sydney runs an outdoor lunch service on a makeshift barbecue setup while the power is out. [S1E5 · notes 48] Natalie comes to the restaurant to sort out its unpaid taxes, and she and Carmy search for the missing documents. [S1E6 · notes 52] Richie keeps being chaotic while the rest of the staff feel motivated and organized, and Tina tells him he needs to get with it, so he considers quitting. [S1E6 · notes 55] Carmy arrives and tells Ebraheim to stop reading the review. [S1E7 · notes 61] Sydney argues with Richie over putting the risotto on the menu, and the staff learn she accidentally left the pre-order option on for the to-go service, leaving hundreds of orders due within minutes. [S1E7 · notes 64] Sydney quits one minute before opening and blames Carmy for making matters worse, and Carmy then tries Marcus' donut from the floor and destroys the receipt machine. [S1E7 · notes 66] At an Al-Anon meeting Carmy opens up about how he and Michael planned to open a restaurant together and how Michael eventually stopped allowing him to work at The Beef. [S1E8 · notes 71] Carmy considers that he is fixing the restaurant to fix his relationship with Michael. [S1E8 · notes 73]

**Where you left off**

Marcus returns to The Beef and accepts Carmy's apology for his behavior. [S1E8 · notes 77] Carmy announces the closure of The Beef, intending to open a new restaurant called The Bear, and he joins the crew to dine while envisioning Michael smiling back at him. [S1E8 · notes 78]

**Removed after the final review**

- Line 3 · He runs the place with Richie, Marcus, Tina, Ebraheim and Fak, and he interviews the chef Sydney Adamu.
  Length trim (notes 3)
- Line 4 · After waking in his restaurant, Carmy answers the door and learns he only paid for 25 pounds although he needs two hundred.
  Length trim (notes 6)
- Line 5 · Richie reminds Carmy that he has no idea how the shop works and must follow their system.
  Length trim (notes 7)
- Line 6 · Carmy decides to hire Sydney as a proper chef, ending her intern position.
  Length trim (notes 17)
- Line 7 · Carmy introduces a brigade de cuisine-style kitchen and relies on the ill-prepared and increasingly frustrated Sydney to manage it.
  Length trim (notes 23)
- Line 8 · Carmy creates homemade Ecto-Cooler for a children's birthday party, and it is accidentally spiked with Richie's Xanax, causing the children to fall asleep in the yard.
  Length trim (notes 32)
- Line 9 · To increase profits, Carmy and Sydney agree to create a new dinner menu.
  Length trim (notes 42)
- Line 10 · Marcus neglects his baking duties to experiment with fermentation, and when he rushes to catch up he overloads the mixer and blows a fuse.
  Length trim (notes 46)
- Line 20 · During a bachelor party at the closed shop a fight breaks out, and Richie punches one of the men, who loses consciousness and goes to intensive care, so Richie is arrested with a possible manslaughter charge if the man does not survive.
  Note 75 says closed for party, but fight not stated at the closed shop; also party location unclear (notes 75, 76)

### Breaking Bad S4E10 · $0.052183

**Premise**

Walter White is a dissatisfied Albuquerque high school chemistry teacher who works a second job at a car wash to support his pregnant wife Skyler and their teenage son Walter Jr. [S1E1 · notes 1]

**Season 1**

Walt returns to the illicit drug business by agreeing with Jesse Pinkman that Walt will cook and stay a silent partner while Jesse sells the product on the street. [S1E6 · notes 49] When Jesse cannot afford to pay people to steal methylamine from a chemical warehouse, Walt decides that the two of them will steal it themselves. [S1E7 · notes 63]

**Season 2**

Walt poisons Tuco's food with ricin, but Hector knocks the plate off the table, and Tuco then holds a gun to Jesse's head and forces Walt to confess. [S2E2 · notes 82] Walt lets Jane die while she chokes on her own vomit, deciding to do so to ensure Jesse's loyalty. [S2E12 · notes 187]

**Season 3**

Skyler tells her attorney that Walt manufactures meth but tearfully declines to sue for divorce or tell the police, because she does not want Walter Jr. to learn his father is a criminal. [S3E3 · notes 225] After buying blue meth from the gang responsible, Jesse tells Walt that Combo's killers work for Gus Fring and asks him to make ricin to exact revenge. [S3E12 · notes 324]

**Season 4**

Following Walt's order, Jesse kills Gale to foil Gus' plot to kill them. [S4E1 · notes 349] Walt convinces Jesse to use his new position to kill Gus and makes ricin that Jesse hides in one of his cigarettes. [S4E7 · notes 413] Walt confronts Jesse for failing to kill Gus, and the two fight brutally until Jesse gains the upper hand and tells Walt never to return. [S4E9 · notes 437] Jesse, Mike and Gus travel to Mexico to teach the cartel to cook meth with purity over ninety percent, and the cartel is impressed when Jesse cooks a batch at ninety-six percent. [S4E10 · notes 439]

**Where you left off**

Gus, his body failing, tells the surviving henchmen that Eladio and his men are dead, and Joaquin Salamanca shoots and wounds Mike before Jesse shoots and kills him. [S4E10 · notes 445] Jesse then drives Mike and Gus as the three flee the premises. [S4E10 · notes 446]

**Removed after the final review**

- Line 5 · After Badger is arrested in a sting operation by the Albuquerque Police, Walter White and Jesse Pinkman look into hiring a lawyer named Saul Goodman.
  Length trim (notes 137)
- Line 8 · Hank, a DEA agent, kills Marco with a shot to the head before Marco can swing his axe down, and then falls unconscious from massive blood loss.
  Length trim (notes 270, 9)
- Line 11 · Skyler takes Holly and flees the house after Walt angrily implies that he killed Gale.
  Length trim (notes 403)

### Breaking Bad S5E8 · $0.061277

**Premise**

Walter White is a dissatisfied high school chemistry teacher in Albuquerque who works a second job at a car wash to support his pregnant wife Skyler and his son Walter Jr. [S1E1 · notes 1]

**Season 1**

Walt agrees to return to the illicit drug business as the cook and silent partner while Jesse Pinkman sells their meth on the street. [S1E6 · notes 49] When Jesse cannot obtain methylamine because he cannot afford to pay the people who offered to steal it, Walt decides that they will steal it themselves. [S1E7 · notes 63]

**Season 2**

At the hideout, Walt poisons Tuco's food with ricin, but Hector sees this and knocks the plate off the table. [S2E2 · notes 82] Walt hesitates and then lets Jane choke to death on her vomit in order to ensure Jesse's loyalty. [S2E12 · notes 187]

**Season 3**

Skyler admits to her attorney that Walt makes meth but declines to divorce him or go to the police because she does not want Walter Jr. to learn the truth. [S3E3 · notes 225] Jesse buys blue meth from the gang responsible for Combo Ortega's death, confirms that the killers work for Gus Fring, and asks Walt to make ricin to exact revenge. [S3E12 · notes 324]

**Season 4**

Walter illegally purchases a .38-caliber snubnosed revolver, which he intends to use to kill Gus. [S4E2 · notes 359] Walt offers Hector a truce through an opportunity to kill Gus as revenge for the destruction of the Salamanca family. [S4E13 · notes 472]

**Season 5**

Walt and Jesse convince Mike, who is prepared to kill Walt, that Gus's laptop needs to be dealt with. [S5E1 · notes 482] Walt realizes that shooting Mike was unnecessary, and Mike dies after telling him to let him die in peace. [S5E7 · notes 554] Walt then enlists Jack and his men to kill Mike's incarcerated henchmen simultaneously. [S5E8 · notes 564]

**Where you left off**

Hank finds Walt's copy of Leaves of Grass in the bathroom, with a handwritten note from Gale calling Walter his other favorite W.W. [S5E8 · notes 566] Hank sees that the handwriting matches and finally realizes that Walter is Heisenberg. [S5E8 · notes 567]

**Removed after the final review**

- Line 5 · After Badger is arrested in a sting, Walt and Jesse look into hiring the lawyer Saul Goodman.
  Length trim (notes 137)
- Line 8 · Hank, a DEA agent, kills Marco with a gunshot to the head before Marco can swing the axe down.
  Length trim (notes 270, 9)
- Line 11 · Walt convinces Jesse to kill Gus and makes ricin that Jesse hides in a cigarette.
  Length trim (notes 413)
- Line 14 · Walt counters Declan's offer to buy the methylamine by proposing to sell his meth through Declan's network for a share of the business and a one-time payment to Mike.
  Length trim (notes 547)

### Severance S2E7 · $0.062049

**Premise**

A woman wakes on a table in a locked conference room and a voice over an intercom asks her to take part in a survey. [S1E1 · notes 1]

**Season 1**

Mr. Milchick, a superior, takes Mark to manager Harmony Cobel, and the two tell him he has been promoted to department chief after his co-worker Petey abruptly left Lumon. [S1E1 · notes 5, 11] At home, Mark talks with Mrs. Selvig, who turns out to be Cobel. [S1E1 · notes 8] In a flashback, Helly records a statement agreeing to be severed, and Milchick takes her to a surgery room where a microchip is implanted in her brain. [S1E2 · notes 14] Helly threatens Cobel with a paper cutter until she is granted a recorded resignation request, and Cobel allows it. [S1E4 · notes 38] Reghabi tells Mark she helped Petey with reintegration, says Petey's death came from not following her instructions, and says she implanted Mark's severance chip. [S1E7 · notes 63] Dylan locks himself in the security room and activates the overtime contingency to awaken the innies of Mark, Helly and Irving in the outside world. [S1E8 · notes 81] Jame, Lumon's current CEO, reveals that Lumon intends to sever the entire human population. [S1E9 · notes 90]

**Season 2**

Mark confronts Cobel about lying to him about her identity and asks whether she knows something about Gemma, and she angrily drives off. [S2E2 · notes 117] Milchick tells Irving he is to be terminated, orders him into the forest and calls for his deactivation, which ends Irving's innie life. [S2E4 · notes 137] Gemma and Mark meet at a Lumon blood drive and later marry. [S2E7 · notes 161]

**Where you left off**

Gemma knocks Mauer unconscious with a chair after he tells her Mark has remarried, then steals his key card and rushes through the hallways until she finds an elevator. [S2E7 · notes 165] Mark reawakens, still recalling memories of Gemma. [S2E7 · notes 166]

**Removed after the final review**

- Line 5 · Helly announces she is quitting, but the elevator's code detectors stop her and Graner, head of security on the severed floor, escorts her out.
  Note doesn't say Graner is head of security on the severed floor; says Lumon's. (notes 18)
- Line 6 · Mark lets Petey stay in his basement, where Petey hallucinates that he is inside Lumon and collapses.
  Note says Mark takes Petey home, not merely lets him stay; also Petey hallucinates in shower. (notes 21)
- Line 9 · Mark reassembles a torn photo of Gemma and discovers his wife is Ms. Casey.
  The evidence reveals information without establishing the character learned it (notes 70)
- Line 12 · Mark wakes on the severed floor, and Milchick refuses to let him contact the original MDR members, forcing him to accept a new team.
  Note doesn't say Mark wakes on the severed floor; team is Mark's new MDR team. (notes 102)
- Line 14 · On the retreat in the forest, the team learns that Kier had a twin brother named Dieter, and Dylan deduces that the doppelgängers are the innies' own twins.
  Retreat setting is not stated; note mentions a cave and woods. (notes 135)
- Line 16 · Mark confesses to Helly that he and Helena slept together during the retreat, and Helly then initiates sex with him in an unused room.
  Note says ORTBO, not a retreat. (notes 158)
- Line 18 · Gemma lives as a patient on Lumon's testing floor, where Dr. Mauer engineers unpleasant experiences for her separate innies.
  Note says innies endure experiences, not that they are Gemma's, and Mauer usually engineers. (notes 164)

### Baby Reindeer S1E7 · $0.059618

**Premise**

Donny, a struggling comedian working as a barman at a London pub, gives a penniless woman named Martha, a stalker, a free cup of tea. [S1E1 · notes 1, 8]

**Season 1**

Martha begins visiting the pub daily and becomes Donny's friend, but she then floods him with sexually explicit emails, and Donny distances himself and tells her he sees her only as a friend. [S1E1 · notes 2, 3] Donny reports Martha to the police six months after the stalking began, and a flashback shows him meeting the television writer Darrien at the Edinburgh Festival Fringe, where Darrien helps improve his routine. [S1E4 · notes 29, 30] After Martha is banned from the pub and throws coke in Keeley's face, Liz asks Donny to move out. [S1E5 · notes 39] After the police realise that Martha has prior convictions, they take the case seriously, and she complies with them and ceases contact with Donny. [S1E5 · notes 43, 44] Martha harasses Donny's parents and accuses his father of being a paedophile, and when Donny tries to entrap her, he learns she has been recording their interactions and the police caution him. [S1E6 · notes 48, 49] Teri then ends their relationship. [S1E6 · notes 51] When Donny brings up her previous stalking charges, Martha smashes a glass into his head and he retaliates by punching her. [S1E6 · notes 53] The video of his confession goes viral and boosts his career, while Martha leaves him hundreds of angry voicemails. [S1E7 · notes 59, 60] When Martha threatens to expose his sexuality, Donny travels to Fife and tells his parents everything, and his father reveals that he was also sexually abused in the Catholic Church. [S1E7 · notes 61, 62] After Martha leaves a voicemail threatening violence, Donny reports her, and she pleads guilty in court and is sentenced to nine months in prison and five years of probation. [S1E7 · notes 63, 64]

**Where you left off**

Donny quits comedy and, at Keeley's urging, moves back into Liz's house. [S1E7 · notes 65] Donny breaks down in tears and orders a drink, realises he has forgotten his wallet, and the sympathetic barman gives him the drink for free. [S1E7 · notes 66]

**Removed after the final review**

- Line 3 · Martha appears at the comedy competition where Donny performs, and later that evening he searches for her online and sees that she had previously been imprisoned for stalking.
  Note 6 says Google searches her; also 'at the competition' fine, but 'finals' not; actually supported? Unsupported: none (notes 5, 6)
- Line 4 · Donny has secretly been dating Teri, a transgender American therapist, and has told her he is a builder named Tony because he is ashamed of his feelings.
  Note says he is ashamed and told her Tony; 'because' causal link is unsupported (notes 9)
- Line 5 · Martha comments on every photo on his Facebook profile, sends harassing messages to his ex-girlfriend Keeley, and pushes him against a wall and gropes him as he walks home.
  Note says Martha gropes his crotch; fine, but 'his' Facebook, Keeley ok; none unsupported (notes 10, 11)
- Line 6 · Teri urges Donny to consult the police, but he refuses because he believes Martha is harmless.
  Length trim (notes 14)
- Line 7 · Donny confesses his actions and real identity to Teri, who angrily tells him to leave, and Martha befriends Liz under a false identity and leaves a scantily-clad photo of herself in Donny's bedroom.
  Length trim (notes 19, 20)
- Line 8 · Donny and Teri agree to resume their relationship, but Martha interrupts their date with xenophobic and transphobic insults and assaults Teri by tearing out a clump of her hair.
  Length trim (notes 26)
- Line 10 · Darrien invites Donny to his flat to write a pilot, but instead invites him to get high, and they take MDMA and GHB.
  Note 32 says Darrien invites him to get high; 'instead' fine; none unsupported (notes 32, 33)
- Line 11 · Darrien then lures Donny into spending weekends at his flat taking hard drugs with promises of career success.
  'Lures' is not stated; notes say he was groomed with promises (notes 34)
- Line 17 · At the competition finals, Donny abandons his act and breaks down on stage, confessing his guilt, shame and self-hatred before leaving the theatre.
  'Finals' unsupported; note says competition without finals specified (notes 55)

### Watchmen S1E9 · $0.020394

Unavailable. Unsafe or missing prose. No recap published.

The prose guard rejected the draft before sentence review. No individual lines were removed.

### The Bear S1E8 (repeat) · $0.000000

**Premise**

Carmy Berzatto goes to work at The Original Beef of Chicagoland, the sandwich shop opened by his absentee father and owned by his older brother Michael until Michael's death several weeks earlier. [S1E1 · notes 1]

**Season 1**

Carmy finds the shop hard to run after returning to Chicago, so he sells denim jackets from his collection and collects quarters from the arcade games to make ends meet. [S1E1 · notes 2] When Fak says a damaged condenser will cost over $5,000 to replace, Carmy asks Richie to get the money by selling cocaine one final time. [S1E5 · notes 47] Sydney runs an outdoor lunch service on a makeshift barbecue setup while the power is out. [S1E5 · notes 48] Natalie comes to the restaurant to sort out its unpaid taxes, and she and Carmy search for the missing documents. [S1E6 · notes 52] Richie keeps being chaotic while the rest of the staff feel motivated and organized, and Tina tells him he needs to get with it, so he considers quitting. [S1E6 · notes 55] Carmy arrives and tells Ebraheim to stop reading the review. [S1E7 · notes 61] Sydney argues with Richie over putting the risotto on the menu, and the staff learn she accidentally left the pre-order option on for the to-go service, leaving hundreds of orders due within minutes. [S1E7 · notes 64] Sydney quits one minute before opening and blames Carmy for making matters worse, and Carmy then tries Marcus' donut from the floor and destroys the receipt machine. [S1E7 · notes 66] At an Al-Anon meeting Carmy opens up about how he and Michael planned to open a restaurant together and how Michael eventually stopped allowing him to work at The Beef. [S1E8 · notes 71] Carmy considers that he is fixing the restaurant to fix his relationship with Michael. [S1E8 · notes 73]

**Where you left off**

Marcus returns to The Beef and accepts Carmy's apology for his behavior. [S1E8 · notes 77] Carmy announces the closure of The Beef, intending to open a new restaurant called The Bear, and he joins the crew to dine while envisioning Michael smiling back at him. [S1E8 · notes 78]

**Removed after the final review**

- Line 3 · He runs the place with Richie, Marcus, Tina, Ebraheim and Fak, and he interviews the chef Sydney Adamu.
  Length trim (notes 3)
- Line 4 · After waking in his restaurant, Carmy answers the door and learns he only paid for 25 pounds although he needs two hundred.
  Length trim (notes 6)
- Line 5 · Richie reminds Carmy that he has no idea how the shop works and must follow their system.
  Length trim (notes 7)
- Line 6 · Carmy decides to hire Sydney as a proper chef, ending her intern position.
  Length trim (notes 17)
- Line 7 · Carmy introduces a brigade de cuisine-style kitchen and relies on the ill-prepared and increasingly frustrated Sydney to manage it.
  Length trim (notes 23)
- Line 8 · Carmy creates homemade Ecto-Cooler for a children's birthday party, and it is accidentally spiked with Richie's Xanax, causing the children to fall asleep in the yard.
  Length trim (notes 32)
- Line 9 · To increase profits, Carmy and Sydney agree to create a new dinner menu.
  Length trim (notes 42)
- Line 10 · Marcus neglects his baking duties to experiment with fermentation, and when he rushes to catch up he overloads the mixer and blows a fuse.
  Length trim (notes 46)
- Line 20 · During a bachelor party at the closed shop a fight breaks out, and Richie punches one of the men, who loses consciousness and goes to intensive care, so Richie is arrested with a possible manslaughter charge if the man does not survive.
  Note 75 says closed for party, but fight not stated at the closed shop; also party location unclear (notes 75, 76)

## Detailed

| Request | Result | USD | Notes USD | Time | Checks | Dropped |
|---|---|---:|---:|---:|---:|---:|
| The Bear S1E8 | Unsafe or missing prose | $0.022066 | $0.000000 | 12.3s | 0 | 0 |
| Breaking Bad S4E10 | Pass | $0.054027 | $0.000000 | 20.5s | 2 | 4 |
| Breaking Bad S5E8 | Pass | $0.056080 | $0.000000 | 17.4s | 2 | 2 |
| Severance S2E7 | Pass | $0.059132 | $0.000000 | 20.6s | 2 | 4 |
| Baby Reindeer S1E7 | Pass | $0.074982 | $0.000000 | 27.9s | 2 | 6 |
| Watchmen S1E9 | Pass | $0.065290 | $0.000000 | 21.5s | 2 | 3 |
| The Bear S1E8 (repeat) | Unsafe or missing prose | $0.019186 | $0.000000 | 10.5s | 0 | 0 |

5/7 eligible. $0.350763 total, $0.050109 per attempt and $0.070153 per eligible recap, including failures.

### The Bear S1E8 · $0.022066

Unavailable. Unsafe or missing prose. No recap published.

The prose guard rejected the draft before sentence review. No individual lines were removed.

### Breaking Bad S4E10 · $0.054027

**Premise**

Walter White is a dissatisfied high school chemistry teacher in Albuquerque who works a second job at a car wash to support his pregnant wife Skyler and their son Walter Jr., who has cerebral palsy. [S1E1 · notes 1]

**Season 1**

After deciding to return to the illicit drug business, Walt agrees with Jesse Pinkman that Walt will cook and stay a silent partner while Jesse sells the product on the street. [S1E6 · notes 49] When Jesse cannot afford to pay people to steal methylamine, Walt decides that the two of them will steal it themselves. [S1E7 · notes 63]

**Season 2**

Walt poisons Tuco's food with ricin, but Hector knocks the plate away, and Tuco then holds a gun to Jesse's head and forces Walt to confess to the poisoning. [S2E2 · notes 82] Jesse wakes up and sees Spooge trying to open the ATM from the bottom. [S2E6 · notes 124] After Badger is arrested in a sting, Walt and Jesse look into hiring the lawyer Saul Goodman. [S2E8 · notes 137] When Walt accidentally knocks Jane onto her back and she starts to choke on her vomit, he hesitates, then lets her die to ensure Jesse's loyalty. [S2E12 · notes 187] Jane's father, Donald, discovers her death, and Jesse blames himself and runs off to a crack house. [S2E13 · notes 194]

**Season 3**

Skyler admits to her attorney that Walt is a meth manufacturer, but she tearfully declines to divorce him or tell the police because she does not want Walter Jr. to learn his father is a criminal. [S3E3 · notes 225] Walt refuses Saul's offer to keep producing meth once he finds out that his house was bugged. [S3E4 · notes 234] Hank, a DEA agent, kills Marco with a gunshot to the head just before Marco can swing his axe, and then Hank falls unconscious from blood loss. [S3E7, S1E1 · notes 270, 9] Hank reveals that he is alive only because he received a warning call a minute before the attack, which makes Skyler suspicious of Walt. [S3E9 · notes 290] Jesse confirms that Combo's killers work for Gus Fring and asks Walt to make ricin for revenge. [S3E12 · notes 324] After Jesse goes on the run, Walt meets Gus and Mike to negotiate for their safety and pleads to be allowed back to cooking. [S3E13 · notes 337]

**Season 4**

On Walt's order, Jesse kills Gale to foil Gus's plot to kill them. [S4E1 · notes 349] Walt buys a revolver to kill Gus because he believes Gus will kill him if he does not act first. [S4E2 · notes 359] Skyler fears for Walt's safety, and Walt angrily tells her of his importance in the drug trade and implies he killed Gale, so she takes Holly and flees the house. [S4E6 · notes 403] Walt persuades Jesse to use his new position to kill Gus, and makes ricin that Jesse hides in a cigarette. [S4E7 · notes 413] Hank asks Walt to drive him to a mineral show but reveals he plans to plant a GPS tracker on Gus's car, and Walt only pretends to plant it and assures Gus he did not. [S4E8 · notes 424] When Walt confronts Jesse for failing to kill Gus, the two fight brutally, and Jesse tells Walt to leave his house and never return. [S4E9 · notes 437] Skyler convinces Saul to give Ted Beneke $620,000 under a false inheritance story, but Ted spends it on a new car and his business, so Skyler must tell him the money came from her. [S4E10 · notes 443] Jesse, Mike and Gus travel to Mexico to teach the cartel to cook meth, and the cartel is impressed when Jesse cooks a batch at 96% purity. [S4E10 · notes 439] They then go to Don Eladio's residence, where Gus and Eladio make peace over a bottle of rare tequila from Gus. [S4E10 · notes 444]

**Where you left off**

Gus's body begins failing as he tells the surviving henchmen that Eladio and his men are dead, and Joaquin Salamanca wounds Mike before Jesse shoots and kills him. [S4E10 · notes 445] Jesse drives Mike and Gus away as the trio flee the premises. [S4E10 · notes 446]

**Removed after the final review**

- Line 3 · Walt then suggests dissolving Emilio's corpse in hydrofluoric acid, and he and Jesse toss a coin to decide who will handle which task once they realize they must also kill Krazy-8.
  Length trim (notes 16)
- Line 4 · At a party, Walt realizes that Skyler told Elliott Schwartz about his cancer, so he declines Elliott's job offer and gets upset with her.
  Unsignalled return to an earlier episode (notes 39)
- Line 9 · Walt accidentally knocks Jane onto her back while trying to wake Jesse, and she begins to choke on her own vomit.
  Repeated beat (notes 187)
- Line 10 · Walt also tells a pair of copycat dealers using an RV to stay out of his territory, and they drive away frightened.
  No distinct support from cited episode S2E12 (notes 187, 166)

### Breaking Bad S5E8 · $0.056080

**Premise**

Walt White is a dissatisfied high school chemistry teacher in Albuquerque who works a second job at a car wash to support his pregnant wife Skyler and their son Walter Jr., who has cerebral palsy. [S1E1 · notes 1]

**Season 1**

Walt returns to the illicit drug business with Jesse Pinkman, agreeing to be the cook and silent partner while Jesse sells the product on the street. [S1E6 · notes 49] When Jesse cannot afford to pay people to steal methylamine from a chemical warehouse, Walt decides that the two of them will steal it themselves. [S1E7 · notes 63]

**Season 2**

Walt poisons Tuco's food with ricin, but Hector knocks the plate off the table, and Tuco holds a gun to Jesse's head to force Walt to confess. [S2E2 · notes 82] After Badger is arrested in a sting, Walt and Jesse look into hiring the lawyer Saul Goodman. [S2E8 · notes 137] While trying to wake Jesse, Walt inadvertently knocks Jane onto her back, and she starts to choke on her own vomit. [S2E12 · notes 187] Jane's father Donald discovers her body, and Jesse blames himself and runs off to a crack house. [S2E13 · notes 194]

**Season 3**

Skyler tells her attorney that Walt manufactures meth but declines to divorce him or go to the police, because she does not want Walter Jr. to learn his father is a criminal. [S3E3 · notes 225] Mike takes Walt to Saul's office, where Saul urges him to keep producing meth, but Walt refuses once he learns they bugged his house. [S3E4 · notes 234] Hank, a DEA agent, kills Marco with a gunshot to the head before the axe can fall and then loses consciousness from blood loss. [S3E7, S1E1 · notes 270, 9] Jesse confirms that Combo's killers work for Gus Fring and asks Walt to make ricin for revenge. [S3E12 · notes 324]

**Season 4**

Walt drives to Gus' house at night, but before he can approach, he receives a call from Tyrus, who tells him, "Go home, Walter." [S4E2 · notes 362] Skyler fears for Walt's safety, and when he angrily implies that he killed Gale, she takes Holly and flees the house. [S4E6 · notes 403] Walt convinces Jesse to kill Gus and makes ricin that Jesse hides in a cigarette. [S4E7 · notes 413] Walt then visits Hector and offers him a truce, giving him a chance to take revenge on Gus for wiping out the Salamanca family. [S4E13 · notes 472]

**Season 5**

Mike learns of Gus's death and is prepared to kill Walt, but Walt and Jesse convince him that Gus's laptop must be dealt with. [S5E1 · notes 482] Walt counters Declan's offer to buy the methylamine by proposing to sell his meth through Declan's network for a share of the business and a payment to Mike. [S5E7 · notes 547] After overhearing that Dan has been arrested and will tell all he knows about Mike, Walt calls Mike to warn him that the DEA is coming. [S5E7 · notes 552] Walt realizes that shooting Mike was unnecessary, and Mike tells him to let him die in peace before succumbing to his wound. [S5E7 · notes 554] Walt and Todd prepare a barrel of hydrofluoric acid to dispose of Mike's body, and Walt tells Jesse that Mike is gone. [S5E8 · notes 561] Walt enlists Jack and his men to kill Mike's incarcerated henchmen simultaneously. [S5E8 · notes 564]

**Where you left off**

Hank finds Walt's copy of Leaves of Grass in the bathroom with a handwritten note from Gale calling Walter his other favorite W.W. [S5E8 · notes 566] Hank sees that the handwriting matches and finally realizes that Walter is Heisenberg. [S5E8 · notes 567]

**Removed after the final review**

- Line 4 · At a party, Walt realizes that Skyler told Elliott Schwartz about his cancer, so he declines Elliott's job offer and gets upset with her.
  Unsignalled return to an earlier episode (notes 39)
- Line 6 · Jesse later rents an apartment from Jane Margolis, who manages the property and lives next door.
  Note does not say Jesse; says 'he' rents, antecedent unclear in this note. (notes 116)

### Severance S2E7 · $0.059132

**Premise**

A woman wakes on a table in a locked conference room, and a voice over an intercom asks her to take part in a survey. [S1E1 · notes 1]

**Season 1**

Mark is told by Mr. Milchick, a superior, and Harmony Cobel, a manager, that he has been promoted to department chief after his co-worker Petey abruptly left Lumon. [S1E1 · notes 5, 11, 10] Returning home, Mark has a conversation with Mrs. Selvig, who is revealed to be Cobel. [S1E1 · notes 8] Helly records a statement agreeing to the severance procedure, and Milchick then takes her to a surgery room where a Lumon microchip is implanted in her brain. [S1E2 · notes 14] Helly announces she is quitting, but the elevator's code detectors stop her from leaving, and Graner escorts her out. [S1E2 · notes 18] Outside, Mark lets Petey stay in his basement, where Petey hallucinates being inside Lumon in the shower and collapses. [S1E2 · notes 21] Petey explains that benefactors who oppose severance helped him bypass the implant and merge his memories, a process called reintegration. [S1E3 · notes 25] Helly breaks a window with a fire extinguisher to try to pass a note to her outie, which alerts security. [S1E3 · notes 28] Helly is forced to read an apology statement again and again, and it takes her 1,072 attempts to pass. [S1E4 · notes 35] Helly then threatens Cobel with a paper cutter until she is granted a recorded resignation request, and Cobel allows it. [S1E4 · notes 38] Mark is shocked to find Helly hanging in the elevator, and Graner cuts the extension cord and forces Mark into the elevator to leave. [S1E5 · notes 42] Graner tells Cobel that he has identified the ex-employee Reghabi as the person responsible for Petey's reintegration. [S1E6 · notes 52] Reghabi takes Mark to her hideout, says Petey died because he did not follow her instructions, and says she implanted Mark's severance chip too. [S1E7 · notes 63] Milchick takes Ms. Casey to the testing floor, whose entrance matches the dark corridor in Irving's paintings. [S1E8 · notes 79] Dylan locks himself in the security room and activates the overtime contingency to awaken the innies of Mark, Helly and Irving in the outside world. [S1E8 · notes 81] Jame, Lumon's current CEO, reveals that Lumon intends to sever the entire human population. [S1E9 · notes 90] Helly tells the crowd that the innies are prisoners. [S1E9 · notes 93]

**Season 2**

Milchick refuses to let Mark contact the other members of the original MDR team, which forces Mark to accept his new MDR team. [S2E1 · notes 102] After the overtime contingency, Milchick fires the outies of Dylan and Irving to do damage control. [S2E2 · notes 111] Milchick later rehires Irving and Dylan, and Mark confronts Cobel about lying to him about her identity and asks whether she knows something about Gemma. [S2E2 · notes 117] The MDR team wakes in a snowy forest and finds a video of Milchick explaining that their outies authorized a team-building retreat. [S2E4 · notes 133] Dylan tells Helly that Mark's outie's wife is Ms. Casey, and Mark admits he has lost heart because Helena told management about his attempts to find her. [S2E5 · notes 146] Mark then sees Gemma alive, dressed as Ms. Casey and reciting facts about his outie, and he begins to tear up. [S2E5 · notes 148] Mark confesses that he and Helena slept together during the retreat, and Helly then initiates sex with Mark in an unused room. [S2E6 · notes 158] Mark hears Devon knocking at his door, suffers a seizure and collapses, and Reghabi rushes in to help Devon revive him. [S2E6 · notes 160] Gemma and Mark, both professors, meet at a Lumon blood drive and their relationship grows into a loving marriage. [S2E7 · notes 161] Gemma becomes pregnant but later suffers a miscarriage. [S2E7 · notes 162] Gemma lives as a patient on Lumon's testing floor, where each room awakens a separate innie made to endure an unpleasant experience. [S2E7 · notes 164]

**Where you left off**

Gemma knocks Mauer unconscious with a chair after he suggests she may have moved on, steals his key card, and rushes through the hallways until she finds an elevator. [S2E7 · notes 165] Mark finally reawakens, still recalling memories of Gemma. [S2E7 · notes 166]

**Removed after the final review**

- Line 14 · Mark reassembles a torn photo and finds that his wife is Ms. Casey.
  The evidence reveals information without establishing the character learned it (notes 70)
- Line 22 · Cobel angrily drives off, spends the night in her car, and later turns back at a sign for Salt's Neck.
  Note says she turned back before sign? Actually it says drives until reaching sign, then turns back; angrily drove off from other note. (notes 123)
- Line 24 · In a cave the team learns that Kier had a twin brother named Dieter, and Dylan deduces that the doppelgängers are the innies' own twins.
  The evidence reveals information without establishing the character learned it (notes 135)
- Line 25 · Milchick has the Glasgow block removed, which restores Helena to Helly, then tells Irving he is to be terminated and calls for his deactivation, ending Irving's innie life.
  Note says Milchick radios request; 'has removed' fine, but Irving's termination order omitted? Deactivation called shortly after walking; mostly supported. (notes 137)

### Baby Reindeer S1E7 · $0.074982

**Premise**

Donny, a struggling comedian working as a barman at a London pub, gives a penniless woman named Martha, a stalker, a free cup of tea. [S1E1 · notes 1, 8]

**Season 1**

Martha brightens up, begins visiting the pub daily, and the two form a friendship. [S1E1 · notes 2] That evening Martha sends Donny a Facebook friend request, and a Google search shows him that she was previously imprisoned for stalking. [S1E1 · notes 6] Donny has secretly been dating Teri, a transgender American therapist, and he is ashamed of his feelings and has told her he is a builder named Tony. [S1E2 · notes 9] Martha comments on every photo on his Facebook profile and sends harassing messages to his ex-girlfriend Keeley, whose mother Liz is Donny's landlady. [S1E2 · notes 10] Martha follows him as he walks home, pushes him against a wall and gropes him. [S1E2 · notes 11] Teri urges Donny to go to the police, but he refuses because he believes Martha is harmless. [S1E2 · notes 14] Donny later confesses his actions and real identity to Teri, who angrily tells him to leave. [S1E3 · notes 19] Martha befriends Liz under a false identity and leaves a scantily clad photo of herself in Donny's bedroom. [S1E3 · notes 20] When Martha lapses into a fugue state, Donny sympathetically takes her home, then tells her to leave him alone, framing it as a breakup to give her closure. [S1E3 · notes 22] Donny and Teri agree to resume their relationship, but Martha interrupts their date with xenophobic and transphobic insults and assaults Teri by tearing out a clump of her hair. [S1E3 · notes 26] Donny finally reports Martha to the police six months after the stalking began, and when asked why he waited he has a flashback. [S1E4 · notes 29] Five years earlier, at the Edinburgh Festival Fringe, Donny met the television writer Darrien, who helped him improve his routine so that his gigs grew in popularity. [S1E4 · notes 30] Darrien invited Donny to write a pilot together, but when Donny brought his script to Darrien's flat, Darrien invited him to get high instead of reading it. [S1E4 · notes 32] They took MDMA and GHB, which made Donny vomit, and while patting his back Darrien digitally raped him. [S1E4 · notes 33] Donny receives a call from Darrien at school, who tells him that a network loves his pilot and wants to work with him. [S1E4 · notes 34] Martha is banned from the pub after causing a scene, and after she assaults Keeley by throwing coke in her face, Liz asks Donny to move out. [S1E5 · notes 39] Donny moves in with friends from drama school but is dismayed to find they hold drug-fuelled parties every night. [S1E5 · notes 40] He spends more time hiding in Teri's flat and comes out to her as bisexual for the first time. [S1E5 · notes 41] Teri convinces Donny to report Martha again, and once an officer learns of her prior convictions, the police take the case seriously. [S1E5 · notes 43] Martha complies with the police and stops contacting Donny, yet he finds himself obsessing over her and masturbating to her photo. [S1E5 · notes 44] Donny tries to entrap Martha into violating no-contact, but at the station he learns that Martha has been recording all of their interactions and the police caution him. [S1E6 · notes 49] As a result, Teri dumps him. [S1E6 · notes 51] The day before Donny is set to perform in the comedy competition finals, Martha returns to the pub and mocks him to a customer. [S1E6 · notes 52] His co-workers persuade him not to press charges because it would expose their mismanagement of the pub, and he complies. [S1E6 · notes 54] At the finals, Donny abandons his act after a joke fails and breaks down on stage, confessing his guilt, shame and self-hatred over his rape, the stalking and his handling of Teri, before leaving the theatre. [S1E6 · notes 55] A video of the confession goes viral and significantly boosts his career. [S1E7 · notes 59] Martha finds his phone number and leaves hundreds of angry voicemails. [S1E7 · notes 60] When she threatens to expose his sexuality to his parents, Donny travels to Fife, Scotland, and tells them everything. [S1E7 · notes 61] His father reveals that he was also sexually abused while growing up in the Catholic Church. [S1E7 · notes 62] After Martha leaves a voicemail threatening violence, Donny finally reports her. [S1E7 · notes 63] In court Martha tearfully pleads guilty to all her crimes and is sentenced to nine months in prison and five years of probation. [S1E7 · notes 64]

**Where you left off**

Donny quits comedy and, at Keeley's urging, moves back into Liz's house. [S1E7 · notes 65]

**Removed after the final review**

- Line 3 · She finds Donny's email address and bombards him with sexually explicit emails, and when her flirting at the pub grows bolder, Donny distances himself and tells her he sees her only as a friend.
  Length trim (notes 3)
- Line 4 · After Martha has a sudden loud outburst while they are out for coffee, Donny feels uneasy and follows her home, but she spots him through her window.
  Length trim (notes 4)
- Line 5 · Martha turns up at a comedy competition where Donny performs, and although he flubs his routine at first, the audience laughs when he mocks her, so he reaches the semifinals.
  Length trim (notes 5)
- Line 23 · Donny's inability to maintain an erection, which his trauma from Martha and Darrien caused, frustrates Teri.
  Note says trauma from Martha and Darrien caused it; line omits nothing wrong? Actually erection inability is stated as caused by trauma, supported but relationship suffering; unclear (notes 42)
- Line 26 · Donny is horrified to learn that Martha is harassing his parents and has accused his father of being a paedophile, which gets his father in trouble at work.
  Note says father got in trouble at job; supported, but 'learn' vs 'realise' fine; however harassment caused trouble is stated (notes 48)
- Line 39 · Donny breaks down in tears and orders a drink, realises he has forgotten his wallet, and the sympathetic barman gives him the drink for free, mirroring his first encounter with Martha.
  Note does not say mirroring is of Martha's first encounter with Donny as stated (notes 66)

### Watchmen S1E9 · $0.065290

**Premise**

In 2019 Tulsa, police officers hide their identities behind masks because of the white supremacist militia called the Seventh Kavalry, and after an officer is shot, Police Chief Judd Crawford puts the whole force onto investigating the Kavalry. [S1E1 · notes 4]

**Season 1**

In 1921, O.B. and Ruth Williams tried to escape the Tulsa race massacre with their son Will, and they put him on a car leaving the city while they took shelter in a nearby building. [S1E1 · notes 1] In the present, Angela mourned Judd, who had become her close friend after the Christmas Eve 2016 attack on Tulsa officers called White Night, which left only Angela and Judd still on the force. [S1E2 · notes 14] Angela took the old man to her bakery to interrogate him, and he said he was Will and her grandfather, though she remained doubtful. [S1E2 · notes 15] Laurie Blake, a member of the FBI Anti-Vigilante Task Force, was instructed to investigate the situation in Tulsa and chose to bring along only the novice agent Dale Petey. [S1E3 · notes 22] At the funeral, Laurie used a hidden gun to kill a Seventh Kavalry member wearing a bomb vest who had seized Senator Keene, and Angela dragged his body into Judd's grave and pushed the casket on top of it, smothering the explosion. [S1E3 · notes 24] Laurie then told Angela she knew there were questions about Judd's death, including an empty space in his closet and wheelchair tracks near the tree. [S1E3 · notes 25] Laurie told Angela that unknown fingerprints were found on the car and that drone technology from Lady Trieu's company was a lead, so the two met Trieu at her Millennium Clock facility. [S1E4 · notes 35] Will was shown to be responsible for Judd's death, using a modified film projector to hypnotize Judd into hanging himself, believing Judd was part of Cyclops. [S1E6 · notes 55] Lady Trieu treated Angela by flushing the Nostalgia out of her with cerebrospinal fluid through tubes connected to a host whom Angela believed was Will. [S1E7 · notes 59] Trieu said she knew of a Kavalry plot to capture and destroy Manhattan so that they could become like him, and she claimed that activating the Clock within the hour would save humanity. [S1E7 · notes 63] Cal found Angela at home rummaging for a hammer, and she called him "Jon" and proceeded to bash his head in. [S1E7 · notes 64] Manhattan explained that after leaving Earth in 1985 he had been on Europa creating life and had made clones of Phillips and Crookshanks. [S1E8 · notes 72, 73] In 2019, Manhattan told Angela that he was aware of the Seventh Kavalry's plan to capture him. [S1E8 · notes 75] After the Game Warden left, Veidt discovered a horseshoe baked into the anniversary cake and began to use it to escape. [S1E8 · notes 77] Trieu, who was Veidt's daughter, told him in 2008 that she knew he had engineered the 1985 squid attack, though it had not brought lasting world peace. [S1E9 · notes 80] Veidt spelled out "SAVE ME DAUGHTER" with the clones' bodies for her probe to capture, and he was encased in gold for the return trip. [S1E9 · notes 82]

**Where you left off**

Trieu revived Veidt with an hour left before the Millennium Clock activated, and he was appalled that she had cloned her mother Bian. [S1E9 · notes 83] Angela went to her pool, ate the unbroken egg, and prepared to walk on water across the swimming pool. [S1E9 · notes 84]

**Removed after the final review**

- Line 3 · That night Will woke beside the road to find the car overturned and everyone in it shot dead except an infant girl, whom he picked up, calmed and carried away from Tulsa.
  The evidence does not establish the stated exception (notes 3)
- Line 5 · Angela drove to a tree and found Judd's lynched body hanging there, with the old man in the wheelchair waiting for her.
  Unsignalled return to an earlier episode (notes 7)
- Line 10 · After finding Angela's smashed car, Angela secretly pocketed a pill bottle belonging to Will and later gave it to Wade with the Ku Klux Klan outfit from Judd's closet, asking him to have the pills analyzed.
  Note 33 says Laurie found next to smashed car, not Angela finding it; also 'after finding' wording misattributes. (notes 33, 34)

### The Bear S1E8 (repeat) · $0.019186

Unavailable. Unsafe or missing prose. No recap published.

The prose guard rejected the draft before sentence review. No individual lines were removed.

## 30-second

| Request | Result | USD | Notes USD | Time | Checks | Dropped |
|---|---|---:|---:|---:|---:|---:|
| The Bear S1E8 | Pass | $0.024655 | $0.000000 | 8.7s | 2 | 2 |
| Breaking Bad S4E10 | Pass | $0.010901 | $0.000000 | 5.0s | 1 | 0 |
| Breaking Bad S5E8 | Pass | $0.020026 | $0.000000 | 8.7s | 2 | 1 |
| Severance S2E7 | Pass | $0.008544 | $0.000000 | 3.8s | 1 | 0 |
| Baby Reindeer S1E7 | Pass | $0.009386 | $0.000000 | 4.0s | 1 | 0 |
| Watchmen S1E9 | Pass | $0.014825 | $0.000000 | 8.0s | 2 | 2 |
| The Bear S1E8 (repeat) | Pass (cache) | $0.000000 | $0.000000 | 0.1s | 0 | 2 |

7/7 eligible. $0.088336 total, $0.012619 per attempt and $0.012619 per eligible recap, including failures.

### The Bear S1E8 · $0.024655

**Premise**

Carmy operates the shop with manager Richie Jerimovich, baker Marcus Brooks, cooks Tina Marrero and Ebraheim, and handyman Neil Fak. [S1E1 · notes 3]

**Season 1**

When Fak tells Carmy that replacing a damaged condenser will cost over $5,000, Carmy asks Richie to get the money by selling cocaine one final time. [S1E5 · notes 47] Richie punches one of the men who are fighting, the man loses consciousness and is admitted to a hospital intensive care unit, and Richie is arrested. [S1E8 · notes 76] Marcus, a Baker, returns to The Beef, and Carmy apologizes for his behavior, which Marcus accepts. [S1E8, S1E1 · notes 77, 8]

**Where you left off**

Carmy announces The Beef will close so he can open The Bear, then joins the crew to dine. [S1E8 · notes 78]

**Removed after the final review**

- Line 2 · Carmy hires Sydney as a proper chef to work alongside Richie and the staff.
  Note 17 does not say Sydney works alongside Richie and the staff. (notes 3, 17)
- Line 4 · Sydney quits just before opening, blaming Carmy for the chaos.
  Length trim (notes 66)

### Breaking Bad S4E10 · $0.010901

**Premise**

Walt White is a dissatisfied Albuquerque chemistry teacher who works a second job at a car wash to support his pregnant wife Skyler and son Walter Jr. [S1E1 · notes 1]

**Season 1**

Walt agrees to cook meth while Jesse sells it. [S1E6 · notes 49]

**Season 2**

Walt lets Jane die to keep Jesse loyal. [S2E12 · notes 187]

**Season 3**

Skyler tells her attorney that Walt makes meth but declines to go to the police. [S3E3 · notes 225]

**Season 4**

Jesse kills Gale on Walt's order to foil Gus's plot. [S4E1 · notes 349] Joaquin Salamanca shoots and wounds Mike before Jesse shoots and kills him. [S4E10 · notes 445]

**Where you left off**

Jesse then drives Mike and Gus away as the three flee the premises. [S4E10 · notes 446]

No sentences dropped.

### Breaking Bad S5E8 · $0.020026

**Premise**

Walt White, a dissatisfied Albuquerque chemistry teacher, supports his pregnant wife Skyler and son Walter Jr. while working a second job at a car wash. [S1E1 · notes 1]

**Season 1**

Walt agrees with Jesse to cook meth while Jesse sells it. [S1E6 · notes 49]

**Season 2**

Walt lets Jane die to ensure Jesse's loyalty. [S2E12 · notes 187]

**Season 3**

Skyler tells her attorney that Walt makes meth but declines to go to the police. [S3E3 · notes 225]

**Season 4**

Jesse kills Gale on Walt's order to foil Gus' plot. [S4E1 · notes 349]

**Season 5**

Hank, a DEA agent, finds Gale's handwritten note about Walter in Leaves of Grass in the bathroom. [S5E8, S1E1 · notes 566, 9]

**Where you left off**

Hank sees that the handwriting matches and realizes that Walter is Heisenberg. [S5E8 · notes 567]

**Removed after the final review**

- Line 6 · Walt tries to apologize to Mike, and Mike tells him to "Shut the fuck up, and let me die in peace" before he succumbs to his wound a few seconds later.
  Length trim (notes 554)

### Severance S2E7 · $0.008544

**Premise**

A woman awakens on a table in a locked conference room and a voice asks her to join a survey. [S1E1 · notes 1]

**Season 1**

Jame reveals that Lumon intends to sever everyone, and Helly tells the crowd the innies are prisoners. [S1E9 · notes 90, 93]

**Season 2**

Milchick orders Irving into the forest and then calls for his deactivation, which ends Irving's innie life. [S2E4 · notes 137] Gemma knocks Mauer unconscious with a chair, steals his key card and rushes through the hallways until she finds an elevator. [S2E7 · notes 165]

**Where you left off**

Mark finally reawakens, still recalling memories of Gemma. [S2E7 · notes 166]

No sentences dropped.

### Baby Reindeer S1E7 · $0.009386

**Premise**

Donny, a struggling comedian working at a London pub, gives Martha, a stalker, a free cup of tea. [S1E1 · notes 1, 8]

**Season 1**

Martha, who becomes a stalker, bombards Donny with explicit emails and harasses his ex-girlfriend Keeley. [S1E1, S1E2 · notes 3, 10] Donny breaks down on stage confessing his shame, and the video of it goes viral. [S1E6, S1E7 · notes 55, 59] After Martha leaves a voicemail threatening violence, Donny reports her and she is sentenced to prison. [S1E7 · notes 63, 64] Donny quits comedy and moves back into Liz's house at Keeley's urging. [S1E7 · notes 65]

**Where you left off**

Donny breaks down in tears at a bar, forgets his wallet, and the barman gives him a free drink. [S1E7 · notes 66]

No sentences dropped.

### Watchmen S1E9 · $0.014825

**Premise**

In 2019 Tulsa, masked police face the white supremacist Seventh Kavalry, and Chief Judd Crawford puts the whole force onto investigating them. [S1E1 · notes 4]

**Season 1**

Trieu tells Veidt she knows he engineered the squid attack. [S1E9 · notes 80]

**Where you left off**

Angela eats an unbroken egg beside her pool and steps toward the water, and the screen cuts to black as her foot touches it. [S1E9 · notes 84]

**Removed after the final review**

- Line 2 · Angela finds Judd's lynched body hanging from a tree, with an old man in a wheelchair waiting nearby.
  Note 7 never says the lynched body was found by Angela; 'she' is unnamed and the old man is not described as 'nearby'. (notes 7)
- Line 3 · In the near present, Will is shown to be responsible for Judd's death, using a modified film projector to hypnotize Judd into hanging himself because he believed Judd was part of Cyclops.
  Note says Will believes Judd is part of Cyclops? Ambiguous: 'Judd' belief attributed; line says Will believed, note's 'believing' subject unclear. (notes 55)

### The Bear S1E8 (repeat) · $0.000000

**Premise**

Carmy operates the shop with manager Richie Jerimovich, baker Marcus Brooks, cooks Tina Marrero and Ebraheim, and handyman Neil Fak. [S1E1 · notes 3]

**Season 1**

When Fak tells Carmy that replacing a damaged condenser will cost over $5,000, Carmy asks Richie to get the money by selling cocaine one final time. [S1E5 · notes 47] Richie punches one of the men who are fighting, the man loses consciousness and is admitted to a hospital intensive care unit, and Richie is arrested. [S1E8 · notes 76] Marcus, a Baker, returns to The Beef, and Carmy apologizes for his behavior, which Marcus accepts. [S1E8, S1E1 · notes 77, 8]

**Where you left off**

Carmy announces The Beef will close so he can open The Bear, then joins the crew to dine. [S1E8 · notes 78]

**Removed after the final review**

- Line 2 · Carmy hires Sydney as a proper chef to work alongside Richie and the staff.
  Note 17 does not say Sydney works alongside Richie and the staff. (notes 3, 17)
- Line 4 · Sydney quits just before opening, blaming Carmy for the chaos.
  Length trim (notes 66)
