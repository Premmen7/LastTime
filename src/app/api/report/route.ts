import { NextRequest } from "next/server";
import { localPost } from "@/lib/request";
import { join } from "node:path";
import { parseChoice } from "@/lib/episodes";
import { saved } from "@/lib/recaps";
import { updateFile } from "@/lib/local-store";

export async function POST(req: NextRequest) {
  if (!localPost(req)) return Response.json({ error: "Open LastTime on localhost to continue." }, { status: 403 });
  const body = await req.json().catch(() => null);
  const choice = await parseChoice(body);
  if (!choice || !["spoiler", "mistake"].includes(body.reason) || typeof body.note !== "string" ||
    body.note.length > 1000 || !await saved(choice)) return new Response(null, { status: 400 });
  const entry = { ...choice, reason: body.reason, note: body.note.trim(), created: new Date().toISOString() };
  updateFile<typeof entry[]>(join(process.cwd(), "data", "reports.json"), [], entries => [...entries, entry]);
  return Response.json({ ok: true }, { status: 201 });
}
