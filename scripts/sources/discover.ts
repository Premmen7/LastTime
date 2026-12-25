import { database, transaction } from "../../src/lib/database";
import {countsFor,evidence} from "./storage";
import { shows } from "../../src/lib/shows";
import { api, get, wikipedia, wikidata, tvmaze } from "./fetch";
import { allowed, episodeKey, extractPlot, key, matchEpisode, matchPosition, pageUrl, table, wordCount,
  MIN_PLOT_WORDS, type License, type Episode, type Source } from "./parse";

type TVShow={id:number;name:string;status?:string;premiered:string|null;image?:{medium:string};externals?:{imdb?:string};
  _embedded:{episodes:{season:number;number:number;name:string;airstamp?:string|null}[]}};
type Page={title:string;revid:number;text:{"*":string}};
type Progress=(message:string)=>Promise<void>;
export type Found={kind:"show"|"film";slug:string;id:number|null;name:string;year:number;image?:string;
  wiki:{title:string|null;method:string};fan:{domain:string|null;method:string;license:License|null};
  episodes:(Episode&{words:number;shared?:boolean})[];coverage:number;issues:string[];sources:Source[]};
async function parse(site:string,page:string,license?:License){
  if(site!==wikipedia&&!allowed(license))throw Error("Licence required for community text");
  const result=await api<{parse?:Page}>(site,{action:"parse",page,prop:"text|revid",redirects:"1"},undefined,license);
  return result.parse;
}
async function identity(imdb?:string){
  if(!imdb || !/^tt\d+$/.test(imdb))return;
  const hit=await api<{query:{search:{title:string}[]}}>(wikidata,
    {action:"query",list:"search",srsearch:"haswbstatement:P345="+imdb,srnamespace:"0"});
  if(hit.query.search.length!==1)return;
  const titles=hit.query.search[0].title;
  const data=await api<{query:{pages:{revisions:{slots:{main:{content:string}}}[]}[]}}>(wikidata,
    {action:"query",prop:"revisions",rvprop:"content|ids",rvslots:"main",titles,formatversion:"2"});
  const item=JSON.parse(data.query.pages[0].revisions[0].slots.main.content);
  const claim=(id:string)=>item.claims?.[id]?.find((v:{rank:string})=>v.rank!=="deprecated")?.mainsnak.datavalue?.value;
  if(claim("P345")===imdb)return {wiki:item.sitelinks?.enwiki?.title as string|undefined,fandom:claim("P4073") as string|undefined};
}
export function siteMatches(name:string,site:string){
  const norm=(s:string)=>key(s.replace(/\b(wiki|fandom|tv series|the)\b/gi,""));
  return [name,name.split(":")[0]].some(n=>!!norm(n)&&norm(site)===norm(n));
}
type Context={name:string;slug:string;year:number;episodes:Episode[];issues:string[];sources:Source[];
  progress:Progress; manual?:typeof shows[number]; item?:Awaited<ReturnType<typeof identity>>};
