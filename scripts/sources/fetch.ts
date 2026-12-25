import { createHash, randomUUID } from "node:crypto";
import { gzipSync, gunzipSync } from "node:zlib";
import { setTimeout as sleep } from "node:timers/promises";
import type { License } from "./parse";
import { database } from "../../src/lib/database";

export type Store={
  read:(key:string)=>Promise<unknown>;
  save:(key:string,data:unknown,host:string,license?:License)=>Promise<void>;
  acquire:(host:string)=>Promise<(pause:number)=>Promise<void>>;
};
const postgres:Store={
  async read(key){
    const {rows}=await database().query("select body from lasttime.source_responses where key=$1 and fetched_at>now()-interval '7 days'",[key]);
    return rows.length ? JSON.parse(gunzipSync(rows[0].body).toString()) : undefined;
  },
  async save(key,data,host,license){
    const rights=license??(host==="www.wikidata.org"?
      {text:"CC0 1.0",url:"https://creativecommons.org/publicdomain/zero/1.0/"}:
      host.endsWith(".fandom.com")?undefined:{text:"CC BY-SA 4.0",url:"https://creativecommons.org/licenses/by-sa/4.0/"});
    await database().query(`insert into lasttime.source_responses(key,body,host,license_name,license_url) values($1,$2,$3,$4,$5)
      on conflict(key) do update set body=excluded.body,fetched_at=now(),license_name=$4,license_url=$5`,
      [key,gzipSync(JSON.stringify(data)),host,rights?.text,rights?.url]);
  },
  async acquire(host){
    const id=randomUUID(),db=database();
    // A lease spans body consumption but never holds a connection during HTTP.
    while(!(await db.query(`insert into lasttime.source_hosts(host,owner,ready) values($1,$2,now()+interval '50 seconds')
      on conflict(host) do update set owner=$2,ready=excluded.ready where source_hosts.ready<=now()`,[host,id])).rowCount)
      await sleep(300);
    return async pause=>{await db.query("update lasttime.source_hosts set ready=greatest(ready-interval '49 seconds',now()+$3*interval '1 millisecond') where host=$1 and owner=$2",[host,id,pause]);};
  },
};
export const wikipedia="https://en.wikipedia.org";
export const wikidata="https://www.wikidata.org";
export const tvmaze="https://api.tvmaze.com";

export function polite(store:Store=postgres,request=fetch,wait:(ms:number)=>Promise<unknown>=sleep,clock=Date.now){
  const tails=new Map<string,Promise<unknown>>(),ready=new Map<string,number>();
  return async function get<T>(address:string,revision?:number,license?:License):Promise<T>{
    const url=new URL(address),host=url.hostname;
    const wiki=[wikipedia,wikidata].includes(url.origin) && url.pathname==="/w/api.php" ||
      /^https:\/\/[a-z0-9-]+\.fandom\.com$/.test(url.origin) && url.pathname==="/api.php";
    if(url.username || url.password || (wiki ? !["parse","query"].includes(url.searchParams.get("action")??"") :
      url.origin!==tvmaze || !/^\/(shows\/\d+(\/episodes)?|search\/shows)$/.test(url.pathname))) throw Error("Unexpected source endpoint");
    if(wiki){url.searchParams.set("maxlag","5");url.searchParams.set("format","json");}
    url.searchParams.sort();
    const key=createHash("sha256").update(url.href+"#"+(revision??"")).digest("hex");

    const contact=process.env.LASTTIME_CONTACT?.trim();

    const read=async()=>{
      const value=await store.read(key);
      if(value && typeof value==="object" && "lasttimeMissingStatus" in value)
        throw Error(host+" HTTP "+value.lasttimeMissingStatus);
      return value;
    };
    const run=(tails.get(host)??Promise.resolve()).catch(()=>{}).then(async()=>{
      for(let attempt=0;attempt<=3;attempt++){
        const prior=await read();
        if(prior!==undefined)return prior as T;
        if(!contact || /[\r\n]/.test(contact))throw Error("Set LASTTIME_CONTACT");
        const gap=(ready.get(host)??0)-clock();
        if(gap>0) await wait(gap);
        const release=await store.acquire(host);
        let pause=0;
        const start=clock();
        try{
          const cached=await read();
          if(cached!==undefined)return cached as T;
          const response=await request(url.href,{cache:"no-store",redirect:"manual",signal:AbortSignal.timeout(30000),
            headers:{"User-Agent":"LastTime/1.0 (https://lasttime-phi.vercel.app; "+contact+")"}});
          const body=await response.json().catch(()=>null);
          if(response.status===429||response.status===503||["maxlag","cirrussearch-too-busy-error"].includes(body?.error?.code)){
            const retry=response.headers.get("retry-after");
            pause=Math.max(2000*2**attempt,retry ? (/^\d+$/.test(retry)?Number(retry)*1000:Date.parse(retry)-clock())||0 : 0);
            if(attempt===3)throw Error(host+" upstream busy");
          } else {
            if([301,302,404,410].includes(response.status))await store.save(key,{lasttimeMissingStatus:response.status},host);
            if(!response.ok||!body)throw Error(host+" HTTP "+response.status);
            if(body.error && !["missingtitle","pagecannotexist","invalidtitle"].includes(body.error.code))throw Error(host+" API "+body.error.code);
            await store.save(key,body,host,license??body.query?.rightsinfo);
            return body as T;
          }
        }finally{
          ready.set(host,Math.max(start+1000,clock()+pause));
          await release(pause);
        }
      }
      throw Error("Source unavailable");
    });
    tails.set(host,run);
    try{return await run;}finally{if(tails.get(host)===run)tails.delete(host);}
  };
}
let client=polite();
export const get=<T>(address:string,revision?:number,license?:License)=>client<T>(address,revision,license);
// Scripts can swap the shared database cache for a local one.
export function setStore(store:Store){client=polite(store);}
export const api=<T>(site:string,params:Record<string,string>,revision?:number,license?:License)=>get<T>(
  site+(site.endsWith(".fandom.com")?"/api.php?":"/w/api.php?")+new URLSearchParams(params),revision,license);
