import { shows } from "@/lib/catalog";
import { database } from "@/lib/database";
import Library from "./library";

export const dynamic = "force-dynamic";
export default async function Home() {
  const { rows } = await database().query<{slug: string; seasons: number}>(
    "select slug, seasons from lasttime.shows where coverage >= 0.8");
  const totals = new Map(rows.map(row => [row.slug, row.seasons]));
  const items = shows.filter(s => totals.has(s.slug)).map(s => ({ ...s, seasons: totals.get(s.slug)! }));
  return <Library items={items}/>;
}
