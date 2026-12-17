"use client";
import Link from "next/link";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { episodeId, findShow, maze, recapPath, sizes, type Choice, type Recap, type Reminder, type StoryLine, type Size } from "@/lib/catalog";
import { Icon } from "../../../ui";

function Report({choice}: {choice: Choice}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [status, setStatus] = useState<"idle" | "saving" | "done" | "error">("idle");
  if (status === "done") return <p className="thanks" role="status"><Icon name="check" size={18}/>Report saved. Thank you.</p>;
  return <>
    <button className="report" onClick={()=>dialog.current?.showModal()}><Icon name="flag" size={17}/>Report a spoiler or mistake</button>
    <dialog ref={dialog} aria-labelledby="report-title">
      <form className="modal" onSubmit={async e=>{
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        setStatus("saving");
        try {
          const response = await fetch("/api/report", {method:"POST",headers:{"Content-Type":"application/json"},
            body: JSON.stringify({...choice, reason:form.get("reason"), note:form.get("note")})});
          if(!response.ok) throw new Error();
          dialog.current?.close(); setStatus("done");
        } catch { setStatus("error"); }
      }}>
        <button type="button" className="close" aria-label="Close" onClick={()=>dialog.current?.close()}><Icon name="close"/></button>
        <h2 id="report-title">Report a problem</h2>
        <label>What happened?<select name="reason"><option value="spoiler">A spoiler</option><option value="mistake">A mistake</option></select></label>
        <label>Details (optional)<textarea name="note" maxLength={1000} rows={4} placeholder="Which sentence should we check?"/></label>
        {status==="error" && <p role="alert">Couldn’t save your report. Please try again.</p>}
        <button className="primary" disabled={status==="saving"}>Save report</button>
      </form>
    </dialog>
  </>;
}

function Character({person}: {person: Reminder}) {
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const [tip, setTip] = useState<{left:number; top:number; above:boolean} | null>(null);
  function show() {
    const rect = button.current!.getBoundingClientRect();
    const width = Math.min(252, window.innerWidth - 32);
    const left = Math.max(16, Math.min(rect.left + (rect.width - width) / 2, window.innerWidth - width - 16));
    const above = rect.top > window.innerHeight - rect.bottom;
    setTip({left, top: above ? rect.top - 8 : rect.bottom + 8, above});
  }
  useEffect(() => {
    if (!tip) return;
    const close = () => setTip(null);
    function outside(e: PointerEvent) { if (!button.current?.contains(e.target as Node)) close(); }
    function escape(e: KeyboardEvent) { if (e.key === "Escape") close(); }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    window.addEventListener("scroll", close);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
      window.removeEventListener("scroll", close);
      window.removeEventListener("resize", close);
    };
  }, [tip]);
  return <>
    <button ref={button} className="character" aria-expanded={!!tip} aria-describedby={tip ? id : undefined}
      onPointerEnter={e => { if (e.pointerType === "mouse") show(); }}
      onPointerLeave={e => { if (e.pointerType === "mouse") setTip(null); }}
      onFocus={e => { if (e.currentTarget.matches(":focus-visible")) show(); }}
      onBlur={() => setTip(null)} onClick={() => tip ? setTip(null) : show()}>
      <strong>{person.name}</strong>
    </button>
    {tip && <span id={id} role="tooltip" className="character-tip"
      style={{left: tip.left, top: tip.top, transform: tip.above ? "translateY(-100%)" : undefined}}>
      {person.description}<small>First mentioned {person.first}</small>
    </span>}
  </>;
}

// Render slices of the checked sentence, preserving punctuation and possessives.
function Prose({lines}: {lines: StoryLine[]}) {
  return lines.map(({text, introductions}, i) => {
    let from = 0;
    const parts = [];
    for (const person of introductions ?? []) {
      parts.push(text.slice(from, person.offset), person.description ?
        <Character key={person.offset} person={person}/> : <strong key={person.offset}>{person.name}</strong>);
      from = person.offset + person.name.length;
    }
    return <span key={i}>{i > 0 && " "}{parts}{text.slice(from)}</span>;
  });
}

