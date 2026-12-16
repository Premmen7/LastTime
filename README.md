# LastTime

The local server uses the five show audits in `data/audit/`. Set `ANTHROPIC_API_KEY` and a strong, unique `ADMIN_PASSWORD` in the ignored `.env.local` file. Open [Admin](http://127.0.0.1:3000/admin) to see estimated USD spend for today. Sign-in is disabled if the password is missing. Sessions expire after one hour.

## Recap limits and costs

- A new generation needs an available slot for both the visitor cookie and the connecting IP. Each gets 10 in a rolling hour. The site gets 200 per calendar day in Toronto. Cached recaps and concurrent requests for the same recap use no extra slots.
- Each generation counts toward the day it starts. A failure before any billed response returns the slot. Billed failures count toward both limits and spend.
- `data/costs.json` stores one running total per generation using the model rates in `scripts/recap/engine.ts`. The initial log imports existing web recaps. The dashboard includes drafting, verification and repairs. It excludes offline script runs.
- This setup assumes one local Node process with persistent disk. The API uses the socket address and ignores forwarded IP headers. A deployment behind a proxy needs a trusted client IP source. Multiple processes or replicas need shared atomic quota and cost storage.

Run the offline tests from the repository root with `scripts/audit/node_modules/.bin/tsx --test scripts/web/usage.test.ts` after installing the audit dependencies.

## Local development

```bash
npm run dev
```

Open [LastTime](http://127.0.0.1:3000) in your browser.
