import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { defaultChecker, model, readKey, sonnet } from "./engine";
import { lengths, loadShow, prepare, showFile, type Length, type Stop } from "./sources";
import { suite } from "./suite";
import { models, pool, runLive, slug, version } from "./pipeline";

const root = fileURLToPath(new URL("../../", import.meta.url));
const output = join(root, "data", "recap-test");

async function main() {
  const args = process.argv.slice(2);
  const batch = args.length === 1 && args[0] === "--suite";
  const [show, season, episode, length, checker = defaultChecker === sonnet ? "sonnet" : "haiku"] = args;
  if (!batch && (![4,5].includes(args.length) || !Object.hasOwn(lengths, length) ||
    !["haiku", "sonnet"].includes(checker))) {
    throw new Error('Use --suite or "The Bear" 1 4 short|standard|detailed [haiku|sonnet]');
  }
  const targets: Stop[] = batch ? suite : [
    { show, season: Number(season), episode: Number(episode), length: length as Length },
  ];
  await mkdir(output, { recursive: true });
  const key = await readKey(root);
  const audits = new Map<string, Awaited<ReturnType<typeof loadShow>>>();
  for (const id of new Set(targets.map(s => showFile(s.show)))) audits.set(id, await loadShow(root, id));
  await pool(targets, 3, async stop => {
    const input = prepare(audits.get(showFile(stop.show))!, stop);
    const path = join(output, version + "-" + slug(stop) + ".json");
    const selected = checker === "sonnet" ? sonnet : model;
    const run = await runLive(input, path, key, batch ? models : [selected]);
    for (const name of batch ? models : [selected] as const) {
      if (!run.results[name]?.recap) throw new Error("Incomplete verified season, character or stop coverage for " + slug(stop));
    }
    if (!batch) console.log(run.results[selected]!.recap!.join("\n"));
  });
}

main().catch(e => {
  console.error(e instanceof Error ? e.message : "Recap run failed.");
  process.exitCode = 1;
});
