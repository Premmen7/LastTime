"use client";
import Link from "next/link";
import { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from "react";
import { episodeId, type Labels, type Show, maze, recapPath, sizes, type Choice, type Recap, type Reminder, type StoryLine, type Size } from "@/lib/catalog";
import { Icon } from "../../../ui";

// Present only for a film series.
const Films = createContext<Labels | undefined>(undefined);
function FirstSeen({code}: {code: string}) {
  const films = useContext(Films);
  return <>Earliest mention in available {films ? "film" : "episode"} summaries · {films?.stops[code] ?? code}</>;
}

function Report({choice}: {choice: Choice}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [status, setStatus] = useState<"idle" | "saving" | "done" | "error">("idle");
  const [problem, setProblem] = useState("");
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
          if(!response.ok) {
            setProblem((await response.json().catch(()=>null))?.error ?? "");
            setStatus("error");
            return;
          }
          dialog.current?.close(); setStatus("done");
        } catch { setProblem(""); setStatus("error"); }
      }}>
        <button type="button" className="close" aria-label="Close" onClick={()=>dialog.current?.close()}><Icon name="close"/></button>
        <h2 id="report-title">Report a problem</h2>
        <label>What happened?<select name="reason"><option value="spoiler">A spoiler</option><option value="mistake">A mistake</option></select></label>
        <label>Details (optional)<textarea name="note" maxLength={1000} rows={4} placeholder="Which sentence should we check?"/></label>
        {status==="error" && <p role="alert">{problem || "Couldn’t save your report. Please try again."}</p>}
        <button className="primary" disabled={status==="saving"}>Save report</button>
      </form>
    </dialog>
  </>;
}

function Character({person}: {person: Reminder}) {
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const wrapper = useRef<HTMLSpanElement>(null);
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
    function outside(e: PointerEvent) { if (!wrapper.current?.contains(e.target as Node)) close(); }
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
  return <span ref={wrapper}
    onPointerLeave={e => { if (e.pointerType === "mouse" && !button.current?.matches(":focus-visible")) setTip(null); }}>
    <button ref={button} type="button" className="character" aria-expanded={!!tip} aria-controls={id} aria-describedby={id}
      onPointerEnter={e => { if (e.pointerType === "mouse") show(); }}
      onFocus={e => { if (e.currentTarget.matches(":focus-visible")) show(); }}
      onBlur={() => setTip(null)} onClick={e => {
        if (tip && (e.detail===0 || !e.currentTarget.matches(":hover"))) setTip(null);
        else show();
      }}>
      <strong>{person.name}</strong>
    </button>
    <span id={id} hidden={!tip} role="tooltip" className="character-tip" data-above={tip?.above}
      style={tip ? {left:tip.left, top:tip.top, transform:tip.above ? "translateY(-100%)" : undefined} : undefined}>
      {person.description} <small><FirstSeen code={person.first}/></small>
    </span>
  </span>;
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

function ReadingTools({show, choice, lines}: {show:Show; choice: Choice; lines: StoryLine[]}) {
  const [status, setStatus] = useState("");
  const [manual, setManual] = useState("");
  const films = useContext(Films);
  const words = lines.reduce((n,l)=>n+l.text.trim().split(/\s+/).length,0);
  const seconds = Math.ceil(words / 3); // 180 words/minute, including the final box.
  const time = seconds < 60 ? seconds+" sec" : Math.floor(seconds/60)+" min"+(seconds%60 ? " "+seconds%60+" sec" : "");
  async function send(share: boolean) {
    setStatus("");
    setManual("");
    const url = window.location.href;
    const title = show.name + " through " + (films?.stops[episodeId(choice)] ?? episodeId(choice)) + " · LastTime";
    if (share && navigator.share) {
      try { await navigator.share({title,url}); return; }
      catch (error) { if (error instanceof Error && error.name === "AbortError") return; }
    }
    const text = share ? url : [title,lines.map(l=>l.text).join(" "), "Sources and credits · "+url].join("\n\n");
    try {
      await navigator.clipboard.writeText(text);
      setStatus(share ? "Link copied" : "Recap copied");
    } catch {
      setManual(text);
      setStatus("Select and copy below");
    }
  }
  return <>
    <div className="reading-tools">
      <span><Icon name="clock" size={16}/>{time} read</span>
      <button onClick={()=>send(false)}><Icon name="copy" size={16}/>Copy</button>
      <button onClick={()=>send(true)}><Icon name="share" size={16}/>Share</button>
    </div>
    <div className="copy-status" role="status">{status}</div>
    {manual && <textarea aria-label="Copy manually" readOnly value={manual} onFocus={e=>e.target.select()}/>}
  </>;
}

function Cast({people}: {people: Reminder[]}) {
  const [expanded,setExpanded] = useState(false);
  const id = useId();
  return <details>
    <summary>Also in the story</summary>
    <dl className="reminders" id={id}>{people.slice(0,expanded ? undefined : 5).map(c => <div key={c.name}>
      <dt><Character person={c}/></dt>
      <dd><small><FirstSeen code={c.first}/></small></dd>
    </div>)}</dl>
    {people.length>5 && <button className="cast-more" aria-expanded={expanded} aria-controls={id}
      onClick={()=>setExpanded(!expanded)}>{expanded ? "Show fewer" : "Show all"}</button>}
  </details>;
}

function RecapBody({show, choice, recap}: {show:Show; choice: Choice; recap: Recap}) {
  const {premise, lines, others, credits} = recap;
  const films = useContext(Films);
  const code = (tag: string) => films?.stops[tag] ?? tag;
  const ending=recap.whereYouLeftOff ?? [];
  const body=premise ? [premise,...lines] : lines;
  const all=[...body,...ending];
  const groups = new Map<string, StoryLine[]>();
  for (const line of lines) {
    const season = String(line.season);
    if (!groups.has(season)) groups.set(season, []);
    groups.get(season)!.push(line);
  }
  return <>
    <ReadingTools show={show} choice={choice} lines={all}/>
    <article aria-label="Recap" className="story">
      {choice.length === "short" ? <p><Prose lines={body}/></p> : <>
        {premise && <p className="premise"><Prose lines={[premise]}/></p>}
        {Array.from(groups, ([season, points]) =>
          <section key={season} className="recap-season">
            <h2>{films?.seasons[Number(season)] ?? "Season "+season}</h2>
            <p><Prose lines={points}/></p>
          </section>)}
      </>}
      <section className="left-off">
        <h2><Icon name="bookmark" size={21}/>Where you left off</h2>
        <Prose lines={ending}/>
      </section>
    </article>
    <footer className="sources">
      {!!others?.length && <Cast people={others}/>}
      <details>
        <summary>{films ? "Film tags" : "Episode tags"}</summary>
        {all.map((line,i) => <p className="tagged" key={i}><b>{line.episodes?.map(code).join(", ") ?? code(line.tag)}</b>{line.text}</p>)}
      </details>
      <details><summary>{films ? "Film sources" : "Episode sources"}</summary>
        <p>Contributors’ text was summarised and changed.</p>
        {credits.map(c=> <div key={c.episode+c.provider}>
          <a href={c.url} target="_blank" rel="noreferrer">
            <b>{films ? c.title : c.episode+" · "+c.title} ↗</b> Opens {c.provider==="wikipedia"?"Wikipedia":"Fandom"}, may contain spoilers past your stop.</a>
          {c.license&&<a href={c.license.url}>{c.license.text}</a>}
        </div>)}
      </details>
      <p>{!films && <>Episode data from <a href={maze(show)}>TVmaze</a>. </>}Adapted from {Array.from(new Set(credits.map(c=>c.provider))).map((provider, i)=>
        <span key={provider}>{i>0?" and ":""}{provider==="wikipedia"?"Wikipedia":"Fandom"} contributors</span>)}. <Link href="/credits">CC BY-SA · Credits</Link></p>
      <Report choice={choice}/>
    </footer>
  </>;
}

// Only mounted for an unsaved length after a real page visit or tab click.
function Reader({choice, onReady}: {choice: Choice; onReady: (recap: Recap) => void}) {
  const [error, setError] = useState("");
  const [paused, setPaused] = useState("");
  const [attempt,setAttempt] = useState(0);
  const reading = useContext(Films) ? "Reading film plots" : "Reading episodes";
  const [progress,setProgress] = useState(reading);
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
            json.stage==="writing" ? "Writing recap" : reading);
          poll = setTimeout(load,3000);
          return;
        }
        clearTimeout(deadline);
        if (json.paused) { setPaused(json.error); return; }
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
  },[choice,attempt,onReady,reading]);
  if (paused) return <div className="empty" role="status">
    <h2>{paused}</h2>
    <p>Try a saved length or come back later.</p>
  </div>;
  if (error) return <div className="empty" role="alert"><p>{error}</p>
    <button onClick={()=>{setError("");setProgress(reading);setAttempt(attempt+1);}}>Try again</button>
  </div>;
  return <div className="loading" role="status"><div className="glow"/>{progress}…
    <p>You can leave this page and return to the same recap.</p>
  </div>;
}

