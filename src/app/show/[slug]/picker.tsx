"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { recapPath, showPath, type Selection } from "@/lib/catalog";
import { Icon, Strip } from "../../ui";

// `off` stops are listed but can't be chosen.
type Option = { season: number; episode: number; off?: boolean };
type Title = { episode: number; title: string };
type Film = Option & { title: string; year?: number; group?: string };
type Props = Selection & { options: Option[]; partial: boolean; parts: boolean; initialTitles: Title[]; films?: Film[] };

// Film titles are how people know which one they saw, so all of them are listed.
function FilmPicker({slug, season, episode, films, partial}: Selection & { films: Film[]; partial: boolean }) {
  const router = useRouter();
  const [index,setIndex] = useState(Math.max(0,films.findIndex(f=>f.season===season && f.episode===episode)));
  const option = (f: Film, i: number) => <option value={i} key={i} disabled={f.off}>{f.title}{f.year ? " ("+f.year+")" : ""}</option>;
  const groups = [...new Set(films.map(f=>f.group))];
  return <form aria-labelledby="picker-heading" onSubmit={e=>{e.preventDefault();router.push(recapPath({slug, ...films[index]}));}}>
    <h2 id="picker-heading">Where did you leave off?</h2>
    <p id="picker-help">Choose the last film you finished. Films are listed in release order.</p>
    {partial && <p id="picker-reach" className="reach">Recaps go up to {films.findLast(f=>!f.off)?.title} for now. We don’t have enough plot detail for the next one yet.</p>}
    <Strip options={films} season={films[index].season} episode={films[index].episode}/>
    <div className="selects films">
      <label>Film
        <span><select aria-describedby="picker-help picker-reach picker-scope" value={index} onChange={e=>{
          const next = Number(e.target.value);
          setIndex(next);
          window.history.replaceState(null,"",showPath({slug, ...films[next]}));
        }}>
          {groups[0] ? groups.map(g=><optgroup label={g} key={g}>{films.map((f,i)=>f.group===g && option(f,i))}</optgroup>) : films.map(option)}
        </select><Icon name="down" size={17}/></span>
      </label>
    </div>
    <button className="primary">Get my recap <Icon name="arrow"/></button>
    <small id="picker-scope"><Icon name="shield" size={16}/> Includes this film. No later films.</small>
  </form>;
}
export default function Picker({films, ...props}: Props) {
  return films ? <FilmPicker {...props} films={films}/> : <EpisodePicker {...props}/>;
}

function EpisodePicker({slug, season: startSeason, episode: startEpisode, options, partial, parts, initialTitles}: Omit<Props,"films">) {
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
  const last = options.findLast(o=>!o.off)!;
  const first = (s: number) => options.find(o=>o.season===s && !o.off);
  const title=titles.find(t=>t.episode===episode)?.title;
  return <form aria-labelledby="picker-heading" onSubmit={e=>{e.preventDefault();router.push(recapPath({slug, season, episode}));}}>
    <h2 id="picker-heading">Where did you leave off?</h2>
    <p id="picker-help">Choose the last episode you finished. Changing the season resets the episode.</p>
    {partial && <p id="picker-reach" className="reach">Recaps go up to season {last.season}, episode {last.episode} for now. We don’t have enough plot detail for the next one yet.</p>}
    {parts && <p id="picker-parts" className="reach">Some multi-part episodes share one summary, so only the last part can be chosen.</p>}
    <Strip options={options} season={season} episode={episode}/>
    <div className="selects">
      <label>Season
        <span><select aria-describedby="picker-help picker-reach picker-parts" value={season} onChange={e=>select(Number(e.target.value), first(Number(e.target.value))!.episode)}>
          {[...new Set(options.map(o=>o.season))].map(s=><option value={s} key={s} disabled={!first(s)}>Season {s}</option>)}
        </select><Icon name="down" size={17}/></span>
      </label>
      <label>Episode
        <span><select aria-describedby="picker-scope" value={episode} onChange={e=>select(season, Number(e.target.value))}>
          {options.filter(o=>o.season===season).map(o=>{
            const title = o.episode <= episode && titles.find(t=>t.episode===o.episode)?.title;
            return <option key={o.episode} value={o.episode} disabled={o.off}>Episode {o.episode}{title ? " · "+title : ""}</option>;
          })}
        </select><Icon name="down" size={17}/></span>
      </label>
    </div>
    <button className="primary">Get my recap <Icon name="arrow"/></button>
    <p className="sr-only" role="status" aria-atomic="true">Selected season {season}, episode {episode}{title ? ", "+title : ""}</p>
    <small id="picker-scope"><Icon name="shield" size={16}/> Includes this episode. No later episodes.</small>
  </form>;
}
