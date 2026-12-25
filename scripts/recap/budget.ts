import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { cost, type Model } from "./engine";

// All prices in engine.cost are exact in billionths of a dollar. Keep
// interrupted calls reserved until their usage can be reconciled.
const units = 1e9;

type Entry = { key:string; group:string; spent:number; holds:number[]; status:string; ms?:number; reason?:string };
export class BudgetStop extends Error {}

export function maximum(model:Model, request:{max_tokens:number}) {
  // One token per UTF-8 byte, including schema, plus framing allowance.
  // Price every input token as a cache write and assume full output.
  return Math.ceil(units*cost({input_tokens:0,cache_creation_input_tokens:
    Buffer.byteLength(JSON.stringify(request))+4096,output_tokens:request.max_tokens},model));
}

// Every paid script needs a cap that the owner approved for that run. It covers
// everything already recorded in the script's ledger.
export function approvedCap(max:number,args=process.argv){
  const cap=Number(args.find(a=>a.startsWith("--cap="))?.slice(6));
  if(!Number.isFinite(cap)||cap<=0||cap>max)
    throw new Error("This spends money. Add --cap=USD with the approved amount, up to "+max+".");
  return cap;
}

export class Ledger {
  readonly entries:Entry[];
  private readonly cap:number;
  constructor(private path?:string,limit=2){
    if(!Number.isFinite(limit)||limit<=0||limit>5)throw new BudgetStop();
    this.cap=Math.floor(limit*units);
    this.entries=path && existsSync(path) ? JSON.parse(readFileSync(path,"utf8")) : [];
  }
  private save() {
    if(!this.path) return;
    writeFileSync(this.path+".tmp",JSON.stringify(this.entries,null,2)+"\n",{flush:true});
    // On Windows an indexer or a concurrent reader can briefly deny a
    // rename. Keep the atomic replacement and fail closed on lasting errors.
    for(let i=0;;i++){
      try{renameSync(this.path+".tmp",this.path);return;}
      catch(error){
        if(process.platform!=="win32"||i>=6||!["EPERM","EBUSY","EACCES"].includes((error as NodeJS.ErrnoException).code??""))throw error;
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,20*2**i);
      }
    }
  }
  get total(){return this.entries.reduce((sum,e)=>sum+e.spent,0);}
  get held(){return this.entries.flatMap(e=>e.holds).reduce((a,b)=>a+b,0);}
  start(key:string,group:string){
    const row:Entry={key,group,spent:0,holds:[],status:"active"};
    this.entries.push(row);
    this.save();
    return row;
  }
  reserve(row:Entry,amount:number) {
    if(!Number.isSafeInteger(amount) || amount<=0 || this.total+this.held+amount>this.cap) throw new BudgetStop();
    const index=row.holds.push(amount)-1;
    this.save();
    return (usd:number)=>{
      const spent=Math.round(usd*units);
      if(!row.holds[index] || !Number.isSafeInteger(spent) || spent<0) throw new Error("Invalid settlement");
      row.spent+=spent;
      row.holds[index]=0;
      this.save();
      if(spent>amount) throw new BudgetStop();
    };
  }
  finish(row:Entry,status:string,ms:number,reason?:string) {
    Object.assign(row,{status,ms,reason});
    this.save();
    console.log(row.key,row.status,reason??"",ms+"ms","$"+(row.spent/units).toFixed(8),
      "total $"+(this.total/units).toFixed(8),"reserved $"+(this.held/units).toFixed(8));
  }
}
