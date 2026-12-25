"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect,useRef,useState } from "react";

type Match={id:number;name:string;year?:string;slug?:string};
export default function SearchResults({query,shown}:{query:string;shown:number[]}){
  const [hits,setHits]=useState<Match[]>([]);
  const [message,setMessage]=useState("Searching TVmaze…");
  const [progress,setProgress]=useState("");
  const [busy,setBusy]=useState<number>();
  const router=useRouter();
  const active=useRef(true);
  useEffect(()=>{
    active.current=true;
    const controller=new AbortController();
    const timer=setTimeout(async()=>{
      try{
        const r=await fetch("/api/search?q="+encodeURIComponent(query),{signal:controller.signal});
        if(r.status===429){
          const {error}=await r.json();
          if(!controller.signal.aborted)setMessage(error);
          return;
        }
        if(!r.ok)throw Error();
        const matches:Match[]=await r.json();
        if(!controller.signal.aborted){
          setHits(matches);
          setMessage(matches.length?"":"No matches on TVmaze.");
        }
      }catch{if(!controller.signal.aborted)setMessage("TVmaze search is unavailable. Please try again.");}
    },500);
    return ()=>{active.current=false;clearTimeout(timer);controller.abort();};
  },[query]);
  async function add(id:number){
    setBusy(id);setProgress("Starting import…");
    try{
      const submit=()=>fetch("/api/ingest",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({id}),signal:AbortSignal.timeout(15000)});
      const response=await submit();
      const start=await response.json();
      if(!active.current)return;
      if(start.slug)return router.push("/show/"+start.slug);
      if(!response.ok){setProgress(start.error);return;}
      const end=Date.now()+1800000;
      while(active.current&&Date.now()<end){
        await new Promise(resolve=>setTimeout(resolve,3000));
        if(!active.current)return;
        const result=await fetch("/api/ingest?job="+start.id,{cache:"no-store",signal:AbortSignal.timeout(12000)});
        if(!result.ok)throw Error();
        const status=await result.json();
        if(!active.current)return;
        if(status.slug)return router.push("/show/"+status.slug);
        setProgress(status.progress);
        if(status.stage==="failed")return;
        if(status.stage==="waiting"){
          const next=await submit();
          if(!next.ok)throw Error();
        }
      }
      setProgress("Import timed out. Please try again.");
    }catch{setProgress("We couldn’t reach the import service. Please try again.");}
    finally{setBusy(undefined);}
  }
  const more=hits.filter(s=>!shown.includes(s.id));
  return <div className="catalogue-results">
    <p role="status">{progress||message}</p>
    {more.length>0&&<><h3>From TVmaze</h3>
      <ul>{more.map(s=><li key={s.id}>
        <span>{s.name} {s.year&&<small>({s.year})</small>}</span>
        {s.slug?<Link href={"/show/"+s.slug}>Choose episode →</Link>:
          <button disabled={!!busy} onClick={()=>add(s.id)} aria-label={"Add "+s.name+" "+(s.year??"")}>
            {busy===s.id?"Adding…":"Add this show"}</button>}
      </li>)}</ul></>}
  </div>;
}
