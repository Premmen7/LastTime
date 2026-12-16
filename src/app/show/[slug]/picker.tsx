"use client";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { recapPath, showPath, type Selection } from "@/lib/catalog";
import { Icon } from "../../ui";

type Option = { season: number; episode: number; title: string | null };
export default function Picker({slug, season, episode, options}: Selection & { options: Option[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  function select(s: number, e: number) {
    start(() => router.replace(showPath({ slug, season: s, episode: e }), {scroll:false}));
  }
  return <form onSubmit={e=>{e.preventDefault();if (!pending) router.push(recapPath({slug, season, episode}));}}>
    <h2>Where did you leave off?</h2>
    <p>Choose the last episode you finished.</p>
    <div className="selects">
      <label>Season
        <span><select value={season} disabled={pending} onChange={e=>select(Number(e.target.value), 1)}>
          {[...new Set(options.map(o=>o.season))].map(s=><option value={s} key={s}>Season {s}</option>)}
        </select><Icon name="down" size={17}/></span>
      </label>
      <label>Episode
        <span><select value={episode} disabled={pending} onChange={e=>select(season, Number(e.target.value))}>
          {options.filter(o=>o.season===season).map(o=><option key={o.episode} value={o.episode}>
            Episode {o.episode}{!pending && o.title ? " · "+o.title : ""}
          </option>)}
        </select><Icon name="down" size={17}/></span>
      </label>
    </div>
    <button className="primary" disabled={pending}>Get my recap <Icon name="arrow"/></button>
    <small><Icon name="shield" size={16}/> Includes this episode. No later episodes.</small>
  </form>;
}
