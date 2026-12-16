import type { NextRequest } from "next/server";

// Next can normalize 127.0.0.1 to localhost in nextUrl. Match the browser's
// origin against the original loopback Host (including the actual dev port).
export function localPost(req: NextRequest) {
  const host = req.headers.get("host") ?? "";
  return /^(?:127\.0\.0\.1|localhost)(?::\d+)?$/.test(host) &&
    req.headers.get("origin") === "http://" + host &&
    req.headers.get("content-type")?.split(";")[0] === "application/json";
}
