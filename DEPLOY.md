# Deploy LastTime from this checkout

Use Node.js 24 in the repository root. **Pushing to `main` also deploys to production.** The commands below deploy the local checkout without a Git push.

## 1. Supabase

1. Create a [free project](https://supabase.com/dashboard/new). Choose a region near your Vercel functions and save the database password in your password manager.
2. Open **Connect → Transaction pooler**. Copy the [shared pooler URI](https://supabase.com/docs/guides/database/connecting-to-postgres) on port 6543. Keep the full username and host. Replace the password placeholder with the URL-encoded database password. Omit query parameters.
3. In `.env.local`, add that URI as `SUPABASE_DB_URL`. Keep `ANTHROPIC_API_KEY` and a strong `ADMIN_PASSWORD`. Use [the template](.env.example) for variable names. All three are server secrets.
4. Set `LASTTIME_CONTACT` to `https://github.com/Premmen7/LastTime/issues` in `.env.local` and on Vercel. It appears in the User-Agent sent to source APIs. Set `LASTTIME_DAILY_USD` and `LASTTIME_MONTHLY_USD` to the approved caps for new generation. If unset, the defaults in `src/lib/usage.ts` apply. Zero pauses spending. The spending day and month begin at midnight Toronto time. Unconfirmed requests retain a conservative reservation until reconciled.
5. Run `npm ci`. On an existing installation, run `npx tsx scripts/sources/migrate.ts` for migrations 004 to 006. They are safe to rerun. Apply them before deploying: sign-in, reports and search stay closed without 005, and the library does not load without 006. For a fresh database, run `npm run db:setup` for all six migrations in order, `001_lasttime.sql`, `002_recap_jobs.sql`, `003_episode_notes.sql`, `004_sources.sql`, `005_access_limits.sql` and `006_film_series.sql` in `supabase/migrations/`.
6. Run `npx tsx scripts/sources/seed.ts data/seed-shows.json --check` to read sources and report coverage without touching the database. Run it without `--check` to save the results and update [coverage](data/audit/COVERAGE.md). Responses stay in the ignored `data/source-cache/` folder for seven days, so a repeat resumes quickly. Run one import at a time. Do the same with `data/seed-films.json`, but only after deploying a build that supports films. No AI is called by the seed.
7. Run `npm run check` and `npm run test:db` after seeding. Test writes roll back. Use `npm run dev` for local testing.

### Paid recap benchmarks

Use `npm run test:recaps -- --run=NAME --cap=USD` with a unique run name and an approved cap of at most $1.50 for a new benchmark. It tests Standard, Detailed and 30-second recaps for seven TV stops, including a repeat, and two film series. Reuse the same name to resume. The cap covers everything already spent under that name. Records and budget reservations stay in ignored local JSON files. These local tests do not go through production admission or write to the site's cost table.

## 2. Vercel

The recap and import routes use Fluid compute with a 300-second function limit. POST starts background work after responding. GET only polls the job by ID.

1. Run `npx vercel@latest login`, then [`npx vercel@latest link`](https://vercel.com/docs/cli/link). Choose your account, create a new project named `lasttime` and use the current directory. Keep the Next.js defaults and Node.js 24.
2. In the project's [Environment Variables](https://vercel.com/docs/environment-variables/managing-environment-variables), add the six values above for **Production**. Mark the three secrets sensitive. The build computes the pipeline fingerprint automatically. Keep system environment variables exposed to the application so it can detect Vercel. Use a separate database and credentials for previews if needed.
3. Run [`npx vercel@latest --prod`](https://vercel.com/docs/cli/deploy) when ready to publish. Open the production URL, check the library and TVmaze search, and sign in at `/admin`. Opening a saved recap twice should leave the cost unchanged.

The driver verifies Supabase over TLS using the [public Supabase CA](https://supabase.com/docs/guides/platform/ssl-enforcement) bundled in `src/lib/supabase-ca.ts`. No extra certificate setup is needed. To refresh the catalog, rerun the seed after seven days. Monitor [free-plan usage](https://supabase.com/docs/guides/platform/billing-on-supabase) and Anthropic billing separately.
