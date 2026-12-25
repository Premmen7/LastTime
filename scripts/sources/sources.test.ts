import assert from "node:assert/strict";
import {test} from "node:test";
import {polite,tvmaze,wikipedia} from "./fetch";
import {allowed,extractPlot,matchEpisode,matchPosition,table,type Source} from "./parse";
import {hasAired,measured,shareArticles,siteMatches} from "./discover";
import {filmTitle,releaseYear,slots} from "./films";
import {searchShows} from "../../src/lib/search";
import {countsFor,evidence} from "./storage";
import {prepare,sufficient} from "../recap/sources";
import {createNotes} from "../recap/notes";
import {generateRecap} from "../../src/lib/recap-service";
import {Ledger,BudgetStop} from "../recap/budget";

process.env.LASTTIME_CONTACT="https://example.org/contact";
function http(responses:Response[]){
  let now=0;
  const calls:{time:number;url:URL;agent:string|null}[]=[];
  const cache=new Map<string,unknown>();
  const get=polite({
    async read(k){return cache.get(k);},
    async save(k,v){cache.set(k,v);},
    async acquire(){return async()=>{};},
  },async (url,init)=>{
    calls.push({time:now,url:new URL(String(url)),agent:new Headers(init?.headers).get("user-agent")});
    return responses.shift()!;
  },async ms=>{now+=ms;},()=>now);
  return {get,calls};
}
const wiki=wikipedia+"/w/api.php?action=query&titles=A";
test("one request per second per host, canonical cache and revision changes",async()=>{
  const {get,calls}=http([1,2,3].map(n=>Response.json({n})));
  await Promise.all([get(wiki),get(wiki),get(wiki+"B")]);
  await get(wiki,4);
  assert.deepEqual(calls.map(c=>c.time),[0,1000,2000]);
  assert.equal(calls[0].url.searchParams.get("maxlag"),"5");
  assert.equal(calls[0].agent,"LastTime/1.0 (https://lasttime-phi.vercel.app; https://example.org/contact)");
  await assert.rejects(get(wikipedia+"/wiki/Example"));
  await assert.rejects(get("https://example.org/api.php?action=query"));
  await assert.rejects(get(wikipedia+"/w/api.php?action=edit"));
});
test("every Wikipedia query, parse and retry sends the configured issue tracker",async()=>{
  const previous=process.env.LASTTIME_CONTACT;
  const contact="https://github.com/Premmen7/LastTime/issues";
  process.env.LASTTIME_CONTACT=contact;
  try{
    const {get,calls}=http([new Response("",{status:429}),Response.json({}),Response.json({})]);
    await get(wiki);
    await get(wikipedia+"/w/api.php?action=parse&page=Example");
    assert.equal(calls.length,3);
    for(const c of calls)assert.equal(c.agent,"LastTime/1.0 (https://lasttime-phi.vercel.app; "+contact+")");
  }finally{process.env.LASTTIME_CONTACT=previous;}
});
test("maxlag, 503 and Retry-After trigger backoff with a three-retry ceiling",async()=>{
  const busy=()=>Response.json({error:{code:"maxlag"}});
  const {get,calls}=http([busy(),new Response("",{status:503,headers:{"retry-after":"9"}}),busy(),busy()]);
  await assert.rejects(get(wiki),/busy/);
  assert.deepEqual(calls.map(c=>c.time),[0,2000,11000,19000]);
});
test("TVmaze 429 waits for the requested delay without MediaWiki parameters",async()=>{
  const {get,calls}=http([new Response("",{status:429,headers:{"retry-after":"7"}}),Response.json([])]);
  await get(tvmaze+"/search/shows?q=pilot");
  assert.equal(calls[1].time,7000);
  assert.equal(calls[0].url.searchParams.has("maxlag"),false);
});
const license={text:"CC BY-SA 4.0",url:"https://creativecommons.org/licenses/by-sa/4.0/"};
test("rightsinfo requires affirmative permission in both name and URL",()=>{
  assert.ok(allowed(license));
  assert.ok(allowed({text:"CC-BY-SA",url:"https://www.fandom.com/licensing"}));
  assert.ok(allowed({text:"CC BY 3.0",url:"https://creativecommons.org/licenses/by/3.0/"}));
  for(const text of ["CC BY-NC-SA","CC BY ND","NonCommercial","All rights reserved","","CC BY-SA no derivatives"])
    assert.equal(allowed({...license,text}),false);
  for(const url of ["","https://creativecommons.org/licenses/by-nd/4.0/","https://example.org/licensing"])
    assert.equal(allowed({...license,url}),false);
  assert.equal(allowed(undefined),false);
  assert.equal(siteMatches("Breaking Bad","Breaking Bad Wiki"),true);
  assert.equal(siteMatches("Watchmen","Watchmen Comics Unrelated Wiki"),false);
});
test("tables require season, number and title and attach only the immediate description",()=>{
  const {rows}=table('<h3>Season 2</h3><table><tr class="vevent"><th>11</th><td>1</td><td class="summary">"<a title="Pilot (TV)">Pilot</a>"</td></tr><tr><td class="description">Safe.<sup>7</sup></td></tr><tr><td class="description">Later.</td></tr></table>');
  const ep={season:2,episode:1,title:"Pilot"};
  assert.equal(matchEpisode(rows,ep,11)?.text,"Safe.");
  assert.equal(matchEpisode(rows,ep,11)?.link,"Pilot (TV)");
  for(const bad of [{season:1},{title:"Finale"},{episode:2}])assert.equal(matchEpisode(rows,{...ep,...bad},11),undefined);
  assert.equal(matchEpisode([...rows,...rows],ep,11),undefined);
});
test("keep only the longest plot section, or non-Fandom introductory prose",()=>{
  const html='<p>Lead.</p><h2>Summary</h2><p>Brief.</p><div><h2>Plot</h2></div><p>A visitor arrives.<sup>1</sup></p><blockquote><p>Quote</p></blockquote><h2>Production</h2><p>Later.</p>';
  assert.equal(extractPlot(html,true),"A visitor arrives.");
  assert.equal(extractPlot("<p>Plot.</p><h2>Release</h2><p>Promo</p>",false),"Plot.");
  assert.equal(extractPlot("<p>Promo</p>",true),"");
  // A scene heading that merely contains "cast" is still plot.
  assert.equal(extractPlot("<h2>Plot</h2><h3>At Castle Black</h3><p>Jon returns.</p><h3>Cast</h3><p>Actor</p>",false),"Jon returns.");
});
const ep={season:1,episode:1,title:"Pilot"};
const source=(provider:Source["provider"],text:string):Source=>({...ep,license,provider,text,url:"https://example.org",page:"Pilot",revision:1});
const stop={...ep,show:"Demo",length:"standard" as const};
const long=Array.from({length:30},(_,i)=>"Sam walks home from work on day "+i+".").join(" ");
test("long combined plots exclude later names, articles, headings and future hints before any model call",async()=>{
  const next={...ep,episode:2,title:"Forbidden"};
  const data=evidence("Demo",[ep,next],[
    source("wikipedia_article",long+" Sam will later marry."),
    source("wikipedia_table","Ignored table."),
    source("fandom","Sam meets Zorvia. Sam drives home.\nTrivia\nUnrelated leak."),
    {...source("wikipedia_article","Zorvia arrives at the Observatory."),...next,page:"Forbidden"},
  ]);
  const input=prepare(data,stop);
  assert.ok(sufficient(input));
  assert.deepEqual(input.sources[0].credits.map(c=>c.provider),["wikipedia","fandom"]);
  assert.doesNotMatch(JSON.stringify(input),/Zorvia|Observatory|Forbidden|will later|Ignored|leak/);
  const notes=await createNotes(input,0,async(_,body)=>{
    assert.doesNotMatch(JSON.stringify(body),/Zorvia|Observatory|Forbidden|will later|Ignored|leak/);
    if(_==="notecheck")return {checks:[0,1,2,3].map(index=>({index,supported:true,ids:["1"]}))};
    assert.match(JSON.stringify(body),/fandom: Sam drives home/);
    return {notes:["Sam waits.","Sam walks.","Sam drives.","Sam leaves.","Zorvia waits."].map(text=>({text,ids:[1]})),cast:[]};
  });
  assert.equal(notes.notes.length,4);
});
test("a single weak earlier episode blocks even a long stop before billing",async()=>{
  const data=evidence("Demo",[ep,{...ep,episode:2}],[source("wikipedia_table","A short plot."),
    {...source("fandom",long),license:{...license,text:"CC BY-NC"}},
    {...source("wikipedia_article",long),episode:2}]);
  assert.equal(countsFor(data)[0],3);
  const input=prepare(data,{...stop,episode:2});
  assert.equal(sufficient(input),false);
  await assert.rejects(generateRecap({...stop,episode:2,slug:"demo"},input,{signal:AbortSignal.timeout(1000),
    reserve:()=>assert.fail("No billable request")}),/full recap/);
});
test("a five-dollar test ledger reserves outstanding calls and cannot exceed the cap",()=>{
  const ledger=new Ledger(undefined,5),row=ledger.start("case","test");
  const settle=ledger.reserve(row,4_000_000_000);
  assert.throws(()=>ledger.reserve(row,1_000_000_001),BudgetStop);
  settle(4);
  ledger.reserve(row,1_000_000_000)(1);
  assert.throws(()=>ledger.reserve(row,1),BudgetStop);
  assert.throws(()=>new Ledger(undefined,6),BudgetStop);
});

