import Link from "next/link";
import type { Show } from "@/lib/catalog";

const paths = {
  clock: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2",
  copy: "M9 9h12v12H9zM5 15H3V3h12v2",
  share: "M12 15V3m-5 5 5-5 5 5M4 13v8h16v-8",
  search: "M20.5 20.5 16 16 M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0",
  close: "M6 6l12 12M18 6 6 18",
  back: "M20 12H4m7-7-7 7 7 7",
  arrow: "M4 12h16m-7-7 7 7-7 7",
  down: "m6 9 6 6 6-6",
  help: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4.2 2.8c-.9.4-1.2.9-1.2 2.2m0 3h.01",
  grid: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  list: "M8 5h13M8 12h13M8 19h13M3 5h.01M3 12h.01M3 19h.01",
  flag: "M5 21V4m0 1c4-6 9 5 15-1v11c-6 6-11-5-15 0",
  bookmark: "M5 21V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16l-7-5z",
  shield: "M12 2 4 5v6q0 7 8 11 8-4 8-11V5zM8.5 11.5l2.4 2.5 4.8-5",
  check: "M4 12l5 5L20 6",
  edit: "M13 6H4v14h14v-9M19 2l3 3-10 10-4 1 1-4z",
};
export function Icon({ name, size = 20 }: { name: keyof typeof paths; size?: number }) {
  return <svg aria-hidden width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>;
}

// One tick per episode, lit up to the stop. Decorative: the same choice is
// always written out beside it. Very long seasons are drawn as a solid bar.
export function Strip({ options, season, episode }: { options: { season: number; episode: number }[]; season: number; episode: number }) {
  const stop = options.findIndex(o => o.season === season && o.episode === episode);
  const seasons = [...new Set(options.map(o => o.season))];
  if (options.length < 2) return null;
  return <div className={seasons.length > 12 ? "strip tight" : "strip"} aria-hidden="true">{seasons.map(s => {
    const count = options.filter(o => o.season === s).length;
    const seen = options.filter((o, i) => o.season === s && i <= stop).length;
    return <span key={s} data-now={s === season || undefined} style={{ flexGrow: count, "--n": count, "--p": seen / count } as React.CSSProperties}>
      <b className={count > 30 || options.length > 120 ? "solid" : undefined}/></span>;
  })}</div>;
}

export function Logo() {
  return <Link className="brand" href="/" aria-label="LastTime home">
    <svg width="36" height="28" viewBox="0 0 38 28" fill="currentColor" aria-hidden>
      <path d="M16.3 1.8C18 .6 20 1.5 20 3.6v20.8c0 2-2 3-3.7 1.8L1.5 15.9a2.3 2.3 0 0 1 0-3.8z"/>
      <path d="M34 1.8c1.8-1.2 3.8-.3 3.8 1.8v20.8c0 2-2 3-3.8 1.8L19.5 15.9a2.3 2.3 0 0 1 0-3.8z"/>
    </svg>LastTime</Link>;
}
// We draw our own card, because posters belong to the studios. Each column is
// a season and each block an episode, so every show gets its own picture.
const tones = 8;
export function Poster({ show }: { show: Show }) {
  const shape = show.shape?.length ? show.shape : [1], most = Math.max(show.films ? 1 : 8, ...shape);
  const tone = ([...show.slug].reduce((n, c) => Math.imul(n ^ c.charCodeAt(0), 16777619), 2166136261) >>> 13) % tones;
  // Fit the longest word on one line, then the whole name in a few.
  const size = Math.min(24 - show.name.length / 3, 142 / Math.max(...show.name.split(/[\s-]/).map(w => w.length)));
  return <span className="poster" data-tone={tone} aria-hidden="true">
    <span className="shape" style={{ "--of": shape.length } as React.CSSProperties}>{shape.map((n, i) =>
      <em key={i} className={n > 30 ? "solid" : undefined} style={{ height: 100 * n / most + "%", "--n": n } as React.CSSProperties}/>)}</span>
    <b style={{ "--size": size + "cqw" } as React.CSSProperties}>{show.name}</b>
  </span>;
}

export function Back({ href = "/", children = "Library" }: { href?: string; children?: React.ReactNode }) {
  return <Link href={href} className="back"><Icon name="back" size={17}/>{children}</Link>;
}
