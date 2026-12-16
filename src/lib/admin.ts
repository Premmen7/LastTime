import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const sessionName = "lt-admin";
export const sessionSeconds = 3600;

function equal(a: string, b: string) {
  const hash = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(hash(a), hash(b));
}

function sign(expires: string, secret: string) {
  return createHmac("sha256", secret).update("lasttime-admin:" + expires).digest("base64url");
}

export function login(password: string) {
  const secret = process.env.ADMIN_PASSWORD;
  if (!secret || !equal(password, secret)) return null;
  const expires = String(Date.now() + sessionSeconds * 1000);
  return expires + "." + sign(expires, secret);
}

export function authorized(token?: string) {
  const secret = process.env.ADMIN_PASSWORD;
  if (!secret || !token) return false;
  const [expires, signature, extra] = token.split(".");
  return extra === undefined && !!signature && Number(expires) > Date.now() &&
    equal(signature, sign(expires, secret));
}