test("chapter prefixes and original-language aliases still require matching episode numbers",()=>{
  const {rows}=table('<h2>Season 1</h2><table><tr class="vevent"><th>1</th><td class="summary">"Secrets"<br>"<i lang="de">Geheimnisse</i>"</td></tr></table>');
  for(const title of ["Geheimnisse","Chapter 01: Secrets","Part One: Secrets"]){
    assert.equal(matchEpisode(rows,{...ep,title},1)?.title,"Secrets");
    assert.equal(matchEpisode(rows,{...ep,title,episode:2},2),undefined);
  }
});

test("a differently spelled title is accepted by position only when the season otherwise lines up",()=>{
  const listed=(titles:string[])=>table("<h3>Season 1</h3><table>"+titles.map((t,i)=>
    '<tr class="vevent"><th>'+(i+1)+"</th><td>"+(i+1)+'</td><td class="summary">"'+t+'"</td></tr>').join("")+"</table>").rows;
  const episodes=["Celebration","Sh*t Show at the F**k Factory","Lifeboats","Sad Sack"].map((title,i)=>({season:1,episode:i+1,title}));
  const rows=listed(["Celebration","Shit Show at the Fuck Factory","Lifeboats","Sad Sack"]);
  assert.equal(matchEpisode(rows,episodes[1],2),undefined);
  assert.equal(matchPosition(rows,episodes,episodes[1])?.title,"Shit Show at the Fuck Factory");
  // Two swapped episodes would attach a later plot to an earlier stop.
  const swapped=listed(["Celebration","Lifeboats","Sh*t Show at the F**k Factory","Sad Sack"]);
  assert.equal(matchPosition(swapped,episodes,episodes[1]),undefined);
  // A later title in this position is never accepted, even if its own row is missing.
  assert.equal(matchPosition(listed(["Celebration","Lifeboats","Other","Sad Sack"]),episodes,episodes[1]),undefined);
  assert.equal(matchPosition(rows.slice(0,3),episodes,episodes[1]),undefined);
  assert.equal(matchPosition(listed(["A","B","Lifeboats","Sad Sack"]),episodes,episodes[1]),undefined);
});
test("one article for a story of several parts allows a stop only at the last part",()=>{
  const ep=(season:number,episode:number,title:string)=>({season,episode,title});
  const article=(e:ReturnType<typeof ep>,page:string,provider="wikipedia_article")=>
    ({...e,provider,page,url:"https://en.wikipedia.org/wiki/"+page,revision:1,license:{text:"",url:""},text:"Plot"}) as Parameters<typeof shareArticles>[1][number];
  const flags=(episodes:ReturnType<typeof ep>[],sources:Parameters<typeof shareArticles>[1])=>shareArticles(episodes,sources).episodes.map(e=>!!e.shared);
  // Both parts link to one page.
  const two=[ep(4,1,"Coral Palms, Part 1"),ep(4,2,"Coral Palms, Part 2"),ep(4,3,"Next")];
  assert.deepEqual(flags(two,[article(two[0],"Coral"),article(two[1],"Coral"),article(two[2],"Next")]),[true,false,false]);
  // Only the first part found the page, so the second gets it too.
  const pilot=[ep(1,1,"Pilot"),ep(1,2,"Pilot"),ep(1,3,"Tabula Rasa")],shared=shareArticles(pilot,[article(pilot[0],"Pilot")]);
  assert.deepEqual(shared.episodes.map(e=>!!e.shared),[true,false,false]);
  assert.deepEqual(shared.sources.map(s=>s.episode),[1,2]);
  // Separate pages, numbered titles, season breaks and shared tables stay as they are.
  assert.deepEqual(flags(two,[article(two[0],"One"),article(two[1],"Two")]),[false,false,false]);
  const plain=[ep(1,1,"Episode 1"),ep(1,2,"Episode 2")];
  assert.deepEqual(flags(plain,[article(plain[0],"One")]),[false,false]);
  const seasons=[ep(1,9,"Home (1)"),ep(2,1,"Home (2)")];
  assert.deepEqual(flags(seasons,[article(seasons[0],"Home")]),[false,false]);
  assert.deepEqual(flags(two,two.map(e=>article(e,"List","wikipedia_table"))),[false,false,false]);
});

