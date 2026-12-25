import {api,wikipedia} from "./fetch";
import {measured,type Found} from "./discover";
import {allowed,extractPlot,pageUrl,type Episode,type License,type Source} from "./parse";

// Exact English Wikipedia article titles, oldest release first. A group is a
// phase or trilogy that reads as one chapter. Without groups, each film is one.
export type Series={slug:string;name:string;films?:string[];groups?:{name:string;films:string[]}[]};
type Page={title:string;revid:number;text:{"*":string};categories:{"*":string}[]};

export const filmTitle=(page:string)=>page.replace(/ \((?:\d{4} )?(?:[a-z-]+ )?film\)$/i,"");
export function releaseYear(categories:string[]){
  const years=categories.flatMap(c=>c.match(/^(\d{4})[_ ]films$/)?.[1]??[]).map(Number);
  return years.length?Math.min(...years):undefined;
}
export function slots({films,groups}:Series){
  return groups?groups.flatMap((g,i)=>g.films.map((page,j)=>({page,season:i+1,episode:j+1,group:g.name}))):
    (films??[]).map((page,i)=>({page,season:i+1,episode:1,group:undefined}));
}
export async function collectSeries(series:Series):Promise<Found>{
  if(!/^[a-z0-9-]+-films$/.test(series.slug))throw Error("A film series slug must end in -films");
  const list=slots(series);
  if(list.length<2)throw Error("A series needs at least two films");
  const {query}=await api<{query:{rightsinfo:License}}>(wikipedia,{action:"query",meta:"siteinfo",siprop:"rightsinfo"});
  const license=query.rightsinfo;
  if(!allowed(license))throw Error("Unconfirmed Wikipedia licence");
  const episodes:Episode[]=[],sources:Source[]=[],issues:string[]=[];
  const seen=new Set<string>();
  let previous=0;
  for(const {page,season,episode,group} of list){
    const result=await api<{parse?:Page}>(wikipedia,{action:"parse",page,prop:"text|revid|categories",redirects:"1"});
    if(!result.parse)throw Error("No article: "+page);
    const {title,revid,text,categories}=result.parse;
    const year=releaseYear(categories.map(c=>c["*"]));
    // The category proves this is a released film, not a book, a franchise or an announcement.
    if(!year||year>new Date().getFullYear())throw Error("Not a released film: "+title);
    if(year<previous)throw Error("Out of release order: "+title);
    if(seen.has(title))throw Error("Listed twice: "+title);
    seen.add(title);
    previous=year;
    const film:Episode={season,episode,title:filmTitle(title),year,...(group?{group}:{})};
    episodes.push(film);
    const plot=extractPlot(text["*"],true);
    if(!plot){issues.push("No plot section: "+title);continue;}
    sources.push({...film,text:plot,provider:"wikipedia_article",page:title,url:pageUrl(wikipedia,title),revision:revid,license});
  }
  return measured({kind:"film",slug:series.slug,id:null,name:series.name,year:episodes[0].year!,episodes,sources,issues,
    wiki:{title:sources[0]?.page??null,method:"film list"},fan:{domain:null,method:"none",license:null}});
}
