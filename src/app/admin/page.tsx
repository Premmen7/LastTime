import { cookies } from "next/headers";
import { join } from "node:path";
import { authorized, sessionName } from "@/lib/admin";
import { todayUsage, dailyLimit } from "@/lib/usage";
import { Back } from "../ui";

export const metadata = { title: "Admin", robots: { index: false, follow: false } };
export default async function Admin({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const signedIn = authorized((await cookies()).get(sessionName)?.value);
  if (!signedIn) return <section className="inner admin">
    <Back/>
    <h1>Admin<span>.</span></h1>
    <form method="post" action="/admin/session">
      <label>Password<input type="password" name="password" required autoComplete="current-password"/></label>
      {(await searchParams).error && <p role="alert">Couldn’t sign in. Check your password.</p>}
      <button className="primary">Sign in</button>
    </form>
  </section>;

  const usage = todayUsage(join(process.cwd(), "data"));
  return <section className="inner admin">
    <Back/>
    <p className="kicker">{usage.date} · Toronto</p>
    <h1>Today’s API cost<span>.</span></h1>
    <p className="total">${usage.usd.toFixed(6)} USD</p>
    <p>{usage.completed} new recaps completed today. Daily limit of {dailyLimit}.</p>
    <p>Estimates include all billed calls for generations started today, including unsuccessful attempts. Saved views are free.</p>
    <form method="post" action="/admin/session">
      <button className="primary" name="action" value="logout">Sign out</button>
    </form>
  </section>;
}
