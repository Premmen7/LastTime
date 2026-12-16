"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { recapPath, showPath, type Selection } from "@/lib/catalog";
import { Icon } from "../../ui";

type Option = { season: number; episode: number };
type Title = { episode: number; title: string };
type Props = Selection & { options: Option[]; initialTitles: Title[] };

export default function Picker({slug, season: startSeason, episode: startEpisode, options, initialTitles}: Props) {
  const router = useRouter();
  const [{season,episode},setSelection] = useState({season:startSeason,episode:startEpisode});
  const [titles,setTitles] = useState(initialTitles);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);

  function select(s: number, e: number) {
    request.current?.abort();
    const next = {slug, season:s, episode:e};
    setSelection(next);
    window.history.replaceState(null,"",showPath(next));

    const retained = s === season ? titles.filter(t => t.episode <= e) : [];
    setTitles(retained);
    const after = retained.at(-1)?.episode ?? 0;
    if (after >= e) return;

    const controller = new AbortController();
    request.current = controller;
    const query = new URLSearchParams({slug,season:String(s),episode:String(e),after:String(after)});
    fetch("/api/titles?" + query,{ signal:controller.signal })
      .then(res => res.ok ? res.json() : [])
      .then((unlocked: Title[]) => {
        if (!controller.signal.aborted) setTitles([...retained,...unlocked.filter(t=>t.episode <= e)]);
      })
      .catch(() => { /* Episode numbers and submission still work without titles. */ });
  }
  return <form onSubmit={e=>{e.preventDefault();router.push(recapPath({slug, season, episode}));}}>
    <h2>Where did you leave off?</h2>
    <p>Choose the last episode you finished.</p>
    <div className="selects">
      <label>Season
        <span><select value={season} onChange={e=>select(Number(e.target.value), options.find(o=>o.season===Number(e.target.value))!.episode)}>
          {[...new Set(options.map(o=>o.season))].map(s=><option value={s} key={s}>Season {s}</option>)}
        </select><Icon name="down" size={17}/></span>
      </label>
      <label>Episode
        <span><select value={episode} onChange={e=>select(season, Number(e.target.value))}>
          {options.filter(o=>o.season===season).map(o=>{
            const title = o.episode <= episode && titles.find(t=>t.episode===o.episode)?.title;
            return <option key={o.episode} value={o.episode}>Episode {o.episode}{title ? " · "+title : ""}</option>;
          })}
        </select><Icon name="down" size={17}/></span>
      </label>
    </div>
    <button className="primary">Get my recap <Icon name="arrow"/></button>
    <small><Icon name="shield" size={16}/> Includes this episode. No later episodes.</small>
  </form>;
}
