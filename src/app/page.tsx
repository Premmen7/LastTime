import { library } from "@/lib/library";
import Library from "./library";

export const dynamic = "force-dynamic";
export default async function Home() {
  return <Library items={await library()}/>;
}
