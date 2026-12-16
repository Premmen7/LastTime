import { isIP } from "node:net";
import type { NextRequest } from "next/server";

const onVercel = () => process.env.VERCEL === "1" && process.env.VERCEL_ENV !== "development";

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
