# Deploy LastTime from this checkout

Use Node.js 24 in the repository root. The commands below deploy the local checkout without a Git push.

## 1. Supabase

1. Create a [free project](https://supabase.com/dashboard/new). Choose a region near your Vercel functions and save the database password in your password manager.
2. Open **Connect → Transaction pooler**. Copy the [shared pooler URI](https://supabase.com/docs/guides/database/connecting-to-postgres) on port 6543. Keep the full username and host. Replace the password placeholder with the URL-encoded database password. Omit query parameters.
3. In `.env.local`, add that URI as `SUPABASE_DB_URL`. Keep `ANTHROPIC_API_KEY` and a strong `ADMIN_PASSWORD`. Use [the template](.env.example) for variable names. All three are server secrets.
4. Run `npm ci`. On a fresh checkout, run `npm run audit:shows -- --resume` to fetch the ignored source files. The current checkout already has them.
5. Run `npm run db:setup`, then `npm run test:db`. Setup creates the private schema, refreshes the 20 audits and imports existing local web records without duplicating them. It is safe to repeat. The database test rolls back its test records.

## 2. Vercel

For an existing project, apply [002_recap_jobs.sql](supabase/migrations/002_recap_jobs.sql) in the Supabase SQL editor before deploying the job worker. Fresh setup runs both migrations. The recap route needs Fluid compute and uses a 300-second function limit. Its POST starts work after responding. GET only polls the job by ID.

1. Run `npx vercel@latest login`, then [`npx vercel@latest link`](https://vercel.com/docs/cli/link). Choose your account, create a new project named `lasttime` and use the current directory. Keep the Next.js defaults and Node.js 24.
2. In the project's [Environment Variables](https://vercel.com/docs/environment-variables/managing-environment-variables), add the three values above for **Production**. Mark them sensitive. Keep system environment variables exposed to the application so it can detect Vercel. Use a separate database and credentials for previews if needed.
3. Run [`npx vercel@latest --prod`](https://vercel.com/docs/cli/deploy) when ready to publish. Open the production URL, check for 20 shows, and sign in at `/admin`. Opening a saved recap twice should leave the cost unchanged.

The driver verifies Supabase over TLS using the [public Supabase CA](https://supabase.com/docs/guides/platform/ssl-enforcement) bundled in `src/lib/supabase-ca.ts`. No extra certificate setup is needed. To refresh the catalog, rerun the local audit without `--resume` and repeat setup. Monitor [free-plan usage](https://supabase.com/docs/guides/platform/billing-on-supabase) and Anthropic billing separately.
