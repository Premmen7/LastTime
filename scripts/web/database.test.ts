import { existsSync, readFileSync } from "node:fs";
import { loadEnvFile } from "node:process";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { test } from "node:test";
import { database } from "../../src/lib/database";
import { cached, holdCost, settleCost, dailyLimit, digest, finish, recordCost, recentReports, reportProblem, reserve, status, todayUsage } from "../../src/lib/usage";
import {cacheKey,fingerprint} from "../../src/lib/recap-key";
import { shows } from "../../src/lib/catalog";
import { loadEvidence } from "../sources/storage";
import { savePremade } from "../recap/premade-cache";
import type {Request} from "../recap/messages";
import { episodeNotes } from "../recap/notes";
import { startIngest } from "../../src/lib/ingests";
import { claim } from "../../src/lib/limits";
import { authorized, login, logout } from "../../src/lib/admin";
import { prepare } from "../recap/sources";

if (existsSync(".env.local")) loadEnvFile(".env.local");

test("database catalog, cache, billing, reports, limits and lease are consistent", async () => {
  const pool = database();
  const client = await pool.connect();
  try {
    await client.query("begin");
    // Synthetic writes are never committed. Use an isolated schema so real
    // reservations cannot affect boundary tests or be changed by them.
    const schema = "qa_" + randomUUID().replaceAll("-", "");
    await client.query("create schema " + schema);
    const { rows } = await client.query("select slug,coverage from lasttime.show_sources where ready");
    for (const show of shows) assert.ok(rows.some(r=>r.slug===show.slug && r.coverage>=0 && r.coverage<=1));
    const data=await loadEvidence("wednesday");
    assert.equal(prepare(data,{show:"Wednesday",season:1,episode:1,length:"short"}).sources.length,1);
    for (const table of ["recaps","reports","costs","reservations","episode_notes","show_sources","ingests","source_responses"]) {
      await client.query(`create table ${schema}.${table} (like lasttime.${table} including all)`);
    }
    const db = Object.create(client);
    db.query = (sql: string, params?: unknown[]) => client.query(sql.replaceAll("lasttime.", schema+"."), params);
    // Run the migration itself in the throwaway schema, twice to prove it can be rerun.
    for(let i=0;i<2;i++)await db.query(readFileSync("supabase/migrations/005_access_limits.sql","utf8"));
    for(let i=0;i<2;i++)await db.query(readFileSync("supabase/migrations/006_film_series.sql","utf8"));
    await db.query(`insert into lasttime.show_sources(slug,name,wiki_method,fandom_method,episodes,kind)
      values('demo-films','Demo','film list','none','[]','film'),('other-films','Other','film list','none','[]','film')`);
    const realPassword=process.env.ADMIN_PASSWORD;
    process.env.ADMIN_PASSWORD="test-password-for-this-run";
    try{
      const right=process.env.ADMIN_PASSWORD;
      for(let i=0;i<4;i++)assert.deepEqual(await login(db,"wrong","192.0.2.1"),{wait:0});
      const session=await login(db,right,"::ffff:192.0.2.1");
      assert.ok("token" in session);
      assert.ok(await authorized(session.token,db));
      assert.ok(!await authorized("A".repeat(43),db));
      assert.equal((await db.query("select count(*)::int n from lasttime.admin_sessions where token=$1",[session.token])).rows[0].n,0);
      process.env.ADMIN_PASSWORD="changed";
      assert.ok(!await authorized(session.token,db));
      process.env.ADMIN_PASSWORD=right;
      await logout(session.token,db);
      assert.ok(!await authorized(session.token,db));
      // Success cleared the earlier misses. Five more lock this network, even for the right password.
      for(let i=0;i<5;i++)assert.deepEqual(await login(db,"wrong","192.0.2.1"),{wait:0});
      assert.deepEqual(await login(db,right,"192.0.2.1"),{wait:900});
      assert.ok("token" in await login(db,right,"192.0.2.2"));
      await db.query("update lasttime.attempts set created=now()-interval '15 minutes'");
      const again=await login(db,right,"192.0.2.1");
      assert.ok("token" in again);
      await db.query("update lasttime.admin_sessions set expires=now()");
      assert.ok(!await authorized(again.token,db));
      // Guessing from many networks still meets the sitewide limit.
      await db.query("delete from lasttime.attempts");
      for(let i=0;i<30;i++)assert.deepEqual(await login(db,"wrong","198.51.100."+i),{wait:0});
      assert.deepEqual(await login(db,right,"192.0.2.3"),{wait:3600});
    }finally{
      if(realPassword===undefined)delete process.env.ADMIN_PASSWORD;else process.env.ADMIN_PASSWORD=realPassword;
    }
    for(let i=0;i<5;i++)assert.equal(await claim(db,"report","203.0.113."+i,"same-visitor"),0);
    assert.equal(await claim(db,"report","203.0.113.9","same-visitor"),3600);
    for(let i=0;i<5;i++)assert.equal(await claim(db,"report","203.0.113.50","visitor-"+i),0);
    assert.equal(await claim(db,"report","203.0.113.50","new-visitor"),3600);
    assert.equal(await claim(db,"search","203.0.113.50"),0);
    const firstJob=await startIngest(db,101,"192.0.2.77");
    assert.ok(firstJob.start);
    assert.equal((await startIngest(db,101,"192.0.2.78")).id,firstJob.id);
    for(const id of [102,103])assert.ok((await startIngest(db,id,"192.0.2.77")).start);
    assert.match((await startIngest(db,104,"192.0.2.77")).error!,/hour/);
    await db.query(`insert into lasttime.ingests(id,tvmaze_id,ip,expires,stage,progress)
      select gen_random_uuid(),n,'other',now(),'complete','done' from generate_series(200,216) n`);
    assert.match((await startIngest(db,104,"192.0.2.78")).error!,/today/);
    await db.query("update lasttime.ingests set stage='waiting' where id=$1",[firstJob.id]);
    assert.deepEqual(await startIngest(db,101,"192.0.2.77"),{id:firstJob.id,start:true});
    assert.equal((await db.query("select count(*)::int n from lasttime.ingests")).rows[0].n,20);
    assert.equal((await startIngest(db,101,"192.0.2.78")).id,firstJob.id);
    assert.equal((await todayUsage(db)).completed,0);
    const stop={show:"Wednesday",season:1,episode:1,length:"short" as const};
    const signal=AbortSignal.timeout(15000);
    let noteCalls=0,closingCalls=0;
    const fake=async(stage:string,req:Request)=>{
      if(stage==="notecheck")return {checks:[0,1,2,3].map(index=>({index,supported:true,ids:["1"]}))};
      if(req.messages[0].content[1].text.includes("ONE short note")){
        closingCalls++;
        return {notes:[{text:"A student leaves.",ids:[req.messages[0].content[0].text.split("\n").length]}],cast:[]};
      }
      noteCalls++;
      return {notes:["A student arrives.","A student studies.","A student sleeps.","A student leaves."].map(text=>({text,ids:[1]})),cast:[]};
    };
    const first=await episodeNotes("wednesday",prepare(data,stop),fake,signal,db);
    const later=await episodeNotes("wednesday",prepare(data,{...stop,episode:2,length:"standard"}),fake,signal,db);
    assert.equal(noteCalls,2);
    assert.equal(closingCalls,2);
    assert.deepEqual(first[0].notes.slice(0,4),later[0].notes);
    assert.equal(first[0].notes.length,5);
    const again=await episodeNotes("wednesday",prepare(data,stop),fake,signal,db);
    assert.deepEqual(again,first);
    assert.equal(closingCalls,2);
    assert.equal(noteCalls,2);
    const key = cacheKey({slug:"wednesday",season:1,episode:1,length:"short"},fingerprint(prepare(data,stop))), ip = "192.0.2.10";
    const premade={fingerprint:digest("saved"),slug:"wednesday",season:1,episode:8,length:"standard" as const,
      recap:{lines:[{tag:"S1E8",text:"Verified."}],credits:[]}};
    assert.ok(await savePremade(db,premade));
    assert.ok(!await savePremade(db,{...premade,recap:{lines:[],credits:[]}}));
    assert.deepEqual(await reserve(db,cacheKey(premade,premade.fingerprint),"visitor",ip),{hit:premade.recap});
    assert.equal((await todayUsage(db)).completed,0);
    assert.equal((await todayUsage(db)).usd,0);
    assert.equal((await db.query("select count(*)::int n from lasttime.reservations")).rows[0].n,0);
    const slot = await reserve(db, key, "one", ip);
    assert.ok("id" in slot);
    assert.deepEqual(await reserve(db, key, "other", ip), { pending:slot.id });
    assert.deepEqual(await status(slot.id,db),{stage:"reading"});
    // Parallel verification can deliver the earlier cumulative charge last.
    await recordCost(db, slot.id, 0.002, "pending");
    await recordCost(db, slot.id, 0.001, "pending");
    assert.equal((await todayUsage(db)).usd,0.002);
    const recap = {lines:[{tag:"S1E1",text:"Test."}],credits:[]};
    await finish(db, slot.id, 0.023, {recap});
    assert.deepEqual(await status(slot.id,db),{recap});
    const oldKey = "story-v2-wednesday-S1E1-short";
    await db.query("insert into lasttime.recaps(cache_key,document) values ($1,$2)",[oldKey,{recap}]);
    assert.equal(await cached(oldKey, db),undefined);
    assert.deepEqual([...await cached([oldKey,key],db)],[[key,recap]]);
    await db.query("update lasttime.reservations set cache_key=$1 where id=$2",[oldKey,slot.id]);
    assert.equal((await status(slot.id,db))?.recap,undefined);
    await db.query("update lasttime.reservations set cache_key=$1 where id=$2",[key,slot.id]);
    assert.deepEqual(await cached(key, db), recap);
    assert.deepEqual(await cached([key, "another-length"], db), new Map([[key,recap]]));
    const reads: string[] = [];
    const tracked = Object.create(db);
    tracked.query = (sql:string, params?:unknown[]) => {
      reads.push(sql);
      return db.query(sql,params);
    };
    assert.deepEqual(await reserve(tracked,key,"repeat",ip),{hit:recap});
    assert.equal(reads.length,1);
    assert.match(reads[0],/^select .* from lasttime\.recaps /i);
    assert.equal(await reportProblem(key, "mistake", "test", db), true);
    assert.equal(await reportProblem("not-saved", "mistake", "test", db), false);
    assert.deepEqual((await recentReports(db)).map(r=>[r.reason,r.note,r.slug,r.season,r.episode,r.length]),
      [["mistake","test","wednesday",1,1,"short"]]);
    assert.equal(await status(slot.id,db,async()=>false),undefined);
    const unused = await reserve(db, "unused", "two", ip);
    assert.ok("id" in unused);
    const oldDaily=process.env.LASTTIME_DAILY_USD;
    process.env.LASTTIME_DAILY_USD="0.033";
    try {
      await holdCost(db,unused.id,0.010);
      await assert.rejects(holdCost(db,unused.id,0.001),{name:"Error"});
      assert.equal((await todayUsage(db)).usd,0.033);
      await settleCost(db,unused.id,0.010,0);
    }finally{
      if(oldDaily===undefined)delete process.env.LASTTIME_DAILY_USD;else process.env.LASTTIME_DAILY_USD=oldDaily;
    }
    await finish(db, unused.id, 0);
    const paid = await reserve(db, "paid", "two", ip);
    assert.ok("id" in paid);
    await finish(db, paid.id, 0.003);
    assert.deepEqual(await status(paid.id,db),{failure:"internal"});
    const killed = await reserve(db,"killed","two",ip);
    assert.ok("id" in killed);
    await holdCost(db,killed.id,0.01);
    await settleCost(db,killed.id,0.01,0.004);
    await db.query("update lasttime.reservations set lease_until=now()-interval '1 second' where id=$1",[killed.id]);
    assert.deepEqual(await status(killed.id,db),{failure:"timeout"});
    await finish(db,killed.id,0.004,{recap});
    assert.equal(await cached("killed",db),undefined);
    assert.equal((await db.query("select status from lasttime.costs where id=$1",[killed.id])).rows[0].status,"failed");
    const usage = await todayUsage(db);
    assert.equal(usage.completed, 1);
    assert.equal(usage.usd, 0.030);
    for(const keyName of ["LASTTIME_DAILY_USD","LASTTIME_MONTHLY_USD"]){
      const original=process.env[keyName];
      process.env[keyName]="0.03";
      try{
        assert.deepEqual(await reserve(db,"blocked","fresh",ip),{limit:"dollars"});
        assert.deepEqual(await reserve(db,key,"fresh",ip),{hit:recap});
        await assert.rejects(holdCost(db,slot.id,0.01));
      }finally{
        if(original===undefined)delete process.env[keyName];else process.env[keyName]=original;
      }
    }
    await db.query(`insert into lasttime.reservations(id,visitor,ip)
      select 'ip'||n,'v'||n,$1 from generate_series(1,5) n`,[digest(ip)]);
    await db.query(`insert into lasttime.reservations(id,visitor,ip)
      select 'v2'||n,$1,'ip2'||n from generate_series(1,6) n`,[digest("two")]);
    assert.ok("id" in await reserve(db,"killed","two",ip));
    assert.deepEqual(await reserve(db,"next","two","192.0.2.12"),{limit:"hourly",retry:3600});
    assert.deepEqual(await reserve(db, "ip", "fresh", "::ffff:"+ip), {limit:"hourly",retry:3600});
    await db.query(`insert into lasttime.reservations(id,visitor,ip)
      select 'visitor'||n,$1,'ip'||n from generate_series(1,10) n`,[digest("browser")]);
    assert.deepEqual(await reserve(db, "cookie", "browser", "192.0.2.11"), {limit:"hourly",retry:3600});
    await db.query(`update lasttime.reservations set created=now()-interval '1 hour' where ip=$1`,[digest(ip)]);
    assert.ok("id" in await reserve(db, "later", "fresh", ip));
    await db.query("update lasttime.reservations set created=now()-interval '2 days'");
    assert.equal(dailyLimit, 50);
    await db.query(`insert into lasttime.reservations(id,visitor,ip)
      select 'site'||n,'v'||n,'ip'||n from generate_series(1,$1::int) n`,[dailyLimit-1]);
    assert.ok("id" in await reserve(db, "last", "visitor", ip));
    assert.deepEqual(await reserve(db, "blocked", "visitor", ip), {limit:"daily"});
    assert.deepEqual(await reserve(db, key, "visitor", ip), {hit:recap});
    await db.query("update lasttime.reservations set created=now()-interval '1 day'");
    assert.ok("id" in await reserve(db, "tomorrow", "visitor", ip));
  } finally {
    await client.query("rollback");
    client.release();
    await pool.end();
  }
});
