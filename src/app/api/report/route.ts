import { NextRequest } from "next/server";
import { boundedText, jsonPost, requestIp, visitorId } from "@/lib/request";
import { cacheKey, fingerprint } from "@/lib/recap-key";
import { claim } from "@/lib/limits";
import { transaction } from "@/lib/database";
import { evidence } from "@/lib/recaps";
import { parseChoice } from "@/lib/episodes";
import { reportProblem } from "@/lib/usage";

const reply = (error: string, status: number, headers = {}) =>
  Response.json({ error }, { status, headers: { "Cache-Control": "no-store", ...headers } });

export async function POST(req: NextRequest) {
  if (!jsonPost(req)) return reply("Open LastTime to continue.", 403);
  const visitor = visitorId(req), ip = requestIp(req);
  if (!visitor || !ip) return reply("Allow cookies and refresh to send a report.", 403);
  const text = await boundedText(req, 8192);
  if (text === undefined) return reply("That note is too long.", 413);
  let body;
  try { body = JSON.parse(text); } catch { return reply("Invalid report.", 400); }
  try {
    const choice = await parseChoice(body);
    if (!choice || !["spoiler", "mistake"].includes(body.reason) || typeof body.note !== "string" ||
      body.note.length > 1000) return reply("Invalid report.", 400);
    // Count the report before loading any episode sources.
    const wait = await transaction(db => claim(db, "report", ip, visitor));
    if (wait) return reply("Too many reports right now. Please try again later.", 429, { "Retry-After": String(wait) });
    const saved = await reportProblem(cacheKey(choice, fingerprint(await evidence(choice))), body.reason, body.note.trim());
    if (!saved) return reply("This recap has changed. Refresh the page and try again.", 409);
    return Response.json({ ok: true }, { status: 201 });
  } catch {
    console.error("report request failed");
    return reply("Couldn’t save your report. Please try again.", 503);
  }
}
