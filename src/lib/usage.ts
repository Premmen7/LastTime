import { createHash, randomUUID } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Choice } from "./catalog";
import { readFileOr, updateFile, writeFile } from "./local-store";

export const dailyLimit = 200;
const hourlyLimit = 10;
const hour = 3600000;
const calendar = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Toronto", year: "numeric", month: "2-digit", day: "2-digit",
});
const day = (at: number) => calendar.format(at);
const digest = (value: string) => createHash("sha256").update(value).digest("hex");
const costFile = (dir: string) => join(dir, "costs.json");
const limitFile = (dir: string) => join(dir, "recap-limits.json");

type Cost = Choice & {
  id: string; created: string; usd: number; status: "pending" | "complete" | "failed";
};

// Import the original site's cache once. Reading a saved recap never logs a charge.
function costs(dir: string): Cost[] {
  if (existsSync(costFile(dir))) return readFileOr<Cost[]>(costFile(dir), []);
  const cache = join(dir, "recaps");
  const entries: Cost[] = [];
  if (existsSync(cache)) {
    for (const name of readdirSync(cache).filter(f => f.endsWith(".json"))) {
      const { slug, season, episode, length, created, usd } = JSON.parse(readFileSync(join(cache, name), "utf8"));
      if (Number.isFinite(usd) && Number.isFinite(Date.parse(created))) {
        entries.push({ id: name, slug, season, episode, length, created, usd, status: "complete" });
      }
    }
  }
  writeFile(costFile(dir), entries);
  return entries;
}

export function todayUsage(dir: string, now = Date.now()) {
  const date = day(now);
  const rows = costs(dir).filter(c => day(Date.parse(c.created)) === date);
  const usd = rows.reduce((sum, c) => sum + c.usd, 0);
  return { date, usd, completed: rows.filter(c => c.status === "complete").length };
}

type Slot = { id: string; at: number; visitor: string; ip: string };
type Legacy = Record<string, number[]>;
export type Limit = { limit: "daily" } | { limit: "hourly"; retry: number };

function slots(dir: string, now: number) {
  const stored = readFileOr<Slot[] | Legacy>(limitFile(dir), {});
  if (Array.isArray(stored)) return stored;
  // The original site listened only on IPv4 loopback, with per-cookie timestamps.
  const previous: Slot[] = Object.entries(stored).flatMap(([visitor, times]) =>
    times.map(at => ({ id: randomUUID(), at, visitor: digest(visitor), ip: digest("127.0.0.1") })));
  // The old hourly store may already have discarded some of today's generations.
  const today = day(now);
  const prior = costs(dir).filter(c => day(Date.parse(c.created)) === today);
  const missing = prior.length - previous.filter(s => day(s.at) === today).length;
  for (let i = 0; i < missing; i++) {
    previous.push({ id: prior[i].id, at: Date.parse(prior[i].created), visitor: "", ip: "" });
  }
  return previous;
}

// All checks and the reservation run synchronously in the single local Node process.
export function reserve(dir: string, visitor: string, address: string, now = Date.now()): Slot | Limit {
  const today = day(now);
  const active = slots(dir, now).filter(s => s.at > now - hour || day(s.at) === today);
  if (active.filter(s => day(s.at) === today).length >= dailyLimit) return { limit: "daily" };
  const slot = { id: randomUUID(), at: now, visitor: digest(visitor), ip: digest(address.replace(/^::ffff:/i, "")) };
  let wait = 0;
  for (const key of ["visitor", "ip"] as const) {
    const times = active.filter(s => s.at > now - hour && s[key] === slot[key]).map(s => s.at).sort((a,b) => a-b);
    if (times.length >= hourlyLimit) wait = Math.max(wait, times[times.length - hourlyLimit] + hour - now);
  }
  if (wait) return { limit: "hourly", retry: Math.ceil(wait / 1000) };
  writeFile(limitFile(dir), [...active, slot]);
  return slot;
}

export function release(dir: string, id: string) {
  updateFile<Slot[]>(limitFile(dir), [], rows => rows.filter(s => s.id !== id));
}

// Keep one cumulative entry per generation. Include billed calls even if verification fails.
export function recordCost(dir: string, slot: Slot, q: Choice, usd: number, status: Cost["status"]) {
  const row = { ...q, id: slot.id, created: new Date(slot.at).toISOString(), usd, status };
  updateFile<Cost[]>(costFile(dir), [], rows => {
    const index = rows.findIndex(c => c.id === row.id);
    if (index < 0) rows.push(row);
    else rows[index] = row;
    return rows;
  });
}
