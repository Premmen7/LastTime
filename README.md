# LastTime

LastTime makes spoiler-safe recaps through a selected episode, or a selected film in a series. See [DEPLOY.md](DEPLOY.md) for Supabase setup and Vercel deployment. After database setup, run `npm run dev` and open [LastTime](http://127.0.0.1:3000).

- [Audit coverage](data/audit/REPORT.md) uses an 80-word plot threshold. Imports require at least 80% coverage for each show. Only numbered episodes are selectable.
- The server checks the database cache before reserving capacity. A new recap requires available slots for both the visitor cookie and connecting IP, each limited to 10 in a rolling hour. The site allows 50 per Toronto calendar day. Concurrent requests share a database lease.
- [Admin](http://127.0.0.1:3000/admin) shows today's estimated USD spend on web generations, including billed failures. Sessions last one hour and end when the password changes. Five wrong passwords from one network, or 30 sitewide in an hour, pause sign-in. Unbilled failures release capacity.
- Job state and verification diagnostics live in `lasttime.reservations`. Unsafe sentences are removed before review. Lines that fail review get one repair and one more check, then are deleted if still unsupported. A recap with an empty season or no ending is not published. Failed and expired jobs release both hourly slots, while billed failures still count toward the daily cap.
- `npm test` checks source coverage, generation and request handling with local audits. `npm run test:db` exercises the database in a transaction. Neither test makes paid model calls.
- The offline audit and recap scripts still use ignored local files. Deployed requests never write to the filesystem.
