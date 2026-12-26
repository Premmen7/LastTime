# LastTime

Spoiler-safe recaps through the last episode, or the last film in a series, that a viewer finished. Next.js 15 / React 19 / Tailwind 4, Postgres on Supabase (Canada Central), hosted on Vercel Hobby at https://lasttime-phi.vercel.app. Repo: github.com/Premmen7/LastTime.

## Rules

- **Pushing to `main` deploys to production.** Never push to `main` without first telling the owner what is going live.
- **Any test that calls the Anthropic API needs a dollar cap the owner approved first.** State the cap before spending, and run it under the budget guard (`Ledger` in `scripts/recap/budget.ts`).
- **Every recap test covers Standard, Detailed and 30-second.** Never just one length.
- Never raise the daily and monthly spending caps (`LASTTIME_DAILY_USD`, `LASTTIME_MONTHLY_USD`) without the owner's approval. The defaults are in `src/lib/usage.ts`.
- `LASTTIME_CONTACT` is the GitHub issues URL (https://github.com/Premmen7/LastTime/issues). It is sent in the User-Agent to Wikipedia and the other source APIs. Never put an email there.
- Don't change the About page (`src/app/about/page.tsx`). It says what we store, so new features must stay within what it already says.
- Never commit API keys, `.env` files or private data. That includes spending: `verify.ts` and `compare.ts` write test costs into their reports, so take those out before committing. `data/recap-test/*.json` and `data/audit/*.json` are ignored on purpose: they contain licensed source text.

## Commands

Use Node 24. Older versions such as 19 lack `process.loadEnvFile`, which breaks most scripts. On Windows, PowerShell and Git Bash can resolve to different versions, so check `node -v`.

| Command | What it does |
|---|---|
| `npm run dev` | Local site on http://127.0.0.1:3000 |
| `npm run check` | Lint, typecheck and tests. Free. Needs the ignored `data/audit/*.json` files, so it fails on a fresh clone |
| `npm run build` | Production build |
| `npm run test:db` | Database test against `SUPABASE_DB_URL`. Everything is rolled back |
| `npm run test:recaps -- --run=NAME --cap=USD` | **Paid.** 9 stops (7 TV, 2 film series) × 3 lengths. The cap is required and cannot exceed $1.50. Reusing NAME resumes the run, and the cap covers what it already spent |

Other paid scripts, which need the same approval:

- All need `--cap=USD` and stop at that amount: `index.ts`, `benchmark.ts` and `probes.ts` in `scripts/recap/` (up to $5), `premake.ts` ($2), `verify-cost.ts` ($3), `scripts/sources/verify.ts` ($5).
- `premake.ts`, `verify.ts` and `benchmark.ts --save` also save recaps to the live cache.

Script spending is tracked in local ledger files. It does not appear in the site's `costs` table or count toward the site's caps.

## How a recap is made

1. **Sources.** `scripts/sources/` pulls episode lists from TVmaze and plots from Wikipedia and Fandom, only under allowed CC licences. Film series come from Wikipedia article titles listed in `data/seed-films.json`. Requests are limited to one per second per host and cached for 7 days. Visitors can add shows (3/hour per network, 20/day).
2. **Spoiler filter.** `prepare()` in `scripts/recap/sources.ts` keeps episodes up to the stop, and drops sentences with forward references or names that first appear later. Every episode through the stop needs at least 100 words (`MIN_PLOT_WORDS`). `seed.ts` recalculates every title's coverage when it runs, so run it after changing that number.
3. **Notes.** Haiku extracts and checks notes per episode, cached in `episode_notes`. `extractNotes()` then swaps each paraphrase for the original source passages it cites, so a bad paraphrase can't mislead the writer and checker together. It also adds uncited sentences that mention a death, and all of a very short plot. Films skip that selection: `plotNotes()` offers every filtered sentence of the main account, and `filmSelection()` keeps the film at the stop whole and samples the others from start to finish, up to about 240 notes. `showSelection()` gives TV the same room: every note while they fit, then an even share per episode with deaths kept first.
4. **Write.** Sonnet writes the draft from those extracts, citing note numbers.
5. **Prose guard.** `withoutUnsafe()` in `scripts/recap/story.ts` removes sentences with later names, forward references or markup before anyone reviews them, and logs only the reason. `placeLines()` then moves a line to the season its events come from, or back into episode order, unless it or the next line depends on its neighbour. `orderEvents()` puts lines from one episode in the order its plot tells them, comparing only lines from the same source account. If a season or the ending is empty, the writer gets one new try, then `guard()` rejects the draft. `test:recaps` keeps rejected drafts in its ignored local records.
6. **Check.** One Sonnet call reviews the whole draft. If any line fails, Sonnet repairs those lines and one more full check runs. A rejection whose reason is only note numbers is asked once more, and stands unless the second answer supports the line. An unsafe repair is ignored, and the original line is deleted if it still fails. If that would empty a season or the ending, or lose a death that no other line tells, those lines get one more repair and check. Keep the second full check: it catches real errors that the first one misses.
7. **Finish.** `finishStory()` drops unsupported, repeated, out-of-order and over-length lines. It only deletes, never rewrites. The length trim runs last: it cuts the least important lines first (`worth()`), protects deaths, turning points and introductions, and keeps a line that says who the next one is about (`leans()`). The 30-second length also protects the line that introduces the main character. A recap with an empty season or no ending is not published.

Models and version live in `src/lib/recap-version.ts`. The current version is `story-v15-extracts`, with Haiku 5.5 for notes and Sonnet 5.5 for writing and checking.

**Cache warning:** the cache key includes a hash of eight files listed in `scripts/recap/build-hash.ts` (`story`, `roles`, `messages`, `notes`, `sources`, `characters`, `parse`, `recap-version`). Any edit to them, even a comment, makes every saved recap unreachable once deployed, and each one costs money to regenerate.

## The library

- `npx tsx scripts/sources/seed.ts FILE` loads `data/seed-shows.json` or `data/seed-films.json` into the live database. Add `--check` to measure coverage without touching the database. It is free but slow. Responses are kept in the ignored `data/source-cache/`, so run `--check` first and the real import reuses them. Run one at a time.
- A film series is a row in `show_sources` with `kind='film'` and no `tvmaze_id`. Each film is an episode. A season is one film, or a named group such as a Marvel phase. Slugs end in `-films`.
- Film titles are always listed in the picker. Later TV episode titles stay hidden. Never show posters: they belong to the studios. `Poster` in `src/app/ui.tsx` draws a card from the show's seasons and episodes instead.
- Only aired episodes count. Rerun the seed to pick up new episodes, since saved shows are not refreshed automatically.
- When TVmaze and Wikipedia spell a title differently, `matchPosition()` accepts the row by number only if the rest of the season lines up. Keep it strict: a wrong match would leak a later plot.
- One article sometimes covers several parts of a story. `shareArticles()` in `scripts/sources/discover.ts` marks every part but the last `shared`, and `choices()` refuses those as stops, because the article would give away the next part. `scripts/sources/share.ts` adds the marks to shows saved before 2026-12-25.

## The site

- The design idea is a strip of ticks, one per episode, lit up to the viewer’s stop (`Strip` in `src/app/ui.tsx`). Marigold is kept for that stop and the main action. Colours are tokens at the top of `src/app/globals.css`. Headlines are Archivo, recaps are Literata.
- `POST /api/recap` returns a saved recap or reserves a job and runs it with `after()` (300 s function limit, 180 s job limit). `GET /api/recap?job=` only polls.
- Limits live in Postgres, in `src/lib/usage.ts`: 10 new recaps/hour per visitor cookie and per IP, 50/day sitewide, plus the dollar caps. `holdCost()` reserves the worst-case price before each model call and `settleCost()` corrects it afterwards. Days and months start at midnight Toronto time.
- `src/lib/limits.ts` counts admin sign-ins (5 per network per 15 minutes, 30/hour sitewide), reports (5/hour per visitor and per network, 100/day) and title searches (120/hour per network) in `lasttime.attempts`. If the count can't be read, the request is refused.
- Admin sessions are random tokens stored as keyed hashes in `lasttime.admin_sessions`. They last an hour and end on sign-out or when `ADMIN_PASSWORD` changes.
- Don't keep limits in memory. Vercel runs many short-lived instances.
- On Vercel, take the client IP only from `x-vercel-forwarded-for`, through `visitorIp()`. IPs and visitor cookies are stored only as hashes.
- The Origin check in `src/lib/request.ts` stops cross-site browser requests, not scripts. It is not a rate limit.
- `/admin` shows today's cost. `/api/report` saves viewer reports to `lasttime.reports`, and `/admin` lists the newest 50.
- All tables are in the private `lasttime` schema. Migrations in `supabase/migrations/` are applied by hand and must be safe to rerun. Add new ones to `scripts/web/setup.ts`, and apply them before deploying code that needs them.
- Never log connection strings, API responses or source text.

## Status (2026-12-25)

- Deployed on 2026-12-25: `story-v15`, the 100-word minimum, and fresh imports of Game of Thrones and Castlevania (a heading rule had read "Castle" as "Cast" and cut plots short). Migrations 005 and 006 are applied. The 115 recaps saved before that are unreachable, so each is rewritten, and paid for, when someone next opens it.
- **Checking the site can cost money.** Opening a recap that is not saved starts a paid run. Check recap pages with a plain request such as `curl`, which does not run the page.
- Library: 300 shows and 74 film series are visible, 99 shows are hidden (`data/audit/COVERAGE.md`). 225 shows and every film series can be chosen all the way through. 9,623 of 12,594 stops can be recapped. The picker greys out the rest and says how far recaps go (`reach()` in `src/lib/episode-options.ts`). Some titles still stop early because one episode is just short of 100 words (Outlander, The Marvelous Mrs. Maisel).
- `library()` hides a title whose first episode has too little plot text, whatever its coverage (BoJack Horseman, One Piece, Mr. & Mrs. Smith and others).
- **Don't switch to Sonnet 5.6 without a new test.** The v13 run on 5.6 (`v13-sonnet56`) cost about twice as much per recap as v12 on 5.5, and every draft needed a repair. 13 of 15 finished recaps passed. The Bear was cut off by the cap, so it is untested.
- Latest paid test, v15 on Sonnet 5.5 (`v15-fixes`): 18 of 18 passed, at the 100-word minimum. Game of Thrones and the Infinity Saga were tested before the last changes to `showSelection()`, and the last wording of `revisionRules` has not been tried on a new recap. Before it, v14 passed 27 of 27.
- Reading the v14 recaps: films now reach their climax (Dune's final duel, Stark's sacrifice), and no rejected line was called "supported" in its own reason. No Bear recap used the "Let it rip" quote, so that fix is covered only by local tests. The second repair was never needed.
- **A pass does not mean the recap is good.** Reading the v14 recaps turned up flaws the checker allowed. These were fixed after that test:
  - The length trim cut Stark's sacrifice and Jane's death. Both now stay.
  - Two Phase One lines appeared under Phase Two. They now move to Phase One.
  - "The notes show that" and "a Albuquerque" are corrected by `tidy()` before the check.
- `package.json` overrides several indirect packages to clear security warnings. `domutils` 4 breaks cheerio 1.2, so its warnings remain: slow or failed parsing of deeply nested pages during an import. Recheck when cheerio updates.
- Test of the ordering fix on Sonnet 5.5 (`order-fix`, 2026-12-26): 9 of 9 finished recaps passed (Breaking Bad and The Undoing in all lengths, Game of Thrones 30-second). After it, The Undoing 30-second and Standard were rerun with the last rules (name the killer, count finding a body as a death). Detailed was not. Game of Thrones Standard and Detailed have not been tested since `showSelection()` last changed.
- Known and not fixed: 30-second recaps are the weakest length and can miss the premise of a long show (the reader is not told who Jane is). A pronoun can lose its name ("trying to protect her"). The importance rules are word lists, so the trim can still drop a plot point that uses none of those words.
- Earlier release check, on v12 with Sonnet 5.5: 18 of 21 passed (Standard 6/7, Detailed 5/7, 30-second 7/7). See `data/audit/RELEASE-EXTRACTS.md`; the earlier blocked check is `data/audit/RELEASE-CHECK.md`. Its two prose-guard misses, Watchmen S1E9 Standard and The Bear S1E8 Detailed, both passed on v13.
