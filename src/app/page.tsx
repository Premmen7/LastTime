import { shows } from "@/lib/catalog";
import { numbered } from "@/lib/episodes";
import Library from "./library";

export default async function Home() {
  const items = await Promise.all(shows.map(async show => ({
    ...show, seasons: new Set((await numbered(show.slug)).map(ep => ep.season)).size,
  })));
  return <Library items={items}/>;
}
