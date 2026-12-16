import type { NextRequest } from "next/server";
import { numbered, validSelection } from "@/lib/episodes";
import { unlockedTitles } from "@/lib/episode-options";

export async function GET(req: NextRequest) {
  const params = req.nextUrl.searchParams;
  const slug = params.get("slug") ?? "";
  const season = Number(params.get("season")), episode = Number(params.get("episode"));
  const after = Number(params.get("after") ?? 0);
  if (!validSelection({slug,season,episode}) || !Number.isSafeInteger(after) || after < 0 || after >= episode)
    return new Response(null,{status:400});
  const all = await numbered(slug);
  if (!all.some(e => e.season === season && e.episode === episode)) return new Response(null,{status:404});
  return Response.json(unlockedTitles(all,season,episode,after), {
    headers: { "Cache-Control":"private, no-store" },
  });
}
