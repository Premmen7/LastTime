import { notFound } from "next/navigation";
import { lookup } from "@/lib/library";
import { numbered } from "@/lib/episodes";
import { choices, reach, unlockedTitles } from "@/lib/episode-options";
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
  const asked = all.findIndex(e => e.season === Number(query.season ?? 1) && e.episode === Number(query.episode ?? 1));
  if (asked < 0) notFound();
  // A link to a stop without a recap opens the nearest earlier one.
  const on = choices(all), near = on.lastIndexOf(true, asked), at = near < 0 ? on.indexOf(true) : near;
  const {season, episode} = all[Math.max(0, at)], open = reach(all);
  const options = all.map(({season,episode},i) => ({season,episode,off:!on[i]}));
  const titles = unlockedTitles(all, season, episode);
  return <section className="inner pick">
    <Back/>
    <div className="show-panel">
      <Poster show={show}/>
      <div className="show-copy">
        <p className="kicker">{show.year} <i/> {show.films ? all.length+" films" : <>{new Set(all.map(e=>e.season)).size} {all.some(e=>e.season>1)?"seasons":"season"}</>}</p>
        <h1>{show.name}</h1>
        {at >= 0 ? <Picker key={show.slug+":"+season+":"+episode} slug={show.slug} season={season} episode={episode}
          options={options} partial={open < all.length} parts={all.some((e,i)=>e.shared && i < open)} initialTitles={titles} films={show.films ? all.map(({season,episode,title,year,group},i)=>({season,episode,title,year,group,off:!on[i]})) : undefined}/>
          : <p role="status">No recaps yet. We don’t have enough plot detail for the first {show.films ? "film" : "episode"}.</p>}
      </div>
    </div>
  </section>;
}
