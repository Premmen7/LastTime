import { notFound } from "next/navigation";
import { lookup } from "@/lib/library";
import { numbered } from "@/lib/episodes";
import { unlockedTitles } from "@/lib/episode-options";
import { Back, Poster } from "../../ui";
import Picker from "./picker";

type Props = { params: Promise<{slug: string}>; searchParams: Promise<{season?: string; episode?: string}> };
export async function generateMetadata({ params }: Props) {
  return { title: (await lookup((await params).slug))?.name ?? "Show not found" };
}
export default async function ShowPage({ params, searchParams }: Props) {
  const show = await lookup((await params).slug);
  if (!show) notFound();
  const all = await numbered(show.slug);
  const query = await searchParams;
  const season = Number(query.season ?? 1), episode = Number(query.episode ?? 1);
  if (!all.some(e => e.season === season && e.episode === episode)) notFound();
  const options = all.map(({season,episode}) => ({season,episode}));
  const titles = unlockedTitles(all, season, episode);
  return <section className="inner pick">
    <Back/>
    <div className="show-panel">
      <Poster show={show}/>
      <div className="show-copy">
        <p className="kicker">{show.year} <i/> {show.films ? all.length+" films" : <>{new Set(all.map(e=>e.season)).size} {all.some(e=>e.season>1)?"seasons":"season"}</>}</p>
        <h1>{show.name}</h1>
        <Picker key={show.slug+":"+season+":"+episode} slug={show.slug} season={season} episode={episode}
          options={options} initialTitles={titles} films={show.films ? all.map(({season,episode,title,year,group})=>({season,episode,title,year,group})) : undefined}/>
      </div>
    </div>
  </section>;
}
