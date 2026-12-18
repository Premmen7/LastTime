import Link from "next/link";
import { Back } from "../ui";

export const metadata = { title: "About LastTime" };

export default function About() {
  return <section className="inner credits">
    <Back/>
    <h1>About LastTime<span>.</span></h1>
    <p>Choose the last episode you finished. LastTime uses AI to write a recap from episode
      summaries through that point. We automatically check the story against those summaries,
      but mistakes and spoilers can still slip through. See our <Link href="/credits">sources and credits</Link>.</p>
    <h2>What we store</h2>
    <p>There are no viewer accounts. We save episode notes and recaps for reuse, log generation
      costs and keep rate-limit counts using hashes of your IP address and a visitor cookie.
      If you report a problem, we save the recap reference, the type of problem and any note you include.</p>
    <h2>Found a mistake or spoiler?</h2>
    <p>Open the recap and select <strong>Report a spoiler or mistake</strong> below the sources.
      Choose the issue, add an optional note and select <strong>Save report</strong>.
      Please leave personal information out of your note.</p>
  </section>;
}
