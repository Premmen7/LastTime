import type { NextApiRequest, NextApiResponse } from "next";
import { localOrigin } from "@/lib/request";
import { parseChoice } from "@/lib/episodes";
import { getRecap } from "@/lib/recaps";

// The Node API route exposes the actual peer on the direct local server.
// Client-supplied forwarding headers must never select the quota bucket.
export default async function recap(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).end();
  }
  if (!localOrigin(req.headers.host, req.headers.origin) ||
    req.headers["content-type"]?.split(";")[0] !== "application/json")
    return res.status(403).json({ error: "Open LastTime on localhost to continue." });
  const visitor = req.cookies["lt-visitor"];
  if (!visitor || !/^[a-f0-9-]{36}$/.test(visitor))
    return res.status(403).json({ error: "Allow cookies and refresh to request a recap." });
  const ip = req.socket.remoteAddress;
  if (!ip) return res.status(503).json({ error: "Unable to check the hourly limit. Please try again." });
  const q = await parseChoice(req.body);
  if (!q) return res.status(400).json({ error: "Select a valid show, episode and length." });
  try {
    const result = await getRecap(q, visitor, ip);
    if ("limit" in result) {
      if (result.limit === "daily")
        return res.status(429).json({ paused: true, error: "New recaps are paused for today. Saved recaps are still available." });
      res.setHeader("Retry-After", String(result.retry));
      return res.status(429).json({ error: "This browser or network has reached 10 new recaps this hour. Try again in " +
        Math.ceil(result.retry / 60) + " min. Saved recaps are still available." });
    }
    res.setHeader("X-Recap-Cache", result.cached ? "HIT" : "MISS");
    return res.status(200).json(result.recap);
  } catch {
    return res.status(502).json({ error: "We couldn't verify this recap. Please try again." });
  }
}
