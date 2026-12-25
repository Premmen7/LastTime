import type {Choice} from "../../src/lib/catalog";

// Keep the original request lengths for replay of archived checker decisions.
export const archivedCases:Choice[]=[
  {slug:"the-bear",season:1,episode:8,length:"standard"},
  {slug:"breaking-bad",season:4,episode:10,length:"standard"},
  {slug:"breaking-bad",season:5,episode:8,length:"short"},
  {slug:"severance",season:2,episode:7,length:"standard"},
  {slug:"baby-reindeer-52426",season:1,episode:7,length:"standard"},
  {slug:"watchmen-29575",season:1,episode:9,length:"standard"},
  {slug:"the-bear",season:1,episode:8,length:"standard"},
];

// A short series and the longest one, 22 films. Stop 7 stays the cached repeat of stop 1.
export const filmCases:Choice[]=[
  {slug:"dune-films",season:2,episode:1,length:"standard"},
  {slug:"marvel-infinity-saga-films",season:3,episode:10,length:"standard"},
];

export const benchmarkLengths=["standard","detailed","short"] as const;
export function benchmarkCases(lengths:readonly Choice["length"][]=benchmarkLengths){
  return [...archivedCases,...filmCases].flatMap((stop,index)=>lengths.map(length=>({
    number:index+1,choice:{...stop,length},
  })));
}
// The older scripts read saved shows only.
export const cases=benchmarkCases().map(c=>c.choice).filter(c=>!filmCases.some(f=>f.slug===c.slug));
