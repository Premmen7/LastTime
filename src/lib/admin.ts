import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { PoolClient } from "pg";
import { database } from "./database";
import { claim, clear } from "./limits";

export const sessionName = "lt-admin";
export const sessionSeconds = 3600;
type Reader = Pick<PoolClient, "query">;

function equal(a: string, b: string) {
  const hash = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(hash(a), hash(b));
}
// The cookie is random and reveals nothing about the password. Keying the stored
// hash with the password ends every session when the password changes.
const stored = (token: string, secret: string) =>
  createHmac("sha256", secret).update("lasttime-admin:" + token).digest("hex");

export async function login(db: Reader, password: string, ip: string): Promise<{ token: string } | { wait: number }> {
  const wait = await claim(db, "login", ip);
  if (wait) return { wait };
  const secret = process.env.ADMIN_PASSWORD;
  if (!secret || !equal(password, secret)) return { wait: 0 };
  await clear(db, "login", ip);
  const token = randomBytes(32).toString("base64url");
  await db.query("delete from lasttime.admin_sessions where expires<=now()");
  await db.query("insert into lasttime.admin_sessions(token,expires) values ($1,now()+$2::int*interval '1 second')",
    [stored(token, secret), sessionSeconds]);
  return { token };
}

export async function authorized(token?: string, db: Reader = database()) {
  const secret = process.env.ADMIN_PASSWORD;
  if (!secret || !token || !/^[\w-]{43}$/.test(token)) return false;
  const { rowCount } = await db.query("select 1 from lasttime.admin_sessions where token=$1 and expires>now()",
    [stored(token, secret)]);
  return rowCount === 1;
}

export async function logout(token?: string, db: Reader = database()) {
  const secret = process.env.ADMIN_PASSWORD;
  if (secret && token) await db.query("delete from lasttime.admin_sessions where token=$1", [stored(token, secret)]);
}
