import { cacheKey, type Choice, type Recap } from "./catalog";
import { database, transaction } from "./database";
import { cached, finish, recordCost, reserve } from "./usage";

type Generate = (choice: Choice, charge: (usd: number) => Promise<void>) => Promise<{ recap: Recap }>;

export async function serveRecap(q: Choice, visitor: string, ip: string, generate: Generate) {
  const key = cacheKey(q);
  const hit = await cached(key);
  if (hit) return { recap: hit, cached: true };
  const slot = await transaction(db => reserve(db, key, visitor, ip));
  if ("hit" in slot) return { recap: slot.hit, cached: true };
  if (!("id" in slot)) return slot;

  let usd = 0;
  try {
    const document = await generate(q, async amount => {
      usd += amount;
      await recordCost(database(), slot.id, usd, "pending");
    });
    await transaction(db => finish(db, slot.id, usd, document));
    return { recap: document.recap, cached: false };
  } catch (error) {
    await transaction(db => finish(db, slot.id, usd));
    throw error;
  }
}
