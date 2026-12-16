import assert from "node:assert/strict";
import { test } from "node:test";
import { shows, cacheKey } from "../../src/lib/catalog";
import { sameOrigin, visitorIp } from "../../src/lib/request";
import { loadShow, prepare, showFile } from "../recap/sources";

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
    assert.ok(cacheKey({slug:show.slug,season:1,episode:1,length:"short"}).endsWith("-S1E1-short"));
  }
});
