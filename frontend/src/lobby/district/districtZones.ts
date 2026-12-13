import {at,BUILDINGS,cellKey,validCell,NEIGHBORS,isGateway,visualHash,accessCity,accessLinks,zoneAccess,MAX_ZONE_DEPTH} from './districtModel';
import type {Cell,Kind,Lot} from './districtModel';
import type {World,Metrics,ConstructionOrder} from './districtEconomy';
import {parcelOf,parcelSize,cellTerrain} from './districtTerrain';
import {canUnlockBuilding,systemAvailable} from './districtFlow';
import {chapterCareer,chapterIndex} from './districtChapters';
import {jobsFor} from './districtNeighborhood';
import {recipes,GOODS} from './districtMarket';
import {projectRemaining} from './districtProjects';

export const ZONE_TYPES=['residential','commercial','industrial'] as const;
export type ZoneType=typeof ZONE_TYPES[number];
export type Density=1|2|3;
export type ZoneCell=Cell&{type:ZoneType;density:Density};
export type ZoneTool={type:ZoneType;density:Density}|{type:'remove'};
export type ZonePreview={tool:ZoneTool;cells:(Cell&{valid:boolean;unchanged?:boolean;reason?:'blocked'|'distance';depth?:number})[];count:number;unreachable?:number};
const POOLS:Record<ZoneType,Record<Density,readonly Kind[]>>={
 residential:{1:['house-a','house-b','house-c','house-e'],2:['house-d','house-f','house-g'],3:['apartment-tower','residential-skyscraper']},
 commercial:{1:['shop'],2:['office'],3:['office-tower','business-skyscraper']},
 industrial:{1:['workshop'],2:['factory','materials-plant'],3:['large-factory','metalworks','technology-plant']}
};
export function privateKind(kind:Kind){return ZONE_TYPES.some(t=>([1,2,3] as const).some(d=>POOLS[t][d].includes(kind)));}
export function zoneTypeFor(kind:Kind):ZoneType|undefined{return ZONE_TYPES.find(t=>([1,2,3] as const).some(d=>POOLS[t][d].includes(kind)));}
export function zoneUnlocked(w:World,type:ZoneType,density:Density){
 if(w.mode==='sandbox')return true;
 if(type==='industrial'&&!systemAvailable(w,'goods'))return false;
 if(density===1)return true;
 return chapterCareer(w)?chapterIndex(w)>=(density===2?(type==='industrial'?2:1):3):POOLS[type][density].some(k=>canUnlockBuilding(w,k));
}
export const zoneAt=(w:World,c:Cell)=>w.zones?.find(z=>cellKey(z)===cellKey(c));
export function clearZones(w:World,keys:ReadonlySet<string>):World{
 if(!w.zones?.some(z=>keys.has(cellKey(z))))return w;
 return {...w,zones:w.zones.filter(z=>!keys.has(cellKey(z)))};
}
const owns=(w:World,c:Cell)=>validCell(c,w.size)&&w.parcels.includes(parcelOf(c,parcelSize(w)));
export const zoneDepth=(w:World,c:Cell)=>accessLinks(accessCity(w.city,w.zones)).get(cellKey(c))?.depth;
export function planZone(w:World,a:Cell,b:Cell,tool:ZoneTool):ZonePreview{
 const cells:ZonePreview['cells']=[];if(!validCell(a,w.size)||!validCell(b,w.size))return {tool,cells,count:0};
 const existing=new Map((w.zones??[]).map(z=>[cellKey(z),z])),pending=new Map((w.construction??[]).map(o=>[cellKey(o.lot),o.lot]));
 // Farms reserve 3x3; placement of any pending infrastructure takes priority.
 const farmPending=new Set<string>();for(const o of w.construction??[])if(o.lot.kind==='farm')for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++)farmPending.add(cellKey({x:o.lot.x+dx,z:o.lot.z+dz}));
 let count=0;
 for(let z=Math.min(a.z,b.z);z<=Math.max(a.z,b.z);z++)for(let x=Math.min(a.x,b.x);x<=Math.max(a.x,b.x);x++){
  const c={x,z},key=cellKey(c),old=existing.get(key),lot=at(w.city,c)??pending.get(key);
  let valid=false,unchanged=false;
  if(tool.type==='remove')valid=!!old&&owns(w,c);
  else if(zoneUnlocked(w,tool.type,tool.density)&&owns(w,c)&&!isGateway(c,w.size)&&!farmPending.has(key)&&(!lot||lot.developer===true&&zoneTypeFor(lot.kind)===tool.type)){
   const t=cellTerrain(w,c);unchanged=t.buildable&&!t.wet&&!!old&&old.type===tool.type&&old.density===tool.density;valid=t.buildable&&!t.wet&&!unchanged;
  }
  cells.push({...c,valid,...(unchanged?{unchanged:true}:{}),...(!valid&&!unchanged?{reason:'blocked' as const}:{})});
 }
 if(tool.type==='remove')return {tool,cells,count:cells.filter(c=>c.valid).length};
 // Evaluate the entire prospective rectangle together. Existing designations
 // provide continuity, but pending municipal footprints are excluded.
 const prospective=new Map(existing);
 for(const c of cells)if(c.valid||c.unchanged)prospective.set(cellKey(c),{x:c.x,z:c.z,type:tool.type,density:tool.density});
 const links=zoneAccess(w.city,[...prospective.values()].filter(c=>!farmPending.has(cellKey(c))&&(!pending.has(cellKey(c))||pending.get(cellKey(c))!.developer)));
 let unreachable=0;
 for(const c of cells){if(!c.valid&&!c.unchanged)continue;const depth=links.get(cellKey(c))?.depth;
  if(depth===undefined||depth>MAX_ZONE_DEPTH){c.valid=false;c.unchanged=false;c.reason='distance';unreachable++;}
  else {c.depth=depth;if(c.valid)count++;}
 }
 return {tool,cells,count,unreachable};
}
export function paintZone(w:World,a:Cell,b:Cell,tool:ZoneTool):World{
 const plan=planZone(w,a,b,tool);if(!plan.count)return w;
 const zones=new Map((w.zones??[]).map(z=>[cellKey(z),z]));
 const removed=new Set<string>();
 for(const c of plan.cells)if(c.valid){const key=cellKey(c);if(tool.type==='remove'){zones.delete(key);removed.add(key);}else zones.set(key,{x:c.x,z:c.z,type:tool.type,density:tool.density});}
 // Dezoning cancels only unfinished private development, never completed buildings.
 const construction=w.construction?.filter(o=>{if(!o.lot.developer)return true;const key=cellKey(o.lot),z=zones.get(key);return !removed.has(key)&&!!z&&POOLS[z.type][z.density].includes(o.lot.kind);});
 return {...w,zones:[...zones.values()],...(construction?{construction}:{})};
}
export function decodeZones(raw:unknown,w:World):ZoneCell[]|null{
 if(!Array.isArray(raw)||raw.length>w.size**2)return null;const result:ZoneCell[]=[],seen=new Set<string>();
 for(const z of raw){if(!z||!owns(w,z)||!ZONE_TYPES.includes(z.type)||![1,2,3].includes(z.density)||!zoneUnlocked(w,z.type,z.density)||seen.has(cellKey(z))||isGateway(z,w.size))return null;
 const t=cellTerrain(w,z),lot=at(w.city,z);if(!t.buildable||t.wet||lot&&(!lot.developer||zoneTypeFor(lot.kind)!==z.type))return null;seen.add(cellKey(z));result.push({x:z.x,z:z.z,type:z.type,density:z.density});}
 return result;
}
const definition=(k:Kind)=>BUILDINGS.find(b=>b.id===k)!;
const available=(w:World,z:ZoneCell)=>POOLS[z.type][z.density].filter(k=>canUnlockBuilding(w,k));
const candidateKind=(w:World,z:ZoneCell,m:Metrics):Kind|undefined=>{
 const choices=available(w,z);if(!choices.length)return;
 if(z.type==='industrial'){
  // Favor the unlocked recipe whose output is currently short; no automatic warehouses or farms.
  return [...choices].sort((a,b)=>shortage(w,b,m)-shortage(w,a,m)||definition(a).cost-definition(b).cost)[0];
 }
 return choices[0];
};
function shortage(w:World,k:Kind,m:Metrics){const r=recipes[k];if(!r)return 0;const project=w.projects?.active;return GOODS.reduce((n,g)=>{if(!r.output[g])return n;const flow=m.market.goods[g],local=Math.max(0,flow.demand+flow.industrialUse-flow.production),regional=project&&!w.projects?.paused?Math.min(40,Math.max(0,projectRemaining(w,project,g)-flow.stock)/6):0;return n+local+regional;},0);}
export function zoneStatus(w:World,z:ZoneCell,m:Metrics):'built'|'building'|'road'|'demand'|'ready'{
 if(at(w.city,z))return 'built';if(!zoneDepth(w,z))return 'road';if(w.construction?.some(o=>cellKey(o.lot)===cellKey(z)))return 'building';
 return candidateKind(w,z,m)&&demandFor(w,z.type,m)>0?'ready':'demand';
}
function demandFor(w:World,type:ZoneType,m:Metrics){
 const pending=(w.construction??[]).filter(o=>zoneTypeFor(o.lot.kind)===type);
 if(type==='residential'){
  const capacity=m.capacity+pending.reduce((n,o)=>n+definition(o.lot.kind).capacity,0);
  // Bootstrap a small settlement, then avoid accumulating empty houses.
  return capacity<36?100:Math.max(0,m.market.demand.residential-45)*Math.max(0,1-(capacity-w.population)/Math.max(12,capacity*.45));
 }
 const jobs=pending.reduce((n,o)=>n+jobsFor(o.lot.kind),0),vacant=m.population.vacancies+jobs;
 if(type==='commercial'){
  if(m.capacity>=8&&!w.city.some(l=>zoneTypeFor(l.kind)==='commercial')&&!pending.length)return 100;
  return w.population>=8&&m.population.unemployed>0&&vacant<Math.max(6,m.workers*.20)?Math.max(m.market.demand.commercial,m.population.unemployed>0?65:0):0;
 }
 return systemAvailable(w,'goods')&&w.population>=24&&m.population.unemployed>0&&vacant<Math.max(8,m.workers*.25)?Math.max(m.market.demand.industrial,m.population.unemployed>0?55:0):0;
}
export function growZones(w:World,m:Metrics):World{
 if(!w.zones?.length)return w;
 let next=w;
 // One new private building at most per six simulated seconds; concurrent sites
 // scale slowly with city size. No forced construction merely because land is zoned.
 const orders=w.construction??[],privateOrders=orders.filter(o=>o.lot.developer);
 if(privateOrders.length<Math.min(6,1+Math.floor(w.population/180))){
  const occupied=new Set(orders.flatMap(o=>o.lot.kind==='farm'?Array.from({length:9},(_,i)=>cellKey({x:o.lot.x+i%3-1,z:o.lot.z+Math.floor(i/3)-1})): [cellKey(o.lot)])),links=accessLinks(accessCity(w.city,w.zones));
  const demands=Object.fromEntries(ZONE_TYPES.map(t=>[t,demandFor(w,t,m)])) as Record<ZoneType,number>;
  let best:{lot:Lot;score:number}|undefined;
  for(const z of w.zones){
   if(!demands[z.type]||at(w.city,z)||occupied.has(cellKey(z))||!links.has(cellKey(z)))continue;
   const kind=candidateKind(w,z,m);if(!kind)continue;
   const neighbors=NEIGHBORS.map(n=>at(w.city,{x:z.x+n.x,z:z.z+n.z}));
   const green=neighbors.filter(n=>n&&definition(n.kind).category==='nature').length,industry=neighbors.filter(n=>n&&zoneTypeFor(n.kind)==='industrial').length;const score=demands[z.type]+(MAX_ZONE_DEPTH+1-links.get(cellKey(z))!.depth)*4+neighbors.filter(n=>n&&zoneTypeFor(n.kind)===z.type).length*2+(z.type==='residential'?green*4-industry*5:0)+(visualHash(z.x,z.z)%100)/100;
   if(!best||score>best.score)best={lot:{x:z.x,z:z.z,kind,rotation:0,developer:true},score};
  }
  if(best){const duration=definition(best.lot.kind).cost>=2000?8:3;const order:ConstructionOrder={lot:best.lot,readyAt:w.seconds+duration};next={...w,construction:[...orders,order]};}
 }
 return next;
}
// Density is an explicit ceiling AND family, not a ladder that forces every
// detached home into a skyscraper. Upgrades stay within the designated pool.
export function upgradeZones(w:World,m:Metrics):World{
 if(!(w.autoDevelopment??w.mode==='career')||!w.zones?.length)return w;
 const zones=new Map(w.zones.map(z=>[cellKey(z),z]));
 let best:{lot:Lot;kind:Kind;score:number}|undefined;
 for(const lot of w.city){if(!lot.developer)continue;const key=cellKey(lot),z=zones.get(key);if(!z||!zoneDepth(w,z))continue;
  const pool=available(w,z),current=pool.indexOf(lot.kind);
  // Allow moving up into a deliberately rezoned higher density, never downgrade.
  const kind=current<0?pool.find(k=>definition(k).cost>definition(lot.kind).cost):pool[current+1];
  if(!kind)continue;
  const h=m.population.homes.get(key),job=m.population.workplaces.get(key);
  const local=m.urban.values.get(key)??(m.happiness-5);
  const localUtility=m.utilities.lots.get(key);if(m.happiness<78||local<68||m.utilities.quality<.80||(localUtility&&Math.min(localUtility.power,localUtility.water)<.75))continue;
  if(h){if(h.residents<h.capacity*.9||m.market.demand.residential<55)continue;}
  else if(job){if(job.filled<job.jobs*.9||m.population.unemployed<Math.min(8,Math.max(2,jobsFor(kind)-job.jobs)))continue;}
  else continue;
  if(!best||local>best.score)best={lot,kind,score:local};
 }
 return best?{...w,city:w.city.map(l=>l===best!.lot?{...l,kind:best!.kind}:l)}:w;
}
