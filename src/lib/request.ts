import type { NextRequest } from "next/server";

// Next can normalize 127.0.0.1 to localhost in nextUrl. Match the browser's
// origin against the original loopback Host (including the actual dev port).
export function localOrigin(host?: string | null, origin?: string | null) {
  return /^(?:127\.0\.0\.1|localhost)(?::\d+)?$/.test(host ?? "") && origin === "http://" + host;
}

export function localPost(req: NextRequest) {
  return localOrigin(req.headers.get("host"), req.headers.get("origin")) &&
    req.headers.get("content-type")?.split(";")[0] === "application/json";
}
