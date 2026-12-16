import { NextRequest } from "next/server";
import { localPost } from "@/lib/request";
import { parseChoice } from "@/lib/episodes";
import { getRecap } from "@/lib/recaps";

export const runtime = "nodejs";
export async function POST(req: NextRequest) {
  if (!localPost(req)) return Response.json({ error: "Open LastTime on localhost to continue." }, { status: 403 });
  const visitor = req.cookies.get("lt-visitor")?.value;
  if (!visitor || !/^[a-f0-9-]{36}$/.test(visitor))
    return Response.json({ error: "Allow cookies and refresh to request a recap." }, { status: 403 });
  const q = await parseChoice(await req.json().catch(() => null));
  if (!q) return Response.json({ error: "Select a valid show, episode and length." }, { status: 400 });
  try {
    const result = await getRecap(q, visitor);
    if ("retry" in result) return Response.json({ error: "You've reached 10 new recaps this hour. Try again in " +
      Math.ceil(result.retry / 60) + " min. Saved recaps are still available." },
      { status: 429, headers: { "Retry-After": String(result.retry) } });
    return Response.json(result.recap, { headers: { "Cache-Control": "no-store", "X-Recap-Cache": result.cached ? "HIT" : "MISS" } });
  } catch {
    return Response.json({ error: "We couldn't verify this recap. Please try again." }, { status: 502 });
  }
}
