import { notFound } from "next/navigation";
import {cacheKey,fingerprint} from "@/lib/recap-key";
import {evidence} from "@/lib/recaps";
import { showPath, sizes, type Recap, type Size } from "@/lib/catalog";
import { lookup } from "@/lib/library";
import { unavailable, sufficient } from "../../../../../scripts/recap/sources";
import { available, episodeAt, filmLabels, numbered } from "@/lib/episodes";
import { cached } from "@/lib/usage";
import { Back, Poster, Strip } from "../../../ui";
import RecapTabs from "./reader";

type Props = { params: Promise<{slug: string; stop: string}>; searchParams: Promise<{length?: string}> };
export async function generateMetadata({ params }: Props) {
  const {slug} = await params;
  return { title: ((await lookup(slug))?.name ?? "Show") + " recap" };
}
export default async function RecapPage({ params, searchParams }: Props) {
  const {slug, stop} = await params;
  const show = await lookup(slug);
  const match = /^s([1-9]\d*)e([1-9]\d*)$/.exec(stop);
  const length = (await searchParams).length ?? "standard";
  if (!show || !match || typeof length !== "string" || !Object.hasOwn(sizes, length)) notFound();
  const where = { slug, season: Number(match[1]), episode: Number(match[2]) };
  const choices = (Object.keys(sizes) as Size[]).map(length => ({ ...where, length }));
  const [ep, covered, all] = await Promise.all([episodeAt(where), available(where), numbered(slug)]);
  if (!ep) notFound();
  const input=covered ? await evidence(choices[0]) : undefined;
  const ready=input && sufficient(input);
  const hash=ready ? fingerprint(input) : undefined;
  const copies=hash ? await cached(choices.map(q=>cacheKey(q,hash))) : undefined;
  const saved: Partial<Record<Size, Recap>> = {};
  for (const choice of choices) {
    const recap = hash && copies?.get(cacheKey(choice,hash));
    if (recap) saved[choice.length] = recap;
  }
  return <section className="inner read">
    <Back href={showPath(where)}>{show.films ? "Change film" : "Change episode"}</Back>
    <div className="recap-head">
      <Poster show={show}/>
      <div><h1>{show.name}</h1>
        <p className="ai-label">AI-written recap</p>
        <p>Through {show.films ? ep.title+(ep.year ? " ("+ep.year+")" : "") : <>S{ep.season}E{ep.episode} <i/> {ep.title}</>}</p></div>
    </div>
    <Strip options={all.map(({season,episode}) => ({season,episode}))} season={where.season} episode={where.episode}/>
    {ready ? <RecapTabs show={{...show, films: undefined}} key={slug+stop+length} choice={{ ...where, length: length as Size }} saved={saved}
      labels={show.films ? await filmLabels(where) : undefined}/> : <p role="status">{unavailable}</p>}
  </section>;
}