type Copies = Partial<Record<Size, Recap>>;

export default function RecapTabs({show, choice, saved, labels}: {show:Show; choice: Choice; saved: Copies; labels?: Labels}) {
  const [length,setLength] = useState(choice.length);
  const [generated,setGenerated] = useState<Copies>({});
  const selected = useMemo(() => ({...choice, length}), [choice,length]);
  const remember = useCallback((recap: Recap) => {
    setGenerated(previous => ({...previous,[length]:recap}));
  }, [length]);
  const current = saved[length] ?? generated[length];
  const path = recapPath(choice);
  return <Films.Provider value={labels}>
    <div className="lengths" role="group" aria-label="Recap length">
      {(Object.keys(sizes) as Size[]).map(id => {
        const href = path + (id === "standard" ? "" : "?length=" + id);
        return <a key={id} href={href} aria-controls="recap-content"
          onKeyDown={event=>{
            if(event.key===" ") {event.preventDefault(); event.currentTarget.click(); return;}
            if(!["ArrowLeft","ArrowRight","Home","End"].includes(event.key)) return;
            event.preventDefault();
            const links=Array.from(event.currentTarget.parentElement!.querySelectorAll("a"));
            const next=links.indexOf(event.currentTarget)+(event.key==="ArrowLeft"?-1:1);
            links[event.key==="Home"?0:event.key==="End"?links.length-1:(next+links.length)%links.length].focus();
          }}
          aria-current={length===id?"page":undefined}
          onClick={event => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
            event.preventDefault();
            setLength(id);
            window.history.replaceState(null, "", href);
          }}>{sizes[id]}</a>;
      })}
    </div>
    <span className="sr-only" role="status" aria-atomic="true">{sizes[length]} recap {current ? "ready" : "selected"}</span>
    <div id="recap-content">
    {current ? <RecapBody show={show} key={length} choice={selected} recap={current}/>
      : <Reader key={length} choice={selected} onReady={remember}/>}
    </div>
  </Films.Provider>;
}
