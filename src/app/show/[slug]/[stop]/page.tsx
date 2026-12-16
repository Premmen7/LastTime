import { notFound } from "next/navigation";
import { findShow, showPath, sizes, type Size } from "@/lib/catalog";
import { episodeAt } from "@/lib/episodes";
import { Back, Poster } from "../../../ui";
import Reader from "./reader";

type Props = { params: Promise<{slug: string; stop: string}>; searchParams: Promise<{length?: string}> };
export async function generateMetadata({ params }: Props) {
  const {slug} = await params;
  return { title: (findShow(slug)?.name ?? "Show") + " recap" };
}
export default async function RecapPage({ params, searchParams }: Props) {
  const {slug, stop} = await params;
  const show = findShow(slug);
  const match = /^s([1-9]\d*)e([1-9]\d*)$/.exec(stop);
  const length = (await searchParams).length ?? "standard";
  if (!show || !match || typeof length !== "string" || !Object.hasOwn(sizes, length)) notFound();
  const where = { slug, season: Number(match[1]), episode: Number(match[2]) };
  const ep = await episodeAt(where);
  if (!ep) notFound();
  return <section className="inner read">
    <Back href={showPath(where)}>Change episode</Back>
    <div className="recap-head">
      <Poster show={show}/>
      <div><p className="kicker">Your recap</p><h1>{show.name}</h1>
        <p>Through S{ep.season}E{ep.episode} <i/> {ep.title}</p></div>
    </div>
    <Reader key={slug+stop+length} choice={{ ...where, length: length as Size }}/>
  </section>;
}
