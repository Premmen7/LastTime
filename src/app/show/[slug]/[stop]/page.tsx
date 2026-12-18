import { notFound } from "next/navigation";
import { cacheKey, showPath, sizes, type Recap, type Size } from "@/lib/catalog";
import { lookup } from "@/lib/library";
import { unavailable } from "../../../../../scripts/recap/sources";
import { available, episodeAt } from "@/lib/episodes";
import { cached } from "@/lib/usage";
import { Back, Poster } from "../../../ui";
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
  const [ep, ready, copies] = await Promise.all([episodeAt(where), available(where), cached(choices.map(cacheKey))]);
  if (!ep) notFound();
  const saved: Partial<Record<Size, Recap>> = {};
  for (const choice of choices) {
    const recap = copies.get(cacheKey(choice));
    if (recap) saved[choice.length] = recap;
  }
  return <section className="inner read">
    <Back href={showPath(where)}>Change episode</Back>
    <div className="recap-head">
      <Poster show={show}/>
      <div><h1>{show.name}</h1>
        <p className="ai-label">AI-written recap</p>
        <p>Through S{ep.season}E{ep.episode} <i/> {ep.title}</p></div>
    </div>
    {ready ? <RecapTabs show={show} key={slug+stop+length} choice={{ ...where, length: length as Size }} saved={saved}/> : <p role="status">{unavailable}</p>}
  </section>;
}