async function findWikipedia(c:Context){
  if(c.manual)return {page:await parse(wikipedia,c.manual.wiki),method:"manual"};
  if(c.item?.wiki){
    const show=await parse(wikipedia,c.item.wiki);
    if(show){
      const main=table(show.text["*"]);
      const list=main.links.find(t=>/^List of .* episodes$/i.test(t)&&
        [c.name,show.title].some(n=>key(t)===key("List of "+n.replace(/ \(.*\)$/,"")+" episodes")));
      if(list){
        const page=await parse(wikipedia,list);
        if(page)return {page,method:"P345 / enwiki / list"};
      }
      if(main.rows.length||main.links.some(t=>/ season \d+$/i.test(t)))return {page:show,method:"P345 / enwiki"};
    }
  }
  if(c.year){
    const {query}=await api<{query:{search:{title:string}[]}}>(wikipedia,{action:"query",list:"search",srsearch:"List of "+c.name+" episodes",srlimit:"5"});
    for(const {title} of query.search){
      if(![key(c.name),key("List of "+c.name+" episodes")].includes(key(title.replace(/ \([^)]*\)/g,""))))continue;
      const page=await parse(wikipedia,title);
      if(!page)continue;
      const t=table(page.text["*"]);
      if(t.lead.includes(String(c.year))&&t.rows.length===c.episodes.length&&
        c.episodes.every((e,i)=>matchEpisode(t.rows,e,i+1)))return {page,method:"search / year / count / titles"};
    }
  }
  return {page:undefined,method:"not found"};
}
async function wikiPlots(c:Context){
  const {page,method}=await findWikipedia(c);
  if(!page)return {title:null,method:"not found"};
  const {query}=await api<{query:{rightsinfo:License}}>(wikipedia,{action:"query",meta:"siteinfo",siprop:"rightsinfo"});
  const license=query.rightsinfo;
  if(!allowed(license))throw Error("Unconfirmed Wikipedia licence");
  const index=table(page.text["*"]);
  const seasons=new Map<number,{page:Page;rows:typeof index.rows}>();
  for(const link of index.links){
    const m=link.match(/^(.+?) season (\d+)$/i);
    if(!m||![c.name,c.name.split(":")[0],page.title.replace(/^List of | episodes$| \(.*\)$/g,"")].some(s=>key(s)===key(m[1])))continue;
    const season=Number(m[2]);
    if(!c.episodes.some(e=>e.season===season))continue;
    const part=await parse(wikipedia,link);
    if(part)seasons.set(season,{page:part,rows:table(part.text["*"],season).rows});
  }
  for(const [i,ep] of c.episodes.entries()){
    const part=seasons.get(ep.season);
    const seasonRow=part&&(matchEpisode(part.rows,ep,i+1)??matchPosition(part.rows,c.episodes,ep));
    const main=matchEpisode(index.rows,ep,i+1)??matchPosition(index.rows,c.episodes,ep);
    const row=seasonRow?.text?seasonRow:main??seasonRow;
    if(!row){c.issues.push("Wikipedia number/title mismatch or missing: "+ep.season+"x"+ep.episode+" "+ep.title);continue;}
    const from=part&&row===seasonRow?part.page:page;
    if(row.text)c.sources.push({...ep,text:row.text,provider:"wikipedia_table",page:from.title,
      url:pageUrl(wikipedia,from.title)+(row.anchor?"#"+row.anchor:""),revision:from.revid,license});
    const link=seasonRow?.link??main?.link;
    if(!link)continue;
    if(i%5===0)await c.progress("Reading Wikipedia · "+(i+1)+"/"+c.episodes.length);
    const p=await parse(wikipedia,link);
    if(!p||p.title===page.title||p.title===from.title||/ season \d+$/i.test(p.title))continue;
    const text=extractPlot(p.text["*"],false);
    if(text)c.sources.push({...ep,text,provider:"wikipedia_article",page:p.title,url:pageUrl(wikipedia,p.title),revision:p.revid,license});
  }
  return {title:page.title,method};
}
async function fandomPlots(c:Context){
  const tried=new Set<string>();
  for(const [domain,method] of [[c.manual?.fandom,"manual"],[c.item?.fandom,"P4073"],[c.slug.replace(/-\d+$/,""),"slug"],[key(c.name),"compact slug"]] as const){
    if(!domain||tried.has(domain)||!/^[a-z0-9-]+$/.test(domain))continue;
    tried.add(domain);
    const site="https://"+domain+".fandom.com";
    const info=await api<{query:{rightsinfo?:License;general:{sitename:string}}}>(site,
      {action:"query",meta:"siteinfo",siprop:"general|rightsinfo"}).catch(()=>null);
    const license=info?.query.rightsinfo;
    if(!info||!allowed(license)||!siteMatches(c.name,info.query.general.sitename)){
      c.issues.push(domain+": "+(!info?"site unavailable":!allowed(license)?"unverified licence":"site name mismatch"));continue;
    }
    const unique=new Set<string>();
    for(const [i,ep] of c.episodes.entries()){
      if(i%5===0)await c.progress("Reading Fandom · "+(i+1)+"/"+c.episodes.length);
      const title=ep.title;
      if(!title||c.episodes.filter(e=>episodeKey(e.title)===episodeKey(title)).length!==1){
        c.issues.push("Ambiguous Fandom title: "+title);continue;
      }
      const bare=title.replace(/^(?:Chapter|Part) (?:[a-z]+|\d+):\s*/i,"");
      for(const candidate of new Set([title,title+" (episode)",bare,bare+" (episode)"])){
        const p=await parse(site,candidate,license);
        if(!p)continue;
        if(unique.has(p.title)||episodeKey(p.title)!==episodeKey(title)){c.issues.push("Fandom redirect mismatch: "+title);continue;}
        const text=extractPlot(p.text["*"],true);
        if(!text)continue;
        unique.add(p.title);
        c.sources.push({...ep,text,provider:"fandom",page:p.title,url:pageUrl(site,p.title),revision:p.revid,license});
        break;
      }
    }
    if(!unique.size){c.issues.push(domain+": no episode matches");continue;}
    return {domain,method,license};
  }
  return {domain:null,method:"not found",license:null};
}
// Announced episodes have no plot yet. Counting them would hide a finished season.
export function hasAired(e:{airstamp?:string|null},status?:string,now=Date.now()){
  return e.airstamp?Date.parse(e.airstamp)<=now:status==="Ended";
}
export async function discover(id:number,progress:Progress=async()=>{},reparse=false){
  if(!Number.isSafeInteger(id)||id<=0)throw Error("Invalid TVmaze id");
  const existing=await database().query("select slug from lasttime.show_sources where tvmaze_id=$1 and ready and checked_at>now()-interval '7 days'",[id]);
  if(!reparse&&existing.rows.length)return String(existing.rows[0].slug);
  return saveSources(await collect(id,progress));
}
// Read and measure a show without saving it.
export async function collect(id:number,progress:Progress=async()=>{}):Promise<Found>{
  await progress("Finding episode lists");
  const show=await get<TVShow>(tvmaze+"/shows/"+id+"?embed=episodes");
  if(show.id!==id)throw Error("TVmaze id mismatch");
  const manual=shows.find(s=>s.id===id),name=show.name;
  const base=name.toLowerCase().normalize("NFKD").replace(/\p{M}/gu,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,80)||"series";
  const slug=manual?.slug??base+"-"+id;
  const episodes=show._embedded.episodes.filter(e=>e.number>0&&e.season>0&&hasAired(e,show.status)).map(e=>({season:e.season,episode:e.number,title:e.name}))
    .sort((a,b)=>a.season-b.season||a.episode-b.episode);
  if(!episodes.length||new Set(episodes.map(e=>e.season+"/"+e.episode)).size!==episodes.length)throw Error("Missing or ambiguous TVmaze numbers");
  const issues:string[]=[],sources:Source[]=[];
  const item=await identity(show.externals?.imdb).catch(()=>{issues.push("Wikidata unavailable");return undefined;});
  const year=Number(show.premiered?.slice(0,4))||0;
  const ctx={name,slug,year,episodes,manual,progress,sources,issues,item};
  await progress("Checking licences and reading plots");
  // Finish both host queues before yielding a resumable Vercel job.
  const [wikiResult,fanResult]=await Promise.allSettled([wikiPlots(ctx),fandomPlots(ctx)]);
  if(wikiResult.status==="rejected")throw wikiResult.reason;
  if(fanResult.status==="rejected")throw fanResult.reason;
  const wiki=wikiResult.value,fan=fanResult.value;
  const image=show.image?.medium?.match(/medium_portrait\/(\d+\/\d+)\.jpg/)?.[1]??manual?.image;
  return measured({kind:"show",slug,id,name,year,image,wiki,fan,episodes,issues,sources});
}
// One article sometimes tells a story of several parts. Every part keeps it, so
// later recaps have the whole story, but only the last part can be a stop.
const story=(title:string)=>key(title.replace(/[\s,:–-]*\(?\b(?:(?:parts?|pt\.?)\s*)?(?:one|two|three|four|[1-4]|i{1,3}|iv)\)?\s*$/i,""));
export function shareArticles<T extends Episode>(episodes:T[],sources:Source[]){
  const articles=(e:Episode)=>sources.filter(s=>s.season===e.season&&s.episode===e.episode&&s.provider!=="wikipedia_table");
  const added:Source[]=[];
  for(const [i,e] of episodes.entries()){
    const next=episodes[i+1],name=story(e.title);
    if(!next||next.season!==e.season||!name||/^(episode|chapter|part|day)\d*$/.test(name)||name!==story(next.title)||articles(next).length)continue;
    // The next part has no article of its own, so this one may cover both.
    added.push(...articles(e).map(s=>({...s,season:next.season,episode:next.episode,title:next.title})));
  }
  const all=[...sources,...added];
  const pages=episodes.map(e=>new Set(all.filter(s=>s.season===e.season&&s.episode===e.episode&&s.provider!=="wikipedia_table").map(s=>s.url)));
  return {sources:all,episodes:episodes.map((e,i)=>({...e,
    ...(pages.slice(i+1).some(p=>[...pages[i]].some(url=>p.has(url)))?{shared:true}:{})}))};
}
export function measured(found:Omit<Found,"coverage"|"episodes">&{episodes:Episode[]}):Found{
  const {episodes,sources}=shareArticles(found.episodes,found.sources);
  const counts=countsFor(evidence(found.name,episodes,sources));
  return {...found,sources,episodes:episodes.map((e,i)=>({...e,words:counts[i]})),
    coverage:counts.filter(n=>n>=MIN_PLOT_WORDS).length/counts.length};
}
export async function saveSources({kind,slug,id,name,year,image,wiki,fan,episodes,coverage,issues,sources}:Found){
  await transaction(async db=>{
    await db.query(`insert into lasttime.show_sources(slug,tvmaze_id,name,year,image,wikipedia_title,fandom_domain,fandom_license,
      fandom_license_url,wiki_method,fandom_method,episodes,coverage,issues,kind,ready)
      values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,true)
      on conflict(slug) do update set name=$3,year=$4,image=$5,wikipedia_title=$6,fandom_domain=$7,fandom_license=$8,
      fandom_license_url=$9,wiki_method=$10,fandom_method=$11,episodes=$12,coverage=$13,issues=$14,kind=$15,ready=true,checked_at=now()`,
      [slug,id,name,year,image,wiki.title,fan.domain,fan.license?.text,fan.license?.url,wiki.method,fan.method,
       JSON.stringify(episodes),coverage,JSON.stringify(issues),kind]);
    await db.query("delete from lasttime.episode_sources where slug=$1",[slug]);
    await db.query(`insert into lasttime.episode_sources(slug,season,episode,provider,title,url,revision,license_name,license_url,plot,words)
      select $1,season,episode,provider,page,url,revision,license->>'text',license->>'url',text,words
      from jsonb_to_recordset($2) as x(season int,episode int,provider text,page text,url text,revision bigint,license jsonb,text text,words int)`,
      [slug,JSON.stringify(sources.map(s=>({...s,words:wordCount(s.text)})))]);
  });
  return slug;
}
