import { createHash, randomUUID } from "node:crypto";
import type { PoolClient } from "pg";
import type { Choice, Recap } from "./catalog";
import { database } from "./database";
import { currentKey } from "./recap-version";

export const dailyLimit = 50;
const hourlyLimit = 10;
export const digest = (value: string) => createHash("sha256").update(value).digest("hex");
export class DollarLimitError extends Error {}
export type Limit = {limit:"dollars"} | { limit: "daily" } | { limit: "hourly"; retry: number };
type Reader = Pick<PoolClient, "query">;
const midnight = "(date_trunc('day', now() at time zone 'America/Toronto') at time zone 'America/Toronto')";

const monthStart=midnight.replace("'day'","'month'");
export function ceiling(value:string|undefined,fallback:number){
  if(!value?.trim())return fallback;
  return /^\d+(?:\.\d+)?$/.test(value.trim()) && Number.isFinite(Number(value)) ? Number(value) : 0;
}
export async function canSpend(db:Reader,extra=0){
  const day=ceiling(process.env.LASTTIME_DAILY_USD,1.50);
  const month=ceiling(process.env.LASTTIME_MONTHLY_USD,40);
  const {rows:[row]}=await db.query(`select
    coalesce(sum(usd) filter (where created >= ${midnight}),0) + $1::numeric ${extra?'<=':'<'} $2::numeric
    and coalesce(sum(usd),0) + $1::numeric ${extra?'<=':'<'} $3::numeric as allowed
    from lasttime.costs where created >= ${monthStart}`,[extra,day,month]);
  return row.allowed===true;
}

// Serialize only the credit reservation. Release the transaction before calling
// the model. If a worker disappears the unresolved maximum stays charged.
export async function holdCost(db:PoolClient,id:string,maximum:number){
  await db.query("select pg_advisory_xact_lock(767791022)");
  if(!await canSpend(db,maximum))throw new DollarLimitError();
  const result=await db.query(`insert into lasttime.costs(id,cache_key,created,usd,status)
    select id,cache_key,created,$2,'pending' from lasttime.reservations
    where id=$1 and lease_until>now() and created>=${midnight}
    on conflict(id) do update set usd=lasttime.costs.usd+excluded.usd`,[id,maximum]);
  if(!result.rowCount)throw new Error("Expired billing window");
}
export async function settleCost(db:Reader,id:string,maximum:number,actual:number){
  await db.query("update lasttime.costs set usd=greatest(0,usd-$2::numeric+$3::numeric) where id=$1",[id,maximum,actual]);
}

export async function todayUsage(db: Reader = database()) {
  const result = await db.query<{ date: string; usd: number; completed: number }>(`
    select to_char(now() at time zone 'America/Toronto','YYYY-MM-DD') as date,
      coalesce(sum(usd),0)::float8 as usd,
      count(*) filter (where status='complete')::int as completed
    from lasttime.costs where created >= ${midnight}`);
  return result.rows[0];
}

export function cached(key: string, db?: Reader): Promise<Recap | undefined>;
export function cached(key: string[], db?: Reader): Promise<Map<string, Recap>>;
export async function cached(key: string | string[], db: Reader = database()): Promise<Recap | undefined | Map<string, Recap>> {
  // Fetch all saved lengths for one stop in a single read. Never send model logs to the page.
  const { rows } = await db.query<{ cache_key: string; recap: Recap }>(
    "select cache_key, document->'recap' as recap from lasttime.recaps where cache_key=any($1::text[])",
    [(Array.isArray(key) ? key : [key]).filter(currentKey)]);
  return Array.isArray(key) ? new Map(rows.map(row => [row.cache_key, row.recap])) : rows[0]?.recap;
}

type Reservation = { id: string } | { hit: Recap } | { pending: string } | Limit;
export type Progress = "reading" | "writing" | "checking";
export type Failure = "dollars" | "verification" | "timeout" | "api" | "database" | "internal";

// A killed function cannot run a finally block. Reap expired leases on
// polling and admission, even when the original visitor has closed the tab.
async function expire(db: Reader, id?: string) {
  await db.query(`with expired as (
    update lasttime.reservations set stage='failed', failure='timeout', finished=now(), lease_until=null
    where lease_until<=now() and ($1::text is null or id=$1) returning id
  ) update lasttime.costs set status='failed' where status='pending' and id in (select id from expired)`,[id ?? null]);
}

export async function status(id: string, db: Reader = database(), fresh?: (key:string)=>Promise<boolean>) {
  const read = async () => (await db.query<{
    stage: Progress | "complete" | "failed"; failure: Failure; expired: boolean; cache_key: string;
  }>("select stage,failure,lease_until<=now() expired,cache_key from lasttime.reservations where id=$1",[id])).rows[0];
  let row = await read();
  if (row?.expired) { await expire(db,id); row = await read(); }
  if (!row) return;
  if (row.stage === "complete") {
    if(fresh && !await fresh(row.cache_key))return;
    return {recap:await cached(row.cache_key,db)};
  }
  if (row.stage === "failed") return { failure: row.failure };
  return { stage: row.stage };
}

