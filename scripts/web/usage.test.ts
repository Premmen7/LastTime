import { searchShows } from "../../src/lib/search";
import assert from "node:assert/strict";
import { test } from "node:test";
import {cacheKey} from "../../src/lib/recap-key";
import {ceiling} from "../../src/lib/usage";
import { shows } from "../../src/lib/catalog";
import { choices, reach, unlockedTitles } from "../../src/lib/episode-options";
import { boundedText, sameOrigin, visitorIp } from "../../src/lib/request";
import { loadShow, prepare, showFile } from "../recap/sources";

test("initial and incremental title payloads stop at the selected episode and stay in season", () => {
  const episodes = [
    {season:1,episode:1,title:"Start"},
    {season:1,episode:2,title:"Middle"},
    {season:1,episode:3,title:"Future"},
    {season:2,episode:1,title:"Next season"},
  ];
  assert.deepEqual(unlockedTitles(episodes,1,1),[{episode:1,title:"Start"}]);
  assert.deepEqual(unlockedTitles(episodes,1,2,1),[{episode:2,title:"Middle"}]);
  assert.deepEqual(unlockedTitles(episodes,1,1,2),[]);
  assert.deepEqual(unlockedTitles(episodes,2,1),[{episode:1,title:"Next season"}]);
});

test("local requests use the peer, Vercel uses the platform header and HTTPS origin", () => {
  const original = process.env;
  try {
    process.env = { ...original, VERCEL: "0" };
    assert.equal(visitorIp("127.0.0.1", "203.0.113.2"), "127.0.0.1");
    assert.ok(sameOrigin("127.0.0.1:3000", "http://127.0.0.1:3000"));
    assert.ok(!sameOrigin("127.0.0.1:3000", "http://foreign.example"));
    process.env.VERCEL = "1";
    process.env.VERCEL_ENV = "production";
    assert.equal(visitorIp("127.0.0.1", "203.0.113.2"), "203.0.113.2");
    assert.equal(visitorIp("127.0.0.1", "bad"), undefined);
    assert.ok(sameOrigin("lasttime.vercel.app", "https://lasttime.vercel.app"));
    assert.ok(!sameOrigin("lasttime.vercel.app", "http://lasttime.vercel.app"));
    assert.ok(!sameOrigin("lasttime.vercel.app", "https://foreign.example"));
  } finally { process.env = original; }
});

test("oversized request bodies are refused without trusting their declared length",async()=>{
  const post=(body:string)=>new Request("http://127.0.0.1",{method:"POST",body,headers:{"content-length":"1"}});
  assert.equal(await boundedText(post("password=é"),64),"password=é");
  assert.equal(await boundedText(post("x".repeat(65)),64),undefined);
  assert.equal(await boundedText(new Request("http://127.0.0.1",{method:"POST"}),64),"");
});

test("20 separate audited shows qualify and only eligible words reach the generator", async () => {
  assert.equal(new Set(shows.map(s=>s.id)).size, 20);
  assert.equal(new Set(shows.map(s=>s.file)).size, 20);
  for (const show of shows) {
    assert.equal(showFile(show.name), show.file);
    const audit = await loadShow(process.cwd(), show.slug);
    assert.ok(audit.endpoint.includes("/shows/" + show.id + "/"));
    const numbered = audit.episodes.filter(e => e.episode !== null);
    const usable = numbered.filter(e => Math.max(e.sources.wikipedia.plotWords, e.sources.fandom.plotWords) >= 80);
    assert.ok(usable.length >= 0.8 * numbered.length, show.name);
    const last = numbered.at(-1)!;
    const input = prepare(audit, {show: show.slug, season: last.season, episode: last.episode!, length: "short"});
    assert.equal(input.sources.length, numbered.length);
    assert.ok(input.sources.every(s => s.passages.length > 0 && s.url && s.license.url), show.name);
    assert.ok(cacheKey({slug:show.slug,season:1,episode:1,length:"short"},"a".repeat(64)).endsWith("-S1E1-short"));
  }
});

test("starter catalogue handles accents, punctuation, typos and close suggestions",()=>{
  for(const [query,slug] of [["Braking Bad","breaking-bad"],["Shogun","shogun"],
      ["BREAKIGN-BAD","breaking-bad"],["Queens Gambit","the-queens-gambit"]])
    assert.equal(searchShows(shows,query).matches[0]?.slug,slug);
  const miss=searchShows(shows,"Brking Bd");
  assert.equal(miss.matches.length,0);
  assert.equal(miss.suggestions[0].slug,"breaking-bad");
  assert.equal(searchShows(shows,"").matches.length,20);
});
test("dollar limits default safely, support zero and fail closed on invalid configuration",()=>{
  assert.equal(ceiling(undefined,1.50),1.50);
  assert.equal(ceiling("",40),40);
  for(const value of ["0","-2","no","NaN","Infinity"])assert.equal(ceiling(value,40),0);
  assert.equal(ceiling("0.035",40),0.035);
});

test("a part that shares its article with a later part can't be a stop",()=>{
  assert.deepEqual(choices([{words:200},{words:700,shared:true},{words:700},{words:10},{words:300}]),[true,false,true,false,false]);
});

test("the picker stops at the first episode without enough plot text",()=>{
  const words=(...n:number[])=>reach(n.map(words=>({words})));
  assert.equal(words(150,900,149,900),2);
  assert.equal(words(150,900),2);
  assert.equal(words(149,900),0);
  assert.equal(words(),0);
});
