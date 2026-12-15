import {earlyReserved} from './districtEarlyLandmarks';
// Permanent terrain-bound landmark sites; the construction state is independent of regional contracts.
import {at,cellKey,NEIGHBORS,isPublicRoute,isRoad,roadLevel,roadAllows,farmCells,stationLots,isRailStation,externalRailLots,hubTrackCell,hubSiteCells,isPublicRail} from './districtModel';
import type {Cell,Lot} from './districtModel';
import {cellTerrain,parcelOf,parcelSize} from './districtTerrain';
import type {World} from './districtEconomy';
import {GOODS} from './districtMarket';
import type {Good} from './districtMarket';
export const BRIDGE_ID='grand-river-bridge';
export const BRIDGE_COST=3500;
export const BRIDGE_GOODS={materials:96,industrial:36} as const;
export type BridgeGood=keyof typeof BRIDGE_GOODS;
export type BridgeSite={start:number;end:number;z:number;funded:boolean;paused:boolean;materials:number;industrial:number};
export const bridgeCells=(b:BridgeSite):Cell[]=>Array.from({length:b.end-b.start+1},(_,i)=>({x:b.start+i,z:b.z}));
export const bridgeCenter=(b:BridgeSite):Cell=>({x:(b.start+b.end)/2,z:b.z});
export const bridgeComplete=(b:BridgeSite|null|undefined)=>!!b&&b.funded&&b.materials>=BRIDGE_GOODS.materials-1e-8&&b.industrial>=BRIDGE_GOODS.industrial-1e-8;
export const bridgeProgress=(b:BridgeSite|null|undefined)=>b?Math.min(1,(b.materials+b.industrial)/(BRIDGE_GOODS.materials+BRIDGE_GOODS.industrial)):0;
export const bridgeAvailable=(w:World)=>w.mode==='sandbox'||w.chapter!==undefined&&w.chapter>=5||w.chapter===undefined&&w.rank>=3;
export const bridgeReserved=(w:Pick<World,'landmarkBridge'>,c:Cell)=>!!w.landmarkBridge&&c.z===w.landmarkBridge.z&&c.x>=w.landmarkBridge.start&&c.x<=w.landmarkBridge.end;
export const bridgeOwnsSite=(w:World,b:BridgeSite)=>bridgeCells(b).every(c=>w.parcels.includes(parcelOf(c,parcelSize(w))));
export function bridgeApproachKeys(w:World):string[]{
 const b=w.landmarkBridge;if(!b)return [];
 const keys=new Set<string>();
 for(const x of [b.start,b.end])for(const d of NEIGHBORS){
  const c={x:x+d.x,z:b.z+d.z};if(landmarkReserved(w,c))continue;
  const lot=at(w.city,c);if(lot&&isRoad(lot.kind)&&!roadLevel(lot)&&lot.ramp===undefined&&roadAllows(lot,{x,z:b.z}))keys.add(cellKey(c));
 }
 return [...keys];
}
export const bridgeBuilding=(w:World)=>!!w.landmarkBridge?.funded&&!bridgeComplete(w.landmarkBridge);
export const bridgeRemaining=(w:World,g:Good)=>bridgeBuilding(w)&&(g==='materials'||g==='industrial')?Math.max(0,BRIDGE_GOODS[g]-w.landmarkBridge![g]):0;
const validSpan=(w:World,b:BridgeSite)=>Number.isInteger(b.start)&&Number.isInteger(b.end)&&Number.isInteger(b.z)&&b.start>=1&&b.end<w.size-1&&b.z>=1&&b.z<w.size-1&&b.end-b.start-1>=4&&b.end-b.start-1<=24&&bridgeCells(b).every((c,i,a)=>!isPublicRoute(c,w.size)&&cellTerrain(w,c).roadable&&cellTerrain(w,c).wet===(i>0&&i<a.length-1));
// Search near the middle of the eastern river, favor one parcel and a nearby city-facing bank.
// Never overwrite existing buildings, zones or unfinished multi-tile construction.
export function chooseBridgeSite(w:World):BridgeSite|null{
 const occupied=new Set(w.city.map(c=>c.x+':'+c.z));for(const c of w.zones??[])occupied.add(cellKey(c));
 for(const o of w.construction??[]){const l=o.lot;for(const c of l.kind==='farm'?farmCells(l):isRailStation(l.kind)?stationLots(l):[l])occupied.add(c.x+':'+c.z);}
 let best:BridgeSite|null=null,bestScore=Infinity;
 const middle=Math.floor(w.size/2),lo=Math.floor(w.size*.58),hi=Math.min(w.size-2,Math.ceil(w.size*.91));
 for(let distance=0;distance<Math.floor(w.size*.32);distance++){
  for(const z of distance?[middle-distance,middle+distance]:[middle]){
   if(z<2||z>=w.size-2)continue;
   for(let x=lo;x<=hi;x++){
    if(!cellTerrain(w,{x,z}).wet)continue;
    const start=x-1;while(x<=hi&&cellTerrain(w,{x,z}).wet)x++;
    const b:BridgeSite={start,end:x,z,funded:false,paused:false,materials:0,industrial:0};
    if(x>hi||!validSpan(w,b)||bridgeCells(b).some(c=>occupied.has(cellKey(c))||damReserved(w,c)))continue;
    const parcels=new Set(bridgeCells(b).map(c=>parcelOf(c,parcelSize(w))));
    const score=distance+parcels.size*9+(b.end-b.start)*.15;
    if(score<bestScore){best=b;bestScore=score;}
   }
  }
  if(best&&distance>bestScore)break;
 }
 return best;
}
export const ensureBridgeSite=(w:World):World=>w.landmarkBridge===undefined?{...w,landmarkBridge:chooseBridgeSite(w)}:w;
const pendingBridgeOverlap=(w:World,b:BridgeSite)=>!!w.construction?.some(o=>{
 const l=o.lot,cells=l.kind==='farm'?farmCells(l):isRailStation(l.kind)?stationLots(l):[l];
 return cells.some(c=>c.z===b.z&&c.x>=b.start&&c.x<=b.end);
});
export function decodeBridge(w:World,raw:unknown):BridgeSite|null|undefined{
 if(raw===null)return null;if(!raw||typeof raw!=='object')return undefined;
 const b=raw as BridgeSite;
 if(!validSpan(w,b)||typeof b.funded!=='boolean'||typeof b.paused!=='boolean'||!Number.isFinite(b.materials)||!Number.isFinite(b.industrial)||b.materials<0||b.materials>BRIDGE_GOODS.materials||b.industrial<0||b.industrial>BRIDGE_GOODS.industrial||!b.funded&&(b.materials>0||b.industrial>0||b.paused)||b.funded&&!bridgeOwnsSite(w,b)||bridgeComplete(b)&&b.paused)return undefined;
 if(pendingBridgeOverlap(w,b))return undefined;
 const done=bridgeComplete(b);
 for(const c of bridgeCells(b)){
  const l=at(w.city,c);
  if(done?l?.kind!=='avenue'||l.rail!==undefined||l.ramp!==undefined:!!l)return undefined;
  if(at(w.city,{...c,level:1})||at(w.city,{...c,level:2})||w.zones?.some(z=>cellKey(z)===cellKey(c)))return undefined;
 }
 return {...b};
}
function finishBridge(w:World,b:BridgeSite):World{
 const bridge={...b,paused:false,materials:BRIDGE_GOODS.materials,industrial:BRIDGE_GOODS.industrial};
 const roads:Lot[]=bridgeCells(bridge).map(c=>({...c,kind:'avenue',rotation:1}));
 return {...w,landmarkBridge:bridge,city:[...w.city,...roads]};
}
export function fundBridge(w:World):World{
 const b=w.landmarkBridge;if(!b||b.funded||!bridgeAvailable(w)||!bridgeOwnsSite(w,b)||w.mode==='career'&&w.cash<BRIDGE_COST)return w;
 if(pendingBridgeOverlap(w,b)||bridgeCells(b).some(c=>at(w.city,c)||at(w.city,{...c,level:1})||at(w.city,{...c,level:2})||w.zones?.some(z=>cellKey(z)===cellKey(c))))return w;
 const next={...w,landmarkBridge:{...b,funded:true},cash:w.mode==='career'?w.cash-BRIDGE_COST:w.cash};
 return w.mode==='sandbox'?finishBridge(next,next.landmarkBridge):next;
}
export function pauseBridge(w:World):World{
 const b=w.landmarkBridge;if(!b||!bridgeBuilding(w))return w;
 return {...w,landmarkBridge:{...b,paused:!b.paused}};
}
export function creditBridge(w:World,g:Good,amount:number):World{
 const b=w.landmarkBridge;if(!b||g!=='materials'&&g!=='industrial'||!Number.isFinite(amount)||amount<=0||amount>bridgeRemaining(w,g)+1e-8)return w;
 const next={...b,[g]:Math.min(BRIDGE_GOODS[g],b[g]+amount)};
 return bridgeComplete(next)?finishBridge(w,next):{...w,landmarkBridge:next};
}

