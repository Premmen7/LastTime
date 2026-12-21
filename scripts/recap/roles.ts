import {isRole} from "./characters";
import type {Person} from "./notes";
import type {Story} from "./story";
import {sentences,type Input} from "./sources";

export type Ref={text:string;episode:string;ids:string[];person?:Person};
export type Role=Person&{ref:number;episode:string};
const esc=(s:string)=>s.replace(/[.*+?^$(){}|[\]\\]/g,"\\$&");
const has=(name:string)=>new RegExp("(?<![\\p{L}\\p{N}])"+esc(name)+"(?![\\p{L}\\p{N}])","u");
// Only a quoted nickname in the filtered account establishes this alias.
// Use it for identity comparisons, never to rewrite a sentence.
export function aliases(input:Input){
  const result=new Map<string,string>();
  for(const source of input.sources)for(const p of source.passages){
    for(const m of p.text.matchAll(/(\p{Lu}[\p{L}-]+) ["“](\p{Lu}[\p{L}-]+)["”] (\p{Lu}[\p{L}-]+)/gu)){
      result.set(m[2],m[1]);
      result.set(m[2]+" "+m[3],m[1]+" "+m[3]);
    }
  }
  return result;
}

export function roster(refs:Ref[],input?:Input){
  const scores=new Map<string,number>();
  const people=new Map<string,Role>();
  refs.forEach(({person,episode},i)=>{
    if(!person)return;
    const {name}=person;
    const role=person.role.replace(/^protagonist,?\s*/i,"").split(/[,;]/)[0].trim();
    if(!role||!isRole(role)||name.length<2||role.split(/\s+/).length>7||has(name).test(role)||/[;!\n]/.test(role))return;
    const proof=input?.sources.find(s=>s.episode===episode)?.passages.filter(p=>refs[i].ids.includes(p.id)).map(p=>p.text).join(" ").toLowerCase();
    const close=proof&&new RegExp(esc(name.split(" ")[0])+"[^.!?]{0,36}"+esc(role)+"|"+esc(role)+"[^.!?]{0,22}"+esc(name.split(" ")[0]),"i").test(proof);
    const explicit=proof&&(proof.includes(name.toLowerCase()+", a "+role.toLowerCase())||
      proof.includes(role.toLowerCase()+" "+name.toLowerCase())||proof.includes(name.toLowerCase()+" is a "+role.toLowerCase()));
    const score=(explicit?200:0)+(close?80:0)+(proof?.includes(role.toLowerCase())?50:0)+(proof?.includes(name.toLowerCase())?5:0)-role.split(" ").length;
    if(score>=(scores.get(name)??-Infinity)){
      scores.set(name,score);
      people.set(name,{name,role,ref:i+1,episode});
    }
  });
  return [...people.values()].sort((a,b)=>(scores.get(b.name)??0)-(scores.get(a.name)??0));
}
function alias(choices:Role[],name:string){
  const exact=choices.find(c=>c.name===name);
  if(exact)return exact;
  const matched=choices.filter(c=>c.name.split(" ").includes(name));
  if(matched.length===1)return matched[0];
}

// Link roles the writer actually used to checked evidence. Never splice a
// label into the prose, or add a new citation to a protected line.
export function bindRoles(story:Story,roles:Role[],refs:Ref[],editable?:Set<number>){
  const seen=new Set<string>(),cast:Person[]=[];
  const supplied=story.cast.filter(p=>p.name&&p.role);
  const forms=[...new Set(roles.flatMap(r=>[r.name,r.name.split(" ")[0]]))]
    .filter(n=>n.length>=2&&!n.endsWith(".")&&alias(roles,n)).sort((a,b)=>b.length-a.length);
  if(!forms.length)return;
  const word=new RegExp("(?<![\\p{L}\\p{N}])(?:"+forms.map(esc).join("|")+")(?![\\p{L}\\p{N}])","gu");
  const lines=[story.premise,...story.seasons.flatMap(s=>sentences(s.paragraph)),...sentences(story.whereYouLeftOff)];
  const closing=lines.length-sentences(story.whereYouLeftOff).length;
  for(const [i,text] of lines.entries()){
    for(const hit of text.matchAll(word)){
      const name=hit[0],entry=alias(roles,name)!;
      if(seen.has(entry.name)||seen.has(name))continue;
      seen.add(entry.name);
      seen.add(name);
      if(!name.includes(" ")||roles.filter(c=>c.name.startsWith(name.split(" ")[0]+" ")).length===1)seen.add(name.split(" ")[0]);
      const author=supplied.find(c=>c.name===name||c.name===entry.name);
      const left=text.slice(0,hit.index).trimEnd(),right=text.slice(hit.index+name.length);
      const match=[entry,...(author?[author]:[])].find(c=>{
        const role=esc(c.role.replace(/^(?:an?|the) /i,""));
        return new RegExp("(?:^|\\s)"+role+"$","i").test(left)||
          new RegExp("^\\s*(?:[,—:]\\s*|(?:is|was|works as|becomes)\\s+)(?:(?:a|an|the) )?"+role+"\\b","i").test(right);
      });
      if(!match)continue;
      cast.push({name,role:match.role});
      const current=story.sentenceRefs?.[i]??[];
      const stated=current.some(n=>refs[n-1].text.toLowerCase().includes(entry.role.toLowerCase()));
      if(i<closing&&(!editable||editable.has(i))&&!stated&&match===entry&&story.sentenceRefs&&!current.includes(entry.ref)){
        story.sentenceRefs[i]=[...current,entry.ref];
        story.sentenceEpisodes[i]=[...new Set(story.sentenceRefs[i].flatMap(n=>refs[n-1].ids.map(pid=>pid.split(".")[0])))];
      }
    }
  }
  for(const c of supplied)if(!cast.some(p=>p.name===c.name||p.name.startsWith(c.name+" ")||c.name.startsWith(p.name+" "))&&lines.some(t=>has(c.name).test(t)))cast.push(c);
  story.cast=cast;
}
