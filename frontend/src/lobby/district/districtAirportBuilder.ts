import {at,cellKey,NEIGHBORS,isAirport,isAccessRoad,isRoad,validCell} from './districtModel';
import type {Cell,City,Kind,Lot} from './districtModel';
import {building,placement,buildDuration,unlocked,orderLots,ownsCell} from './districtEconomy';
import type {World,Placement,ConstructionOrder} from './districtEconomy';
import {chapterCareer} from './districtChapters';
import {clearZones} from './districtZones';
import {roadHeight} from './districtTerrain';
import {MAX_RUNWAY_GRADE} from './districtAirport';
import type {AirportPlan,AirportStatus} from './districtAirport';

export type AirportBlueprintId='regional'|'international'|'metropolitan';
type Blueprint={id:AirportBlueprintId;en:string;de:string;width:number;height:number;lots:readonly Lot[];access:readonly Cell[];runways:number;stands:number;cost:number};
function makeBlueprint(id:AirportBlueprintId,en:string,de:string,width:number,height:number,design:(put:(kind:Kind,x:number,z:number,rotation?:number)=>void)=>void,access:readonly Cell[]):Blueprint{
 const lots:Lot[]=[],keys=new Set<string>();
 design((kind,x,z,rotation=0)=>{const key=cellKey({x,z});if(keys.has(key)||x<0||x>=width||z<0||z>=height)throw Error('Invalid airport blueprint '+id+' '+key);keys.add(key);lots.push({x,z,kind,rotation});});
 return {id,en,de,width,height,lots,access,runways:new Set(lots.filter(l=>l.kind==='airport-runway').map(l=>l.z)).size,stands:lots.filter(l=>l.kind==='airport-gate').length,cost:lots.reduce((total,l)=>total+building(l.kind).cost,0)};
}
export const AIRPORT_BLUEPRINTS:readonly Blueprint[]=[
 makeBlueprint('regional','Regional airport','Regionalflughafen',8,5,put=>{
  for(let x=0;x<8;x++)put('airport-runway',x,0,1);
  put('airport-taxiway',7,1);for(let x=4;x<8;x++)put('airport-taxiway',x,2);
  put('airport-gate',3,2,1);put('airport-terminal',3,3);put('airport-tower',5,3);
  for(let x=2;x<=6;x++)put('road',x,4,1);
 },[{x:2,z:5},{x:6,z:5},{x:1,z:4},{x:7,z:4}]),
 makeBlueprint('international','International airport','Internationaler Flughafen',12,6,put=>{
  for(let x=0;x<12;x++){put('airport-runway',x,0,1);put('airport-taxiway',x,2);}
  put('airport-taxiway',0,1);put('airport-taxiway',11,1);
  for(const x of [2,5,8]){put('airport-gate',x,3);put('airport-terminal',x,4);}
  put('airport-tower',1,4);put('airport-tower',9,4);for(let x=1;x<=10;x++)put('road',x,5,1);
 },[{x:0,z:5},{x:11,z:5},{x:2,z:6},{x:9,z:6}]),
 makeBlueprint('metropolitan','Metropolitan airport','Metropolflughafen',14,11,put=>{
  for(let x=0;x<14;x++){put('airport-runway',x,0,1);put('airport-runway',x,10,1);put('airport-taxiway',x,2);put('airport-taxiway',x,8);put('road',x,5,1);}
  for(const x of [0,13]){put('airport-taxiway',x,1);put('airport-taxiway',x,9);}
  for(const x of [3,6,9,11]){put('airport-gate',x,3);put('airport-terminal',x,4);put('airport-gate',x,7,2);put('airport-terminal',x,6,2);}
  for(const z of [4,6])for(const x of [1,12])put('airport-tower',x,z,z===6?2:0);
 },[{x:-1,z:5},{x:14,z:5}])
];
export const blueprintById=(id:AirportBlueprintId)=>AIRPORT_BLUEPRINTS.find(b=>b.id===id)!;
export function blueprintUnlocked(w:World,id:AirportBlueprintId){return blueprintById(id).lots.every(l=>unlocked(w,l.kind));}
function rotated(c:Cell,blueprint:Blueprint,anchor:Cell,turn:number):Cell{
 const x=c.x-Math.floor((blueprint.width-1)/2),z=c.z-Math.floor((blueprint.height-1)/2);
 const r=((turn%4)+4)%4,dx=r===0?x:r===1?-z:r===2?-x:z,dz=r===0?z:r===1?x:r===2?-z:-x;
 return {x:anchor.x+dx,z:anchor.z+dz};
}
export type BlueprintCell=Lot&{status:Placement|'existing'};
export type AirportBlueprintPlan={id:AirportBlueprintId;cells:readonly BlueprintCell[];cost:number;count:number;valid:boolean;reason:Placement;connections:readonly Cell[];streetConnection:boolean;previewCity:City;previewRoads:ReadonlySet<string>};
const accessRoad=(city:City,c:Cell)=>{const l=at(city,c);return !!l&&isAccessRoad(l.kind);};
// Merge pending occupancy once per preview rather than rebuilding the city index for every tile.
const checkingWorld=(w:World):World=>w.construction?.length?{...w,city:[...w.city,...w.construction.flatMap(orderLots)],construction:undefined}:w;
export function planAirportBlueprint(w:World,id:AirportBlueprintId,anchor:Cell,turn:number):AirportBlueprintPlan{
 const b=blueprintById(id),r=((Math.trunc(turn)%4)+4)%4,check=checkingWorld(w);
 const cells:BlueprintCell[]=b.lots.map(l=>{
  const c=rotated(l,b,anchor,r),rotation=(l.rotation+r)%4;
  const status=l.kind==='road'&&ownsCell(w,c)&&accessRoad(w.city,c)?'existing':placement(check,c,l.kind,rotation);
  return {...c,kind:l.kind,rotation,status};
 });
 // Check the whole strip, not just individual tile slopes; this is the same
 // maximum height spread as the live airport validator.
 const strips=new Map<number,BlueprintCell[]>();
 for(const c of cells)if(c.kind==='airport-runway'){const key=c.rotation%2?c.z:c.x;const strip=strips.get(key)??[];strip.push(c);strips.set(key,strip);}
 for(const strip of strips.values()){
  if(strip.some(c=>c.status!=='ok'))continue;
  const heights=strip.map(c=>roadHeight(w,c.x,c.z));
  if(Math.max(...heights)-Math.min(...heights)>MAX_RUNWAY_GRADE)strip.forEach(c=>c.status='slope');
 }
 const added=cells.filter(c=>c.status!=='existing'),cost=w.mode==='sandbox'?0:added.reduce((total,c)=>total+building(c.kind).cost,0);
 const blocked=cells.find(c=>c.status!=='ok'&&c.status!=='existing');
 const reason:Placement=blocked&&blocked.status!=='existing'?blocked.status:(w.mode==='career'&&cost>w.cash?'funds':'ok');
 const footprint=new Set(cells.map(cellKey)),connections=b.access.map(c=>rotated(c,b,anchor,r)).filter(c=>validCell(c,w.size)&&(accessRoad(w.city,c)||['ok','funds'].includes(placement(check,c,'road'))));
 const streetConnection=cells.some(c=>c.kind==='road'&&(c.status==='existing'||NEIGHBORS.some(d=>{const n={x:c.x+d.x,z:c.z+d.z};return !footprint.has(cellKey(n))&&accessRoad(w.city,n);})));
 const previewCity:City=[...w.city,...cells.filter(c=>c.status==='ok').map(({status,...lot})=>lot)];
 return {id,cells,cost,count:added.length,valid:reason==='ok'&&added.length>0,reason,connections,streetConnection,previewCity,previewRoads:new Set(previewCity.filter(l=>isRoad(l.kind)).map(cellKey))};
}
export function buildAirportBlueprint(w:World,id:AirportBlueprintId,anchor:Cell,turn:number):World{
 const p=planAirportBlueprint(w,id,anchor,turn);if(!p.valid)return w;
 const lots:Lot[]=[],orders:ConstructionOrder[]=[];
 for(const c of p.cells){if(c.status!=='ok')continue;const {status,...lot}=c,duration=chapterCareer(w)?buildDuration(lot.kind):0;
  if(duration>0)orders.push({lot,readyAt:w.seconds+duration});else lots.push(lot);
 }
 // All checks precede any mutation. Charge exactly once and keep ordinary lots,
 // construction timers, zoning cleanup and save format intact.
 return clearZones({...w,city:[...w.city,...lots],cash:w.cash-p.cost,...(orders.length?{construction:[...(w.construction??[]),...orders]}:{})},new Set(p.cells.filter(c=>c.status==='ok').map(cellKey)));
}
const adjacent=(c:Cell)=>NEIGHBORS.map(d=>({x:c.x+d.x,z:c.z+d.z}));
const dist=(a:Cell,b:Cell)=>Math.abs(a.x-b.x)+Math.abs(a.z-b.z);
const stages:Record<AirportStatus,number>={'short-runway':0,'uneven-runway':0,'no-taxiway':1,'no-gate':2,'no-terminal':3,'no-tower':4,'no-road':5,'no-staff':6,'no-power':6,ready:6};
const tools:readonly Kind[]=['airport-runway','airport-taxiway','airport-gate','airport-terminal','airport-tower','road'];
export type AirportGuide={stage:number;status:AirportStatus;next:Kind|null;runwayLength:number;anchor:Cell|null;highlights:readonly Cell[]};
export function airportGuide(w:World,plan:AirportPlan,hover:Cell|null,selected:Kind|'erase'):AirportGuide{
 const parts=w.city.filter(l=>isAirport(l.kind)),runways=parts.filter(l=>l.kind==='airport-runway');
 // Follow the runway closest to the pointer, not unrelated buildings elsewhere.
 // Without a pointer prefer a runway that still needs work.
 const runway=[...runways].sort((a,b)=>hover?dist(a,hover)-dist(b,hover):stages[plan.status.get(cellKey(a))??'short-runway']-stages[plan.status.get(cellKey(b))??'short-runway'])[0];
 if(!runway||(hover&&dist(runway,hover)>22))return {stage:0,status:'short-runway',next:'airport-runway',runwayLength:0,anchor:null,highlights:[]};
 const status=plan.status.get(cellKey(runway))??'short-runway',stage=stages[status],axis=runway.rotation%2?'x':'z';
 const strip:Lot[]=[runway];for(const direction of [-1,1])for(let i=1;;i++){const c={...runway,[axis]:runway[axis]+direction*i};const l=at(w.city,c);if(l?.kind!=='airport-runway'||l.rotation%2!==runway.rotation%2)break;strip.push(l);}
 strip.sort((a,b)=>a[axis]-b[axis]);const ends=[strip[0],strip[strip.length-1]];
 // Walk the existing surface from runway endpoints. Gates and terminals must
 // be reached through taxiways, not merely be counted anywhere on the map.
 const component=new Map<string,Lot>(strip.map(l=>[cellKey(l),l])),queue:Lot[]=[];
 for(const end of ends)for(const c of adjacent(end)){const l=at(w.city,c);if(l?.kind==='airport-taxiway'&&!component.has(cellKey(l))){component.set(cellKey(l),l);queue.push(l);}}
 for(let i=0;i<queue.length;i++)for(const c of adjacent(queue[i])){const l=at(w.city,c);if(l?.kind==='airport-taxiway'&&!component.has(cellKey(l))){component.set(cellKey(l),l);queue.push(l);}}
 const taxi=[...queue];const gates=parts.filter(l=>l.kind==='airport-gate'&&adjacent(l).some(c=>component.get(cellKey(c))?.kind==='airport-taxiway'));
 const gateKeys=new Set(gates.map(cellKey)),terminals=parts.filter(l=>l.kind==='airport-terminal'&&adjacent(l).some(c=>gateKeys.has(cellKey(c))));
 const towers=parts.filter(l=>l.kind==='airport-tower'&&terminals.some(t=>dist(t,l)<=6));
 let candidates:Cell[]=[];
 if(selected==='airport-runway')candidates=[{...ends[0],[axis]:ends[0][axis]-1},{...ends[1],[axis]:ends[1][axis]+1}];
 else if(selected==='airport-taxiway')candidates=[...ends,...taxi].flatMap(adjacent);
 else if(selected==='airport-gate')candidates=taxi.flatMap(adjacent);
 else if(selected==='airport-terminal')candidates=gates.flatMap(adjacent);
 else if(selected==='airport-tower'){
  for(const terminal of terminals)for(let x=-6;x<=6;x++)for(let z=-6;z<=6;z++)if(Math.abs(x)+Math.abs(z)<=6)candidates.push({x:terminal.x+x,z:terminal.z+z});
 }
 else if(selected==='road')candidates=[...terminals,...towers].flatMap(adjacent);
 const unique=[...new Map(candidates.map(c=>[cellKey(c),{x:c.x,z:c.z}])).values()];
 unique.sort((a,b)=>selected==='airport-tower'?Number(adjacent(b).some(c=>accessRoad(w.city,c)))-Number(adjacent(a).some(c=>accessRoad(w.city,c)))||(hover?dist(a,hover)-dist(b,hover):dist(a,runway)-dist(b,runway)):(hover?dist(a,hover)-dist(b,hover):dist(a,runway)-dist(b,runway)));
 const highlights:Cell[]=[],check=checkingWorld(w);
 if(selected!=='erase')for(const c of unique){if(placement(check,c,selected,runway.rotation)==='ok')highlights.push(c);if(highlights.length>=40)break;}
 return {stage,status,next:stage<tools.length?tools[stage]:null,runwayLength:strip.length,anchor:runway,highlights};
}
export const AIRPORT_GUIDE_STEPS=[{en:'Aligned runway',de:'Gerade Landebahn'},{en:'Connected taxiway',de:'Verbundener Rollweg'},{en:'Aircraft stand',de:'Flugzeugstellplatz'},{en:'Passenger terminal',de:'Passagierterminal'},{en:'Control tower',de:'Kontrolltower'},{en:'Street access',de:'Straßenanschluss'}] as const;
