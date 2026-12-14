import {MAX_AIRCRAFT_AGENTS,airAgentBudget,flightPassengers} from './districtScaling';
import {at,cellKey,NEIGHBORS,isAirport,isAccessRoad,roadMask} from './districtModel';
import type {Cell,City,Lot} from './districtModel';
import {roadHeight,landscapeKey} from './districtTerrain';
import type {Landscape} from './districtTerrain';
import type {World,Metrics} from './districtEconomy';

export const MIN_RUNWAY=8,MAX_AIRCRAFT=MAX_AIRCRAFT_AGENTS;
export const MAX_RUNWAY_GRADE=.36;
const distance=(a:Cell,b:Cell)=>Math.abs(a.x-b.x)+Math.abs(a.z-b.z);
const neighbors=(c:Cell)=>NEIGHBORS.map(d=>({x:c.x+d.x,z:c.z+d.z}));
const same=(a:Cell,b:Cell)=>a.x===b.x&&a.z===b.z;
const roadConnected=(city:City,lot:Lot)=>neighbors(lot).some(c=>{const r=at(city,c);return !!r&&isAccessRoad(r.kind);});
export type AirportStatus='short-runway'|'uneven-runway'|'no-taxiway'|'no-gate'|'no-terminal'|'no-tower'|'no-road'|'no-staff'|'no-power'|'ready';
type AirportRoute={id:string;network:string;runway:readonly Lot[];taxi:readonly Cell[];gate:Lot;terminal:Lot;tower:Lot;keys:readonly string[]};
export type AirportPlan={routes:readonly AirportRoute[];status:ReadonlyMap<string,AirportStatus>;online:number};
const networkCounts=new WeakMap<AirportPlan,number>();
function networkCount(plan:AirportPlan){let n=networkCounts.get(plan);if(n===undefined){n=new Set(plan.routes.map(r=>r.network)).size;networkCounts.set(plan,n);}return n;}
const EMPTY_PLAN:AirportPlan={routes:[],status:new Map(),online:0};
type Topology={routes:AirportRoute[];status:Map<string,AirportStatus>};
const cached=new WeakMap<City,{land:string;topology:Topology}>();
const statusOrder:readonly AirportStatus[]=['short-runway','uneven-runway','no-taxiway','no-gate','no-terminal','no-tower','no-road','no-staff','no-power','ready'];
function mark(status:Map<string,AirportStatus>,key:string,value:AirportStatus){const old=status.get(key);if(!old||statusOrder.indexOf(value)>statusOrder.indexOf(old))status.set(key,value);}
function topology(city:City,land:Landscape):Topology{
 const landKey=landscapeKey(land),old=cached.get(city);if(old?.land===landKey)return old.topology;
 const parts=city.filter(l=>isAirport(l.kind)),runways=parts.filter(l=>l.kind==='airport-runway'),taxiways=new Map(parts.filter(l=>l.kind==='airport-taxiway').map(l=>[cellKey(l),l]));
 const gates=parts.filter(l=>l.kind==='airport-gate'),terminals=parts.filter(l=>l.kind==='airport-terminal'),towers=parts.filter(l=>l.kind==='airport-tower');
 const status=new Map<string,AirportStatus>(),routes:AirportRoute[]=[];
 for(const p of parts)status.set(cellKey(p),p.kind==='airport-runway'?'short-runway':'no-taxiway');
 const components=new Map<string,string>(),members=new Map<string,Cell[]>();
 for(const [key,lot] of taxiways){if(components.has(key))continue;const queue:Cell[]=[lot];components.set(key,key);for(let i=0;i<queue.length;i++)for(const n of neighbors(queue[i])){const k=cellKey(n);if(taxiways.has(k)&&!components.has(k)){components.set(k,key);queue.push(n);}}members.set(key,queue);}
 const axis=(l:Lot)=>l.rotation%2?{x:1,z:0}:{x:0,z:1};
 const match=(c:Cell,l:Lot)=>{const a=at(city,c);return a?.kind==='airport-runway'&&a.rotation%2===l.rotation%2?a:undefined;};
 for(const start of runways){
  const d=axis(start);if(match({x:start.x-d.x,z:start.z-d.z},start))continue;
  const strip:Lot[]=[start];for(let i=1;;i++){const n=match({x:start.x+d.x*i,z:start.z+d.z*i},start);if(!n)break;strip.push(n);}
  const runwayKeys=strip.map(cellKey),apply=(keys:readonly string[],reason:AirportStatus)=>keys.forEach(k=>mark(status,k,reason));
  if(strip.length<MIN_RUNWAY)continue;
  const heights=strip.map(l=>roadHeight(land,l.x,l.z));if(Math.max(...heights)-Math.min(...heights)>MAX_RUNWAY_GRADE){apply(runwayKeys,'uneven-runway');continue;}
  apply(runwayKeys,'no-taxiway');
  const id=runwayKeys[0]+'>'+runwayKeys[runwayKeys.length-1];
  for(const reversed of [false,true]){
   const runway=reversed?[...strip].reverse():strip,exit=runway[runway.length-1],queue:Cell[]=[],parents=new Map<string,Cell|null>(),networkKeys=new Set<string>();
   for(const n of neighbors(exit)){const k=cellKey(n),component=components.get(k);if(component&&!parents.has(k)){parents.set(k,null);queue.push(n);networkKeys.add(component);}}
   if(!queue.length)continue;
   for(let i=0;i<queue.length;i++)for(const n of neighbors(queue[i])){const k=cellKey(n);if(taxiways.has(k)&&!parents.has(k)){parents.set(k,queue[i]);queue.push(n);}}
   const reachable=[...parents.keys()],keys=[...runwayKeys,...reachable];apply(keys,'no-gate');
   for(const gate of gates){
    const joins=neighbors(gate).filter(n=>parents.has(cellKey(n)));if(!joins.length)continue;
    const gateKey=cellKey(gate),gateKeys=[...keys,gateKey];apply(gateKeys,'no-terminal');
    const terminal=terminals.find(t=>distance(t,gate)===1);if(!terminal)continue;
    const terminalKeys=[...gateKeys,cellKey(terminal)];apply(terminalKeys,'no-tower');
    const tower=towers.filter(t=>distance(t,terminal)<=6).sort((a,b)=>Number(roadConnected(city,b))-Number(roadConnected(city,a))||distance(a,terminal)-distance(b,terminal)||cellKey(a).localeCompare(cellKey(b)))[0];if(!tower)continue;
    const allKeys=[...terminalKeys,cellKey(tower)];apply(allKeys,'no-road');
    const path:Cell[]=[gate];let cursor:Cell|null=joins[0];while(cursor){path.push(cursor);cursor=parents.get(cellKey(cursor))??null;}path.push(exit);path.reverse();
    const network=components.get(cellKey(joins[0]))!;
    routes.push({id:id+'|'+cellKey(gate)+'|'+cellKey(exit),network,runway,taxi:path,gate,terminal,tower,keys:allKeys});
   }
  }
 }
 const result={routes,status};cached.set(city,{land:landKey,topology:result});return result;
}
export function airportPlan(w:World,m:Pick<Metrics,'population'|'utilities'>):AirportPlan{
 if(!w.city.some(l=>isAirport(l.kind)))return EMPTY_PLAN;
 const graph=topology(w.city,w),status=new Map(graph.status),routes:AirportRoute[]=[];
 for(const r of graph.routes){
  const connected=roadConnected(w.city,r.terminal)&&roadConnected(w.city,r.tower);
  const staffed=w.mode==='sandbox'||[r.terminal,r.tower].every(l=>(m.population.staffing.get(cellKey(l))??0)>=.25);
  const powered=w.mode==='sandbox'||[r.terminal,r.tower].every(l=>(m.utilities.lots.get(cellKey(l))?.power??0)>=.35);
  const reason:AirportStatus=!connected?'no-road':!staffed?'no-staff':!powered?'no-power':'ready';
  r.keys.forEach(k=>mark(status,k,reason));if(reason==='ready')routes.push(r);
 }
 return {routes,status,online:new Set(routes.map(r=>cellKey(r.terminal))).size};
}
export function airportSurface(city:City,lot:Lot):{id:string;rotation:number}{
 if(lot.kind==='airport-runway'){
  const d=lot.rotation%2?{x:1,z:0}:{x:0,z:1};
  const aligned=(c:Cell)=>{const a=at(city,c);return a?.kind==='airport-runway'&&a.rotation%2===lot.rotation%2;};
  const before=aligned({x:lot.x-d.x,z:lot.z-d.z}),after=aligned({x:lot.x+d.x,z:lot.z+d.z});
  return !before||!after?{id:'airport-runway-end',rotation:(lot.rotation%2?3:0)+(before?2:0)}:{id:lot.kind,rotation:lot.rotation};
 }
 if(lot.kind==='airport-taxiway'){
  const set=new Set(neighbors(lot).filter(c=>{const a=at(city,c);return a&&(a.kind==='airport-taxiway'||a.kind==='airport-gate'||a.kind==='airport-runway');}).map(cellKey)),mask=roadMask(lot,set);
  // Models use local +z as their initial connection, with quarter-turn rotations.
  const bits=[2,4,8,1];const rotate=(base:number,turn:number)=>{let out=0;for(let i=0;i<4;i++)if(base&bits[i])out|=bits[(i+turn)%4];return out;};
  for(let turn=0;turn<4;turn++){if(mask===rotate(10,turn))return {id:'airport-taxi-straight',rotation:turn};if(mask===rotate(6,turn))return {id:'airport-taxi-bend',rotation:turn};if(mask===rotate(2,turn))return {id:'airport-taxi-end',rotation:turn};if(mask===rotate(14,turn))return {id:'airport-taxi-t',rotation:turn};}
  return {id:lot.kind,rotation:0};
 }
 return {id:lot.kind,rotation:lot.rotation};
}
export type FlightPhase='approach'|'landing'|'taxi-in'|'turnaround'|'taxi-out'|'takeoff'|'departure';
export type AirPose={x:number;z:number;turn:number;height:number};
type Point=Cell&{height:number};
type Segment={phase:FlightPhase;points:Point[];duration:number;heading:number};
type Flight={route:AirportRoute;segments:Segment[];index:number;elapsed:number;passengers:number};
export type AirStats={active:number;cancelled:number;flights:readonly {terminal:string;gate:string;phase:FlightPhase;passengers:number}[]};
export const initialAirStats=():AirStats=>({active:0,cancelled:0,flights:[]});
const heading=(a:Cell,b:Cell)=>Math.atan2(b.x-a.x,b.z-a.z)*-2/Math.PI;
const ease=(t:number)=>t*t*(3-2*t);
function segments(r:AirportRoute,w:World):Segment[]{
 const strip=r.runway,first=strip[0],last=strip[strip.length-1],dx=Math.sign(last.x-first.x),dz=Math.sign(last.z-first.z),ground=(c:Cell):Point=>({...c,height:roadHeight(w,c.x,c.z)+.035});
 const groundPath=(cells:readonly Cell[])=>cells.map(ground),start=ground(first),end=ground(last);
 const outside=(c:Cell,dir:number,alt:number):Point=>({x:dx?dx*dir>0?w.size+3:-4:c.x,z:dz?dz*dir>0?w.size+3:-4:c.z,height:alt});
 const approach:Point={x:first.x-dx*5,z:first.z-dz*5,height:start.height+1.25},takeoff:Point={x:first.x-dx*5,z:first.z-dz*5,height:start.height+1.65};
 const taxi=groundPath(r.taxi),reverse=[...taxi].reverse(),park=taxi[taxi.length-1];
 const length=(a:Cell,b:Cell)=>Math.hypot(a.x-b.x,a.z-b.z);
 const runwayLength=strip.length-1,gateHeading=heading(taxi[taxi.length-2],park);
 return [
  {phase:'approach',points:[outside(first,-1,start.height+6),approach,start],duration:Math.max(5,length(outside(first,-1,0),start)/12),heading:heading(approach,start)},
  {phase:'landing',points:groundPath(strip),duration:Math.max(2,runwayLength/3),heading:heading(first,last)},
  {phase:'taxi-in',points:taxi,duration:Math.max(2,(taxi.length-1)/.9),heading:gateHeading},
  {phase:'turnaround',points:[park,park],duration:9,heading:gateHeading},
  {phase:'taxi-out',points:reverse,duration:Math.max(2,(taxi.length-1)/.9),heading:gateHeading+2},
  {phase:'takeoff',points:[...groundPath([...strip].reverse()).slice(0,-1),{...start,height:start.height+.16},takeoff],duration:Math.max(3,(runwayLength+5)/3.3),heading:heading(last,first)},
  {phase:'departure',points:[takeoff,outside(first,-1,start.height+7)],duration:Math.max(5,length(outside(first,-1,0),first)/12),heading:heading(last,first)}
 ];
}
function pose(f:Flight):AirPose{
 const s=f.segments[f.index],t=Math.min(1,f.elapsed/s.duration),points=s.points;
 // Distance-weighted motion avoids abrupt speed changes between long approach and short runway legs.
 let total=0;const lengths:number[]=[];for(let i=1;i<points.length;i++){const len=Math.hypot(points[i].x-points[i-1].x,points[i].z-points[i-1].z,points[i].height-points[i-1].height);lengths.push(len);total+=len;}
 if(!total)return {...points[0],turn:s.heading};
 let travel=total*(s.phase==='landing'?1-(1-t)**1.5:s.phase==='takeoff'?t**1.5:t),i=0;
 while(i<lengths.length-1&&travel>lengths[i])travel-=lengths[i++];
 const a=points[i],b=points[i+1],u=lengths[i]?Math.min(1,travel/lengths[i]):0;
 let turn=heading(a,b);
 if((s.phase==='taxi-in'||s.phase==='taxi-out')&&i>0&&u<.22){const previous=heading(points[i-1],a),delta=((turn-previous+6)%4)-2;turn=previous+delta*ease(u/.22);}
 return {x:a.x+(b.x-a.x)*u,z:a.z+(b.z-a.z)*u,height:a.height+(b.height-a.height)*u,turn};
}
export function recordFlight(w:World,passengers:number):World{
 const p=Math.max(0,Math.min(96,Math.floor(passengers))),old=w.aviation??{flights:0,passengers:0,revenue:0},gross=p*4;
 return {...w,aviation:{flights:Math.min(1e9,old.flights+1),passengers:Math.min(1e9,old.passengers+p),revenue:Math.min(1e9,old.revenue+gross)},cash:w.mode==='sandbox'?w.cash:Math.max(0,Math.min(1e9,w.cash+gross-80))};
}
export class DistrictAir{
 private flights:Flight[]=[];private last:number|null=null;private clock=0;private cursor=0;private cancelled=0;private cooldown=new Map<string,number>();private available=false;
 get active(){return this.available||this.flights.length>0;}
 get stats():AirStats{return {active:this.flights.length,cancelled:this.cancelled,flights:this.flights.map(f=>({terminal:cellKey(f.route.terminal),gate:cellKey(f.route.gate),phase:f.segments[f.index].phase,passengers:f.passengers}))};}
 reset(){this.flights=[];this.last=null;this.clock=0;this.cursor=0;this.cancelled=0;this.cooldown.clear();this.available=false;}
 advance(now:number,w:World,plan:AirportPlan,enabled:boolean,paused:boolean,completed:(passengers:number)=>void):readonly AirPose[]{
  this.available=enabled&&plan.routes.length>0;if(!enabled){this.last=null;return [];}
  // Validate physical routes after construction/demolition or service loss. A cancelled
  // flight never credits passengers or revenue. Keep different networks separate.
  const before=this.flights.length;
  if(!before&&!this.available){this.last=null;return [];}
  if(before)this.flights=this.flights.filter(f=>plan.routes.some(r=>r.id===f.route.id&&r.taxi.length===f.route.taxi.length&&r.taxi.every((c,i)=>same(c,f.route.taxi[i]))&&same(r.tower,f.route.tower)&&same(r.terminal,f.route.terminal)));
  this.cancelled+=before-this.flights.length;
  if(paused){this.last=null;return this.flights.map(pose);}
  const dt=this.last===null?0:Math.min(.25,Math.max(0,(now-this.last)/1000));this.last=now;this.clock+=dt;
  for(let i=this.flights.length-1;i>=0;i--){const f=this.flights[i];f.elapsed+=dt;while(f.elapsed>=f.segments[f.index].duration){f.elapsed-=f.segments[f.index].duration;f.index++;if(f.index===f.segments.length){this.flights.splice(i,1);this.cooldown.set(f.route.network,this.clock+5);completed(f.passengers);break;}}}
  const limit=airAgentBudget(networkCount(plan),w.population,w.mode==='sandbox');
  if(this.flights.length<limit&&plan.routes.length){
   // One plane per connected taxi network and runway. No crossing or stand conflicts.
   for(let i=0;i<plan.routes.length;i++){
    const r=plan.routes[(this.cursor+i)%plan.routes.length],blocked=this.flights.some(f=>f.route.network===r.network||f.route.keys.some(k=>r.keys.includes(k)));
    if(blocked||(this.cooldown.get(r.network)??0)>this.clock)continue;
    const passengers=flightPassengers(w.population,limit);if(!passengers&&w.mode!=='sandbox')continue;
    this.flights.push({route:r,segments:segments(r,w),index:0,elapsed:0,passengers});this.cursor=(this.cursor+i+1)%plan.routes.length;break;
   }
  }
  return this.flights.map(pose);
 }
}
export function airportStatusText(s:AirportStatus,language:'de'|'en'){
 const labels:Record<AirportStatus,[string,string]>={'short-runway':['Runway needs eight aligned tiles','Landebahn benötigt acht ausgerichtete Felder'],'uneven-runway':['Runway too uneven','Landebahn zu uneben'],'no-taxiway':['Connect a taxiway to a runway end','Rollweg mit Landebahnende verbinden'],'no-gate':['Connect an aircraft stand to the taxiway','Stellplatz an Rollweg anschließen'],'no-terminal':['Place a terminal beside the stand','Terminal neben Stellplatz bauen'],'no-tower':['Build a control tower within six tiles of the terminal','Kontrolltower innerhalb von sechs Feldern zum Terminal bauen'],'no-road':['Terminal and tower need road access','Terminal und Tower benötigen Straßenanschluss'],'no-staff':['At least 25% staff required','Mindestens 25 % Personal erforderlich'],'no-power':['At least 35% electricity required','Mindestens 35 % Strom erforderlich'],ready:['Operational airport','Betriebsbereiter Flughafen']};return labels[s][language==='de'?1:0];
}
export function flightPhaseText(s:FlightPhase,language:'de'|'en'){
 const labels:Record<FlightPhase,[string,string]>={approach:['Approaching','Anflug'],landing:['Landing','Landung'],'taxi-in':['Taxi to stand','Rollen zum Stellplatz'],turnaround:['Turnaround','Abfertigung'],'taxi-out':['Taxi to runway','Rollen zur Startbahn'],takeoff:['Taking off','Start'],departure:['Departing','Abflug']};return labels[s][language==='de'?1:0];
}
