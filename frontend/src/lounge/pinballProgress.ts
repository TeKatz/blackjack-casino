import type {Hit,TableId} from './pinballPhysics';

export const pinballTables=['foundry','overdrive','orrery'] as const;
const fields=['foundry-balls','overdrive-balls','orrery-balls','foundry-score','overdrive-score','orrery-score','foundry-best-ball','overdrive-best-ball','orrery-best-ball','hits','bumpers','targets','boosts','portals','novas','best-chain'] as const;
type Fact=typeof fields[number];
export type PinballFacts=Record<Fact,number>;
const limit=1_000_000_000_000;
const empty=()=>Object.fromEntries(fields.map(k=>[k,0])) as PinballFacts;
const key=(owner:string)=>'midnight.pinball.progress.v1.'+owner;
export function mergePinballFacts(current:PinballFacts,raw:unknown):PinballFacts{
 const next={...current};
 if(!raw||typeof raw!=='object')return next;
 for(const k of fields){const v=(raw as Record<string,unknown>)[k];if(typeof v==='number'&&Number.isSafeInteger(v)&&v>=0&&v<=limit)next[k]=Math.max(next[k],v);}
 return next;
}
export function loadPinballFacts(owner:string,native?:unknown){
 let facts=mergePinballFacts(empty(),native);
 try{const raw=localStorage.getItem(key(owner));if(raw&&raw.length<8192)facts=mergePinballFacts(facts,JSON.parse(raw));}catch{/* native watermarks remain available */}
 return facts;
}
export function samePinballFacts(a:PinballFacts,b:unknown){return fields.every(k=>a[k]===(typeof b==='object'&&b?(b as Record<string,unknown>)[k]??0:0));}
export function persistPinballFacts(owner:string,facts:PinballFacts){try{localStorage.setItem(key(owner),JSON.stringify(facts));}catch{/* still report to the native host */}}
export function reportPinballFacts(owner:string,facts:PinballFacts){try{window.chrome?.webview?.postMessage({type:'lounge.pinball.observe',version:1,owner,facts});}catch{/* retry on next mount or flush */}}
export function recordPinballHit(facts:PinballFacts,table:TableId,hit:Hit,points:number,ballScore:number,chain:number){
 const add=(k:Fact,value=1)=>{facts[k]=Math.min(limit,facts[k]+value);};
 if(hit.kind==='drain')add(`${table}-balls`);
 if(points<=0)return;
 add(`${table}-score`,points);facts[`${table}-best-ball`]=Math.min(limit,Math.max(facts[`${table}-best-ball`],ballScore));
 add('hits');facts['best-chain']=Math.max(facts['best-chain'],chain);
 if(hit.kind==='bumper'||hit.kind==='nova')add('bumpers');
 if(hit.kind==='target')add('targets');
 if(hit.kind==='boost')add('boosts');
 if(hit.kind==='portal')add('portals');
 if(hit.kind==='nova')add('novas');
}
