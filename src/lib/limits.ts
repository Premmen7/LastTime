import type { PoolClient } from "pg";
import { digest } from "./usage";

type Rule = { by: "ip" | "visitor" | "all"; max: number; minutes: number };
// Count in Postgres. Memory isn't shared between Vercel instances.
export const limits = {
  login: [{ by: "ip", max: 5, minutes: 15 }, { by: "all", max: 30, minutes: 60 }],
  report: [{ by: "ip", max: 5, minutes: 60 }, { by: "visitor", max: 5, minutes: 60 }, { by: "all", max: 100, minutes: 1440 }],
  search: [{ by: "ip", max: 120, minutes: 60 }],
} satisfies Record<string, Rule[]>;
export type Kind = keyof typeof limits;
type Reader = Pick<PoolClient, "query">;
const hashed = (ip: string) => digest(ip.replace(/^::ffff:/i, ""));

// Records the try before it is judged, so parallel requests can't slip past.
// Returns 0 when allowed, otherwise the seconds to wait. Refused tries are not
// recorded and never extend the wait. Run inside a short transaction.
export async function claim(db: Reader, kind: Kind, ip: string, visitor?: string) {
  const who = { ip: hashed(ip), visitor: visitor ? digest(visitor) : null, all: null };
  await db.query("select pg_advisory_xact_lock(767791024,$1::int)", [Object.keys(limits).indexOf(kind)]);
  // Only this kind is locked, so only this kind is cleaned up.
  await db.query("delete from lasttime.attempts where kind=$1 and created<=now()-interval '1 day'", [kind]);
  let wait = 0;
  for (const { by, max, minutes } of limits[kind] as Rule[]) {
    const { rows } = await db.query<{ wait: number }>(`
      select ceil(extract(epoch from created+$2::int*interval '1 minute'-now()))::int as wait
      from lasttime.attempts where kind=$1 and created>now()-$2::int*interval '1 minute'
        and ($3::text='all' or ($3::text='ip' and ip=$4::text) or ($3::text='visitor' and visitor=$4::text))
      order by created desc offset $5::int limit 1`, [kind, minutes, by, who[by], max - 1]);
    wait = Math.max(wait, rows[0]?.wait ?? 0);
  }
  if (!wait) await db.query("insert into lasttime.attempts(kind,ip,visitor) values ($1,$2,$3)", [kind, who.ip, who.visitor]);
  return wait;
}

export async function clear(db: Reader, kind: Kind, ip: string) {
  await db.query("delete from lasttime.attempts where kind=$1 and ip=$2", [kind, hashed(ip)]);
}