// Caller holds a short transaction. Serialize admission across all replicas,
// then release the database connection before any model request.
export async function reserve(db: PoolClient, key: string, visitor: string, ip: string): Promise<Reservation> {
  const saved = await cached(key, db);
  if (saved) return { hit: saved };
  await db.query("select pg_advisory_xact_lock(767791022)");
  // A worker may have finished between our first read and acquiring the lock.
  const hit = await cached(key, db);
  if (hit) return { hit };
  await expire(db);
  await db.query(`delete from lasttime.reservations
    where created < ${midnight} and created <= now() - interval '1 hour'`);
  const visitorHash = digest(visitor);
  const ipHash = digest(ip.replace(/^::ffff:/i, ""));
  const { rows: [counts] } = await db.query<{
    busy: string | null; daily: number; visitor_retry: number | null; ip_retry: number | null;
  }>(`
    select max(id) filter(where cache_key=$1 and lease_until>now()) as busy,
      count(*) filter (where created >= ${midnight} and (stage<>'failed' or exists
        (select 1 from lasttime.costs c where c.id=r.id and c.usd>0)))::int as daily,
      (array_agg(ceil(extract(epoch from created + interval '1 hour' - now()))::int order by created desc)
        filter (where visitor=$2 and created>now()-interval '1 hour'))[$4::int] as visitor_retry,
      (array_agg(ceil(extract(epoch from created + interval '1 hour' - now()))::int order by created desc)
        filter (where ip=$3 and created>now()-interval '1 hour'))[$4::int] as ip_retry
    from lasttime.reservations r`, [key, visitorHash, ipHash, hourlyLimit]);
  if (counts.busy) return { pending: counts.busy };
  if (!await canSpend(db)) return {limit:"dollars"};
  if (counts.daily >= dailyLimit) return { limit: "daily" };
  const retry = Math.max(counts.visitor_retry ?? 0, counts.ip_retry ?? 0);
  if (retry) return { limit: "hourly", retry };
  const id = randomUUID();
  await db.query(`insert into lasttime.reservations(id, visitor, ip, cache_key, lease_until,stage)
    values ($1,$2,$3,$4,now()+interval '285 seconds','reading')`, [id, visitorHash, ipHash, key]);
  return { id };
}

export async function recordCost(db: Reader, id: string, usd: number, status: "pending" | "complete" | "failed") {
  await db.query(`insert into lasttime.costs(id, cache_key, created, usd, status)
    select id, cache_key, created, $2, $3 from lasttime.reservations where id=$1
    on conflict (id) do update set usd=greatest(lasttime.costs.usd,excluded.usd), status=excluded.status`, [id, usd, status]);
}

export async function finish(db: PoolClient, id: string, usd: number, document?: { recap: Recap },
  failure: Failure = "internal") {
  const claimed = await db.query(`update lasttime.reservations set stage=$2, failure=$3, finished=now(),lease_until=null
    where id=$1 and lease_until>now() returning id`,[id,document ? "complete" : "failed",document ? null : failure]);
  if (!claimed.rowCount) { await expire(db,id); return; }
  if (document) await db.query(`insert into lasttime.recaps(cache_key,document)
    select cache_key,$2::jsonb from lasttime.reservations where id=$1 on conflict do nothing`, [id, document]);
  await recordCost(db, id, usd, document ? "complete" : "failed");
}

export type Report = { created: Date; reason: "spoiler" | "mistake"; note: string; name: string; slug: string; season: number; episode: number; length: Choice["length"] };
// The newest reports, for the admin page. The key names the stop each is about.
export async function recentReports(db: Reader = database()): Promise<Report[]> {
  const { rows } = await db.query<Report>(`
    select r.created,r.reason,r.note,coalesce(s.name,k[1]) as name,k[1] as slug,k[2]::int as season,k[3]::int as episode,k[4] as length
    from (select *,regexp_match(cache_key,'-[a-f0-9]{64}-([a-z0-9-]+)-S([0-9]+)E([0-9]+)-(short|standard|detailed)$') k
      from lasttime.reports order by created desc limit 50) r
    left join lasttime.show_sources s on s.slug=k[1] where k is not null order by r.created desc`);
  return rows;
}
export async function reportProblem(key: string, reason: string, note: string, db: Reader = database()) {
  const result = await db.query(`insert into lasttime.reports(id,cache_key,reason,note)
    select $1,cache_key,$3,$4 from lasttime.recaps where cache_key=$2`, [randomUUID(), key, reason, note]);
  return result.rowCount === 1;
}
