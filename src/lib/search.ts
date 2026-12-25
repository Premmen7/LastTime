function words(value:string) {
  return value.normalize("NFKD").toLowerCase().replace(/[\p{M}'’]/gu,"")
    .split(/[^\p{L}\p{N}]+/u).filter(Boolean);
}

// Edit distance including adjacent key transpositions.
function distance(a:string,b:string) {
  const rows=[Array.from({length:b.length+1},(_,i)=>i)];
  for(let i=1;i<=a.length;i++) {
    const row=[i], prev=rows[i-1];
    for(let j=1;j<=b.length;j++) {
      row[j]=Math.min(prev[j]+1,row[j-1]+1,prev[j-1]+Number(a[i-1]!==b[j-1]));
      if(i>1 && j>1 && a[i-1]===b[j-2] && a[i-2]===b[j-1])
        row[j]=Math.min(row[j],rows[i-2][j-2]+1);
    }
    rows.push(row);
  }
  return rows[a.length][b.length];
}

export function searchShows<T extends {name:string;films?:string[]|null}>(items:readonly T[],query:string) {
  const needle=words(query).join("").slice(0,100);
  const exact=items.filter(item=>[item.name,...item.films??[]].some(name=>words(name).join("").includes(needle)));
  if(exact.length) return {matches:exact,suggestions:[]};
  const ranked=items.map(item=>{
    const terms=[item.name,...item.films??[]].flatMap(name=>{
      const parts=words(name);
      return [parts.join(""),...parts];
    });
    return {item,edits:Math.min(...terms.map(term=>distance(needle,term)))};
  }).sort((a,b)=>a.edits-b.edits);
  const limit=needle.length<4 ? 0 : needle.length<9 ? 1 : 2;
  const matches=ranked.filter(r=>r.edits<=limit).map(r=>r.item);
  return {matches,suggestions:matches.length ? [] : ranked.slice(0,3).map(r=>r.item)};
}
