import {NEIGHBORS,cellKey,isRoad,isAccessRoad,roadSpeed,at,frontageCells} from './districtModel';
import type {Cell,City,Lot,ModelAsset,RoadKind} from './districtModel';
import type {Shipment} from './districtMarket';
import {categoryOf,jobsFor} from './districtNeighborhood';
export type VehicleKind='sedan'|'delivery'|'truck';
export const VEHICLE_MODELS:readonly ModelAsset[]=[{id:'sedan',pack:'cars',file:'sedan'},{id:'delivery',pack:'cars',file:'delivery'},{id:'truck',pack:'cars',file:'truck'}];
export const vehicleLength:Record<VehicleKind,number>={sedan:.30,delivery:.36,truck:.40};
const STEP=1/15,LANE=.17,MAX_CARS=80;
type Point={x:number;z:number};
type Road={cell:Cell;kind:RoadKind;neighbors:string[];component:number};
export type Stop={lot:Lot;roads:string[]};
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
 for(const r of roads.values())r.neighbors=NEIGHBORS.map(d=>cellKey(add(r.cell,d))).filter(k=>roads.has(k));
 let component=0;
 for(const [key,r] of roads){if(r.component>=0)continue;const queue=[key];r.component=component;for(let i=0;i<queue.length;i++)for(const k of roads.get(queue[i])!.neighbors){const n=roads.get(k)!;if(n.component<0){n.component=component;queue.push(k);}}component++;}
 const stops=city.filter(l=>!isRoad(l.kind)).map(l=>({lot:l,roads:frontageCells(l).map(cellKey).filter(k=>{const r=roads.get(k);return !!r&&isAccessRoad(r.kind);})})).filter(s=>s.roads.length>0);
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
type Trip={origin:Lot;destination:Lot;route:readonly string[];kind:VehicleKind;cargo?:Shipment};
export type FreightTrip=Trip&{cargo:Shipment};
export type FreightHooks={next:(graph:TrafficGraph,active:readonly Shipment[])=>FreightTrip|null;arrived:(cargo:Shipment)=>void};
function connection(graph:TrafficGraph,a:Stop,b:Stop):readonly string[]|null{
 if(cellKey(a.lot)===cellKey(b.lot))return null;
 let best:readonly string[]|null=null;
 for(const x of a.roads)for(const y of b.roads){if(x===y)continue;const route=findRoute(graph,x,y);if(route&&(!best||routeTime(graph,route)<routeTime(graph,best)))best=route;}
 return best;
}
// A two-way road (straight OR bend) has two independent directional lanes.
// Only actual junctions, dead ends and unmatched legacy paths need exclusive access.
function laneClaim(road:Road,incoming:Point,outgoing:Point):string{
 const key=cellKey(road.cell),entry=cellKey(add(road.cell,incoming,-1)),exit=cellKey(add(road.cell,outgoing));
 return road.neighbors.length===2&&entry!==exit&&road.neighbors.includes(entry)&&road.neighbors.includes(exit)
  ?key+'|'+outgoing.x+','+outgoing.z:key+'|junction';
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
export type VehiclePose={id:number;kind:VehicleKind;x:number;z:number;turn:number;tint:readonly [number,number,number]};
type Agent=Trip&{id:number;segments:Segment[];index:number;progress:number;speed:number;wait:number;reserved:string|null;previous:VehiclePose;current:VehiclePose};
const colors:readonly (readonly [number,number,number])[]=[[1,1,1],[.75,.9,1],[1,.81,.72],[.87,1,.85],[.9,.86,1]];
function pose(a:Pick<Agent,'id'|'kind'|'segments'|'index'|'progress'>):VehiclePose{
 const s=a.segments[a.index],d=Math.max(0,Math.min(s.length,a.progress));let i=1;while(i<s.lengths.length-1&&s.lengths[i]<d)i++;
 const p=s.points[i-1],q=s.points[i],t=(d-s.lengths[i-1])/Math.max(.000001,s.lengths[i]-s.lengths[i-1]);
 return {id:a.id,kind:a.kind,x:p.x+(q.x-p.x)*t,z:p.z+(q.z-p.z)*t,turn:-Math.atan2(q.x-p.x,q.z-p.z)/(Math.PI/2),tint:colors[a.id%colors.length]};
}
function lerpPose(a:VehiclePose,b:VehiclePose,t:number):VehiclePose{
 const turnDelta=((b.turn-a.turn+6)%4)-2;
 return {...b,x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t,turn:a.turn+turnDelta*t};
}
export function trafficLimit(population:number,roadCount:number,stops:number):number{
 return Math.max(0,Math.min(MAX_CARS,Math.floor(roadCount*.8),Math.floor(stops*1.5),Math.max(3,Math.floor(Math.sqrt(Math.max(0,population))*2.5))));
}
export class DistrictTraffic{
 private graph:TrafficGraph|null=null;
 private freight:FreightHooks|undefined;
 private civilian=true;
 private freightCompleted=0;
 private freightCancelled=0;
 private city:City|null=null;
 private agents:Agent[]=[];
 private claims=new Map<string,number>();
 private last:number|null=null;
 private accumulator=0;
 private spawnClock=0;
 private nextId=1;
 private seed=0x5eeda123;
 private eligible=false;
 private limit=0;
 private completed=0;
 private rerouted=0;
 private cancelled=0;
 private random(){this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0;return this.seed/4294967296;}
 private pick<T>(items:readonly T[]):T|undefined{return items[Math.floor(this.random()*items.length)];}
 private makeTrip():Trip|null{
  const g=this.graph;if(!g)return null;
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
   if(!origin||origin.kind!==a.origin.kind||!dest||dest.kind!==a.destination.kind||!graph.roads.has(current)){this.cancelled++;if(a.cargo)this.freightCancelled++;continue;}
   const remaining=a.route.slice(a.index),end=remaining[remaining.length-1],valid=remaining.every((key,i)=>graph.roads.has(key)&&(!i||graph.roads.get(remaining[i-1])!.neighbors.includes(key)))&&(a.cargo?.to===null?cellKey(dest)===end:frontageCells(dest).some(c=>cellKey(c)===end)&&isAccessRoad(graph.roads.get(end)!.kind));
   if(!valid){
    const choices=(a.cargo?.to===null?[dest]:frontageCells(dest)).map(c=>{const key=cellKey(c),r=graph.roads.get(key);return r&&(a.cargo?.to===null||isAccessRoad(r.kind))?findRoute(graph,current,key):null;}).filter((r):r is readonly string[]=>!!r&&r.length>1).sort((x,y)=>routeTime(graph,x)-routeTime(graph,y));
    if(!choices.length){this.cancelled++;if(a.cargo)this.freightCancelled++;continue;}
    a.route=choices[0];a.segments=lanePath(graph,a.route);a.index=0;a.progress=0;a.speed=0;a.wait=0;this.rerouted++;
   }else{
    // Refresh claims after a junction is added or removed, keeping the old path geometry.
    a.segments=a.segments.map((seg,i)=>{
     if(i<a.index)return seg;
     const claim=laneClaim(graph.roads.get(seg.key)!,seg.incoming,seg.outgoing);
     return {...seg,claim,speed:roadSpeed[graph.roads.get(seg.key)!.kind]};
    });
   }
   a.reserved=null;
   if(!this.free(a.segments[a.index].claim,a.id)){this.cancelled++;if(a.cargo)this.freightCancelled++;continue;}
   this.claims.set(a.segments[a.index].claim,a.id);a.current=pose(a);a.previous=a.current;keep.push(a);
  }
  this.agents=keep;
 }
 private free(claim:string,id:number):boolean{
  const tile=claim.split('|')[0],keys=claim.endsWith('|junction')?[tile+'|junction',tile+'|1,0',tile+'|-1,0',tile+'|0,1',tile+'|0,-1']:[claim,tile+'|junction'];
  return keys.every(k=>!this.claims.has(k)||this.claims.get(k)===id);
 }
 private release(a:Agent){const key=a.segments[a.index].claim;if(this.claims.get(key)===a.id)this.claims.delete(key);if(a.reserved&&this.claims.get(a.reserved)===a.id)this.claims.delete(a.reserved);}
 private spawn(){
  if(!this.graph||this.agents.length>=this.limit)return;
  const cargo=this.agents.flatMap(a=>a.cargo?[a.cargo]:[]);
  const freightTrip=this.freight&&cargo.length<28?this.freight.next(this.graph,cargo):null;
  const trip=freightTrip??(this.civilian&&this.agents.length-cargo.length<Math.max(0,this.limit-(this.freight?Math.min(12,Math.floor(this.limit/3)):0))?this.makeTrip():null);if(!trip)return;const segments=lanePath(this.graph,trip.route),id=this.nextId++;
  if(!this.free(segments[0].claim,id))return;
  const initial={...trip,id,segments,index:0,progress:0},p=pose(initial);
  this.claims.set(segments[0].claim,id);this.agents.push({...initial,speed:0,wait:0,reserved:null,previous:p,current:p});
 }
 private step(){
  this.spawnClock+=STEP;if(this.spawnClock>=.42){this.spawnClock=0;this.spawn();}
  const keep:Agent[]=[];
  // Stable order provides a simple first-arrival right-of-way; reservations remain held until crossing.
  for(const a of this.agents){
   a.previous=a.current;const seg=a.segments[a.index],next=a.segments[a.index+1],remaining=seg.length-a.progress;
   const base=a.kind==='truck'?1.05:a.kind==='delivery'?1.25:1.55,max=base*seg.speed,stop=vehicleLength[a.kind]/2+.035;
   if(next&&remaining<Math.max(.52,a.speed*a.speed/(2*3.2)+stop)&&!a.reserved&&this.free(next.claim,a.id)){this.claims.set(next.claim,a.id);a.reserved=next.claim;}
   const blocked=!!next&&!a.reserved;
   const target=next?Math.min(max,Math.sqrt((base*next.speed)**2+2*3.2*remaining)):max;
   const desired=blocked?Math.min(target,Math.sqrt(Math.max(0,2*3.2*(remaining-stop)))):target;
   a.speed=Math.min(a.speed+STEP*2.2,Math.max(a.speed-STEP*3.2,desired));
   const advance=Math.max(0,Math.min(a.speed*STEP,blocked?Math.max(0,remaining-stop):remaining+(next?next.length:0)));
   a.progress+=advance;
   if(blocked&&advance<.001)a.wait+=STEP;else a.wait=0;
   if(a.wait>(a.cargo?30:9)){this.release(a);this.cancelled++;if(a.cargo)this.freightCancelled++;continue;}
   if(a.progress>=seg.length-.000001){
    if(!next){this.release(a);this.completed++;if(a.cargo){this.freightCompleted++;this.freight?.arrived(a.cargo);}continue;}
    if(a.reserved){this.claims.delete(seg.claim);a.index++;a.progress=Math.max(0,a.progress-seg.length);a.reserved=null;}
   }
   a.current=pose(a);keep.push(a);
  }
  this.agents=keep;
 }
 advance(now:number,city:City,population:number,enabled:boolean,paused:boolean,freight?:FreightHooks,civilian=true):readonly VehiclePose[]{
  this.freight=freight;this.civilian=civilian;this.setCity(city);const g=this.graph!;const normal=civilian?trafficLimit(population,g.roads.size,g.homes.length+g.work.length):0;this.limit=freight?Math.min(MAX_CARS,normal+Math.min(28,Math.max(4,Math.floor(g.roads.size*.35)))):normal;
  if(!enabled){this.agents=[];this.claims.clear();this.last=null;this.accumulator=0;return [];}
  if(paused){this.last=null;this.accumulator=0;for(const a of this.agents)a.previous=a.current;return this.agents.map(a=>a.current);}
  const dt=this.last===null?0:Math.min(.25,Math.max(0,(now-this.last)/1000));this.last=now;this.accumulator+=dt;
  while(this.accumulator>=STEP){this.step();this.accumulator-=STEP;}
  return this.agents.map(a=>lerpPose(a.previous,a.current,this.accumulator/STEP));
 }
 get active(){return (this.eligible||!!this.freight)&&this.limit>0||this.agents.length>0;}
 get freightStats(){return {active:this.agents.filter(a=>!!a.cargo).length,waiting:this.agents.filter(a=>!!a.cargo&&a.wait>.2).length,completed:this.freightCompleted,cancelled:this.freightCancelled};}
 get stats(){return {vehicles:this.agents.length,completed:this.completed,rerouted:this.rerouted,cancelled:this.cancelled};}
 reset(){this.city=null;this.graph=null;this.agents=[];this.claims.clear();this.last=null;this.accumulator=0;this.spawnClock=0;this.eligible=false;this.limit=0;this.completed=0;this.rerouted=0;this.cancelled=0;this.freightCompleted=0;this.freightCancelled=0;this.freight=undefined;}
}
