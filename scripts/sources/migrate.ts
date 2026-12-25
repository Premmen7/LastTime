import {readFileSync} from "node:fs";
import {transaction,closeDatabase} from "../../src/lib/database";
process.loadEnvFile(".env.local");
transaction(async db=>{
  // All of these are safe to rerun.
  for(const file of ["004_sources","005_access_limits","006_film_series"])
    await db.query(readFileSync("supabase/migrations/"+file+".sql","utf8"));
}).then(()=>console.log("Migrations 004 to 006 applied.")).catch(e=>{
  console.error("Migration failed",e.code??e.name);process.exitCode=1;
}).finally(closeDatabase);
