import {readFileSync} from "node:fs";
import {transaction,closeDatabase} from "../../src/lib/database";
process.loadEnvFile(".env.local");
transaction(async db=>{
  await db.query(readFileSync("supabase/migrations/004_sources.sql","utf8"));
}).then(()=>console.log("Source migration applied.")).catch(e=>{
  console.error("Migration failed",e.code??e.name);process.exitCode=1;
}).finally(closeDatabase);
