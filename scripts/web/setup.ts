import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { loadEnvFile } from "node:process";
import { closeDatabase, transaction } from "../../src/lib/database";
import { digest } from "../../src/lib/usage";
import { episodeId, shows, type Choice } from "../../src/lib/catalog";
import { loadShow } from "../recap/sources";

const root = process.cwd();
const data = join(root, "data");
type Report = Choice & { reason: string; note: string; created: string };
type Cost = Choice & { id: string; usd: number; status: string; created: string };
type Slot = { id: string; at: number; visitor: string; ip: string };
function existing<T>(file: string): T[] {
  const path = join(data, file);
  return existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : [];
}

async function main() {
  if (existsSync(".env.local")) loadEnvFile(".env.local");
  if (!process.env.SUPABASE_DB_URL) throw new Error("Missing SUPABASE_DB_URL");
  // Only import the previous build's catalogue on machines with local audit files.
  // New installations use scripts/sources/seed.ts and do not need legacy JSON.
  const catalog = await Promise.all(shows.filter(s=>existsSync(join(data,"audit",s.file+".json"))).map(async show => {
    const audit = await loadShow(root, show.file);
    const numbered = audit.episodes.filter(e => e.episode !== null);
    const usable = numbered.filter(e => Math.max(e.sources.wikipedia.plotWords, e.sources.fandom.plotWords) >= 80);
    const coverage = usable.length / numbered.length;
    if (!numbered.length || coverage < 0.8 ||
      audit.episodes.filter(e => e.usable).length < audit.episodes.length * 0.8)
      throw new Error("Insufficient coverage for " + show.slug);
    const episodes = numbered.map(({ season, episode, title }) => ({ season, episode, title }));
    return { slug: show.slug, audit, episodes, coverage, seasons: new Set(episodes.map(e => e.season)).size };
  }));
  // Legacy logs retain their original keys. Never restore obsolete recap text
  // into the current cache when refreshing the catalog.
  const legacyKey = (q: Choice) => [q.slug, episodeId(q), q.length].join("-");
  const costs = existing<Cost>("costs.json");
  const reports = existing<Report>("reports.json");
  const directory = join(data, "recaps");
  const reported = new Set(reports.map(legacyKey));
  const archived = (existsSync(directory) ? readdirSync(directory) : [])
    .filter(name => name.endsWith(".json") && reported.has(name.slice(0,-5)))
    .map(name => JSON.parse(readFileSync(join(directory, name), "utf8")));
  const reservations = existing<Slot>("recap-limits.json");
  await transaction(async db => {
    await db.query("select pg_advisory_xact_lock(767791022)");
    await db.query(readFileSync("supabase/migrations/001_lasttime.sql", "utf8"));
    await db.query(readFileSync("supabase/migrations/002_recap_jobs.sql", "utf8"));
    await db.query(readFileSync("supabase/migrations/003_episode_notes.sql", "utf8"));
    await db.query(readFileSync("supabase/migrations/004_sources.sql", "utf8"));
    await db.query(readFileSync("supabase/migrations/005_access_limits.sql", "utf8"));
    await db.query(readFileSync("supabase/migrations/006_film_series.sql", "utf8"));
    for (const show of catalog) {
      await db.query(`insert into lasttime.shows(slug,seasons,episodes,audit,coverage)
        values ($1,$2,$3,$4,$5) on conflict (slug) do update set seasons=excluded.seasons,
        episodes=excluded.episodes, audit=excluded.audit, coverage=excluded.coverage`,
      [show.slug, show.seasons, JSON.stringify(show.episodes), show.audit, show.coverage]);
    }
    for (const doc of archived)
      await db.query("insert into lasttime.recaps(cache_key,created,document) values ($1,$2,$3) on conflict do nothing",
        [legacyKey(doc), doc.created, doc]);
    for (const r of reports)
      await db.query("insert into lasttime.reports(id,cache_key,created,reason,note) values ($1,$2,$3,$4,$5) on conflict do nothing",
        [digest(JSON.stringify(r)), legacyKey(r), r.created, r.reason, r.note]);
    for (const c of costs)
      await db.query("insert into lasttime.costs(id,cache_key,created,usd,status) values ($1,$2,$3,$4,$5) on conflict do nothing",
        [c.id, legacyKey(c), c.created, c.usd, c.status]);
    for (const slot of reservations)
      await db.query("insert into lasttime.reservations(id,created,visitor,ip) values ($1,$2,$3,$4) on conflict do nothing",
        [slot.id, new Date(slot.at), slot.visitor, slot.ip]);
  });
  console.log("Imported or already present", { shows: catalog.length, episodes: catalog.reduce((n,s)=>n+s.episodes.length,0),
    archived: archived.length, reports: reports.length, costs: costs.length, reservations: reservations.length });
}

main().catch(error => {
  // Connection errors may contain credentials. Only display sanitized diagnostics.
  const message = error instanceof Error ? error.message : "";
  console.error(/^(Missing SUPABASE_DB_URL|Invalid SUPABASE_DB_URL|Insufficient coverage for )/.test(message) ? message :
    "Setup failed. Check the connection and local audits. Error code " + (error.code ?? "unknown"));
  process.exitCode = 1;
}).finally(closeDatabase);
