import {railPlan} from './districtRail';
import {waterPlan} from './districtWater';
// Phase II-V civic landmarks. Sites are chosen by the player, saved and never bulldoze
// existing cities. Construction uses simulation seconds, not wall-clock time.
import {EARLY_LANDMARKS,earlySpec,earlyCells,accessCity,accessRoadKeys,networkCity,cellKey,at,isUtility,UTILITY_RULES,isPublicRoute,farmCells,stationLots,isRailStation} from './districtModel';
import type {EarlyId,Cell,Lot} from './districtModel';
import {cellTerrain,terrainHeight,parcelOf,parcelSize} from './districtTerrain';
import {bridgeReserved,damReserved,hubReserved} from './districtLandmarks';
import type {World,Metrics,Placement} from './districtEconomy';
import {trafficGraph} from './districtTraffic';
import {busPlan} from './districtBus';
import type {BusLine} from './districtBus';
export type EarlySite=Cell&{paid:number;progress:number;placed?:true;completedAt?:number;visits?:number};
export type EarlyState=Partial<Record<EarlyId,EarlySite|null>>;
export const earlyAvailable=(w:World,id:EarlyId)=>w.mode==='sandbox'||Math.max(w.chapter??w.rank,w.legacyChapter??0)>=earlySpec(id)!.phase;
export const earlyComplete=(id:EarlyId,s:EarlySite|null|undefined)=>!!s&&s.progress>=earlySpec(id)!.duration&&s.completedAt!==undefined;
export const earlyActive=(w:World)=>EARLY_LANDMARKS.filter(p=>{const s=w.landmarkEarly?.[p.id];return !!s&&s.paid>0&&!earlyComplete(p.id,s);});
export function earlyReserved(w:Pick<World,'landmarkEarly'>,c:Cell){
 return EARLY_LANDMARKS.some(p=>{const s=w.landmarkEarly?.[p.id],r=(p.size-1)/2;return !!s&&Math.abs(c.x-s.x)<=r&&Math.abs(c.z-s.z)<=r;});
}
export function earlyAt(w:World,c:Cell){return EARLY_LANDMARKS.find(p=>{const s=w.landmarkEarly?.[p.id],r=(p.size-1)/2;return !!s&&Math.abs(c.x-s.x)<=r&&Math.abs(c.z-s.z)<=r;})?.id;}
const key=(c:Cell)=>c.x+':'+c.z;
function occupied(w:World){const s=new Set(w.city.map(key));for(const c of w.zones??[])s.add(key(c));for(const o of w.construction??[])for(const c of o.lot.kind==='farm'?farmCells(o.lot):isRailStation(o.lot.kind)?stationLots(o.lot):[o.lot])s.add(key(c));return s;}
function validSite(w:World,id:EarlyId,s:Cell,used:Set<string>,done=false){
 const p=earlySpec(id)!,cells=earlyCells(s,p.size);
 if(!Number.isInteger(s.x)||!Number.isInteger(s.z))return false;
 for(const c of cells){
  if(c.x<1||c.z<1||c.x>=w.size-1||c.z>=w.size-1||isPublicRoute(c,w.size)||bridgeReserved(w,c)||damReserved(w,c)||hubReserved(w,c)||earlyReserved(w,c)||used.has(key(c))&&!(done&&key(c)===key(s))||!cellTerrain(w,c).buildable)return false;
 }
 const heights=cells.map(c=>terrainHeight(w,c.x,c.z));
 return Math.max(...heights)-Math.min(...heights)<=(id==='landmark-quarry'||id==='landmark-observatory'?.48:.29);
}
// Old automatically reserved but unfunded plots are released. A manual
// reservation carries an explicit marker so it survives future saves.
export function ensureEarlySites(w:World):World{
 if(!w.landmarkEarly)return {...w,landmarkEarly:{}};
 const entries=Object.entries(w.landmarkEarly).filter(([,s])=>!!s&&(s.paid>0||s.placed===true));
 return entries.length===Object.keys(w.landmarkEarly).length?w:{...w,landmarkEarly:Object.fromEntries(entries) as EarlyState};
}
const placementCache=new WeakMap<World,Set<string>>();
export function earlyPlacement(w:World,id:EarlyId,cell:Cell):Placement{
 const spec=earlySpec(id);
 if(!spec||!earlyAvailable(w,id)||w.landmarkEarly?.[id])return 'locked';
 if(!Number.isInteger(cell.x)||!Number.isInteger(cell.z)||cell.level)return 'outside';
 let used=placementCache.get(w);if(!used){used=occupied(w);placementCache.set(w,used);}
 const cells=earlyCells(cell,spec.size);
 for(const tile of cells){
  if(tile.x<1||tile.z<1||tile.x>=w.size-1||tile.z>=w.size-1)return 'outside';
  if(!w.parcels.includes(parcelOf(tile,parcelSize(w))))return 'land';
  if(isPublicRoute(tile,w.size)||bridgeReserved(w,tile)||damReserved(w,tile)||hubReserved(w,tile)||earlyReserved(w,tile)||used.has(key(tile)))return 'occupied';
  const t=cellTerrain(w,tile);if(t.wet)return 'water';if(!t.buildable)return 'slope';
 }
 return validSite(w,id,cell,used)?'ok':'slope';
}
export function placeEarlySite(w:World,id:EarlyId,cell:Cell):World{
 if(earlyPlacement(w,id,cell)!=='ok')return w;
 return {...w,landmarkEarly:{...w.landmarkEarly,[id]:{x:cell.x,z:cell.z,paid:0,progress:0,placed:true}}};
}
export function removeEarlySite(w:World,id:EarlyId):World{
 const s=w.landmarkEarly?.[id];if(!s||s.paid>0||earlyComplete(id,s))return w;
 const state={...w.landmarkEarly};delete state[id];return {...w,landmarkEarly:state};
}
export function decodeEarly(w:World,raw:unknown):EarlyState|null{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return null;
 const result:EarlyState={},used=occupied(w);
 for(const [id,value] of Object.entries(raw)){
  const p=earlySpec(id);if(!p)return null;
  if(value===null)continue;
  if(!value||typeof value!=='object')return null;
  const s=value as EarlySite,done=earlyComplete(p.id,s),first=p.id==='landmark-observatory'?1200:p.cost;
  if(s.placed!==undefined&&s.placed!==true)return null;
  if(s.paid===0&&s.progress===0&&s.completedAt===undefined&&s.visits===undefined&&s.placed!==true)continue;
  if(!Number.isFinite(s.paid)||![0,first,p.cost].includes(s.paid)||!Number.isFinite(s.progress)||s.progress<0||s.progress>p.duration||s.paid===0&&s.progress!==0||s.paid<p.cost&&s.progress>p.duration/2||(s.progress===p.duration)!==done||s.completedAt!==undefined&&(!done||!Number.isFinite(s.completedAt)||s.completedAt<0||s.completedAt>w.seconds)||s.visits!==undefined&&(p.id!=='landmark-observatory'||!done||!Number.isSafeInteger(s.visits)||s.visits<0||s.visits>1e9)||!validSite({...w,landmarkEarly:result},p.id,s,used,done))return null;
  if(!earlyOwns(w,p.id,s))return null;
  if(done&&at(w.city,s)?.kind!==p.id)return null;
  result[p.id]={x:s.x,z:s.z,paid:s.paid,progress:s.progress,...(s.placed===true?{placed:true as const}:{}),...(s.completedAt!==undefined?{completedAt:s.completedAt}:{}),...(s.visits!==undefined?{visits:s.visits}:{})};
 }
 for(const l of w.city){const p=earlySpec(l.kind);if(p&&(!earlyComplete(p.id,result[p.id])||key(l)!==key(result[p.id]!)))return null;}
 return result;
}
export const earlyOwns=(w:World,id:EarlyId,s:EarlySite)=>earlyCells(s,earlySpec(id)!.size).every(c=>w.parcels.includes(parcelOf(c,parcelSize(w))));
export const earlyBusLines=(_s:Cell,lines:readonly BusLine[])=>new Set(lines.map(l=>l.key)).size;
export function earlyRequirements(w:World,id:EarlyId,m:Metrics,lines?:readonly BusLine[],roadBudget=250){
 const s=w.landmarkEarly?.[id];if(!s)return {owned:false,road:false,water:false,buses:0,ready:false};
 const city=accessCity(w.city,w.zones),lot:Lot={x:s.x,z:s.z,rotation:0,kind:id},roads=accessRoadKeys(city,lot),owned=earlyOwns(w,id,s),road=roads.length>0;
 let water=true,buses=0;
 if(id==='landmark-botanical-garden'){
  const graph=trafficGraph(networkCity(city,w.size)),groups=new Set(roads.map(k=>graph.roads.get(k)?.component).filter(v=>v!==undefined));
  water=city.some(l=>isUtility(l.kind)&&UTILITY_RULES[l.kind].water>0&&(m.utilities.facilities.get(cellKey(l))?.capacity.water??0)>0&&accessRoadKeys(city,l).some(k=>(()=>{const component=graph.roads.get(k)?.component;return component!==undefined&&groups.has(component);})()));
 }
 if(id==='landmark-bus-exchange')buses=earlyBusLines(s,lines??busPlan(w,waterPlan(w,m,railPlan(w,m).roadPopulation).roadPopulation,roadBudget).lines);
 return {owned,road,water,buses,ready:owned&&road&&water&&(id!=='landmark-bus-exchange'||buses>=2)};
}
export function earlyPayment(id:EarlyId,s:EarlySite){const p=earlySpec(id)!;return id==='landmark-observatory'&&!s.paid?1200:p.cost-s.paid;}
function finish(w:World,id:EarlyId,s:EarlySite):World{
 const p=earlySpec(id)!,next={...s,paid:p.cost,progress:p.duration,completedAt:w.seconds};
 return {...w,landmarkEarly:{...w.landmarkEarly,[id]:next},city:[...w.city,{x:s.x,z:s.z,rotation:0,kind:id}]};
}
export function fundEarly(w:World,id:EarlyId,m:Metrics,lines?:readonly BusLine[]):World{
 const p=earlySpec(id),s=w.landmarkEarly?.[id];if(!p||!s||!earlyAvailable(w,id)||earlyComplete(id,s)||!earlyOwns(w,id,s))return w;
 if(w.mode==='sandbox')return finish(w,id,s);
 const payment=earlyPayment(id,s);if(payment<=0||s.paid>0&&s.progress<p.duration/2||w.cash<payment||!earlyRequirements(w,id,m,lines).ready)return w;
 return {...w,cash:w.cash-payment,landmarkEarly:{...w.landmarkEarly,[id]:{...s,paid:s.paid+payment}}};
}
export function advanceEarly(w:World,m:Metrics,dt:number,roadBudget=250):World{
 let next=w;
 for(const p of earlyActive(w)){const s=w.landmarkEarly![p.id]!,limit=s.paid<p.cost?p.duration/2:p.duration;
  if(s.progress>=limit||!earlyRequirements(w,p.id,m,undefined,roadBudget).ready)continue;
  const progress=Math.min(limit,s.progress+dt),site={...s,progress};
  next=progress>=p.duration?finish(next,p.id,site):{...next,landmarkEarly:{...next.landmarkEarly,[p.id]:site}};
 }
 return next;
}
export function recordObservatoryVisit(w:World,c:Cell):World{
 const s=w.landmarkEarly?.['landmark-observatory'];if(!s||!earlyComplete('landmark-observatory',s)||key(s)!==key(c)||at(w.city,s)?.kind!=='landmark-observatory'||!accessRoadKeys(w.city,at(w.city,s)!).length)return w;
 return {...w,cash:w.mode==='career'?Math.min(1e9,w.cash+3):w.cash,landmarkEarly:{...w.landmarkEarly,'landmark-observatory':{...s,visits:Math.min(1e9,(s.visits??0)+1)}}};
}
