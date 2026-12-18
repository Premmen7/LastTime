import { existsSync } from "node:fs";
import { loadEnvFile } from "node:process";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { test } from "node:test";
import { database } from "../../src/lib/database";
import { cached, dailyLimit, digest, finish, recordCost, reportProblem, reserve, status, todayUsage } from "../../src/lib/usage";
import { cacheKey, shows } from "../../src/lib/catalog";
import type { Audit } from "../audit/collect";
import { savePremade } from "../recap/premade-cache";
import { episodeNotes } from "../recap/notes";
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
    const { rows } = await client.query("select slug, coverage, seasons from lasttime.shows");
    for (const show of shows) assert.ok(rows.some(r => r.slug===show.slug && Number(r.coverage)>=0.8 && r.seasons>0));
    const data = await client.query<{audit:Audit}>("select audit from lasttime.shows where slug='wednesday'");
    assert.equal(prepare(data.rows[0].audit, { show:"Wednesday",season:1,episode:1,length:"short" }).sources.length, 1);
    for (const table of ["recaps","reports","costs","reservations","episode_notes"]) {
      await client.query(`create table ${schema}.${table} (like lasttime.${table} including all)`);
    }
    const db = Object.create(client);
    db.query = (sql: string, params?: unknown[]) => client.query(sql.replaceAll("lasttime.", schema+"."), params);
    const stop={show:"Wednesday",season:1,episode:1,length:"short" as const};
    const signal=AbortSignal.timeout(15000);
    let noteCalls=0;
    const fake=async()=>{
      noteCalls++;
      return {notes:["A student arrives.","A student studies.","A student leaves."],cast:[]};
    };
    const first=await episodeNotes("wednesday",prepare(data.rows[0].audit,stop),fake,signal,db);
    const later=await episodeNotes("wednesday",prepare(data.rows[0].audit,{...stop,episode:2,length:"standard"}),fake,signal,db);
    assert.equal(noteCalls,2);
    assert.deepEqual(first,later.slice(0,1));
    const again=await episodeNotes("wednesday",prepare(data.rows[0].audit,stop),fake,signal,db);
    assert.deepEqual(again,first);
    assert.equal(noteCalls,2);
    const key = cacheKey({slug:"wednesday",season:1,episode:1,length:"short"}), ip = "192.0.2.10";
    const premade={slug:"wednesday",season:1,episode:8,length:"standard" as const,
      recap:{lines:[{tag:"S1E8",text:"Verified."}],credits:[]}};
    assert.ok(await savePremade(db,premade));
    assert.ok(!await savePremade(db,{...premade,recap:{lines:[],credits:[]}}));
    assert.deepEqual(await reserve(db,cacheKey(premade),"visitor",ip),{hit:premade.recap});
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
    const unused = await reserve(db, "unused", "two", ip);
    assert.ok("id" in unused);
    await finish(db, unused.id, 0);
    const paid = await reserve(db, "paid", "two", ip);
    assert.ok("id" in paid);
    await finish(db, paid.id, 0.003);
    assert.deepEqual(await status(paid.id,db),{failure:"internal"});
    const killed = await reserve(db,"killed","two",ip);
    assert.ok("id" in killed);
    await recordCost(db,killed.id,0.004,"pending");
    await db.query("update lasttime.reservations set lease_until=now()-interval '1 second' where id=$1",[killed.id]);
    assert.deepEqual(await status(killed.id,db),{failure:"timeout"});
    await finish(db,killed.id,0.004,{recap});
    assert.equal(await cached("killed",db),undefined);
    assert.equal((await db.query("select status from lasttime.costs where id=$1",[killed.id])).rows[0].status,"failed");
    const usage = await todayUsage(db);
    assert.equal(usage.completed, 1);
    assert.equal(usage.usd, 0.030);
    await db.query(`insert into lasttime.reservations(id,visitor,ip)
      select 'ip'||n,'v'||n,$1 from generate_series(1,8) n`,[digest(ip)]);
    await db.query(`insert into lasttime.reservations(id,visitor,ip)
      select 'v2'||n,$1,'ip2'||n from generate_series(1,9) n`,[digest("two")]);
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