test("announced episodes are left out until they air",()=>{
  const now=Date.parse("2026-12-24T00:00:00Z");
  assert.equal(hasAired({airstamp:"2026-12-23T00:00:00+00:00"},"Running",now),true);
  assert.equal(hasAired({airstamp:"2027-01-05T00:00:00+00:00"},"Running",now),false);
  assert.equal(hasAired({airstamp:null},"Running",now),false);
  assert.equal(hasAired({airstamp:null},"Ended",now),true);
});
test("a film series treats each film or phase as a season and filters names from later films",()=>{
  assert.equal(filmTitle("Dune (2021 film)"),"Dune");
  assert.equal(filmTitle("Dune: Part Two"),"Dune: Part Two");
  assert.equal(releaseYear(["2021_films","2021_science_fiction_films","English-language_films"]),2021);
  assert.equal(releaseYear(["Upcoming_films"]),undefined);
  assert.deepEqual(slots({slug:"a-films",name:"A",films:["One","Two"]}).map(s=>[s.season,s.episode]),[[1,1],[2,1]]);
  assert.deepEqual(slots({slug:"a-films",name:"A",groups:[{name:"Phase One",films:["One","Two"]},{name:"Phase Two",films:["Three"]}]})
    .map(s=>[s.season,s.episode,s.group]),[[1,1,"Phase One"],[1,2,"Phase One"],[2,1,"Phase Two"]]);
  const films=[{season:1,episode:1,title:"One",year:2021},{season:2,episode:1,title:"Two",year:2024}];
  const text=(i:number,extra:string)=>({...source("wikipedia_article",long+extra),...films[i]});
  const found=measured({kind:"film",slug:"demo-films",id:null,name:"Demo",year:2021,issues:[],episodes:films,
    sources:[text(0," Zorvia waits. The threat returns in the sequel."),text(1," Zorvia arrives. Quillon falls.")],
    wiki:{title:"One",method:"film list"},fan:{domain:null,method:"none",license:null}});
  assert.equal(found.coverage,1);
  const input=prepare(evidence("Demo",found.episodes,found.sources),{show:"Demo",season:1,episode:1,length:"standard"});
  assert.equal(input.films,true);
  assert.ok(sufficient(input));
  assert.match(JSON.stringify(input),/Zorvia waits/);
  assert.doesNotMatch(JSON.stringify(input),/Quillon|sequel/);
  assert.ok(input.laterNames("Quillon").length);
  assert.equal(prepare(evidence("Demo",[ep],[source("wikipedia_article",long)]),stop).films,false);
});
test("a search for one film finds its series",()=>{
  const items=[{name:"Marvel",films:["Iron Man","Avengers: Endgame"]},{name:"Severance"}];
  assert.deepEqual(searchShows(items,"endgame").matches.map(i=>i.name),["Marvel"]);
  assert.deepEqual(searchShows(items,"severence").matches.map(i=>i.name),["Severance"]);
});
