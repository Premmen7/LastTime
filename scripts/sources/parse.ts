import { load } from "cheerio";

export type License = {text:string; url:string};
// In a film series each film is an episode. A season is one film, or one named group of films.
export type Episode = {season:number;episode:number;title:string;year?:number;group?:string};
export type Source = Episode & {
  provider:"wikipedia_article"|"wikipedia_table"|"fandom"; page:string; url:string;
  revision:number; license:License; text:string;
};
export const MIN_PLOT_WORDS=100;
export const MIN_SHARE=0.8;
export const wordCount=(s:string)=>s.match(/[\p{L}\p{N}]+(?:['’‐‑-][\p{L}\p{N}]+)*/gu)?.length??0;
export const tidy=(s:string)=>s.replace(/\s+/g," ").trim();
export const key=(s:string)=>s.normalize("NFKD").toLowerCase().replace(/[^\p{L}\p{N}]/gu,"");
export const episodeKey=(s:string)=>key(s.replace(/ \(episode\)$/i,"").replace(/^(?:Chapter|Part) (?:[a-z]+|\d+):\s*/i,""));
export const pageUrl=(site:string,title:string)=>site+"/wiki/"+encodeURIComponent(title.replaceAll(" ","_"));

export function allowed(l?:License):l is License {
  if(!l?.text?.trim()||!l.url||/non[\s-]*commercial|no[\s-]*deriv|\b(nc|nd)\b/i.test(l.text+" "+l.url))return false;
  const label=key(l.text).replace(/\d+/g,"");
  const family= /^(ccby(sa)?|creativecommonsattribution(sharealike)?)(international|unported)?$/.test(label)
    ? (/sa$|sharealike/.test(label.replace(/international|unported/g,""))?"by-sa":"by")
    : /^(?:cc0|creativecommonszero)(?:10)?(?:universal)?$/.test(key(l.text))?"zero":"";
  if(!family)return false;
  if(/^https?:\/\/(?:www\.)?fandom\.com\/licensing\/?$/i.test(l.url))return family==="by-sa";
  const path=family==="zero"?"publicdomain/zero":"licenses/"+family;
  return new RegExp("^https?://creativecommons\\.org/"+path+"/[1-4]\\.\\d(?:/|$)","i").test(l.url);
}

export function clean(html:string){
  const $=load(html);
  $("style,script,noscript,sup,.mw-editsection,.noprint,figure,.thumb,aside,.gallery,blockquote,q,.quote,.infobox,.navbox,.reference,.reflist,.toc,table.metadata,del").remove();
  $("br").replaceWith(" ");
  return $;
}
export function extractPlot(html:string,fandom:boolean){
  const $=clean(html);
  $("table, .hatnote, .quotebox, .sidebar, .mw-empty-elt").remove();
  const sections:string[][]=[];
  const intro:string[]=[];
  let section:string[]|undefined=intro;
  $("h2,h3,h4,p").each((_,node)=>{
    const text=tidy($(node).text());
    if(node.tagName!=="p"){
      if(/^(plot|plot summary|summary|synopsis|recap|full plot|full synopsis)$/i.test(text)){
        section=[];sections.push(section);
      }else if(node.tagName==="h2"||section===intro||/production|reception|release|trivia|behind|continuity|notes|quotes|references|future|spoiler|broadcast|\bcast(?:ing)?\b/i.test(text))section=undefined;
    }else if(text && !/^["“].*["”]$/.test(text))section?.push(text);
  });
  return sections.map(s=>s.join("\n\n")).filter(Boolean).sort((a,b)=>wordCount(b)-wordCount(a))[0]??(fandom?"":intro.join("\n\n"));
}

type Row={season:number;number:number;overall:number;title:string;alternates:string[];text:string;link?:string;anchor:string};
export function table(html:string,seasonHint=0){
  const $=clean(html);
  const rows:Row[]=[];
  let season=seasonHint;
  $("h2,h3,h4,tr.vevent").each((_,node)=>{
    const row=$(node);
    if(node.tagName!=="tr"){
      const heading=tidy(row.text());
      if(node.tagName==="h2")season=seasonHint;
      const m=heading.match(/^(?:season|series|book)\s+(\d+)/i);
      if(m)season=Number(m[1]);
      if(/^(special|short|webisode|minisode|film|aftershow)/i.test(heading))season=-1;
      return;
    }
    const cell=row.children(".summary").first(),raw=tidy(cell.text());
    const title=raw.match(/^["“]([^"”]+)["”]/)?.[1]??raw;
    const before=cell.prevAll("th,td");
    const number=Number(tidy(before.first().text())),overall=Number(tidy(before.last().text()));
    if(!title||!number||season<0)return;
    const a=cell.find("a[title]").first();
    const link=a.attr("title");
    rows.push({season,number,overall,title,alternates:cell.find("[lang]").toArray().map(el=>tidy($(el).text())),anchor:row.find("th[id]").attr("id")??"",
      text:tidy(row.next("tr").children("td.description").text()),
      link:link&&!link.includes(":Category:")&&!a.hasClass("new")&&episodeKey(a.text())===episodeKey(title)?link:undefined});
  });
  const links=[...new Set($("a[title]").toArray().map(el=>$(el).attr("title")!))];
  return {rows,links,lead:tidy($("p").slice(0,4).text())};
}
export function matchEpisode(rows:Row[],ep:Episode,overall:number){
  const numbered=rows.filter(r=>r.season?r.season===ep.season&&r.number===ep.episode:r.overall===overall&&(r.number===ep.episode||r.number===overall));
  const matches=numbered.filter(r=>[r.title,...r.alternates].some(t=>episodeKey(t)===episodeKey(ep.title)));
  return matches.length===1?matches[0]:undefined;
}
// The two sites sometimes spell or translate one title differently. Accept the
// row in the same position only when the rest of the season lines up, and only
// when neither title belongs to any other episode.
export function matchPosition(rows:Row[],episodes:Episode[],ep:Episode){
  const single=new Set(episodes.map(e=>e.season)).size===1;
  const season=episodes.filter(e=>e.season===ep.season);
  const listed=rows.filter(r=>r.season===ep.season||single&&!r.season);
  if(listed.length!==season.length||season.some(e=>listed.filter(r=>r.number===e.episode).length!==1))return;
  const titles=(r:Row)=>[r.title,...r.alternates].map(episodeKey);
  const at=(e:Episode)=>listed.find(r=>r.number===e.episode)!;
  if(season.filter(e=>titles(at(e)).includes(episodeKey(e.title))).length*3<season.length*2)return;
  const row=at(ep);
  if(rows.some(r=>r!==row&&titles(r).includes(episodeKey(ep.title)))||
    episodes.some(e=>e!==ep&&titles(row).includes(episodeKey(e.title))))return;
  return row;
}
