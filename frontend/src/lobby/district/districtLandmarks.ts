// Permanent terrain-bound landmark sites; the construction state is independent of regional contracts.
import {at,cellKey,NEIGHBORS,isPublicRoute,isRoad,roadLevel,roadAllows,farmCells,stationLots,isRailStation} from './districtModel';
import type {Cell,Lot} from './districtModel';
import {cellTerrain,parcelOf,parcelSize} from './districtTerrain';
import type {World} from './districtEconomy';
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
  const c={x:x+d.x,z:b.z+d.z};if(bridgeReserved(w,c))continue;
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
    if(x>hi||!validSpan(w,b)||bridgeCells(b).some(c=>occupied.has(cellKey(c))))continue;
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
