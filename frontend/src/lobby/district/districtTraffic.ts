import {NEIGHBORS,cellKey,isRoad,isAccessRoad,roadAllows,roadSpeed,at,accessRoadKeys,accessLinks,SERVICE_RULES} from './districtModel';
import type {Cell,City,Lot,ModelAsset,RoadKind} from './districtModel';
import type {Shipment} from './districtMarket';
import type {PopulationReport} from './districtPopulation';
import type {ServiceKind} from './districtModel';
import type {ServiceReport} from './districtServices';
import type {BusLine} from './districtBus';
import {categoryOf,jobsFor} from './districtNeighborhood';
export type VehicleKind='sedan'|'delivery'|'truck';
export const vehicleLength:Record<VehicleKind,number>={sedan:.30,delivery:.36,truck:.40};
export const VEHICLE_VARIANTS={
 sedan:['sedan','hatchback-sports','sedan-sports','suv','suv-luxury','taxi','van'],
 delivery:['delivery','delivery-flat'],
 truck:['truck','truck-flat','delivery','delivery-flat']
} as const satisfies Record<VehicleKind,readonly string[]>;
export type VehicleModel=typeof VEHICLE_VARIANTS[VehicleKind][number]|'city-bus';
export const vehicleModelLength:Record<VehicleModel,number>={sedan:.30,'hatchback-sports':.28,'sedan-sports':.30,suv:.32,'suv-luxury':.32,taxi:.30,van:.34,delivery:.36,'delivery-flat':.36,truck:.40,'truck-flat':.40,'city-bus':.48};
export const VEHICLE_MODELS:readonly ModelAsset[]=Object.keys(vehicleModelLength).map(id=>({id,pack:id==='city-bus'?'city-kit-cc0':'cars',file:id}));
// Preserve role and cargo behavior; the visual variant is stable throughout a trip.
export function vehicleModel(kind:VehicleKind,id:number):VehicleModel{
 const variants=VEHICLE_VARIANTS[kind];return variants[(Math.imul(id,2654435761)>>>0)%variants.length];
}
const STEP=1/15,LANE=.17,MAX_CARS=80;
type Point={x:number;z:number};
type Road={cell:Lot;kind:RoadKind;neighbors:string[];component:number};
export type Stop={lot:Lot;roads:string[];accessDepth?:number};
export type TrafficGraph={roads:Map<string,Road>;homes:Stop[];work:Stop[];shops:Stop[];industry:Stop[];routes:Map<string,readonly string[]|null>};
const graphs=new WeakMap<City,TrafficGraph>();
const dist=(a:Point,b:Point)=>Math.abs(a.x-b.x)+Math.abs(a.z-b.z);
const direction=(a:Point,b:Point):Point=>({x:b.x-a.x,z:b.z-a.z});
const right=(d:Point):Point=>({x:-d.z,z:d.x});
const add=(a:Point,b:Point,k=1):Point=>({x:a.x+b.x*k,z:a.z+b.z*k});
const same=(a:Point,b:Point)=>a.x===b.x&&a.z===b.z;
export function trafficGraph(city:City):TrafficGraph{
 const cached=graphs.get(city);if(cached)return cached;
 const roads=new Map<string,Road>();
 for(const l of city)if(isRoad(l.kind))roads.set(cellKey(l),{cell:l,kind:l.kind,neighbors:[],component:-1});
 for(const r of roads.values())r.neighbors=NEIGHBORS.map(d=>cellKey(add(r.cell,d))).filter(k=>{const other=roads.get(k);return !!other&&roadAllows(r.cell,other.cell)&&roadAllows(other.cell,r.cell);});
 let component=0;
 for(const [key,r] of roads){if(r.component>=0)continue;const queue=[key];r.component=component;for(let i=0;i<queue.length;i++)for(const k of roads.get(queue[i])!.neighbors){const n=roads.get(k)!;if(n.component<0){n.component=component;queue.push(k);}}component++;}
 const links=accessLinks(city),stops=city.filter(l=>!isRoad(l.kind)).map(l=>({lot:l,roads:accessRoadKeys(city,l),accessDepth:links.get(cellKey(l))?.depth??1})).filter(s=>s.roads.length>0);
 const graph:TrafficGraph={roads,homes:stops.filter(s=>categoryOf(s.lot.kind)==='residential'),work:stops.filter(s=>jobsFor(s.lot.kind)>0),shops:stops.filter(s=>categoryOf(s.lot.kind)==='commercial'),industry:stops.filter(s=>categoryOf(s.lot.kind)==='industrial'&&jobsFor(s.lot.kind)>0),routes:new Map()};
 graphs.set(city,graph);return graph;
}
export function findRoute(graph:TrafficGraph,start:string,end:string):readonly string[]|null{
 const a=graph.roads.get(start),b=graph.roads.get(end);if(!a||!b||a.component!==b.component)return null;
 const cacheKey=start+'>'+end;if(graph.routes.has(cacheKey))return graph.routes.get(cacheKey)!;
 type Entry={key:string;cost:number;score:number};
 const heap:Entry[]=[],g=new Map([[start,0]]),parent=new Map<string,string>();let result:string[]|null=null;
 const push=(key:string,cost:number)=>{const entry={key,cost,score:cost+dist(graph.roads.get(key)!.cell,b.cell)/roadSpeed.highway};let i=heap.length;heap.push(entry);while(i>0){const p=(i-1)>>1;if(heap[p].score<=entry.score)break;heap[i]=heap[p];i=p;}heap[i]=entry;};
 const pop=()=>{const top=heap[0],last=heap.pop()!;if(heap.length){let i=0;while(i*2+1<heap.length){let c=i*2+1;if(c+1<heap.length&&heap[c+1].score<heap[c].score)c++;if(heap[c].score>=last.score)break;heap[i]=heap[c];i=c;}heap[i]=last;}return top;};
 push(start,0);
 while(heap.length){
  const entry=pop();if(entry.cost!==g.get(entry.key))continue;let current=entry.key;
  if(current===end){result=[current];while(parent.has(current)){current=parent.get(current)!;result.push(current);}result.reverse();break;}
  for(const next of graph.roads.get(current)!.neighbors){const cost=entry.cost+.5/roadSpeed[graph.roads.get(current)!.kind]+.5/roadSpeed[graph.roads.get(next)!.kind];if(cost<(g.get(next)??Infinity)){parent.set(next,current);g.set(next,cost);push(next,cost);}}
 }
 if(graph.routes.size>=256){const oldest=graph.routes.keys().next().value;if(oldest!==undefined)graph.routes.delete(oldest);}
 graph.routes.set(cacheKey,result);return result;
}
export function routeTime(graph:TrafficGraph,route:readonly string[]):number{
 return route.slice(1).reduce((time,k,i)=>time+.5/roadSpeed[graph.roads.get(route[i])!.kind]+.5/roadSpeed[graph.roads.get(k)!.kind],0);
}
type Segment={key:string;claim:string;points:Point[];lengths:number[];length:number;incoming:Point;outgoing:Point;speed:number};
type Trip={origin:Lot;destination:Lot;route:readonly string[];kind:VehicleKind;cargo?:Shipment;service?:ServiceKind;bus?:{key:string;riders:number}};
export type FreightTrip=Trip&{cargo:Shipment};
export type FreightHooks={next:(graph:TrafficGraph,active:readonly Shipment[])=>FreightTrip|null;arrived:(cargo:Shipment)=>void};
function connection(graph:TrafficGraph,a:Stop,b:Stop):readonly string[]|null{
 if(cellKey(a.lot)===cellKey(b.lot))return null;
 let best:readonly string[]|null=null;
 for(const x of a.roads)for(const y of b.roads){if(x===y)continue;const route=findRoute(graph,x,y);if(route&&(!best||routeTime(graph,route)<routeTime(graph,best)))best=route;}
 return best;
}
// Straight roads and bends keep directional lanes. A junction claim describes
// the actual movement from an incoming lane to an outgoing lane, not the whole tile.
const directionKey=(p:Point)=>p.x+','+p.z;
function laneClaim(road:Road,incoming:Point,outgoing:Point):string{
 const key=cellKey(road.cell),entry=cellKey(add(road.cell,incoming,-1)),exit=cellKey(add(road.cell,outgoing));
 if(road.neighbors.length>=3&&entry!==exit)return key+'|'+directionKey(incoming)+'>'+directionKey(outgoing);
 if(road.neighbors.length===2&&entry!==exit&&road.neighbors.includes(entry)&&road.neighbors.includes(exit))return key+'|'+directionKey(outgoing);
 return key+'|junction';
}
const isMovement=(claim:string)=>claim.includes('>');
const tileOf=(claim:string)=>claim.slice(0,claim.indexOf('|'));
const readDirection=(key:string):Point=>{const [x,z]=key.split(',').map(Number);return {x,z};};
// Same quadratic curve as lanePath, normalized to the center of the junction.
// Full curves deliberately cover partial start/end segments too.
function movementPoints(incoming:Point,outgoing:Point):Point[]{
 const c={x:0,z:0},rIn=right(incoming),rOut=right(outgoing);
 const a=add(add(c,incoming,-.5),rIn,LANE),b=add(add(c,outgoing,.5),rOut,LANE);
 const straight=same(incoming,outgoing),control=add(add(c,rIn,LANE),rOut,straight?0:LANE);
 return Array.from({length:25},(_,i)=>{const t=i/24,u=1-t;return straight?{x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t}:{x:u*u*a.x+2*u*t*control.x+t*t*b.x,z:u*u*a.z+2*u*t*control.z+t*t*b.z};});
}
const movementConflicts=new Map<string,boolean>();
// Cached once per pair of movement types, independent of tile or city size.
// A 0.27 tile clearance leaves room for vehicles on separate 0.34-wide lane centers.
export function claimsConflict(a:string,b:string):boolean{
 if(tileOf(a)!==tileOf(b))return false;
 if(a===b||a.endsWith('|junction')||b.endsWith('|junction'))return true;
 const ma=a.slice(a.indexOf('|')+1),mb=b.slice(b.indexOf('|')+1);
 if(!isMovement(a)&&!isMovement(b))return false;
 if(!isMovement(a)||!isMovement(b))return true; // conservative during road topology changes
 const cacheKey=ma<mb?ma+';'+mb:mb+';'+ma,old=movementConflicts.get(cacheKey);
 if(old!==undefined)return old;
 const [ai,ao]=ma.split('>'),[bi,bo]=mb.split('>');
 let conflict=ai===bi||ao===bo; // shared entry or merge into the same outgoing lane
 if(!conflict){
  const pa=movementPoints(readDirection(ai),readDirection(ao)),pb=movementPoints(readDirection(bi),readDirection(bo));
  conflict=pa.some(x=>pb.some(y=>(x.x-y.x)**2+(x.z-y.z)**2<.27**2));
 }
 movementConflicts.set(cacheKey,conflict);return conflict;
}
export function lanePath(graph:TrafficGraph,route:readonly string[]):Segment[]{
 if(route.length<2)return [];
 return route.map((key,i)=>{
  const road=graph.roads.get(key)!,c=road.cell,prev=i?graph.roads.get(route[i-1])!.cell:null,next=i+1<route.length?graph.roads.get(route[i+1])!.cell:null;
  // At a frontage on a two-way road, start/end halfway along the correct lane,
  // rather than inventing a straight half-path through a corner.
  const entry=prev??(road.neighbors.length===2&&next?graph.roads.get(road.neighbors.find(k=>k!==cellKey(next))!)!.cell:null);
  const exit=next??(road.neighbors.length===2&&prev?graph.roads.get(road.neighbors.find(k=>k!==cellKey(prev))!)!.cell:null);
  const incoming=entry?direction(entry,c):direction(c,next!),outgoing=exit?direction(c,exit):incoming;
  const rIn=right(incoming),rOut=right(outgoing);
  const a=add(add(c,incoming,entry?-.5:0),rIn,LANE),b=add(add(c,outgoing,exit ? .5 : 0),rOut,LANE);
  const straight=same(incoming,outgoing),control=add(add(c,rIn,LANE),rOut,straight?0:LANE);
  const from=!prev&&entry ? .5 : 0,to=!next&&exit ? .5 : 1;
  const points:Point[]=[];
  for(let j=0;j<=12;j++){const t=from+(to-from)*j/12,u=1-t;points.push(straight?{x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t}:{x:u*u*a.x+2*u*t*control.x+t*t*b.x,z:u*u*a.z+2*u*t*control.z+t*t*b.z});}
  const lengths=[0];for(let j=1;j<points.length;j++)lengths.push(lengths[j-1]+Math.hypot(points[j].x-points[j-1].x,points[j].z-points[j-1].z));
  return {key,claim:laneClaim(road,incoming,outgoing),points,lengths,length:lengths[lengths.length-1],incoming,outgoing,speed:roadSpeed[road.kind]};
 });
}
export type VehiclePose={id:number;kind:VehicleKind;model?:VehicleModel;service?:ServiceKind;bus?:boolean;x:number;z:number;turn:number;tint:readonly [number,number,number]};
type Agent=Trip&{id:number;segments:Segment[];index:number;progress:number;speed:number;wait:number;reserved:string[];tail:string|null;elapsed:number;previous:VehiclePose;current:VehiclePose};
const colors:readonly (readonly [number,number,number])[]=[[1,1,1],[.75,.9,1],[1,.81,.72],[.87,1,.85],[.9,.86,1]];
function pose(a:Pick<Agent,'id'|'kind'|'segments'|'index'|'progress'|'service'|'bus'>):VehiclePose{
 const s=a.segments[a.index],d=Math.max(0,Math.min(s.length,a.progress));let i=1;while(i<s.lengths.length-1&&s.lengths[i]<d)i++;
 const p=s.points[i-1],q=s.points[i],t=(d-s.lengths[i-1])/Math.max(.000001,s.lengths[i]-s.lengths[i-1]);
 return {id:a.id,kind:a.kind,model:a.bus?'city-bus':vehicleModel(a.kind,a.id),service:a.service,...(a.bus?{bus:true}:{}),x:p.x+(q.x-p.x)*t,z:p.z+(q.z-p.z)*t,turn:-Math.atan2(q.x-p.x,q.z-p.z)/(Math.PI/2),tint:a.bus?[1,1,1]:a.service?SERVICE_RULES[a.service].tint:colors[a.id%colors.length]};
}
function lerpPose(a:VehiclePose,b:VehiclePose,t:number):VehiclePose{
 const turnDelta=((b.turn-a.turn+6)%4)-2;
 return {...b,x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t,turn:a.turn+turnDelta*t};
}
export function trafficLimit(population:number,roadCount:number,stops:number):number{
 return Math.max(0,Math.min(MAX_CARS,Math.floor(roadCount*.8),Math.floor(stops*1.5),Math.floor(Math.min(population/12,Math.sqrt(Math.max(0,population))*1.65))));
}
export class DistrictTraffic{
 private graph:TrafficGraph|null=null;
 private freight:FreightHooks|undefined;
 private civilian=true;
 private closedCrossings:ReadonlySet<string>=new Set();
 get occupiedRoadTiles():ReadonlySet<string>{return new Set(this.claims.keys());}
 private busLines:readonly BusLine[]=[];private busLimit=0;private busClock=0;private busCursor=0;private busRiders=0;private busCompleted=0;private busDirections=new Map<string,boolean>();
 private population:PopulationReport|undefined;
 private services:ServiceReport|undefined;
 private serviceClock=0;
 private serviceCursor=0;
 private serviceCompleted=0;
 private serviceCancelled=0;
 private serviceSeconds=0;
 private freightCompleted=0;
 private freightCancelled=0;
 private city:City|null=null;
 private agents:Agent[]=[];
 private claims=new Map<string,Map<string,number>>();
 private last:number|null=null;
 private accumulator=0;
 private spawnClock=0;
 private nextId=1;
 private seed=0x5eeda123;
 private eligible=false;
 private limit=0;
 private civilianLimit=0;
 private freightLimit=0;
 private serviceLimit=0;
 private completed=0;
 private rerouted=0;
 private cancelled=0;
 private random(){this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0;return this.seed/4294967296;}
 private pick<T>(items:readonly T[]):T|undefined{return items[Math.floor(this.random()*items.length)];}
 private makeTrip():Trip|null{
  const g=this.graph;if(!g)return null;
  if(this.population){
   const plan=this.population;
   for(let attempt=0;attempt<10;attempt++){
    let source:Stop|undefined,target:Stop|undefined;
    if(g.shops.length&&this.random()<.30){source=this.pick(plan.occupiedStops);target=this.pick(g.shops);}
    else if(plan.commuteWeight>0){const weight=this.random()*plan.commuteWeight;let lo=0,hi=plan.commutes.length-1;while(lo<hi){const mid=(lo+hi)>>1;if(plan.commutes[mid].weight>weight)hi=mid;else lo=mid+1;}const pair=plan.commutes[lo];source=pair.home;target=pair.work;}
    else {source=this.pick(plan.occupiedStops);target=this.pick(g.shops);}
    if(!source||!target)continue;const reverse=this.random()<.45,a=reverse?target:source,b=reverse?source:target,route=connection(g,a,b);
    if(route&&route.length>1)return {origin:a.lot,destination:b.lot,route,kind:'sedan'};
   }
   return null;
  }
  for(let attempt=0;attempt<16;attempt++){
   const cargo=!this.freight&&g.industry.length>0&&this.random()<.30;
   const source=cargo?this.pick(g.industry):this.pick(g.homes);
   const target=cargo?this.pick([...g.industry,...g.shops]):this.pick(this.random()<.35&&g.shops.length?g.shops:g.work);
   if(!source||!target)continue;
   const reverse=this.random()<.45,a=reverse?target:source,b=reverse?source:target,route=connection(g,a,b);
   if(!route||route.length<2)continue;
   return {origin:a.lot,destination:b.lot,route,kind:cargo?(this.random()<.5?'truck':'delivery'):'sedan'};
  }
  return null;
 }
 private hasConnection(g:TrafficGraph):boolean{
  const reachable=(sources:Stop[],targets:Stop[])=>{
   const access=new Map<number,Set<string>>();
   for(const t of targets)for(const k of t.roads){const c=g.roads.get(k)!.component;let set=access.get(c);if(!set){set=new Set();access.set(c,set);}set.add(cellKey(t.lot)+'@'+k);}
   for(const s of sources)for(const k of s.roads){const set=access.get(g.roads.get(k)!.component);if(set)for(const entry of set){const [lot,road]=entry.split('@');if(lot!==cellKey(s.lot)&&road!==k)return true;}}
   return false;
  };
  return reachable(g.homes,g.work)||reachable(g.industry,[...g.industry,...g.shops]);
 }
 private setCity(city:City){
  if(this.city===city)return;this.city=city;const graph=trafficGraph(city);this.graph=graph;this.eligible=this.hasConnection(graph);
  this.claims.clear();const keep:Agent[]=[];
  for(const a of this.agents){
   const current=a.segments[a.index].key,origin=at(city,a.origin),dest=at(city,a.destination);
   if(!origin||origin.kind!==a.origin.kind||!dest||dest.kind!==a.destination.kind||!graph.roads.has(current)){this.cancelled++;if(a.cargo)this.freightCancelled++;if(a.service)this.serviceCancelled++;continue;}
   const remaining=a.route.slice(a.index),end=remaining[remaining.length-1],valid=remaining.every((key,i)=>graph.roads.has(key)&&(!i||graph.roads.get(remaining[i-1])!.neighbors.includes(key)))&&(a.cargo?.to===null?cellKey(dest)===end:accessRoadKeys(city,dest).includes(end));
   if(!valid){
    const choices=(a.cargo?.to===null?[cellKey(dest)]:accessRoadKeys(city,dest)).map(key=>{const r=graph.roads.get(key);return r&&(a.cargo?.to===null||isAccessRoad(r.kind))?findRoute(graph,current,key):null;}).filter((r):r is readonly string[]=>!!r&&r.length>1).sort((x,y)=>routeTime(graph,x)-routeTime(graph,y));
    if(!choices.length){this.cancelled++;if(a.cargo)this.freightCancelled++;if(a.service)this.serviceCancelled++;continue;}
    a.route=choices[0];a.segments=lanePath(graph,a.route);a.index=0;a.progress=0;a.speed=0;a.wait=0;this.rerouted++;
   }else{
    // Refresh claims after a junction is added or removed, keeping the old path geometry.
    a.segments=a.segments.map((seg,i)=>{
     if(i<a.index)return seg;
     const claim=laneClaim(graph.roads.get(seg.key)!,seg.incoming,seg.outgoing);
     return {...seg,claim,speed:roadSpeed[graph.roads.get(seg.key)!.kind]};
    });
   }
   a.reserved=[];a.tail=null;
   if(!this.free(a.segments[a.index].claim,a.id)){this.cancelled++;if(a.cargo)this.freightCancelled++;if(a.service)this.serviceCancelled++;continue;}
   this.claim(a.segments[a.index].claim,a.id);a.current=pose(a);a.previous=a.current;keep.push(a);
  }
  this.agents=keep;
 }
 private free(claim:string,id:number):boolean{
  if(this.closedCrossings.has(tileOf(claim))&&this.claims.get(tileOf(claim))?.get(claim)!==id)return false;
  const tile=this.claims.get(tileOf(claim));if(!tile)return true;
  for(const [other,owner] of tile)if(owner!==id&&claimsConflict(claim,other))return false;
  return true;
 }
 private claim(key:string,id:number){const tile=tileOf(key);let claims=this.claims.get(tile);if(!claims){claims=new Map();this.claims.set(tile,claims);}claims.set(key,id);}
 private unclaim(key:string,id:number){const tile=tileOf(key),claims=this.claims.get(tile);if(claims?.get(key)!==id)return;claims.delete(key);if(!claims.size)this.claims.delete(tile);}
 private release(a:Agent){
  this.unclaim(a.segments[a.index].claim,a.id);
  for(const key of a.reserved)this.unclaim(key,a.id);
  if(a.tail)this.unclaim(a.tail,a.id);
 }
 private nextClaims(a:Agent):string[]{
  const next=a.segments[a.index+1];if(!next)return [];
  // Reserve the junction and its immediate exit lane atomically. For a small
  // cluster of adjoining intersections, include the next junction's exit too.
  const keys=[next.claim];
  for(let i=a.index+1;i<a.segments.length-1;i++){const crossing=this.graph?.roads.get(a.segments[i].key)?.cell.rail!==undefined;if(!crossing&&(!isMovement(a.segments[i].claim)||keys.length>=4))break;keys.push(a.segments[i+1].claim);}
  return keys;
 }
 private reserveNext(a:Agent):boolean{
  const keys=this.nextClaims(a);
  if(keys.every(key=>a.reserved.includes(key)))return true;
  if(!keys.every(key=>this.free(key,a.id)))return false;
  for(const key of keys)if(!a.reserved.includes(key)){this.claim(key,a.id);a.reserved.push(key);}
  return true;
 }
 private serviceTrip():Trip|null{
  const g=this.graph,plan=this.services;if(!g||!plan?.dispatch.length||this.serviceClock<3.2)return null;
  const active=this.agents.filter(a=>a.service),busy=new Set(active.map(a=>cellKey(a.origin)));
  if(active.length>=this.serviceLimit)return null;
  const pairs=plan.dispatch;
  for(let i=0;i<Math.min(24,pairs.length);i++){
   const pair=pairs[this.serviceCursor++%pairs.length];if(busy.has(cellKey(pair.station.lot)))continue;
   const route=connection(g,pair.station,pair.target);if(!route||route.length<2)continue;
   return {origin:pair.station.lot,destination:pair.target.lot,route,kind:pair.kind==='police-station'?'sedan':'delivery',service:pair.kind};
  }
  return null;
 }
 private busTrip():Trip|null{
  if(!this.busLines.length||this.busClock<1.6||this.agents.filter(a=>a.bus).length>=this.busLimit)return null;
  const occupied=new Set(this.agents.flatMap(a=>a.bus?[a.bus.key]:[]));
  for(let i=0;i<this.busLines.length;i++){const line=this.busLines[this.busCursor++%this.busLines.length];if(occupied.has(line.key))continue;
   const reverse=this.busDirections.get(line.key)??false;
   return {origin:reverse?line.to:line.from,destination:reverse?line.from:line.to,route:reverse?line.reverse:line.route,kind:'delivery',bus:{key:line.key,riders:line.riders}};
  }
  return null;
 }
 private spawn(){
  if(!this.graph||this.agents.length>=this.limit)return;
  const cargo=this.agents.flatMap(a=>a.cargo?[a.cargo]:[]);
  const serviceTrip=this.serviceTrip();
  const busTrip=!serviceTrip?this.busTrip():null;
  const freightTrip=!serviceTrip&&!busTrip&&this.freight&&cargo.length<this.freightLimit?this.freight.next(this.graph,cargo):null;
  if(freightTrip&&freightTrip.route.length===1){this.freight?.arrived(freightTrip.cargo);this.freightCompleted++;return;}
  const trip=serviceTrip??busTrip??freightTrip??(this.civilian&&this.agents.filter(a=>!a.cargo&&!a.service&&!a.bus).length<this.civilianLimit?this.makeTrip():null);if(!trip)return;const segments=lanePath(this.graph,trip.route),id=this.nextId++;
  if(!this.free(segments[0].claim,id))return;
  const initial={...trip,id,segments,index:0,progress:0},p=pose(initial);
  if(trip.service)this.serviceClock=0;
  if(trip.bus){this.busClock=0;this.busDirections.set(trip.bus.key,!(this.busDirections.get(trip.bus.key)??false));}
  this.claim(segments[0].claim,id);this.agents.push({...initial,speed:0,wait:0,reserved:[],tail:null,elapsed:0,previous:p,current:p});
 }
 private step(){
  this.serviceClock=Math.min(10,this.serviceClock+STEP);this.busClock=Math.min(10,this.busClock+STEP);this.spawnClock+=STEP;if(this.spawnClock>=.42){this.spawnClock=0;this.spawn();}
  const keep:Agent[]=[];
  // Vehicles already inside a junction clear it first; among approaches, serve
  // the longest waiting vehicle first. Existing reservations are never revoked.
  const order=[...this.agents].sort((a,b)=>Number(isMovement(b.segments[b.index].claim))-Number(isMovement(a.segments[a.index].claim))||Number(!!b.service)-Number(!!a.service)||b.wait-a.wait||a.id-b.id);
  for(const a of order){
   a.elapsed+=STEP;a.previous=a.current;const seg=a.segments[a.index],next=a.segments[a.index+1],remaining=seg.length-a.progress;
   const base=a.service?1.7:a.kind==='truck'?1.05:a.kind==='delivery'?1.25:1.55,max=base*seg.speed,length=vehicleModelLength[a.bus?'city-bus':vehicleModel(a.kind,a.id)],stop=length/2+.035;
   // A previous tile stays claimed until the rear of the vehicle clears it.
   if(a.tail&&a.progress>=length/2+.025){this.unclaim(a.tail,a.id);a.tail=null;}
   let clearance=this.nextClaims(a).every(key=>a.reserved.includes(key));
   if(next&&!clearance&&remaining<=Math.max(.52,a.speed*a.speed/(2*3.2)+stop))clearance=this.reserveNext(a);
   // A pre-reserved exit can be used without another stop.
   const blocked=!!next&&!clearance;
   const target=next?Math.min(max,Math.sqrt((base*next.speed)**2+2*3.2*remaining)):max;
   const desired=blocked?Math.min(target,Math.sqrt(Math.max(0,2*3.2*(remaining-stop)))):target;
   a.speed=Math.min(a.speed+STEP*2.2,Math.max(a.speed-STEP*3.2,desired));
   const advance=Math.max(0,Math.min(a.speed*STEP,blocked?Math.max(0,remaining-stop):remaining+(next?next.length:0)));
   a.progress+=advance;
   if(blocked&&advance<.001)a.wait+=STEP;else a.wait=0;
   if(a.wait>(a.cargo||a.service||a.bus?30:9)){this.release(a);this.cancelled++;if(a.cargo)this.freightCancelled++;if(a.service)this.serviceCancelled++;continue;}
   if(a.progress>=seg.length-.000001){
    if(!next){this.release(a);this.completed++;if(a.bus){this.busCompleted++;this.busRiders+=a.bus.riders;}if(a.service){this.serviceCompleted++;this.serviceSeconds+=a.elapsed;}if(a.cargo){this.freightCompleted++;this.freight?.arrived(a.cargo);}continue;}
    if(a.reserved.includes(next.claim)){
     if(a.tail)this.unclaim(a.tail,a.id);
     a.tail=seg.claim;a.index++;a.progress=Math.max(0,a.progress-seg.length);
     a.reserved=a.reserved.filter(key=>key!==next.claim);
    }
   }
   a.current=pose(a);keep.push(a);
  }
  this.agents=keep;
 }
 advance(now:number,city:City,population:number,enabled:boolean,paused:boolean,freight?:FreightHooks,civilian=true,populationPlan?:PopulationReport,services?:ServiceReport,busLines:readonly BusLine[]=[],closedCrossings:ReadonlySet<string>=new Set()):readonly VehiclePose[]{
  this.freight=freight;this.civilian=civilian;this.population=populationPlan;this.services=services;this.busLines=busLines;this.closedCrossings=closedCrossings;this.setCity(city);const g=this.graph!;const residents=populationPlan?.residents??Math.floor(population);
  // Separate role budgets. Freight slots never become civilian cars.
  const tripPopulation=populationPlan?Math.min(residents,populationPlan.commutingWorkers*3+(g.shops.length?residents*.5:0)):residents;
  this.civilianLimit=civilian?trafficLimit(tripPopulation,g.roads.size,g.homes.length+g.work.length):0;
  this.freightLimit=freight?Math.min(28,Math.max(1,Math.ceil(residents/100)+Math.floor(g.industry.length/4)),Math.max(1,Math.floor(g.roads.size*.35))):0;
  this.serviceLimit=services?.dispatch.length?Math.min(8,Math.max(1,Math.floor(residents/180)),Math.max(1,Math.floor(g.roads.size*.12))):0;
  this.busLimit=Math.min(6,busLines.length);this.limit=Math.min(MAX_CARS,this.civilianLimit+this.freightLimit+this.serviceLimit+this.busLimit);
  if(!enabled){this.agents=[];this.claims.clear();this.last=null;this.accumulator=0;return [];}
  if(paused){this.last=null;this.accumulator=0;for(const a of this.agents)a.previous=a.current;return this.agents.map(a=>a.current);}
  const dt=this.last===null?0:Math.min(.25,Math.max(0,(now-this.last)/1000));this.last=now;this.accumulator+=dt;
  while(this.accumulator>=STEP){this.step();this.accumulator-=STEP;}
  return this.agents.map(a=>lerpPose(a.previous,a.current,this.accumulator/STEP));
 }
 get activeShipments():readonly Shipment[]{return this.agents.flatMap(a=>a.cargo?[a.cargo]:[]);}
 get active(){return (this.eligible||!!this.freight||!!this.services?.dispatch.length||this.busLimit>0)&&this.limit>0||this.agents.length>0;}
 get freightStats(){return {active:this.agents.filter(a=>!!a.cargo).length,waiting:this.agents.filter(a=>!!a.cargo&&a.wait>.2).length,completed:this.freightCompleted,cancelled:this.freightCancelled};}
 get serviceStats(){return {active:this.agents.filter(a=>!!a.service).length,waiting:this.agents.filter(a=>!!a.service&&a.wait>.2).length,completed:this.serviceCompleted,cancelled:this.serviceCancelled,averageSeconds:this.serviceCompleted?Math.round(this.serviceSeconds/this.serviceCompleted*10)/10:0};}
 get busStats(){return {active:this.agents.filter(a=>a.bus).length,riders:this.busRiders,completed:this.busCompleted};}
 get stats(){return {vehicles:this.agents.length,completed:this.completed,rerouted:this.rerouted,cancelled:this.cancelled};}
 reset(){this.closedCrossings=new Set();this.busLines=[];this.busLimit=0;this.busClock=0;this.busCursor=0;this.busRiders=0;this.busCompleted=0;this.busDirections.clear();this.city=null;this.graph=null;this.agents=[];this.claims.clear();this.last=null;this.accumulator=0;this.spawnClock=0;this.eligible=false;this.limit=0;this.civilianLimit=0;this.freightLimit=0;this.serviceLimit=0;this.completed=0;this.rerouted=0;this.cancelled=0;this.freightCompleted=0;this.freightCancelled=0;this.freight=undefined;this.population=undefined;this.services=undefined;this.serviceClock=0;this.serviceCursor=0;this.serviceCompleted=0;this.serviceCancelled=0;this.serviceSeconds=0;}
}
