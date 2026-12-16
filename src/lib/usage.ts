import { createHash, randomUUID } from "node:crypto";
import type { PoolClient } from "pg";
import type { Recap } from "./catalog";
import { database } from "./database";

export const dailyLimit = 200;
const hourlyLimit = 10;
export const digest = (value: string) => createHash("sha256").update(value).digest("hex");
export type Limit = { limit: "daily" } | { limit: "hourly"; retry: number };
type Reader = Pick<PoolClient, "query">;
const midnight = "(date_trunc('day', now() at time zone 'America/Toronto') at time zone 'America/Toronto')";

export async function todayUsage(db: Reader = database()) {
  const result = await db.query<{ date: string; usd: number; completed: number }>(`
    select to_char(now() at time zone 'America/Toronto','YYYY-MM-DD') as date,
      coalesce(sum(usd),0)::float8 as usd,
      count(*) filter (where status='complete')::int as completed
    from lasttime.costs where created >= ${midnight}`);
  return result.rows[0];
}

export async function cached(key: string, db: Reader = database()): Promise<Recap | undefined> {
  const result = await db.query<{ recap: Recap }>(
    "select document->'recap' as recap from lasttime.recaps where cache_key=$1", [key]);
  return result.rows[0]?.recap;
}

type Reservation = { id: string } | { hit: Recap } | { pending: true } | Limit;

// Caller holds a short transaction. Serialize admission across all replicas,
// then release the database connection before any model request.
export async function reserve(db: PoolClient, key: string, visitor: string, ip: string): Promise<Reservation> {
  await db.query("select pg_advisory_xact_lock(767791022)");
  const hit = await cached(key, db);
  if (hit) return { hit };
  await db.query(`delete from lasttime.reservations
    where created < ${midnight} and created <= now() - interval '1 hour'`);
  const visitorHash = digest(visitor);
  const ipHash = digest(ip.replace(/^::ffff:/i, ""));
  const { rows: [counts] } = await db.query<{
    busy: boolean; daily: number; visitor_retry: number | null; ip_retry: number | null;
  }>(`
    select bool_or(cache_key=$1 and lease_until>now()) as busy,
      count(*) filter (where created >= ${midnight})::int as daily,
      (array_agg(ceil(extract(epoch from created + interval '1 hour' - now()))::int order by created desc)
        filter (where visitor=$2 and created>now()-interval '1 hour'))[$4::int] as visitor_retry,
      (array_agg(ceil(extract(epoch from created + interval '1 hour' - now()))::int order by created desc)
        filter (where ip=$3 and created>now()-interval '1 hour'))[$4::int] as ip_retry
    from lasttime.reservations`, [key, visitorHash, ipHash, hourlyLimit]);
  if (counts.busy) return { pending: true };
  if (counts.daily >= dailyLimit) return { limit: "daily" };
  const retry = Math.max(counts.visitor_retry ?? 0, counts.ip_retry ?? 0);
  if (retry) return { limit: "hourly", retry };
  const id = randomUUID();
  await db.query(`insert into lasttime.reservations(id, visitor, ip, cache_key, lease_until)
    values ($1,$2,$3,$4,now()+interval '6 minutes')`, [id, visitorHash, ipHash, key]);
  return { id };
}

export async function recordCost(db: Reader, id: string, usd: number, status: "pending" | "complete" | "failed") {
  await db.query(`insert into lasttime.costs(id, cache_key, created, usd, status)
    select id, cache_key, created, $2, $3 from lasttime.reservations where id=$1
    on conflict (id) do update set usd=excluded.usd, status=excluded.status`, [id, usd, status]);
}

export async function finish(db: PoolClient, id: string, usd: number, document?: { recap: Recap }) {
  if (!document && !usd) {
    await db.query("delete from lasttime.reservations where id=$1", [id]);
    return;
  }
  if (document) await db.query(`insert into lasttime.recaps(cache_key,document)
    select cache_key,$2::jsonb from lasttime.reservations where id=$1 on conflict do nothing`, [id, document]);
  await recordCost(db, id, usd, document ? "complete" : "failed");
  await db.query("update lasttime.reservations set lease_until=null where id=$1", [id]);
}

export async function reportProblem(key: string, reason: string, note: string, db: Reader = database()) {
  const result = await db.query(`insert into lasttime.reports(id,cache_key,reason,note)
    select $1,cache_key,$3,$4 from lasttime.recaps where cache_key=$2`, [randomUUID(), key, reason, note]);
  return result.rowCount === 1;
}
