import {cellKey,networkCity,SERVICE_KINDS,SERVICE_RULES,isService,roadSpeed,frontageCells,isAccessRoad} from './districtModel';
import type {City,ServiceKind,Lot,Cell} from './districtModel';
import {trafficGraph} from './districtTraffic';
import type {Stop,TrafficGraph} from './districtTraffic';
import type {PopulationReport} from './districtPopulation';

type Station={stop:Stop;kind:ServiceKind;key:string};
type Candidate={station:Station;home:Stop;cost:number};
type Layout={stations:Station[];candidates:Candidate[]};
export type ServiceSummary={buildings:number;connected:number;capacity:number;served:number;coverage:number;staffed:number;jobs:number};
export type ServiceDispatch={kind:ServiceKind;station:Stop;target:Stop;weight:number};
export type ServiceReport={summary:Record<ServiceKind,ServiceSummary>;homes:ReadonlyMap<string,Readonly<Record<ServiceKind,number>>>;facilities:ReadonlyMap<string,{kind:ServiceKind;capacity:number;served:number;connected:boolean}>;dispatch:readonly ServiceDispatch[];quality:number};
const layouts=new WeakMap<City,Map<number,Layout>>();
const reports=new WeakMap<Layout,WeakMap<PopulationReport,ServiceReport>>();
const record=<T>(fn:()=>T):Record<ServiceKind,T>=>Object.fromEntries(SERVICE_KINDS.map(k=>[k,fn()])) as Record<ServiceKind,T>;
function layout(city:City,size:number):Layout{
 let bySize=layouts.get(city);if(!bySize){bySize=new Map();layouts.set(city,bySize);}
 const old=bySize.get(size);if(old)return old;
 const g=trafficGraph(networkCity(city,size)),stations:Station[]=[],candidates:Candidate[]=[];
 for(const stop of g.work)if(isService(stop.lot.kind))stations.push({stop,kind:stop.lot.kind,key:cellKey(stop.lot)});
 const homesByRoad=new Map<string,Stop[]>();
 for(const h of g.homes)for(const k of h.roads){let a=homesByRoad.get(k);if(!a){a=[];homesByRoad.set(k,a);}a.push(h);}
 // Bounded integer-cost Dijkstra over actual roads. Highway speed reduces travel cost,
 // but highway tiles cannot serve as direct entrances. Cache only on topology changes.
 for(const station of stations){
  const max=SERVICE_RULES[station.kind].range,buckets=Array.from({length:max+1},()=>[] as string[]),dist=new Map<string,number>(),seen=new Set<string>();
  for(const k of station.stop.roads){dist.set(k,0);buckets[0].push(k);}
  for(let cost=0;cost<=max;cost++)for(const key of buckets[cost]){
   if(dist.get(key)!==cost)continue;
   for(const h of homesByRoad.get(key)??[]){const hk=cellKey(h.lot);const total=cost+2*((h.accessDepth??1)-1);if(total<=max&&!seen.has(hk)){seen.add(hk);candidates.push({station,home:h,cost:total});}}
   const road=g.roads.get(key)!;
   for(const next of road.neighbors){const d=cost+Math.ceil(1/roadSpeed[road.kind]+1/roadSpeed[g.roads.get(next)!.kind]);if(d<=max&&d<(dist.get(next)??Infinity)){dist.set(next,d);buckets[d].push(next);}}
  }
 }
 candidates.sort((a,b)=>a.cost-b.cost||a.station.key.localeCompare(b.station.key)||cellKey(a.home.lot).localeCompare(cellKey(b.home.lot)));
 const result={stations,candidates};bySize.set(size,result);return result;
}
export function serviceReport(city:City,size:number,population:PopulationReport):ServiceReport{
 const l=layout(city,size);let cache=reports.get(l);if(!cache){cache=new WeakMap();reports.set(l,cache);}const old=cache.get(population);if(old)return old;
 const summary=record<ServiceSummary>(()=>({buildings:0,connected:0,capacity:0,served:0,coverage:0,staffed:0,jobs:0})),facilities=new Map<string,{kind:ServiceKind;capacity:number;served:number;connected:boolean}>(),homes=new Map<string,Record<ServiceKind,number>>(),dispatch:ServiceDispatch[]=[];
 const connected=new Set(l.stations.map(s=>s.key));
 for(const lot of city){if(!isService(lot.kind))continue;const kind=lot.kind,key=cellKey(lot),r=SERVICE_RULES[kind],s=summary[kind],filled=population.workplaces.get(key)?.filled??0,access=connected.has(key);
  // A basic municipal staff keeps a new service usable; local jobs raise its capacity.
  const capacity=access?Math.floor(r.capacity*(.20+.80*filled/r.jobs)):0;
  facilities.set(key,{kind,capacity,served:0,connected:access});s.buildings++;s.connected+=Number(access);s.capacity+=capacity;s.staffed+=filled;s.jobs+=r.jobs;
 }
 for(const key of population.homes.keys())homes.set(key,record(()=>0));
 for(const c of l.candidates){
  const k=c.station.kind,key=cellKey(c.home.lot),h=population.homes.get(key);if(!h)continue;
  const f=facilities.get(c.station.key)!,s=summary[k],served=homes.get(key)!;
  // Empty houses do not consume capacity. Show their potential coverage separately below.
  const count=Math.min(h.residents-served[k],f.capacity-f.served);if(count<=0)continue;
  served[k]+=count;f.served+=count;s.served+=count;
  if(k!=='school'&&!c.station.stop.roads.some(r=>c.home.roads.includes(r)))dispatch.push({kind:k,station:c.station.stop,target:c.home,weight:count});
 }
 for(const [key,h] of population.homes){const values=homes.get(key)!;if(h.residents)for(const k of SERVICE_KINDS)values[k]/=h.residents;}
 for(const c of l.candidates){const key=cellKey(c.home.lot);if(!population.homes.get(key)?.residents&&facilities.get(c.station.key)!.served<facilities.get(c.station.key)!.capacity)homes.get(key)![c.station.kind]=1;}
 for(const k of SERVICE_KINDS)summary[k].coverage=population.residents?summary[k].served/population.residents:0;
 const quality=SERVICE_KINDS.reduce((sum,k)=>sum+summary[k].coverage,0)/SERVICE_KINDS.length;
 const result={summary,homes,facilities,dispatch,quality};cache.set(population,result);return result;
}

