import { load } from "cheerio";
import { setTimeout as sleep } from "node:timers/promises";

export const shows = [
  { name: "Severance", id: 44933, wiki: "Severance (TV series)", fandom: "severance-tv" },
  { name: "The Bear", id: 54198, wiki: "List of The Bear episodes", fandom: "the-bear" },
  { name: "Breaking Bad", id: 169, wiki: "List of Breaking Bad episodes", fandom: "breakingbad" },
  { name: "Arcane", id: 55138, wiki: "Arcane (TV series)", fandom: "arcane" },
  { name: "Shōgun (2024)", id: 37336, wiki: "Shōgun (2024 TV series)", fandom: "shogun" },
];

type Show = typeof shows[number];
type Episode = {
  id: number; season: number; number: number | null; name: string;
  type: string; url: string; summary: string | null;
};
type License = { text: string; url: string };
const wikipedia = "https://en.wikipedia.org";
const tvLicense = { text: "CC BY-SA 4.0", url: "https://creativecommons.org/licenses/by-sa/4.0/" };
const tidy = (s: string) => s.replace(/\s+/g, " ").trim();
const key = (s: string) => s.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]/g, "");
const count = (s: string) => s.match(/[\p{L}\p{N}]+(?:['’‐‑-][\p{L}\p{N}]+)*/gu)?.length ?? 0;
export const threshold = 80;

function summary(text: string, url: string, license: License, plot = text) {
  const words = count(text);
  const plotWords = count(plot);
  return { text, words, plotWords, usable: plotWords >= threshold, url, license,
    ...(text !== plot ? { plotExcerpt: plot } : {}) };
}

function tvSummary(ep: Episode) {
  const text = tidy(load(ep.summary ?? "").text());
  // Gary's second sentence promotes the series and describes its premise.
  // Keep the original for review and only trim this known description.
  const intro = ep.id === 3610698 && text.match(/^(Two friends, .+?Indiana in this flashback episode of FX's "The Bear\.") Taking place before Carmen .+lifechanging adventures\.$/);
  return summary(text, ep.url, tvLicense, intro ? intro[1] : text);
}

// Serialize requests per origin. A 650 ms gap also applies to TVmaze retries.
const last = new Map<string, number>();
async function request<T>(url: string): Promise<T> {
  const host = new URL(url).hostname;
  for (let attempt = 0; ; attempt++) {
    const start = Math.max(Date.now(), (last.get(host) ?? 0) + 650);
    last.set(host, start);
    await sleep(start - Date.now());
    try {
      const response = await fetch(url, {
        headers: { "User-Agent": "LastTimeAudit/1.0 (https://github.com/Premmen7/LastTime)" },
        signal: AbortSignal.timeout(30000),
      });
      if (!response.ok) {
        if (response.status === 429) await sleep(Number(response.headers.get("retry-after") || 10) * 1000);
        throw new Error("HTTP " + response.status);
      }
      const body = await response.json();
      if (body.error && body.error.code !== "missingtitle") throw new Error(body.error.info);
      return body;
    } catch (error) {
      if (attempt >= 3) throw new Error(url, { cause: error });
      await sleep(1500 * 2 ** attempt);
    }
  }
}

function api<T>(site: string, params: Record<string, string>) {
  const path = site === wikipedia ? "/w/api.php?" : "/api.php?";
  return request<T>(site + path + new URLSearchParams({ ...params, format: "json" }));
}

async function rights(site: string) {
  const data = await api<{ query: { rightsinfo: License } }>(site, {
    action: "query", meta: "siteinfo", siprop: "rightsinfo",
  });
  return data.query.rightsinfo;
}

const pageUrl = (site: string, title: string) => site + "/wiki/" + encodeURIComponent(title.replaceAll(" ", "_"));
async function parse(site: string, page: string) {
  type Page = { title: string; revid: number; text: { "*": string } };
  const { parse: result } = await api<{ parse?: Page }>(site, {
    action: "parse", page, prop: "text|revid", redirects: "1",
  });
  if (!result) return null;
  const $ = load(result.text["*"]);
  $("style, script, noscript, sup.reference, .mw-editsection, .noprint, figure, .thumb, aside, .gallery").remove();
  $("br").replaceWith(" ");
  return { $, url: pageUrl(site, result.title), revision: result.revid };
}

async function episodeList(page: string) {
  const parsed = await parse(wikipedia, page);
  if (!parsed) throw new Error("Missing Wikipedia episode list: " + page);
  const { $, url, revision } = parsed;
  const rows = $("tr.vevent").toArray().map(node => {
    const row = $(node);
    const raw = tidy(row.find(".summary").text());
    const title = raw.match(/^"([^"]+)"/)?.[1] ?? raw;
    const anchor = row.find("th[id]").attr("id");
    // Only the immediately attached description belongs to this episode.
    const text = tidy(row.next("tr").children("td.description").text());
    return { title, text, url: url + (anchor ? "#" + anchor : ""), revision };
  });
  const seasons = $(".hatnote a[title]").toArray().map(n => $(n).attr("title")!)
    .filter(title => / season \d+$/i.test(title));
  return { rows, seasons, url };
}

async function wikipediaPlots(show: Show, episodes: Episode[], license: License) {
  const index = await episodeList(show.wiki);
  const lists = new Map<number, typeof index>();
  for (const title of index.seasons) {
    const season = Number(title.split(" ").pop());
    if (title !== show.name + " season " + season) continue;
    lists.set(season, await episodeList(title));
  }
  return episodes.map(ep => {
    const list = ep.number === null ? index : lists.get(ep.season) ?? index;
    const matches = list.rows.filter(row => key(row.title) === key(ep.name));
    if (matches.length !== 1) throw new Error("Check Wikipedia title: " + ep.name + " at " + list.url);
    const row = matches[0];
    return { ...summary(row.text, row.url, license), revision: row.revision, listUrl: index.url };
  });
}

async function fandomTitles(site: string, show: Show) {
  const category = show.fandom === "breakingbad" ? "Breaking Bad Episodes" : "Episodes";
  const titles = new Map<string, string>();
  let cursor = "";
  do {
    const result = await api<{
      query: { categorymembers: { title: string }[] }; continue?: { cmcontinue: string };
    }>(site, {
      action: "query", list: "categorymembers", cmtitle: "Category:" + category,
      cmnamespace: "0", cmlimit: "500", ...(cursor ? { cmcontinue: cursor } : {}),
    });
    for (const { title } of result.query.categorymembers) {
      const normalized = key(title.replace(/ \(episode\)$/i, ""));
      if (titles.has(normalized)) throw new Error("Ambiguous Fandom title: " + title);
      titles.set(normalized, title);
    }
    cursor = result.continue?.cmcontinue ?? "";
  } while (cursor);
  return titles;
}

async function fandomPlot(site: string, title: string, license: License) {
  const parsed = await parse(site, title);
  if (!parsed) return { ...summary("", pageUrl(site, title), license), status: "missing-page" };
  const { $, url, revision } = parsed;
  const candidates = $("h2").toArray().flatMap(node => {
    const heading = $(node);
    const section = tidy(heading.find(".mw-headline").text() || heading.text());
    if (!/^(plot|plot summary|summary|synopsis|recap|full plot|full synopsis)$/i.test(section)) return [];
    const text = heading.nextUntil("h2").filter("p").toArray()
      .map(p => tidy($(p).text())).filter(Boolean).join("\n\n");
    if (!text) return [];
    return [{ ...summary(text, url + "#" + section.replaceAll(" ", "_"), license), section }];
  }).sort((a, b) => b.words - a.words);
  const [best, ...alternatives] = candidates;
  return { ...(best ?? summary("", url, license)), revision, alternatives,
    status: best ? "found" : "no-plot" };
}

export async function collect(show: Show, wikiLicense: License) {
  const endpoint = "https://api.tvmaze.com/shows/" + show.id + "/episodes?specials=1";
  const site = "https://" + show.fandom + ".fandom.com";
  const episodes = await request<Episode[]>(endpoint);
  if (!episodes.length || new Set(episodes.map(ep => ep.id)).size !== episodes.length) {
    throw new Error("Invalid TVmaze list for " + show.name);
  }
  const [wiki, license, titles] = await Promise.all([
    wikipediaPlots(show, episodes, wikiLicense),
    rights(site),
    fandomTitles(site, show),
  ]);
  const rows = [];
  for (const [i, ep] of episodes.entries()) {
    const title = titles.get(key(ep.name)) ?? ep.name;
    const fandom = await fandomPlot(site, title, license);
    const tvmaze = tvSummary(ep);
    const sources = { tvmaze, wikipedia: wiki[i], fandom };
    const bestWords = Math.max(...Object.values(sources).map(s => s.plotWords));
    rows.push({ id: ep.id, season: ep.season, episode: ep.number, title: ep.name, type: ep.type,
      sources, bestWords, usable: bestWords >= threshold });
  }
  return { show: show.name, endpoint, retrievedAt: new Date().toISOString(), threshold, episodes: rows };
}

export type Audit = Awaited<ReturnType<typeof collect>>;
export const wikipediaLicense = () => rights(wikipedia);
