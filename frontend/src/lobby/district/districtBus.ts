import {busAgentBudget} from './districtScaling';
import {accessCity,accessRoadKeys,cellKey,networkCity} from './districtModel';
import type {Lot} from './districtModel';
import type {World} from './districtEconomy';
import {findRoute,routeTime,trafficGraph} from './districtTraffic';
import type {Stop,TrafficGraph} from './districtTraffic';
import type {CommutePair,PopulationReport} from './districtPopulation';
import {remainingRoadPopulation} from './districtCommutes';

export type BusLine={key:string;from:Lot;to:Lot;route:readonly string[];reverse:readonly string[];riders:number;stops?:readonly Lot[];stopIndices?:readonly number[];signature?:string;color?:string;name?:string};
export type BusStats={active:number;riders:number;completed:number};
export const initialBusStats=():BusStats=>({active:0,riders:0,completed:0});
const distance=(a:Lot,b:Lot)=>Math.abs(a.x-b.x)+Math.abs(a.z-b.z);
export const BUS_COLORS=['#4fd6c7','#60a5fa','#fbbf65','#e797dc','#a6d875','#f28c82','#b6a2f5','#e3d77a'] as const;
export const MAX_BUS_LINES=32,MAX_BUS_STOPS=12;
export type BusDefinition={id:string;name:string;color:string;enabled:boolean;stops:string[]};
export type BusNetwork={mode:'auto'|'manual';lines:BusDefinition[]};
export const isBusStop=(lot:Lot)=>lot.kind==='bus-stop'||lot.kind==='landmark-bus-exchange';
export function decodeBusNetwork(raw:unknown,size:number):BusNetwork|null{
 if(!raw||typeof raw!=='object')return null;const n=raw as BusNetwork;
 if(n.mode!=='auto'&&n.mode!=='manual'||!Array.isArray(n.lines)||n.lines.length>MAX_BUS_LINES)return null;
 const ids=new Set<string>(),routeKeys=new Set<string>(),lines:BusDefinition[]=[];
 for(const d of n.lines){
  if(!d||typeof d.id!=='string'||!/^b[0-9]{1,6}$/.test(d.id)||ids.has(d.id)||typeof d.name!=='string'||!d.name.trim()||d.name.length>32||typeof d.color!=='string'||!/^#[0-9a-f]{6}$/i.test(d.color)||typeof d.enabled!=='boolean'||!Array.isArray(d.stops)||d.stops.length<2||d.stops.length>MAX_BUS_STOPS||new Set(d.stops).size!==d.stops.length)return null;
  if(d.stops.some(k=>typeof k!=='string'||!/^\d{1,3}:\d{1,3}$/.test(k)||k.split(':').some(v=>Number(v)>=size)))return null;
  const forward=d.stops.join('>'),reverse=[...d.stops].reverse().join('>'),routeKey=forward<reverse?forward:reverse;if(routeKeys.has(routeKey))return null;routeKeys.add(routeKey);
  ids.add(d.id);lines.push({id:d.id,name:d.name.trim(),color:d.color,enabled:d.enabled,stops:[...d.stops]});
 }
 return {mode:n.mode,lines};
}
export function updateBusNetwork(w:World,network:BusNetwork):World{
 const n=decodeBusNetwork(network,w.size);return n?{...w,busNetwork:n}:w;
}
type BusTopology={graph:TrafficGraph;stops:Map<string,Stop>;routes:Map<string,ResolvedBusRoute>};
const topologyCache=new WeakMap<TrafficGraph,BusTopology>();
export function busTopology(w:World):BusTopology{
 const city=accessCity(w.city,w.zones),graph=trafficGraph(networkCity(city,w.size)),old=topologyCache.get(graph);if(old)return old;
 const stops=new Map(city.filter(isBusStop).map(l=>[cellKey(l),{lot:l,roads:accessRoadKeys(city,l).filter(k=>graph.roads.has(k)).sort()}]));
 const result={graph,stops,routes:new Map<string,ResolvedBusRoute>()};topologyCache.set(graph,result);return result;
}
export type ResolvedBusRoute={valid:boolean;reason:'ok'|'stops'|'missing'|'access'|'disconnected'|'length';route:readonly string[];stopIndices:readonly number[];lots:readonly Lot[]};
export function resolveBusRoute(topology:BusTopology,keys:readonly string[]):ResolvedBusRoute{
 const cacheKey=keys.join('>'),cached=topology.routes.get(cacheKey);if(cached)return cached;
 const {graph,stops}=topology,lots:Lot[]=[],empty=(reason:ResolvedBusRoute['reason']):ResolvedBusRoute=>({valid:false,reason,route:[],stopIndices:[],lots});
 let result:ResolvedBusRoute;
 const resolve=():ResolvedBusRoute=>{
  if(keys.length<2||keys.length>MAX_BUS_STOPS||new Set(keys).size!==keys.length)return empty('stops');
  const selected:Stop[]=[];for(const key of keys){const s=stops.get(key);if(!s)return empty('missing');lots.push(s.lot);selected.push(s);if(!s.roads.length)return empty('access');}
  // A single, consistent frontage per intermediate stop is chosen by dynamic
  // programming. Joining shortest paths at these anchors guarantees one
  // continuous drivable route, including elevated roads and junctions.
  type Path={cost:number;route:readonly string[];indices:number[]};
  let previous=new Map<string,Path>(selected[0].roads.map(k=>[k,{cost:0,route:[k],indices:[0]}]));
  for(let i=1;i<selected.length;i++){
   const next=new Map<string,Path>();
   for(const to of selected[i].roads)for(const [from,path] of previous){
    if(from===to)continue;
    const leg=findRoute(graph,from,to);if(!leg||leg.length<2)continue;
    const cost=path.cost+routeTime(graph,leg),old=next.get(to);
    if(!old||cost<old.cost){const route=[...path.route,...leg.slice(1)];next.set(to,{cost,route,indices:[...path.indices,route.length-1]});}
   }
   if(!next.size)return empty('disconnected');previous=next;
  }
  const best=[...previous.values()].sort((a,b)=>a.cost-b.cost)[0];if(!best||best.route.length>4096)return empty('length');
  return {valid:true,reason:'ok',route:best.route,stopIndices:best.indices,lots};
 };
 result=resolve();if(topology.routes.size>=96){const first=topology.routes.keys().next().value;if(first!==undefined)topology.routes.delete(first);}topology.routes.set(cacheKey,result);return result;
}
export function manualBusStatus(w:World){
 const topology=busTopology(w);return (w.busNetwork?.lines??[]).map(def=>({def,resolved:resolveBusRoute(topology,def.stops)}));
}
export function automaticBusDefinitions(lines:readonly BusLine[]):BusDefinition[]{
 return lines.slice(0,MAX_BUS_LINES).map((l,i)=>({id:'b'+(i+1),name:'Bus '+(i+1),color:BUS_COLORS[i%BUS_COLORS.length],enabled:true,stops:(l.stops??[l.from,l.to]).map(cellKey)}));
}
export function nextBusId(lines:readonly BusDefinition[]){let i=1;while(lines.some(l=>l.id==='b'+i))i++;return 'b'+i;}
type BusPlan={lines:BusLine[];roadPopulation:PopulationReport;assignedRiders:number};
function finishPlan(lines:BusLine[],population:PopulationReport,served:ReadonlyMap<CommutePair,number>):BusPlan{
 const roadPopulation=remainingRoadPopulation(population,served);
 // A transfer occupies two seats but removes one commuter from road traffic.
 return {lines,roadPopulation,assignedRiders:population.commutingWorkers-roadPopulation.commutingWorkers};
}

function nearbyStops(stop:Stop,index:ReadonlyMap<string,Stop>,graph:TrafficGraph):Stop[]{
 const components=new Set(stop.roads.map(k=>graph.roads.get(k)?.component).filter(v=>v!==undefined));
 const result:Stop[]=[];
 for(let dx=-3;dx<=3;dx++){
  const radius=3-Math.abs(dx);
  for(let dz=-radius;dz<=radius;dz++){
   const candidate=index.get(cellKey({x:stop.lot.x+dx,z:stop.lot.z+dz}));
   if(candidate?.roads.some(k=>{const c=graph.roads.get(k)?.component;return c!==undefined&&components.has(c);}))result.push(candidate);
  }
 }
 return result;
}

const cache=new WeakMap<ReturnType<typeof trafficGraph>,{population:PopulationReport;budget:number;network:BusNetwork|undefined;result:BusPlan}>();
export function busPlan(w:World,population:PopulationReport,roadAgentBudget=250):BusPlan{
 
 const city=accessCity(w.city,w.zones),graph=trafficGraph(networkCity(city,w.size));
 const old=cache.get(graph);if(old?.population===population&&old.budget===roadAgentBudget&&old.network===w.busNetwork)return old.result;
 const stops=city.filter(isBusStop).map(l=>({lot:l,roads:accessRoadKeys(city,l).filter(k=>graph.roads.has(k))})).filter(s=>s.roads.length);
 const budget=busAgentBudget(population.residents,graph.roads.size,stops.length,roadAgentBudget);
 if(w.busNetwork?.mode==='manual'){const result=manualBusPlan(w,population,budget);cache.set(graph,{population,budget:roadAgentBudget,network:w.busNetwork,result});return result;}
 const empty:BusPlan={lines:[],roadPopulation:population,assignedRiders:0};if(stops.length<2||!population.commutes.length){cache.set(graph,{population,budget:roadAgentBudget,network:w.busNetwork,result:empty});return empty;}
 const stopIndex=new Map(stops.map(s=>[cellKey(s.lot),s]));
 const nearbyCache=new Map<string,Stop[]>();
 const nearby=(stop:Stop):Stop[]=>{
  const key=cellKey(stop.lot),old=nearbyCache.get(key);if(old)return old;
  const result=nearbyStops(stop,stopIndex,graph).sort((a,b)=>distance(a.lot,stop.lot)-distance(b.lot,stop.lot)||cellKey(a.lot).localeCompare(cellKey(b.lot))).slice(0,2);
  nearbyCache.set(key,result);return result;
 };
 const routes=new Map<string,{route:readonly string[];reverse:readonly string[]}|null>();
 const connect=(a:Stop,b:Stop)=>{
  const key=cellKey(a.lot)+'>'+cellKey(b.lot);if(routes.has(key))return routes.get(key)!;
  let best:readonly string[]|null=null,cost=Infinity;
  for(const x of a.roads)for(const y of b.roads){if(x===y)continue;const route=findRoute(graph,x,y);if(route&&route.length>=3&&routeTime(graph,route)<cost){best=route;cost=routeTime(graph,route);}}
  const result=best?{route:best,reverse:[...best].reverse()}:null;routes.set(key,result);return result;
 };
 const candidates=new Map<string,{line:BusLine;assigned:Map<CommutePair,number>}>();
 for(const pair of population.commutes){if(distance(pair.home.lot,pair.work.lot)<4)continue;let matched=false;
  for(const a of nearby(pair.home)){if(matched)break;for(const b of nearby(pair.work)){
   if(distance(a.lot,b.lot)<3)continue;
   const forward=cellKey(a.lot)<cellKey(b.lot),from=forward?a:b,to=forward?b:a,key=cellKey(from.lot)+'>'+cellKey(to.lot);
   let candidate=candidates.get(key);
   if(!candidate){const route=connect(from,to);if(!route)continue;candidate={line:{key,from:from.lot,to:to.lot,...route,riders:0},assigned:new Map()};candidates.set(key,candidate);}
   // A recurring return trip serves the same commuter cohort; capacity is eight.
   const count=Math.min(pair.workers,Math.max(1,Math.floor(pair.workers*.5)),(candidate.line.from.kind==='landmark-bus-exchange'||candidate.line.to.kind==='landmark-bus-exchange'?16:8)-candidate.line.riders);
   if(count<=0)continue;candidate.line.riders+=count;candidate.assigned.set(pair,count);matched=true;break;
  }}
 }
 const lines:BusLine[]=[],served=new Map<CommutePair,number>();
 for(const candidate of [...candidates.values()].sort((a,b)=>b.line.riders-a.line.riders||a.line.key.localeCompare(b.line.key)).slice(0,budget)){
  lines.push(candidate.line);for(const [pair,count] of candidate.assigned)served.set(pair,count);
 }
 // Transfer commuters via a completed exchange. Admit both legs atomically
 // within the existing route budget and count the commuter only once.
 const hub=stops.find(s=>s.lot.kind==='landmark-bus-exchange');
 if(hub){
  let transferChecks=0;
  const lineFor=(a:Stop,b:Stop)=>{const forward=cellKey(a.lot)<cellKey(b.lot),from=forward?a:b,to=forward?b:a,key=cellKey(from.lot)+'>'+cellKey(to.lot);return lines.find(l=>l.key===key)??(()=>{if(lines.length>=budget)return null;const route=connect(from,to);return route?{key,from:from.lot,to:to.lot,...route,riders:0}:null;})();};
  for(const pair of population.commutes){
   const remaining=pair.workers-(served.get(pair)??0);if(remaining<=0||distance(pair.home.lot,pair.work.lot)<4)continue;
   if(transferChecks++>=96)break;
   let matched=false;
   for(const a of nearby(pair.home)){if(matched)break;if(a===hub)continue;
    for(const b of nearby(pair.work)){if(b===hub||a===b)continue;const first=lineFor(a,hub),second=lineFor(hub,b);if(!first||!second||first.key===second.key)continue;
     const missing=[first,second].filter(l=>!lines.some(v=>v.key===l.key));if(lines.length+missing.length>budget)continue;
     const count=Math.min(remaining,Math.max(1,Math.floor(pair.workers*.5)),16-first.riders,16-second.riders);if(count<=0)continue;
     lines.push(...missing);first.riders+=count;second.riders+=count;served.set(pair,(served.get(pair)??0)+count);matched=true;break;
    }
   }
  }
 }
 const result=finishPlan(lines,population,served);cache.set(graph,{population,budget:roadAgentBudget,network:w.busNetwork,result});return result;
}

function manualBusPlan(w:World,population:PopulationReport,budget:number):BusPlan{
 const topology=busTopology(w),{graph}=topology;
 const statuses=manualBusStatus(w).filter(s=>s.def.enabled&&s.resolved.valid).slice(0,budget);
 const lines:BusLine[]=statuses.map(({def,resolved:r})=>({key:def.id,name:def.name,color:def.color,from:r.lots[0],to:r.lots[r.lots.length-1],stops:r.lots,route:r.route,reverse:[...r.route].reverse(),stopIndices:r.stopIndices,signature:def.stops.join('>')+'|'+r.route.join(','),riders:0}));
 if(!lines.length||!population.commutes.length)return {lines,roadPopulation:population,assignedRiders:0};
 const capacity=lines.map(l=>l.stops!.some(s=>s.kind==='landmark-bus-exchange')?16:8);
 const memberships=new Map<string,number[]>(),served=new Map<CommutePair,number>();
 lines.forEach((l,i)=>l.stops!.forEach(s=>{const k=cellKey(s),list=memberships.get(k)??[];list.push(i);memberships.set(k,list);}));
 // Keep the actual stops for each line so every leg covers a nonzero trip.
 type Access=Map<number,string[]>;
 const nearbyCache=new Map<string,Access>();
 function accessibleLines(stop:Stop):Access{
  const key=cellKey(stop.lot),cached=nearbyCache.get(key);if(cached)return cached;
  const out:Access=new Map();
  for(const candidate of nearbyStops(stop,topology.stops,graph)){
   const k=cellKey(candidate.lot);
   for(const i of memberships.get(k)??[]){
    const keys=out.get(i)??[];keys.push(k);out.set(i,keys);
   }
  }
  nearbyCache.set(key,out);return out;
 }
 const free=(i:number)=>capacity[i]-lines[i].riders;
 function connection(a:Access,b:Access):number[]|undefined{
  for(const [i,starts] of a){
   const ends=b.get(i);
   if(ends&&free(i)>0&&starts.some(start=>ends.some(end=>start!==end)))return [i];
  }
  for(const [i,starts] of a){
   if(free(i)<=0)continue;
   for(const [j,ends] of b){
    if(i===j||free(j)<=0)continue;
    for(const hub of statuses[i].def.stops){
     if(!statuses[j].def.stops.includes(hub))continue;
     if(starts.some(start=>start!==hub&&ends.some(end=>end!==hub&&end!==start)))return [i,j];
    }
   }
  }
 }
 for(const pair of population.commutes){
  if(distance(pair.home.lot,pair.work.lot)<4)continue;
  const a=accessibleLines(pair.home),b=accessibleLines(pair.work);if(!a.size||!b.size)continue;
  const chosen=connection(a,b);if(!chosen)continue;
  const n=Math.min(pair.workers,Math.max(1,Math.floor(pair.workers*.5)),...chosen.map(free));if(n<=0)continue;
  chosen.forEach(i=>lines[i].riders+=n);served.set(pair,n);
  if(lines.every((_,i)=>free(i)<=0))break;
 }
 return finishPlan(lines,population,served);
}
