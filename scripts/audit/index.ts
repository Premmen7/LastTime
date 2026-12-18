import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { collect, shows, wikipediaLicense, type Audit } from "./collect.js";
import { report } from "./report.js";

if(existsSync(".env.local"))process.loadEnvFile(".env.local");
const dir = new URL("../../data/audit/", import.meta.url);
await mkdir(dir, { recursive: true });
const offline = process.argv.includes("--from-json");
const license = offline ? null : await wikipediaLicense();
const results = await Promise.all(shows.map(async show => {
  const file = new URL(show.file + ".json", dir);
  if (!license || process.argv.includes("--resume") && existsSync(file)) return JSON.parse(await readFile(file, "utf8")) as Audit;
  const result = await collect(show, license).catch(e => {
    console.error(show.slug, e.message, e.cause?.message ?? "");
    process.exitCode = 1;
    return null;
  });
  if (!result) return null;
  await writeFile(file, JSON.stringify(result, null, 2) + "\n");
  console.log(show.name, result.episodes.length, "episodes");
  return result;
}));
if (results.some(r => !r)) throw new Error("Audit incomplete. Retry with --resume.");
const markdown = report(results.filter((r): r is Audit => r !== null));
await writeFile(new URL("REPORT.md", dir), markdown);
console.log(markdown);