export type ServicePreview={kind:ServiceKind;connected:boolean;reachable:ReadonlySet<string>;roads:ReadonlySet<string>;unserved:number;reachableHomes:number;maxAdditional:number};
const homeRoads=new WeakMap<TrafficGraph,Map<string,Stop[]>>();
function previewHomeRoads(g:TrafficGraph){
 let result=homeRoads.get(g);if(result)return result;
 result=new Map();for(const h of g.homes)for(const key of h.roads){let a=result.get(key);if(!a){a=[];result.set(key,a);}a.push(h);}
 homeRoads.set(g,result);return result;
}
// A bounded traversal of the EXISTING network, with exactly the service report's
// speed-weighted cost. No temporary city, job reassignment, save write or mutation.
export function previewService(city:City,size:number,cell:Cell,kind:ServiceKind,population:PopulationReport,report:ServiceReport):ServicePreview{
 const g=trafficGraph(networkCity(city,size)),r=SERVICE_RULES[kind],starts=frontageCells({...cell,kind,rotation:0}).map(cellKey).filter(k=>{const road=g.roads.get(k);return !!road&&isAccessRoad(road.kind);});
 const buckets=Array.from({length:r.range+1},()=>[] as string[]),dist=new Map<string,number>(),reachable=new Set<string>(),roads=new Set<string>(),byRoad=previewHomeRoads(g);
 for(const key of starts){dist.set(key,0);buckets[0].push(key);}
 for(let cost=0;cost<=r.range;cost++)for(const key of buckets[cost]){
  if(dist.get(key)!==cost)continue;roads.add(key);
  for(const h of byRoad.get(key)??[])if(cost+2*((h.accessDepth??1)-1)<=r.range)reachable.add(cellKey(h.lot));
  const road=g.roads.get(key)!;
  for(const next of road.neighbors){const d=cost+Math.ceil(1/roadSpeed[road.kind]+1/roadSpeed[g.roads.get(next)!.kind]);if(d<=r.range&&d<(dist.get(next)??Infinity)){dist.set(next,d);buckets[d].push(next);}}
 }
 let unserved=0;for(const key of reachable){const home=population.homes.get(key);if(home)unserved+=Math.round(home.residents*(1-(report.homes.get(key)?.[kind]??0)));}
 return {kind,connected:starts.length>0,reachable,roads,unserved,reachableHomes:reachable.size,maxAdditional:Math.min(unserved,r.capacity)};
}
