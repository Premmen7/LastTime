"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { episodeId, findShow, maze, recapPath, sizes, type Choice, type Recap } from "@/lib/catalog";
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

function Reminders({people}: {people: Recap["others"]}) {
  if (!people?.length) return null;
  return <dl className="reminders">{people.map(c => <div key={c.name}>
    <dt>{c.name}</dt>{" "}<dd>{c.description} <small>First seen {c.first}</small></dd>
  </div>)}</dl>;
}

function SeasonGroups({ lines, stop }: { lines: Recap["lines"]; stop: string }) {
  const groups = new Map<number, Recap["lines"]>();
  for (const line of lines) {
    const season = Number(line.tag.slice(1, line.tag.indexOf("E")));
    if (!groups.has(season)) groups.set(season, []);
    groups.get(season)!.push(line);
  }
  // The final stop point is written as a standalone highlight and checked
  // with the rest. Display it exactly once, with its original episode tag.
  const highlight = lines.filter(line => line.tag === stop).at(-1);
  return <article aria-label="Recap">
    {Array.from(groups, ([season, points]) =>
      <section key={season} className="recap-season" aria-labelledby={"season-" + season}>
        <h2 id={"season-" + season}>Season {season}</h2>
        {points.map((line, i) =>
          <div key={i} className={line === highlight ? "left-off" : "recap-point"}>
            {line === highlight && <h3><Icon name="bookmark" size={19}/>Where you left off</h3>}
            <p><span>{line.tag}</span>{line.text}</p>
            <Reminders people={line.introductions}/>
          </div>)}
      </section>)}
    {!highlight && <div className="left-off">
      <h3>Where you left off</h3>
      <p><span>{stop}</span>No verified summary was available for this episode.</p>
    </div>}
  </article>;
}

export default function Reader({choice}: {choice: Choice}) {
  const [recap, setRecap] = useState<Recap>();
  const [error, setError] = useState("");
  const [paused, setPaused] = useState(false);
  const [attempt,setAttempt] = useState(0);
  const [progress,setProgress] = useState("Reading episodes");
  useEffect(()=>{
    const scope = new AbortController();
    let poll: ReturnType<typeof setTimeout>;
    let job = "";
    const deadline = setTimeout(()=>{
      scope.abort();
      clearTimeout(poll);
      setError("This recap took too long. Please try again.");
    },300_000);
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
        setRecap(json);
      } catch {
        clearTimeout(deadline);
        if (!scope.signal.aborted) setError("We lost contact with the recap service. Please try again.");
      }
    };
    poll = setTimeout(load,0);
    return ()=>{clearTimeout(poll);clearTimeout(deadline);scope.abort();};
  },[choice,attempt]);
  const path = recapPath(choice);
  return <>
    <div className="lengths" role="group" aria-label="Recap length">
      {Object.entries(sizes).map(([id,label])=><Link key={id} prefetch={false}
        href={path+(id==="standard"?"":"?length="+id)} scroll={false} replace
        aria-current={choice.length===id?"page":undefined}>{label}</Link>)}
    </div>
    {paused ? <div className="empty" role="status">
      <h2>New recaps are paused for today.</h2>
      <p>Saved recaps are still available. Try another length or come back after midnight Toronto time.</p>
    </div>
    : error ? <div className="empty" role="alert"><p>{error}</p><button onClick={()=>{setError("");setProgress("Reading episodes");setAttempt(attempt+1);}}>Try again</button></div>
    : !recap ? <div className="loading" role="status"><div className="glow"/>{progress}…<p>You can leave this page and return to the same recap.</p></div>
    : <>
      <SeasonGroups lines={recap.lines} stop={episodeId(choice)}/>
      {!!recap.others?.length && <section className="cast">
        <h2>Also in the story</h2>
        <Reminders people={recap.others}/>
      </section>}
      <footer className="sources">
        <p>“First seen” uses the earliest mention in the episode summaries available through your stop.</p>
        <p>Episode data from <a href={maze(findShow(choice.slug)!)}>TVmaze</a>. Adapted from {Array.from(new Set(recap.credits.map(c=>c.provider))).map((provider, i)=>
          <span key={provider}>{i>0?" and ":""}<a href={recap.credits.find(c=>c.provider===provider)!.url}>
            {provider==="wikipedia"?"Wikipedia":"Fandom"} contributors</a></span>)}. <Link href="/credits">CC BY-SA · Credits</Link></p>
        <details><summary>Episode sources</summary>{recap.credits.map(c=>
          <a key={c.episode} href={c.url} target="_blank" rel="noreferrer">{c.episode} · {c.provider==="wikipedia"?"Wikipedia":"Fandom"} ↗</a>)}</details>
        <Report choice={choice}/>
      </footer>
    </>}
  </>;
}
