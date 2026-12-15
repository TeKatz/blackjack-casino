import {busAgentBudget} from './districtScaling';
import {accessCity,accessRoadKeys,cellKey,networkCity} from './districtModel';
import type {Lot} from './districtModel';
import type {World} from './districtEconomy';
import {findRoute,routeTime,trafficGraph} from './districtTraffic';
import type {Stop} from './districtTraffic';
import type {CommutePair,PopulationReport} from './districtPopulation';

export type BusLine={key:string;from:Lot;to:Lot;route:readonly string[];reverse:readonly string[];riders:number};
export type BusStats={active:number;riders:number;completed:number};
export const initialBusStats=():BusStats=>({active:0,riders:0,completed:0});
const distance=(a:Lot,b:Lot)=>Math.abs(a.x-b.x)+Math.abs(a.z-b.z);
const cache=new WeakMap<ReturnType<typeof trafficGraph>,{population:PopulationReport;budget:number;result:{lines:BusLine[];roadPopulation:PopulationReport}}>();
export function busPlan(w:World,population:PopulationReport,roadAgentBudget=250):{lines:BusLine[];roadPopulation:PopulationReport}{
 
 const city=accessCity(w.city,w.zones),graph=trafficGraph(networkCity(city,w.size));
 const old=cache.get(graph);if(old?.population===population&&old.budget===roadAgentBudget)return old.result;
 const stops=city.filter(l=>l.kind==='bus-stop'||l.kind==='landmark-bus-exchange').map(l=>({lot:l,roads:accessRoadKeys(city,l).filter(k=>graph.roads.has(k))})).filter(s=>s.roads.length);
 const budget=busAgentBudget(population.residents,graph.roads.size,stops.length,roadAgentBudget),empty={lines:[],roadPopulation:population};if(stops.length<2||!population.commutes.length){cache.set(graph,{population,budget:roadAgentBudget,result:empty});return empty;}
 const nearbyCache=new Map<string,Stop[]>();
 const nearby=(stop:Stop):Stop[]=>{
  const key=cellKey(stop.lot),old=nearbyCache.get(key);if(old)return old;
  const groups=new Set(stop.roads.flatMap(k=>{const road=graph.roads.get(k);return road?[road.component]:[];}));
  const result=stops.filter(s=>distance(s.lot,stop.lot)<=3&&s.roads.some(k=>groups.has(graph.roads.get(k)!.component))).sort((a,b)=>distance(a.lot,stop.lot)-distance(b.lot,stop.lot)||cellKey(a.lot).localeCompare(cellKey(b.lot))).slice(0,2);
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
 let weight=0,diverted=0;
 const commutes=population.commutes.flatMap(pair=>{const taken=served.get(pair)??0,workers=pair.workers-taken;diverted+=taken;if(!workers)return [];weight+=workers;return [{...pair,workers,weight}];});
 const roadPopulation:PopulationReport=diverted?{...population,commutes,commuteWeight:weight,commutingWorkers:Math.max(0,population.commutingWorkers-diverted)}:population;
 const result={lines,roadPopulation};cache.set(graph,{population,budget:roadAgentBudget,result});return result;
}
