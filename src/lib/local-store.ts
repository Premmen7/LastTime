import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// Only used in the local Node server. Serialize the short read/modify/write
// operation so two concurrent requests cannot both claim the last slot.
export function updateFile<T>(file: string, fallback: T, change: (current: T) => T) {
  const current = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) as T : fallback;
  const next = change(current);
  writeFileSync(file + ".tmp", JSON.stringify(next, null, 2) + "\n");
  renameSync(file + ".tmp", file);
}

export function reserve(dir: string, visitor: string, now = Date.now()) {
  const file = join(dir, "recap-limits.json");
  const hour = 3600000;
  let retry = 0;
  updateFile<Record<string, number[]>>(file, {}, history => {
    const active = Object.fromEntries(Object.entries(history)
      .map(([id, times]) => [id, times.filter(t => t > now - hour)] as const)
      .filter(([, times]) => times.length));
    const times = active[visitor] ?? [];
    if (times.length >= 10) retry = Math.ceil((times[0] + hour - now) / 1000);
    else active[visitor] = [...times, now];
    return active;
  });
  return retry;
}

export function release(dir: string, visitor: string, reservation: number) {
  updateFile<Record<string, number[]>>(join(dir, "recap-limits.json"), {}, history => {
    const times = history[visitor] ?? [];
    const index = times.indexOf(reservation);
    if (index !== -1) times.splice(index, 1);
    return history;
  });
}