/** Phase VII: a separate permanent crossing and a real grid-connected powerhouse. */
export const DAM_ID='hydroelectric-dam';
export const DAM_COST=9500;
// Metals are not locally producible until Phase IX. Both inputs are available in VI.
export const DAM_GOODS={materials:220,industrial:120} as const;
export type DamSite=BridgeSite&{plantZ:number};
export const damPowerCell=(d:DamSite):Cell=>({x:d.start,z:d.plantZ});
export const damCells=(d:DamSite):Cell[]=>[...bridgeCells(d),damPowerCell(d)];
export const damComplete=(d:DamSite|null|undefined)=>!!d&&d.funded&&d.materials>=DAM_GOODS.materials-1e-8&&d.industrial>=DAM_GOODS.industrial-1e-8;
export const damProgress=(d:DamSite|null|undefined)=>d?Math.min(1,(d.materials+d.industrial)/(DAM_GOODS.materials+DAM_GOODS.industrial)):0;
export const damAvailable=(w:World)=>w.mode==='sandbox'||w.chapter!==undefined&&w.chapter>=6||w.chapter===undefined&&w.rank>=4;
export const damReserved=(w:Pick<World,'landmarkDam'>,c:Cell)=>{const d=w.landmarkDam;return !!d&&(c.z===d.z&&c.x>=d.start&&c.x<=d.end||c.x===d.start&&c.z===d.plantZ);};
export const landmarkReserved=(w:Pick<World,'landmarkBridge'|'landmarkDam'|'landmarkHub'|'landmarkEarly'>,c:Cell)=>bridgeReserved(w,c)||damReserved(w,c)||hubReserved(w,c)||earlyReserved(w,c);
export const damOwnsSite=(w:World,d:DamSite)=>damCells(d).every(c=>w.parcels.includes(parcelOf(c,parcelSize(w))));
export const damBuilding=(w:World)=>!!w.landmarkDam?.funded&&!damComplete(w.landmarkDam);
export const damRemaining=(w:World,g:Good)=>damBuilding(w)&&(g==='materials'||g==='industrial')?Math.max(0,DAM_GOODS[g]-w.landmarkDam![g]):0;
export function damApproachKeys(w:World):string[]{
 const d=w.landmarkDam;if(!d)return [];
 const keys=new Set<string>();
 for(const x of [d.start,d.end])for(const offset of NEIGHBORS){
  const c={x:x+offset.x,z:d.z+offset.z};if(landmarkReserved(w,c))continue;
  const lot=at(w.city,c);if(lot&&isRoad(lot.kind)&&!roadLevel(lot)&&lot.ramp===undefined&&roadAllows(lot,{x,z:d.z}))keys.add(cellKey(c));
 }
 return [...keys];
}
const validDamSpan=(w:World,d:DamSite)=>validSpan(w,d)&&Number.isInteger(d.plantZ)&&Math.abs(d.plantZ-d.z)===1&&d.plantZ>0&&d.plantZ<w.size-1&&cellTerrain(w,damPowerCell(d)).buildable&&!isPublicRoute(damPowerCell(d),w.size)&&(!w.landmarkBridge||Math.abs(w.landmarkBridge.z-d.z)>=Math.max(7,Math.floor(w.size*.10)))&&damCells(d).every(c=>!bridgeReserved(w,c));
const damPendingOverlap=(w:World,d:DamSite)=>!!w.construction?.some(o=>{
 const l=o.lot,cells=l.kind==='farm'?farmCells(l):isRailStation(l.kind)?stationLots(l):[l];
 return cells.some(c=>damReserved({landmarkDam:d},c));
});
const damVacant=(w:World,d:DamSite)=>!damPendingOverlap(w,d)&&damCells(d).every(c=>!at(w.city,c)&&!at(w.city,{...c,level:1})&&!at(w.city,{...c,level:2})&&!w.zones?.some(z=>cellKey(z)===cellKey(c)));
export function chooseDamSite(w:World):DamSite|null{
 const occupied=new Set(w.city.map(c=>c.x+':'+c.z));for(const c of w.zones??[])occupied.add(cellKey(c));
 for(const o of w.construction??[]){const l=o.lot;for(const c of l.kind==='farm'?farmCells(l):isRailStation(l.kind)?stationLots(l):[l])occupied.add(c.x+':'+c.z);}
 const middle=Math.floor(w.size*.31),lo=Math.floor(w.size*.58),hi=Math.min(w.size-2,Math.ceil(w.size*.91));let best:DamSite|null=null,bestScore=Infinity;
 for(let distance=0;distance<w.size;distance++){
  for(const z of distance?[middle-distance,middle+distance]:[middle]){
   if(z<3||z>=w.size-3||w.landmarkBridge&&Math.abs(z-w.landmarkBridge.z)<Math.max(7,Math.floor(w.size*.10)))continue;
   for(let x=lo;x<=hi;x++){
    if(!cellTerrain(w,{x,z}).wet)continue;
    const start=x-1;while(x<=hi&&cellTerrain(w,{x,z}).wet)x++;
    if(x>hi)continue;
    for(const plantZ of [z+1,z-1]){
     const d:DamSite={start,end:x,z,plantZ,funded:false,paused:false,materials:0,industrial:0};
     if(!validDamSpan(w,d)||damCells(d).some(c=>occupied.has(cellKey(c))))continue;
     const count=new Set(damCells(d).map(c=>parcelOf(c,parcelSize(w)))).size,score=distance+count*9+(d.end-d.start)*.35;
     if(score<bestScore){best=d;bestScore=score;}
    }
   }
  }
  if(best&&distance>bestScore)break;
 }
 return best;
}
export const ensureDamSite=(w:World):World=>w.landmarkDam===undefined?{...w,landmarkDam:chooseDamSite(w)}:w;
export function decodeDam(w:World,raw:unknown):DamSite|null|undefined{
 if(raw===null)return null;if(!raw||typeof raw!=='object')return undefined;
 const d=raw as DamSite;
 if(!validDamSpan(w,d)||typeof d.funded!=='boolean'||typeof d.paused!=='boolean'||!Number.isFinite(d.materials)||!Number.isFinite(d.industrial)||d.materials<0||d.materials>DAM_GOODS.materials||d.industrial<0||d.industrial>DAM_GOODS.industrial||!d.funded&&(d.materials>0||d.industrial>0||d.paused)||d.funded&&!damOwnsSite(w,d)||damComplete(d)&&d.paused||damPendingOverlap(w,d))return undefined;
 const done=damComplete(d),plant=cellKey(damPowerCell(d));
 for(const c of damCells(d)){
  const l=at(w.city,c),expected=cellKey(c)===plant?'landmark-hydro-plant':'avenue';
  if(done?l?.kind!==expected||l.rail!==undefined||l.ramp!==undefined:!!l)return undefined;
  if(at(w.city,{...c,level:1})||at(w.city,{...c,level:2})||w.zones?.some(z=>cellKey(z)===cellKey(c)))return undefined;
 }
 return {...d};
}
function finishDam(w:World,d:DamSite):World{
 const dam={...d,paused:false,materials:DAM_GOODS.materials,industrial:DAM_GOODS.industrial};
 const roads:Lot[]=bridgeCells(dam).map(c=>({...c,kind:'avenue',rotation:1}));
 const plant:Lot={...damPowerCell(dam),kind:'landmark-hydro-plant',rotation:dam.plantZ>dam.z?2:0};
 return {...w,landmarkDam:dam,city:[...w.city,...roads,plant]};
}
export function fundDam(w:World):World{
 const d=w.landmarkDam;if(!d||d.funded||!damAvailable(w)||!damOwnsSite(w,d)||!damVacant(w,d)||w.mode==='career'&&w.cash<DAM_COST)return w;
 const next={...w,landmarkDam:{...d,funded:true},cash:w.mode==='career'?w.cash-DAM_COST:w.cash};
 return w.mode==='sandbox'?finishDam(next,next.landmarkDam):next;
}
export function pauseDam(w:World):World{
 const d=w.landmarkDam;if(!d||!damBuilding(w))return w;
 return {...w,landmarkDam:{...d,paused:!d.paused}};
}
export function creditDam(w:World,g:Good,amount:number):World{
 const d=w.landmarkDam;if(!d||g!=='materials'&&g!=='industrial'||!Number.isFinite(amount)||amount<=0||amount>damRemaining(w,g)+1e-8)return w;
 const next={...d,[g]:Math.min(DAM_GOODS[g],d[g]+amount)};
 return damComplete(next)?finishDam(w,next):{...w,landmarkDam:next};
}

