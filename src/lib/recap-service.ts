import { join } from "node:path";
import { episodeId, type Choice, type Recap } from "./catalog";
import { readFileOr } from "./local-store";
import { recordCost, release, reserve, type Limit } from "./usage";

export const cachePath = (data: string, q: Choice) =>
  join(data, "recaps", [q.slug, episodeId(q), q.length].join("-") + ".json");
export const cached = (data: string, q: Choice) =>
  readFileOr<{ recap: Recap } | null>(cachePath(data, q), null);

type Result = { recap: Recap; cached: boolean } | Limit;
type Generate = (q: Choice, charge: (usd: number) => void) => Promise<Recap>;
const globalStore = globalThis as typeof globalThis & { pendingRecaps?: Map<string, Promise<Recap>> };
const pending = globalStore.pendingRecaps ??= new Map<string, Promise<Recap>>();

export async function serveRecap(data: string, q: Choice, visitor: string, ip: string,
  generate: Generate): Promise<Result> {
  const hit = cached(data, q);
  if (hit) return { recap: hit.recap, cached: true };
  const path = cachePath(data, q);
  const running = pending.get(path);
  if (running) return { recap: await running, cached: true };
  const slot = reserve(data, visitor, ip);
  if ("limit" in slot) return slot;

  let usd = 0;
  const generation = generate(q, amount => {
    usd += amount;
    recordCost(data, slot, q, usd, "pending");
  });
  pending.set(path, generation);
  try {
    const recap = await generation;
    recordCost(data, slot, q, usd, "complete");
    return { recap, cached: false };
  } catch (error) {
    // Only refund an unused reservation. Repeated paid failures must also be bounded.
    if (usd === 0) release(data, slot.id);
    else recordCost(data, slot, q, usd, "failed");
    throw error;
  } finally {
    pending.delete(path);
  }
}
