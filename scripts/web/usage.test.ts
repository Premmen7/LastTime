// Run from the project root with scripts/audit/node_modules/.bin/tsx --test scripts/web/usage.test.ts
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { type TestContext } from "node:test";
import { cachePath, serveRecap } from "../../src/lib/recap-service";
import { reserve, todayUsage } from "../../src/lib/usage";

const noon = Date.parse("2026-12-16T17:00:00Z");
const choice = { slug: "the-bear", season: 1, episode: 4, length: "short" } as const;
const recap = { lines: [{ tag: "S1E4", text: "Test." }], credits: [] };
const ip = "192.0.2.1";
function setup(t: TestContext) {
  const dir = mkdtempSync(join(tmpdir(), "lasttime-web-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  mkdirSync(join(dir, "recaps"));
  t.mock.timers.enable({ apis: ["Date"], now: noon });
  return dir;
}
const read = (dir: string, file: string) => JSON.parse(readFileSync(join(dir, file + ".json"), "utf8"));

test("hourly IP and cookie quotas are independent and survive cookie rotation", t => {
  const dir = setup(t);
  for (let i = 0; i < 10; i++) {
    assert.ok("id" in reserve(dir, "browser" + i, ip));
    assert.ok("id" in reserve(dir, "same", "198.51.100." + i));
  }
  assert.deepEqual(reserve(dir, "fresh", "::ffff:" + ip), { limit: "hourly", retry: 3600 });
  assert.deepEqual(reserve(dir, "same", "203.0.113.1", noon + 3599999), { limit: "hourly", retry: 1 });
  assert.ok("id" in reserve(dir, "fresh", ip, noon + 3600000));
  assert.ok(!JSON.stringify(read(dir, "recap-limits")).includes(ip));
});

test("the last daily slot is reserved in flight, cache hits and duplicate requests are free", async t => {
  const dir = setup(t);
  for (let i = 0; i < 199; i++)
    assert.ok("id" in reserve(dir, "visitor" + i, "198.51.100." + i));
  let generated = 0;
  const generate = async () => { generated++; return recap; };
  const first = serveRecap(dir, choice, "a", ip, generate);
  const duplicate = serveRecap(dir, choice, "b", ip, generate);
  const other = { ...choice, episode: 3 };
  const blocked = serveRecap(dir, other, "c", "203.0.113.1", generate);
  assert.deepEqual(await first, { recap, cached: false });
  assert.deepEqual(await duplicate, { recap, cached: true });
  assert.deepEqual(await blocked, { limit: "daily" });
  writeFileSync(cachePath(dir, choice), JSON.stringify({ recap }));
  assert.deepEqual(await serveRecap(dir, choice, "c", ip, generate), { recap, cached: true });
  assert.equal(generated, 1);
  assert.equal(read(dir, "costs").length, 1);
  assert.deepEqual(reserve(dir, "a", ip, Date.parse("2026-12-17T04:59:59Z")), { limit: "daily" });
  assert.ok("id" in reserve(dir, "a", ip, Date.parse("2026-12-17T05:00:00Z")));
});

test("costs import once and include generation, checking and repairs without charging cached reads", async t => {
  const dir = setup(t);
  const old = { ...choice, episode: 1 };
  writeFileSync(cachePath(dir, old), JSON.stringify({ ...old, recap, created: new Date(noon).toISOString(), usd: 0.01 }));
  assert.equal(todayUsage(dir).usd, 0.01);
  await serveRecap(dir, choice, "a", ip, async (q, charge) => {
    charge(0.001); charge(0.02); charge(0.004); charge(0.005);
    writeFileSync(cachePath(dir, q), JSON.stringify({ recap }));
    return recap;
  });
  await serveRecap(dir, choice, "a", ip, async () => assert.fail("unexpected cache miss"));
  const usage = todayUsage(dir);
  assert.equal(usage.completed, 2);
  assert.equal(usage.usd.toFixed(6), "0.040000");
  assert.equal(read(dir, "costs").length, 2);
  assert.equal(todayUsage(dir, noon + 86400000).usd, 0);
});

test("unused slots are refunded, while failed billed calls count toward cost and limits", async t => {
  const dir = setup(t);
  await assert.rejects(serveRecap(dir, choice, "a", ip, async () => { throw new Error("offline"); }));
  assert.equal(read(dir, "recap-limits").length, 0);
  await assert.rejects(serveRecap(dir, choice, "a", ip, async (_, charge) => {
    charge(0.01);
    throw new Error("verification failed");
  }));
  assert.equal(read(dir, "recap-limits").length, 1);
  assert.equal(read(dir, "costs")[0].status, "failed");
  assert.equal(todayUsage(dir).usd, 0.01);
  assert.equal(todayUsage(dir).completed, 0);
});

test("old local cookie reservations persist across migration and midnight", t => {
  const dir = setup(t);
  const midnight = Date.parse("2026-07-01T04:00:00Z");
  writeFileSync(join(dir, "recap-limits.json"), JSON.stringify({ old: Array(9).fill(midnight - 1000) }));
  assert.ok("id" in reserve(dir, "old", "127.0.0.1", midnight));
  assert.deepEqual(reserve(dir, "new", "127.0.0.1", midnight), { limit: "hourly", retry: 3599 });
});
