import {isRole} from "./characters";
import type {Person} from "./notes";
import type {Story} from "./story";
import {sentences,type Input} from "./sources";

export type Ref={text:string;episode:string;ids:string[];person?:Person};
export type Role=Person&{ref:number;episode:string};
const esc=(s:string)=>s.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
const has=(name:string)=>new RegExp("(?<![\\p{L}\\p{N}])"+esc(name)+"(?![\\p{L}\\p{N}])","u");

// Cast entries have passed the same note check as events. Never invent a
// role from an action, or copy one from the writer's draft.
export function roster(refs:Ref[],input:Input){
  const roles:Role[]=[];
  refs.forEach(({person,episode,ids},i)=>{
    if(!person)return;
    const {name,role}=person;
    if(!isRole(role)||name.length<2||role.split(/\s+/).length>7||has(name).test(role)||
      /[,;!\n]|^(?:he|she|they|his|her|their|unknown|protagonist)\b/i.test(role))return;
    // Prefer omitting a label to attaching an occupation mentioned elsewhere
    // in the passage to the wrong person.
    const proof=input.sources.find(s=>s.episode===episode)?.passages.filter(p=>ids.includes(p.id)).map(p=>p.text).join(" ")??"";
    const noun=esc(role.replace(/^(an?|the) /i,""));
    const who=esc(name);
    const direct=new RegExp("\\b(?:"+who+"(?:,| is| was| works as)? (?:(?:an?|the) )?"+noun+"|"+noun+"[,]? "+who+")\\b","i");
    if(direct.test(proof))
      roles.push({name,role,ref:i+1,episode});
  });
  return roles;
}

// Attach only at unambiguous first mentions, before Sonnet sees the text.
// A possessive, existing introduction or uncertain alias is left untouched.
export function bindRoles(story:Story,roles:Role[],refs:Ref[]){
  const seen=new Set<string>();
  const forms=new Map<string,Role[]>();
  for(const r of roles)for(const name of new Set([r.name,r.name.split(" ")[0]])){
    if(name.length>1&&!name.endsWith("."))forms.set(name,[...forms.get(name)??[],r]);
  }
  for(const [n,choices] of forms){
    const full=new Set(choices.map(c=>c.name).filter(v=>v!==n));
    if(full.size>1)forms.delete(n);
  }
  if(!forms.size)return;
  const word=new RegExp("(?<![\\p{L}\\p{N}])(?:"+[...forms.keys()].sort((a,b)=>b.length-a.length).map(esc).join("|")+")(?![\\p{L}\\p{N}])","gu");
  let cursor=0;
  function introduce(text:string,ending=false){
    const i=cursor++;
    const ids=story.sentenceRefs![i];
    const last=Math.max(...ids);
    const edits:{at:number;value:string}[]=[];
    for(const h of text.matchAll(word)){
      const name=h[0],short=name.split(" ")[0];
      if(seen.has(short))continue;
      seen.add(short);
      const choices=forms.get(name)!.filter(r=>story.sentenceEpisodes[i].includes(r.episode)||(!ending&&r.ref<=last));
      const selected=choices.findLast(r=>story.sentenceEpisodes[i].includes(r.episode))??choices.at(-1);
      if(!selected)continue;
      const {role,ref}=selected;
      story.cast.push({name,role});
      const start=h.index!,at=start+name.length,left=text.slice(0,start),right=text.slice(at);
      const occupation=role.split(/\s+(?:of|at|in|for)\s+/i)[0].replace(/^(?:an?|the) /i,"");
      if(text.toLowerCase().includes(occupation.toLowerCase())||
        /^(?:['’]|,|[—:(]|\s+(?:is|was|works|becomes|[A-Z]))/.test(right)||
        /(?:['’]s|\b(?:an?|the|his|her|their|named|called|as)\s+\w+|\b(?:Dr|Mr|Ms|Mrs)\.)\s+$/i.test(left)||
        text.toLowerCase().includes(role.toLowerCase())||/['’]s\b/.test(role)&&!left.includes(role.split(/['’]/)[0]))continue;
      if(/\b(?:chief|doctor|dr|detective|agent|inspector|professor|officer|senator|captain|sergeant|chef)\.?\s+$/i.test(left))continue;
      const label=/^(?:an?|the)\s|['’]s\b/i.test(role)?role:(/^[aeiou]/i.test(role)?"an ":"a ")+role;
      edits.push({at,value:", "+label+(/^[.!?]/.test(right)?"":",")});
      if(!ids.includes(ref))story.sentenceRefs![i]=[...story.sentenceRefs![i],ref];
    }
    for(const e of edits.reverse())text=text.slice(0,e.at)+e.value+text.slice(e.at);
    story.sentenceEpisodes[i]=[...new Set(story.sentenceRefs![i].flatMap(id=>refs[id-1].ids.map(pid=>pid.split(".")[0])))];
    return text;
  }
  if(story.premise)story.premise=introduce(story.premise);
  for(const s of story.seasons)s.paragraph=sentences(s.paragraph).map(t=>introduce(t)).join(" ");
  story.whereYouLeftOff=sentences(story.whereYouLeftOff).map(t=>introduce(t,true)).join(" ");
}
