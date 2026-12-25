import { library } from "@/lib/library";
import { maze } from "@/lib/catalog";
import { Back } from "../ui";

export const metadata = { title: "Credits" };
const license = <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>;
export const dynamic="force-dynamic";
export default async function Credits() {
  const all=await library(true),shows=all.filter(s=>!s.films);
  return <section className="inner credits">
    <Back/>
    <h1>Credits<span>.</span></h1>
    <p>LastTime uses English episode and film summaries to write and check each recap. Source links below a recap lead to the original articles, which may contain later plot details.</p>
    <h2>TVmaze</h2>
    <p>Show names, episode titles, numbering and dates come from the <a href="https://www.tvmaze.com/api">TVmaze API</a> under {license}. The title cards are our own drawings. Show and film names belong to their respective owners.</p>
    <div className="credit-links">{shows.map(s=><a key={s.slug} href={maze(s)}>{s.name} ↗</a>)}</div>
    <h2>Wikipedia</h2>
    <p>Standalone episode plots, episode tables and film plots by <a href="https://en.wikipedia.org/wiki/Wikipedia:Copyrights">Wikipedia contributors</a> are our primary source. We condense and reword these summaries under {license}.</p>
    <div className="credit-links">{all.filter(s=>s.wiki).map(s=><a key={s.slug} href={"https://en.wikipedia.org/wiki/"+encodeURIComponent(s.wiki)}>{s.name} ↗</a>)}</div>
    <h2>Fandom</h2>
    <p>Community plot summaries supplement Wikipedia when the wiki confirms a reusable licence. We summarise and change the original text.</p>
    <div className="credit-links">{shows.filter(s=>s.fandom).map(s=><span key={s.slug}>
      <a href={"https://"+s.fandom+".fandom.com/"}>{s.name} Wiki ↗</a> · <a href={s.licenseUrl}>{s.license}</a></span>)}</div>
    <h2>Using these recaps</h2>
    <p>Haiku takes notes on each episode or film. Sonnet writes the recap and checks it against those notes and the last summary. Recap text is shared under {license}. If you reuse it, credit the original contributors and LastTime, link the license, indicate changes and share adaptations under the same terms.</p>
  </section>;
}
