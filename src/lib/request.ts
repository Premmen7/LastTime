import { isIP } from "node:net";
import type { NextRequest } from "next/server";

export const onVercel = () => process.env.VERCEL === "1" && process.env.VERCEL_ENV !== "development";

export function sameOrigin(host?: string | null, origin?: string | null) {
  if (!host || !origin) return false;
  if (onVercel()) return origin === "https://" + host;
  return /^(?:127\.0\.0\.1|localhost)(?::\d+)?$/.test(host) && origin === "http://" + host;
}

export function jsonPost(req: NextRequest) {
  return sameOrigin(req.headers.get("host"), req.headers.get("origin")) &&
    req.headers.get("content-type")?.split(";")[0] === "application/json";
}

// Only Vercel can supply the trusted proxy header in a hosted deployment.
export function visitorIp(peer?: string, forwarded?: string | string[]) {
  const value = onVercel() ? (typeof forwarded === "string" ? forwarded.split(",")[0].trim() : undefined) : peer;
  return value && isIP(value) ? value : undefined;
}
// Local Next runs on loopback only.
export const requestIp = (req: NextRequest) =>
  visitorIp("127.0.0.1", req.headers.get("x-vercel-forwarded-for") ?? undefined);

export function visitorId(req: NextRequest) {
  const id = req.cookies.get("lt-visitor")?.value;
  return id && /^[a-f0-9-]{36}$/.test(id) ? id : undefined;
}

// Stop reading as soon as a body passes the limit. Don't trust Content-Length.
export async function boundedText(req: Request, max: number) {
  const chunks: Uint8Array[] = [];
  let size = 0;
  const reader = req.body?.getReader();
  while (reader) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) { await reader.cancel(); return; }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString("utf8");
}
