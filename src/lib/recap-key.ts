import {createHash} from "node:crypto";
import {pipelineId} from "../../scripts/recap/build-hash";
import {generator,verifier,recapVersion,compactVersion} from "./recap-version";
import {episodeId,type Choice} from "./catalog";
import type {Input} from "../../scripts/recap/sources";

const build=process.env.LASTTIME_PIPELINE_ID||pipelineId();
export function fingerprint(input:Input,pipeline=build,models=[generator,verifier] as string[]){
  const hash=createHash("sha256");
  hash.update(JSON.stringify([pipeline,models,input.stop.show]));
  // Only the actual eligible passages, identities and credits can affect a saved copy.
  for(const s of input.sources)hash.update(JSON.stringify([s.episode,s.passages,s.credits]));
  return hash.digest("hex");
}
export function cacheKey(q:Choice,hash:string){
  if(!/^[a-f0-9]{64}$/.test(hash))throw Error("Missing source fingerprint");
  return [q.length==="short"?compactVersion:recapVersion,hash,q.slug,episodeId(q),q.length].join("-");
}
export function choiceFromKey(key:string):Choice|undefined{
  const match=key.match(/-([a-f0-9]{64})-([a-z0-9-]+)-S(\d+)E(\d+)-(short|standard|detailed)$/);
  if(!match)return;
  const q={slug:match[2],season:Number(match[3]),episode:Number(match[4]),length:match[5] as Choice["length"]};
  if(key===cacheKey(q,match[1]))return q;
}
