import { mkdir, readFile, writeFile } from "node:fs/promises";
import { collect, shows, wikipediaLicense, type Audit } from "./collect.js";
import { report } from "./report.js";

const dir = new URL("../../data/audit/", import.meta.url);
await mkdir(dir, { recursive: true });
const offline = process.argv.includes("--from-json");
const license = offline ? null : await wikipediaLicense();
const results = await Promise.all(shows.map(async show => {
  const file = new URL(show.fandom + ".json", dir);
  if (!license) return JSON.parse(await readFile(file, "utf8")) as Audit;
  const result = await collect(show, license);
  await writeFile(file, JSON.stringify(result, null, 2) + "\n");
  console.log(show.name, result.episodes.length, "episodes");
  return result;
}));
const markdown = report(results);
await writeFile(new URL("REPORT.md", dir), markdown);
console.log(markdown);