function RecapBody({choice, recap}: {choice: Choice; recap: Recap}) {
  const {premise, lines, others, credits} = recap;
  const all = premise ? [premise, ...lines] : lines;
  const highlight = lines.filter(line => line.tag === episodeId(choice)).at(-1);
  const groups = new Map<string, StoryLine[]>();
  for (const line of lines) {
    if (line === highlight) continue;
    const season = line.tag.slice(1, line.tag.indexOf("E"));
    if (!groups.has(season)) groups.set(season, []);
    groups.get(season)!.push(line);
  }
  return <>
    <article aria-label="Recap" className="story">
      {choice.length === "short" ? <p><Prose lines={all.filter(line => line !== highlight)}/></p> : <>
        {premise && <p className="premise"><Prose lines={[premise]}/></p>}
        {Array.from(groups, ([season, points]) =>
          <section key={season} className="recap-season">
            <h2>Season {season}</h2>
            <p><Prose lines={points}/></p>
          </section>)}
      </>}
      <section className="left-off">
        <h2><Icon name="bookmark" size={21}/>Where you left off</h2>
        {highlight ? <Prose lines={[highlight]}/> : "No verified summary was available for this episode."}
      </section>
    </article>
    <footer className="sources">
      {!!others?.length && <details>
        <summary>Also in the story</summary>
        <dl className="reminders">{others.map(c => <div key={c.name}>
          <dt>{c.name}</dt>{" "}<dd>{c.description} <small>First mentioned {c.first}</small></dd>
        </div>)}</dl>
      </details>}
      <details>
        <summary>Episode tags</summary>
        {all.map((line,i) => <p className="tagged" key={i}><b>{line.tag}</b>{line.text}</p>)}
      </details>
      <details><summary>Episode sources</summary>
        <p>First mentions refer to the earliest available episode summary that names each character.</p>
        {credits.map(c=> <a key={c.episode} href={c.url} target="_blank" rel="noreferrer">
          {c.episode} · {c.provider==="wikipedia"?"Wikipedia":"Fandom"} ↗</a>)}
      </details>
      <p>Episode data from <a href={maze(findShow(choice.slug)!)}>TVmaze</a>. Adapted from {Array.from(new Set(credits.map(c=>c.provider))).map((provider, i)=>
        <span key={provider}>{i>0?" and ":""}<a href={credits.find(c=>c.provider===provider)!.url}>
          {provider==="wikipedia"?"Wikipedia":"Fandom"} contributors</a></span>)}. <Link href="/credits">CC BY-SA · Credits</Link></p>
      <Report choice={choice}/>
    </footer>
  </>;
}

// Only mounted for an unsaved length after a real page visit or tab click.
function Reader({choice, onReady}: {choice: Choice; onReady: (recap: Recap) => void}) {
  const [error, setError] = useState("");
  const [paused, setPaused] = useState(false);
  const [attempt,setAttempt] = useState(0);
  const [progress,setProgress] = useState("Reading episodes");
  useEffect(()=>{
    const scope = new AbortController();
    let poll: ReturnType<typeof setTimeout>;
    let job = "";
    let deadline: ReturnType<typeof setTimeout>;
    const timeout = () => {
      scope.abort();
      clearTimeout(poll);
      setError("This recap took too long. Please try again.");
    };
    const load = async () => {
      const signal = AbortSignal.any([scope.signal,AbortSignal.timeout(20_000)]);
      try {
        const res = job
          ? await fetch("/api/recap?job="+encodeURIComponent(job),{signal,cache:"no-store"})
          : await fetch("/api/recap",{method:"POST",headers:{"Content-Type":"application/json"},
            body:JSON.stringify(choice),signal});
        const json = await res.json();
        if (scope.signal.aborted) return;
        if (res.status === 202 && json.pending && typeof json.job === "string" && json.job) {
          job = json.job;
          setProgress(json.stage==="checking" ? "Checking facts" :
            json.stage==="writing" ? "Writing recap" : "Reading episodes");
          poll = setTimeout(load,3000);
          return;
        }
        clearTimeout(deadline);
        if (json.paused) { setPaused(true); return; }
        if (res.status!==200 || !Array.isArray(json.lines)) {
          setError(json.error || "The recap service returned an unexpected response.");
          return;
        }
        onReady(json);
      } catch {
        clearTimeout(deadline);
        if (!scope.signal.aborted) setError("We lost contact with the recap service. Please try again.");
      }
    };
    const start = () => {
      deadline = setTimeout(timeout,300_000);
      poll = setTimeout(load,0);
    };
    if ("prerendering" in document && document.prerendering) {
      document.addEventListener("prerenderingchange", start, {once:true});
    } else start();
    return ()=>{
      document.removeEventListener("prerenderingchange",start);
      clearTimeout(poll);
      clearTimeout(deadline);
      scope.abort();
    };
  },[choice,attempt,onReady]);
  if (paused) return <div className="empty" role="status">
    <h2>New recaps are paused for today.</h2>
    <p>Saved recaps are still available. Try another length or come back after midnight Toronto time.</p>
  </div>;
  if (error) return <div className="empty" role="alert"><p>{error}</p>
    <button onClick={()=>{setError("");setProgress("Reading episodes");setAttempt(attempt+1);}}>Try again</button>
  </div>;
  return <div className="loading" role="status"><div className="glow"/>{progress}…
    <p>You can leave this page and return to the same recap.</p>
  </div>;
}

type Copies = Partial<Record<Size, Recap>>;

export default function RecapTabs({choice, saved}: {choice: Choice; saved: Copies}) {
  const [length,setLength] = useState(choice.length);
  const [generated,setGenerated] = useState<Copies>({});
  const selected = useMemo(() => ({...choice, length}), [choice,length]);
  const remember = useCallback((recap: Recap) => {
    setGenerated(previous => ({...previous,[length]:recap}));
  }, [length]);
  const current = saved[length] ?? generated[length];
  const path = recapPath(choice);
  return <>
    <div className="lengths" role="group" aria-label="Recap length">
      {(Object.keys(sizes) as Size[]).map(id => {
        const href = path + (id === "standard" ? "" : "?length=" + id);
        return <a key={id} href={href} aria-current={length===id?"page":undefined}
          onClick={event => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
            event.preventDefault();
            setLength(id);
            window.history.replaceState(null, "", href);
          }}>{sizes[id]}</a>;
      })}
    </div>
    {current ? <RecapBody key={length} choice={selected} recap={current}/>
      : <Reader key={length} choice={selected} onReady={remember}/>}
  </>;
}