export const HUB_ID='regional-freight-hub';
export const HUB_COST=18000;
export const HUB_GOODS={materials:400,industrial:240} as const;
export const HUB_RULES=['auto','import','export','reserve'] as const;
export type HubRule=typeof HUB_RULES[number];
export type HubSite={x:number;z:number;rotation:0|3;funded:boolean;paused:boolean;materials:number;industrial:number;rules:Partial<Record<Good,HubRule>>};
export const hubLot=(h:HubSite):Lot=>({x:h.x,z:h.z,rotation:h.rotation,kind:'landmark-freight-hub'});
export const hubCenter=(h:HubSite)=>hubTrackCell(h);
export const hubComplete=(h:HubSite|null|undefined)=>!!h&&h.funded&&h.materials>=HUB_GOODS.materials-1e-8&&h.industrial>=HUB_GOODS.industrial-1e-8;
export const hubBuilding=(w:World)=>!!w.landmarkHub?.funded&&!hubComplete(w.landmarkHub);
export const hubProgress=(h:HubSite|null|undefined)=>h?Math.min(1,(h.materials+h.industrial)/(HUB_GOODS.materials+HUB_GOODS.industrial)):0;
export const hubAvailable=(w:World)=>w.mode==='sandbox'||w.chapter!==undefined&&w.chapter>=7||w.chapter===undefined&&w.rank>=5;
export const hubReserved=(w:Pick<World,'landmarkHub'>,c:Cell)=>{const h=w.landmarkHub;if(!h)return false;const t=hubCenter(h);return Math.abs(c.x-t.x)<=2&&Math.abs(c.z-t.z)<=2;};
export const hubOwnsSite=(w:World,h:HubSite)=>hubSiteCells(h).every(c=>w.parcels.includes(parcelOf(c,parcelSize(w))));
export const hubRemaining=(w:World,g:Good)=>hubBuilding(w)&&(g==='materials'||g==='industrial')?Math.max(0,HUB_GOODS[g]-w.landmarkHub![g]):0;
export const hubRule=(w:World,g:Good)=>w.landmarkHub?.rules[g]??'auto';
const hubOnAxis=(h:HubSite,c:Cell)=>h.rotation===0?c.z===hubCenter(h).z:c.x===hubCenter(h).x;
function validHub(w:World,h:HubSite){
 if(!Number.isInteger(h.x)||!Number.isInteger(h.z)||h.rotation!==0&&h.rotation!==3||w.size<=60)return false;
 return hubSiteCells(h).every(c=>c.x>=1&&c.z>=1&&c.x<w.size-1&&c.z<w.size-1&&!bridgeReserved(w,c)&&!damReserved(w,c)&&cellTerrain(w,c).buildable&&(hubOnAxis(h,c)?isPublicRail(c,w.size):!isPublicRoute(c,w.size)));
}
// Existing plain rail on the public through-track is compatible. Neither
// a level crossing nor an integrated platform may disappear under the hall.
function hubCompatibleRail(w:World,h:HubSite,l:Lot){
 return l.kind==='rail-track'&&!l.platform&&!l.level&&hubOnAxis(h,l)&&isPublicRail(l,w.size);
}
function hubBlockerIndex(w:World){
 const lots=new Map<string,Lot[]>(),other=new Set<string>();
 const key=(c:Cell)=>c.x+':'+c.z;
 for(const l of w.city){const k=key(l);let list=lots.get(k);if(!list){list=[];lots.set(k,list);}list.push(l);}
 for(const z of w.zones??[])other.add(key(z));
 for(const o of w.construction??[]){const l=o.lot;for(const c of l.kind==='farm'?farmCells(l):isRailStation(l.kind)?stationLots(l):[l])other.add(key(c));}
 return {lots,other};
}
function hubBlockedCells(w:World,h:HubSite,index:ReturnType<typeof hubBlockerIndex>,done=false){
 return hubSiteCells(h).filter(c=>{
  const k=cellKey(c);
  return index.other.has(k)||index.lots.get(k)?.some(l=>!hubCompatibleRail(w,h,l)&&!(done&&!l.level&&k===cellKey(h)&&l.kind==='landmark-freight-hub'));
 });
}
function hubVacant(w:World,h:HubSite,done=false){
 return hubBlockedCells(w,h,hubBlockerIndex(w),done).length===0;
}
export type HubSurvey={site:HubSite;blocked:Cell[]};
export function surveyHubSite(w:World):HubSurvey|null{
 if(w.size<=60)return null;
 const index=hubBlockerIndex(w);let best:HubSurvey|null=null,bestScore=Infinity;
 for(const t of externalRailLots(w.size))for(const rotation of [0,3] as const){
  const h:HubSite={x:t.x+(rotation===3?2:0),z:t.z+(rotation===0?2:0),rotation,funded:false,paused:false,materials:0,industrial:0,rules:{}};
  if(!validHub(w,h))continue;
  const blocked=hubBlockedCells(w,h,index);
  // Always prefer vacant land. Otherwise propose the least disruptive
  // clearance site, but never reserve it or alter a saved city automatically.
  const score=blocked.length*10000+new Set(hubSiteCells(h).map(t=>parcelOf(t,parcelSize(w)))).size*100-(h.x+h.z);
  if(score<bestScore){best={site:h,blocked};bestScore=score;}
 }
 return best;
}
export function chooseHubSite(w:World):HubSite|null{
 const survey=surveyHubSite(w);return survey&&!survey.blocked.length?survey.site:null;
}
export function ensureHubSite(w:World):World{
 if(w.landmarkHub)return w;
 const site=chooseHubSite(w);
 return site||w.landmarkHub===undefined?{...w,landmarkHub:site}:w;
}
export function decodeHub(w:World,raw:unknown):HubSite|null|undefined{
 if(raw===null)return null;if(!raw||typeof raw!=='object')return undefined;
 const h=raw as HubSite;
 if(!validHub(w,h)||typeof h.funded!=='boolean'||typeof h.paused!=='boolean'||!Number.isFinite(h.materials)||!Number.isFinite(h.industrial)||h.materials<0||h.materials>HUB_GOODS.materials||h.industrial<0||h.industrial>HUB_GOODS.industrial||!h.funded&&(h.materials>0||h.industrial>0||h.paused)||h.funded&&!hubOwnsSite(w,h)||hubComplete(h)&&h.paused||!h.rules||typeof h.rules!=='object'||Array.isArray(h.rules)||Object.entries(h.rules).some(([g,r])=>!(GOODS as readonly string[]).includes(g)||!HUB_RULES.includes(r))||!hubVacant(w,h,hubComplete(h)))return undefined;
 if(hubComplete(h)&&(at(w.city,h)?.kind!=='landmark-freight-hub'||at(w.city,h)?.rotation!==h.rotation))return undefined;
 return {...h,rules:{...h.rules}};
}
function finishHub(w:World,h:HubSite):World{
 const hub={...h,paused:false,materials:HUB_GOODS.materials,industrial:HUB_GOODS.industrial};
 return {...w,landmarkHub:hub,city:[...w.city,hubLot(hub)]};
}
export function fundHub(w:World,railReady:boolean):World{
 const h=w.landmarkHub;if(!h||h.funded||!hubAvailable(w)||!hubOwnsSite(w,h)||!hubVacant(w,h)||w.mode==='career'&&(!railReady||w.cash<HUB_COST))return w;
 const next={...w,landmarkHub:{...h,funded:true},cash:w.mode==='career'?w.cash-HUB_COST:w.cash};
 return w.mode==='sandbox'?finishHub(next,next.landmarkHub):next;
}
export function pauseHub(w:World):World{const h=w.landmarkHub;return h&&hubBuilding(w)?{...w,landmarkHub:{...h,paused:!h.paused}}:w;}
export function creditHub(w:World,g:Good,amount:number):World{
 const h=w.landmarkHub;if(!h||g!=='materials'&&g!=='industrial'||!Number.isFinite(amount)||amount<=0||amount>hubRemaining(w,g)+1e-8)return w;
 const next={...h,[g]:Math.min(HUB_GOODS[g],h[g]+amount)};
 return hubComplete(next)?finishHub(w,next):{...w,landmarkHub:next};
}
export function setHubRule(w:World,g:Good,rule:HubRule):World{
 const h=w.landmarkHub;if(!h||!hubComplete(h)||!GOODS.includes(g)||!HUB_RULES.includes(rule)||hubRule(w,g)===rule)return w;
 return {...w,landmarkHub:{...h,rules:{...h.rules,[g]:rule}}};
}
