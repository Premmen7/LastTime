import type { NextApiRequest, NextApiResponse } from "next";
import { sameOrigin, visitorIp } from "@/lib/request";
import { parseChoice } from "@/lib/episodes";
import { getRecap } from "@/lib/recaps";

export const config = { maxDuration: 300 };
export default async function recap(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).end();
  }
  if (!sameOrigin(req.headers.host, req.headers.origin) ||
    req.headers["content-type"]?.split(";")[0] !== "application/json")
    return res.status(403).json({ error: "Open LastTime to continue." });
  const visitor = req.cookies["lt-visitor"];
  if (!visitor || !/^[a-f0-9-]{36}$/.test(visitor))
    return res.status(403).json({ error: "Allow cookies and refresh to request a recap." });
  const ip = visitorIp(req.socket.remoteAddress, req.headers["x-vercel-forwarded-for"]);
  if (!ip) return res.status(503).json({ error: "Unable to check the hourly limit. Please try again." });
  try {
    const q = await parseChoice(req.body);
    if (!q) return res.status(400).json({ error: "Select a valid show, episode and length." });
    const result = await getRecap(q, visitor, ip);
    if ("pending" in result) return res.status(202).json({ pending: true });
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
