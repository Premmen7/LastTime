import type { PoolClient } from "pg";
import {cacheKey} from "../../src/lib/recap-key";
import { type Choice, type Recap } from "../../src/lib/catalog";

// The CLI has its own budget. A pre-made copy has no associated visitor,
// reservation, or daily quota entry. A concurrent live result always wins.
export async function savePremade<T extends Choice & {recap:Recap;fingerprint:string}>(db:Pick<PoolClient,"query">,document:T){
  const result=await db.query("insert into lasttime.recaps(cache_key,document) values ($1,$2::jsonb) on conflict do nothing",
    [cacheKey(document,document.fingerprint),JSON.stringify(document)]);
  return result.rowCount===1;
}
