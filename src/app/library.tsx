"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { type Show } from "@/lib/catalog";
import { Icon, Poster } from "./ui";

const normalize = (s: string) => s.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]/g, "");

export default function Library({ items }: { items: (Show & { seasons: number })[] }) {
  const [query, setQuery] = useState("");
  const [list, setList] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const shortcut = (e: KeyboardEvent) => {
      if (e.key === "/" && !e.metaKey && !e.ctrlKey && !document.querySelector("dialog[open]") && document.activeElement !== input.current) {
        e.preventDefault(); input.current?.focus();
      }
    };
    document.addEventListener("keydown", shortcut);
    return () => document.removeEventListener("keydown", shortcut);
  }, []);
  const matches = items.filter(item => normalize(item.name).includes(normalize(query)));
  return <>
    <section className="hero">
      <div className="intro">
        <h1>Pick up where<br/>you left off<span>.</span></h1>
        <p>Spoiler-safe TV recaps, right up to the episode you watched.</p>
        <div className="search" role="search">
          <Icon name="search" size={23}/>
          <input type="search" placeholder="Search for a show" aria-label="Search for a show" ref={input}
            value={query} onChange={e=>setQuery(e.target.value)} autoComplete="off"
            onKeyDown={e=>{if(e.key==="Enter" && matches.length===1) document.getElementById("first-show")?.click();}}/>
          {query ? <button onClick={()=>{setQuery(""); input.current?.focus();}} aria-label="Clear search"><Icon name="close"/></button> : <kbd>/</kbd>}
        </div>
      </div>
      <div className="art" aria-hidden="true"/>
    </section>
    <section className="library">
      <div className="toolbar">
        <h2 aria-live="polite">{query.trim() ? "Search results" : "All shows"} <span>{matches.length}</span></h2>
        <div className="views">
          <button aria-label="Grid view" aria-pressed={!list} onClick={()=>setList(false)}><Icon name="grid" size={17}/></button>
          <button aria-label="List view" aria-pressed={list} onClick={()=>setList(true)}><Icon name="list" size={19}/></button>
        </div>
      </div>
      {matches.length ? <div className={list ? "shows rows" : "shows"}>{matches.map((show,i) =>
        <Link key={show.slug} id={i===0?"first-show":undefined} href={"/show/"+show.slug} className="card">
          <Poster show={show} lazy={i >= 5}/>
          <div className="caption"><h3>{show.name}</h3><p>{show.year}<i/> {show.seasons} {show.seasons===1 ? "season" : "seasons"}</p></div>
          <Icon name="arrow"/>
        </Link>
      )}</div> : <div className="empty"><p>No shows match “{query}”.</p><button onClick={()=>setQuery("")}>Show all {items.length}</button></div>}
    </section>
  </>;
}
