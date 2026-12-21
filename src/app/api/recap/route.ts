import { recapVersion } from "@/lib/recap-version";
import { after, type NextRequest } from "next/server";
import { jsonPost, visitorIp } from "@/lib/request";
import { unavailable } from "../../../../scripts/recap/sources";
import { available, parseChoice } from "@/lib/episodes";
import { admit, runJob, freshKey } from "@/lib/recaps";
import { status, type Failure, type Progress } from "@/lib/usage";

export const runtime = "nodejs";
export const maxDuration = 300;

const reply = (body: unknown, code: number, headers = {}) =>
  Response.json(body, {status:code,headers:{"Cache-Control":"no-store","X-Recap-Version":recapVersion,"X-Recap-Revision":"3",...headers}});
const pending = (job: string, stage: Progress) => reply({job,stage,pending:true},202);
const errorText: Record<Failure,string> = {
  timeout: "This recap took too long. Please try again.",
  verification: unavailable,
  dollars: "We've hit today's limit, saved recaps still work",
  database: "The recap database is temporarily unavailable.",
  api: "The writing or fact-checking service didn’t respond successfully.",
  internal: "We couldn’t finish preparing this recap.",
};
function databaseError() {
  console.error("recap database request failed");
  return reply({error:errorText.database},503);
}

// Status reads can never create work. The opaque job ID is also shared by
// concurrent requests for exactly the same public recap.
export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("job");
  if (!id || !/^[a-f0-9-]{36}$/.test(id)) return reply({error:"Invalid recap request."},400);
  try {
    const result = await status(id,undefined,freshKey);
    if (result?.stage) return pending(id,result.stage);
    if (result?.recap) return reply(result.recap,200,{"X-Recap-Cache":"HIT"});
    if(result?.failure==="dollars")return reply({paused:true,error:errorText.dollars},429);
    if (result?.failure) return reply({error:errorText[result.failure] ?? errorText.internal},422);
    return reply({error:"This recap request expired. Please try again."},410);
  } catch { return databaseError(); }
}

export async function POST(req: NextRequest) {
  if (!jsonPost(req)) return reply({error:"Open LastTime to continue."},403);
  const visitor = req.cookies.get("lt-visitor")?.value;
  if (!visitor || !/^[a-f0-9-]{36}$/.test(visitor))
    return reply({error:"Allow cookies and refresh to request a recap."},403);
  // Local Next runs on loopback only. On Vercel visitorIp uses only the platform header.
  const ip = visitorIp("127.0.0.1",req.headers.get("x-vercel-forwarded-for") ?? undefined);
  if (!ip) return reply({error:"Unable to check the hourly limit. Please try again."},503);
  try {
    const choice = await parseChoice(await req.json().catch(()=>null));
    if (!choice) return reply({error:"Select a valid show, episode and length."},400);
    if(!await available(choice)) return reply({error:unavailable},422);
    const slot = await admit(choice,visitor,ip);
    if ("unavailable" in slot)return reply({error:unavailable},422);
    if ("hit" in slot) return reply(slot.hit,200,{"X-Recap-Cache":"HIT"});
    if ("pending" in slot) return pending(slot.pending,"reading");
    if ("limit" in slot) {
      if(slot.limit==="dollars")return reply({paused:true,error:errorText.dollars},429);
      if (slot.limit === "daily") return reply({paused:true,error:"New recaps are paused for today."},429);
      return reply({error:"This browser or network has reached 10 new recaps this hour. Try again in " +
        Math.ceil(slot.retry/60) + " min. Saved recaps are still available."},429,{"Retry-After":String(slot.retry)});
    }
    after(() => runJob(slot.id,choice,slot.input));
    return pending(slot.id,"reading");
  } catch { return databaseError(); }
}
