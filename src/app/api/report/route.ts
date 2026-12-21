import { NextRequest } from "next/server";
import { jsonPost } from "@/lib/request";
import { cacheKey, fingerprint } from "@/lib/recap-key";
import { evidence } from "@/lib/recaps";
import { parseChoice } from "@/lib/episodes";
import { reportProblem } from "@/lib/usage";

export async function POST(req: NextRequest) {
  if (!jsonPost(req)) return Response.json({ error: "Open LastTime to continue." }, { status: 403 });
  const body = await req.json().catch(() => null);
  const choice = await parseChoice(body);
  if (!choice || !["spoiler", "mistake"].includes(body.reason) || typeof body.note !== "string" ||
    body.note.length > 1000) return new Response(null, { status: 400 });
  const saved = await reportProblem(cacheKey(choice,fingerprint(await evidence(choice))), body.reason, body.note.trim());
  if (!saved) return new Response(null, { status: 400 });
  return Response.json({ ok: true }, { status: 201 });
}
