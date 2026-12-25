import {existsSync,mkdirSync,readFileSync,renameSync,statSync,writeFileSync} from "node:fs";
import {join} from "node:path";
import {gunzipSync,gzipSync} from "node:zlib";
import {setStore} from "./fetch";

// Keep a large import's responses in an ignored folder, not in the database.
// The one-second gap per host then applies within this process only, so run one import at a time.
export function cacheIn(folder:string){
  mkdirSync(folder,{recursive:true});
  const path=(key:string)=>join(folder,key+".gz");
  setStore({
    async read(key){
      const file=path(key);
      if(!existsSync(file)||Date.now()-statSync(file).mtimeMs>7*86400000)return;
      return JSON.parse(gunzipSync(readFileSync(file)).toString());
    },
    async save(key,data){
      writeFileSync(path(key)+".tmp",gzipSync(JSON.stringify(data)));
      renameSync(path(key)+".tmp",path(key));
    },
    async acquire(){return async()=>{};},
  });
}
