import { notFound } from "next/navigation";
import { findShow } from "@/lib/catalog";
import { numbered } from "@/lib/episodes";
import { Back, Poster } from "../../ui";
import Picker from "./picker";

type Props = { params: Promise<{slug: string}>; searchParams: Promise<{season?: string; episode?: string}> };
export async function generateMetadata({ params }: Props) {
  return { title: findShow((await params).slug)?.name ?? "Show not found" };
}
export default async function ShowPage({ params, searchParams }: Props) {
  const show = findShow((await params).slug);
  if (!show) notFound();
  const all = await numbered(show.slug);
  const query = await searchParams;
  const season = Number(query.season ?? 1), episode = Number(query.episode ?? 1);
  if (!all.some(e => e.season === season && e.episode === episode)) notFound();
  const options = all.map(e => ({ season: e.season, episode: e.episode,
    title: e.season === season && e.episode <= episode ? e.title : null }));
  return <section className="inner pick">
    <Back/>
    <div className="show-panel">
      <Poster show={show}/>
      <div className="show-copy">
        <p className="kicker">{show.year} <i/> {new Set(all.map(e=>e.season)).size} {all.some(e=>e.season>1)?"seasons":"season"}</p>
        <h1>{show.name}</h1>
        <Picker slug={show.slug} season={season} episode={episode} options={options}/>
      </div>
    </div>
  </section>;
}
