import { cookies } from "next/headers";
import { authorized, sessionName } from "@/lib/admin";
import { recentReports, todayUsage, dailyLimit } from "@/lib/usage";
import { episodeId, showPath, sizes } from "@/lib/catalog";
import { Back } from "../ui";

export const metadata = { title: "Admin", robots: { index: false, follow: false } };
export default async function Admin({ searchParams }: { searchParams: Promise<{ error?: string; minutes?: string }> }) {
  const signedIn = await authorized((await cookies()).get(sessionName)?.value);
  const { error, minutes } = await searchParams;
  const wait = Number(minutes);
  const problem = error === "wait" ? "Too many tries. Wait " +
      (Number.isSafeInteger(wait) && wait > 1 && wait <= 60 ? wait + " minutes" : "a minute") + ", then try again." :
    error === "unavailable" ? "Sign-in is unavailable right now. Please try again shortly." :
    error ? "Couldn’t sign in. Check your password." : "";
  if (!signedIn) return <section className="inner admin">
    <Back/>
    <h1>Admin<span>.</span></h1>
    <form method="post" action="/admin/session">
      <label>Password<input type="password" name="password" required autoComplete="current-password"/></label>
      {problem && <p role="alert">{problem}</p>}
      <button className="primary">Sign in</button>
    </form>
  </section>;

  const [usage, reports] = await Promise.all([todayUsage(), recentReports()]);
  return <section className="inner admin">
    <Back/>
    <p className="kicker">{usage.date} · Toronto</p>
    <h1>Today’s API cost<span>.</span></h1>
    <p className="total">${usage.usd.toFixed(6)} USD</p>
    <p>{usage.completed} new recaps completed today. Daily limit of {dailyLimit}.</p>
    <p>Estimates include all billed calls for generations started today, including unsuccessful attempts. Saved views are free.</p>
    <h2>Viewer reports</h2>
    {reports.length ? <ul className="reports">{reports.map((r, i) => <li key={i}>
      <p><strong data-reason={r.reason}>{r.reason === "spoiler" ? "Spoiler" : "Mistake"}</strong> <a href={showPath(r)}>{r.name} {episodeId(r)}</a> · {sizes[r.length]}</p>
      {r.note && <p>{r.note}</p>}
      <small>{new Date(r.created).toLocaleString("en-CA", { timeZone: "America/Toronto", dateStyle: "medium", timeStyle: "short" })}</small>
    </li>)}</ul> : <p>No reports yet.</p>}
    <form method="post" action="/admin/session">
      <button className="primary" name="action" value="logout">Sign out</button>
    </form>
  </section>;
}
