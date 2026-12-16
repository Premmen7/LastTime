import { Pool, type PoolClient } from "pg";
import { supabaseCA } from "./supabase-ca";

// Only server entry points import the driver. The shared Supabase transaction
// pooler handles connection reuse across Vercel instances. No named statements.
const state = globalThis as typeof globalThis & { lasttimePool?: Pool };
export function database() {
  if (state.lasttimePool) return state.lasttimePool;
  const connectionString = process.env.SUPABASE_DB_URL;
  if (!connectionString) throw new Error("SUPABASE_DB_URL is missing.");
  let url: URL;
  try { url = new URL(connectionString); }
  catch { throw new Error("Invalid SUPABASE_DB_URL. Check the URI in your server environment."); }
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (!["postgres:", "postgresql:"].includes(url.protocol) || !url.password || url.hash)
    throw new Error("Invalid SUPABASE_DB_URL. Use the pooler URI with a URL-encoded password.");
  // Keep certificate verification on regardless of pasted driver options.
  url.search = "";
  const pool = new Pool({
    connectionString: url.href, ssl: local ? false : { rejectUnauthorized: true, ca: supabaseCA },
    max: 2, idleTimeoutMillis: 5000, connectionTimeoutMillis: 10000,
    allowExitOnIdle: true,
  });
  pool.on("error", () => console.error("Idle database connection closed."));
  state.lasttimePool = pool;
  return pool;
}

export async function closeDatabase() {
  const pool = state.lasttimePool;
  delete state.lasttimePool;
  await pool?.end();
}

export async function transaction<T>(work: (client: PoolClient) => Promise<T>) {
  const db = await database().connect();
  try {
    await db.query("begin");
    const result = await work(db);
    await db.query("commit");
    return result;
  } catch (err) {
    await db.query("rollback").catch(() => {});
    throw err;
  } finally {
    db.release();
  }
}
