// Paid verification runs. Never write to the public cache or print source text.
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { client, defaultChecker, readKey, sonnet } from "./engine";
import { evaluate, fresh, pool, safeReason, save, type Diagnostic, type Log } from "./pipeline";
import { publishStory } from "./story";
import { loadShow, prepare, tag } from "./sources";
import { recapDocument } from "../../src/lib/recap-service";
import { cacheKey, type Choice } from "../../src/lib/catalog";

const choices:Choice[] = [
  ...(["short","standard","detailed"] as const).map(length=>({slug:"breaking-bad",season:2,episode:2,length})),
  {slug:"breaking-bad",season:4,episode:10,length:"standard"},
  {slug:"severance",season:2,episode:7,length:"standard"},
];
async function main() {
  const baseline = process.argv.includes("--baseline");
  const [label,...ids] = process.argv.slice(2).filter(x=>x!=="--baseline");
  if (!/^[a-z0-9-]+$/.test(label??"")) throw new Error("Supply a run label and optional 1-based case numbers.");
  const root = process.cwd(), dir = join(root,"data","recap-test");
  await mkdir(dir,{recursive:true});
  const key = await readKey(root);
  const cases = choices.filter((_,i)=>!ids.length||ids.includes(String(i+1)));
  if (!cases.length) throw new Error("Choose a case number from 1 to 5.");
  await pool(cases,5,async q=>{
    const id = [q.slug,tag(q),q.length].join("-");
    const input = prepare(await loadShow(root,q.slug),{...q,show:q.slug});
    const run = fresh(input), events: Diagnostic[] = [];
    const drafts:unknown[]=[];
    const start = performance.now();
    const deadline = AbortSignal.timeout(baseline ? 265000 : 180000);
    let recap, failure;
    try {
      const ask = (purpose:Log["purpose"])=>async(stage:Log["stage"],system:string,payload:object)=>{
        const result = await client(key,async call=>{
          run.calls.push({...call,purpose});
          console.log(id,purpose,call.stage,call.ms,call.usd,JSON.stringify(call.usage));
        },defaultChecker,deadline,baseline ? undefined : q.length)(stage,system,payload);
        if (stage==="generate") drafts.push(result);
        return result;
      };
      const log = (e:Diagnostic)=>events.push(e);
      if (baseline) await evaluate(input,run,defaultChecker,ask,async()=>{},log,true);
      else await publishStory(input,run,defaultChecker,ask,log);
      recap = recapDocument(q,input,run).recap;
    } catch(e) {
      failure = safeReason(e);
      process.exitCode = 1;
    }
    const stats = {id,version:baseline ? "dd48e8e" : cacheKey(q),ms:Math.round(performance.now()-start),
      usd:run.calls.reduce((n,c)=>n+c.usd,0),sonnet:run.calls.filter(c=>c.model===sonnet).length,success:!!recap,failure};
    await save(join(dir,"bench-"+label+"-"+id+".json"),{...stats,calls:run.calls,events,recap,
      review:run.results[defaultChecker],drafts});
    console.log(JSON.stringify(stats));
  });
}
main().catch(()=>{ console.error("Benchmark failed. Check input data and local configuration."); process.exitCode=1; });
