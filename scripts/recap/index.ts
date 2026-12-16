import { createHash } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { check, client, generate, model, readKey, render, review } from "./engine";
import { lengths, loadShow, prepare, showFile, tag, type Length, type Stop } from "./sources";
import { report, suite, type Run } from "./suite";

const root = fileURLToPath(new URL("../../", import.meta.url));
const output = join(root, "data", "recap-test");
const pathOf = (stop: Stop) => join(output, [showFile(stop.show), tag(stop), stop.length].join("-") + ".json");
async function save(run: Run) {
  const path = pathOf(run.stop);
  await writeFile(path + ".tmp", JSON.stringify(run, null, 2) + "\n");
  await rename(path + ".tmp", path);
}

async function prepareRuns(stops: Stop[]) {
  const loaded = new Map<string, Awaited<ReturnType<typeof loadShow>>>();
  const runs: Run[] = [];
  for (const stop of stops) {
    const id = showFile(stop.show);
    if (!loaded.has(id)) loaded.set(id, await loadShow(root, id));
    const input = prepare(loaded.get(id)!, stop);
    const fingerprint = createHash("sha256").update(JSON.stringify([model, input, "recap-v1"])).digest("hex");
    const path = pathOf(stop);
    let saved: Run | undefined;
    try { saved = JSON.parse(await readFile(path, "utf8")); }
    catch (e) { if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e; }
    if (saved && saved.fingerprint === fingerprint) {
      runs.push(saved);
    } else {
      const run: Run = { ...input, fingerprint, model, calls: [], draft: null, verdicts: null, review: null, recap: null };
      await save(run);
      runs.push(run);
    }
  }
  return runs;
}

async function runOne(run: Run, key: string) {
  if (run.recap !== null) return;
  const ask = client(key, async call => { run.calls.push(call); await save(run); });
  if (run.draft === null) {
    run.draft = await generate(run, ask);
    await save(run);
  }
  run.verdicts = await check(run, run.draft, ask);
  run.review = review(run, run.draft, run.verdicts);
  run.recap = render(run, run.review);
  await save(run);
}

async function main() {
  const args = process.argv.slice(2);
  const batch = args.length === 1 && args[0] === "--suite";
  const [show, season, ep, length] = args;
  if (!batch && (args.length !== 4 || !Object.hasOwn(lengths, length))) {
    throw new Error('Use --suite or "The Bear" 1 4 short|standard|detailed');
  }
  await mkdir(output, { recursive: true });
  const runs = await prepareRuns(batch ? suite : [
    { show, season: Number(season), episode: Number(ep), length: length as Length },
  ]);
  const update = async (status: string) => {
    if (batch) await writeFile(join(output, "REPORT.md"), report(runs, status));
  };
  const key = await readKey(root);
  if (!key && runs.some(r => r.recap === null)) {
    const status = "Sources prepared. Live generation and verification are pending because ANTHROPIC_API_KEY is missing from .env.local.";
    await update(status);
    throw new Error(status);
  }
  for (const run of runs) {
    try { await runOne(run, key); }
    catch (error) {
      await update("Live run interrupted. Completed calls are saved for resumption.");
      throw error;
    }
    console.log(run.stop.show, tag(run.stop), run.stop.length);
    if (!batch) console.log(run.recap!.join("\n"));
    await update(runs.every(r => r.recap !== null) ? "All checks finished." : "Live run in progress.");
  }
}
main().catch(e => {
  console.error(e instanceof Error ? e.message : "Recap run failed.");
  process.exitCode = 1;
});
