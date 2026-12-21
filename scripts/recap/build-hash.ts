import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";

// Next embeds this at build time. The CLI hashes the same files directly.
// Newlines are normalized so Windows seed scripts agree with Linux builds.
export function pipelineId(){
  const hash=createHash("sha256");
  for(const path of ["scripts/recap/story.ts","scripts/recap/roles.ts","scripts/recap/messages.ts","scripts/recap/notes.ts",
    "scripts/recap/sources.ts","scripts/sources/parse.ts","scripts/recap/characters.ts","src/lib/recap-version.ts"]){
    hash.update(path).update(readFileSync(path,"utf8").replaceAll("\r\n","\n"));
  }
  return hash.digest("hex");
}
