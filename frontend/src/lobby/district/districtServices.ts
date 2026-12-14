import {cellKey,networkCity,SERVICE_KINDS,SERVICE_RULES,serviceRules,serviceTier,isService,serviceCategory,facilityRules,isMetroActive,roadSpeed,frontageCells,groundFrontage} from './districtModel';
import type {City,ServiceKind,ServiceTier,Cell} from './districtModel';
import {trafficGraph} from './districtTraffic';
import type {Stop,TrafficGraph} from './districtTraffic';
import type {PopulationReport} from './districtPopulation';
import type {UtilityReport} from './districtUtilities';

type Station={stop:Stop;kind:ServiceKind;key:string};
type Candidate={station:Station;home:Stop;key:string;cost:number};
type Layout={stations:Station[];candidates:Candidate[];reachable:ReadonlyMap<string,Readonly<Record<ServiceKind,boolean>>>};
export type ServiceSummary={buildings:number;connected:number;capacity:number;served:number;coverage:number;staffed:number;jobs:number;nominalCapacity:number;reachableResidents:number;unreachable:number;unservedReachable:number;tiers:[number,number,number]};
export type ServiceFacility={kind:ServiceKind;tier:ServiceTier;capacity:number;nominalCapacity:number;served:number;connected:boolean;staffed:number;jobs:number;power:number;water:number;reachableResidents:number;reachableHomes:number;maintenance:number;range:number};
export type ServiceDispatch={kind:ServiceKind;station:Stop;target:Stop;weight:number};
export type ServiceReport={summary:Record<ServiceKind,ServiceSummary>;homes:ReadonlyMap<string,Readonly<Record<ServiceKind,number>>>;facilities:ReadonlyMap<string,ServiceFacility>;reachable:ReadonlyMap<string,Readonly<Record<ServiceKind,boolean>>>;dispatch:readonly ServiceDispatch[];quality:number};
const layouts=new WeakMap<City,Map<number,Layout>>();
const reports=new WeakMap<Layout,WeakMap<PopulationReport,{utilities?:UtilityReport;report:ServiceReport}>>();
const record=<T>(fn:()=>T):Record<ServiceKind,T>=>Object.fromEntries(SERVICE_KINDS.map(k=>[k,fn()])) as Record<ServiceKind,T>;
function layout(city:City,size:number):Layout{
 let bySize=layouts.get(city);if(!bySize){bySize=new Map();layouts.set(city,bySize);}
 const old=bySize.get(size);if(old)return old;
 const g=trafficGraph(networkCity(city,size)),stations:Station[]=[],candidates:Candidate[]=[],reachable=new Map<string,Record<ServiceKind,boolean>>();
 for(const stop of g.work){const kind=serviceCategory(stop.lot.kind);if(kind)stations.push({stop,kind,key:cellKey(stop.lot)});}
 const homesByRoad=new Map<string,Stop[]>();
 for(const h of g.homes)for(const k of h.roads){let a=homesByRoad.get(k);if(!a){a=[];homesByRoad.set(k,a);}a.push(h);}
 // Bounded integer-cost Dijkstra over actual roads. Highway speed reduces travel cost,
 // but highway tiles cannot serve as direct entrances. Cache only on topology changes.
 for(const station of stations){
  const max=facilityRules(station.stop.lot.kind,station.stop.lot.serviceTier)!.range,buckets=Array.from({length:max+1},()=>[] as string[]),dist=new Map<string,number>(),seen=new Set<string>();
  for(const k of station.stop.roads){dist.set(k,0);buckets[0].push(k);}
  for(let cost=0;cost<=max;cost++)for(const key of buckets[cost]){
   if(dist.get(key)!==cost)continue;
   for(const h of homesByRoad.get(key)??[]){const hk=cellKey(h.lot);const total=cost+2*((h.accessDepth??1)-1);if(total<=max&&!seen.has(hk)){seen.add(hk);let reach=reachable.get(hk);if(!reach){reach=record(()=>false);reachable.set(hk,reach);}reach[station.kind]=true;candidates.push({station,home:h,key:hk,cost:total});}}
   const road=g.roads.get(key)!;
   for(const next of road.neighbors){const d=cost+Math.ceil(1/roadSpeed[road.kind]+1/roadSpeed[g.roads.get(next)!.kind]);if(d<=max&&d<(dist.get(next)??Infinity)){dist.set(next,d);buckets[d].push(next);}}
  }
 }
 candidates.sort((a,b)=>a.cost-b.cost||a.station.key.localeCompare(b.station.key)||a.key.localeCompare(b.key));
 const result={stations,candidates,reachable};bySize.set(size,result);return result;
}
export function serviceReport(city:City,size:number,population:PopulationReport,utilities?:UtilityReport):ServiceReport{
 const l=layout(city,size);let cache=reports.get(l);if(!cache){cache=new WeakMap();reports.set(l,cache);}const old=cache.get(population);if(old&&old.utilities===utilities)return old.report;
 const summary=record<ServiceSummary>(()=>({buildings:0,connected:0,capacity:0,served:0,coverage:0,staffed:0,jobs:0,nominalCapacity:0,reachableResidents:0,unreachable:0,unservedReachable:0,tiers:[0,0,0]})),facilities=new Map<string,ServiceFacility>(),homes=new Map<string,Record<ServiceKind,number>>(),dispatch:ServiceDispatch[]=[];
 const connected=new Set(l.stations.map(s=>s.key));
 for(const lot of city){const kind=serviceCategory(lot.kind);if(!kind)continue;const key=cellKey(lot),mega=isMetroActive(lot.kind),tier=mega?3:serviceTier(lot),r=facilityRules(lot.kind,tier)!,s=summary[kind],filled=population.workplaces.get(key)?.filled??0,access=connected.has(key),power=utilities?.lots.get(key)?.power??(utilities?0:1),water=utilities?.lots.get(key)?.water??(utilities?0:1);
  // A basic municipal staff keeps a new service usable; local jobs raise its capacity.
  // Legacy local service remains usable. Expanded capacity requires actual utilities.
  const base=mega?0:SERVICE_RULES[kind].capacity,supplied=base+(r.capacity-base)*Math.min(1,Math.max(0,Math.min(power,water)));
  const capacity=access?Math.floor(supplied*(mega?Math.min(1,filled/r.jobs):.20+.80*Math.min(1,filled/r.jobs))):0;
  facilities.set(key,{kind,tier,capacity,nominalCapacity:r.capacity,served:0,connected:access,staffed:filled,jobs:r.jobs,power,water,reachableResidents:0,reachableHomes:0,maintenance:r.maintenance,range:r.range});s.buildings++;s.connected+=Number(access);s.capacity+=capacity;s.staffed+=filled;s.jobs+=r.jobs;s.nominalCapacity+=r.capacity;s.tiers[tier-1]++;
 }
 for(const key of population.homes.keys())homes.set(key,record(()=>0));
 for(const c of l.candidates){
  const k=c.station.kind,key=c.key,h=population.homes.get(key);if(!h)continue;
  const f=facilities.get(c.station.key)!,s=summary[k],served=homes.get(key)!;f.reachableHomes++;f.reachableResidents+=h.residents;
  // Empty houses do not consume capacity. Show their potential coverage separately below.
  const count=Math.min(h.residents-served[k],f.capacity-f.served);if(count<=0)continue;
  served[k]+=count;f.served+=count;s.served+=count;
  if(k!=='school'&&!c.station.stop.roads.some(r=>c.home.roads.includes(r)))dispatch.push({kind:k,station:c.station.stop,target:c.home,weight:count});
 }
 for(const [key,h] of population.homes){const values=homes.get(key)!;if(h.residents)for(const k of SERVICE_KINDS){values[k]/=h.residents;if(l.reachable.get(key)?.[k])summary[k].reachableResidents+=h.residents;}}
 for(const c of l.candidates){const key=c.key;if(homes.has(key)&&!population.homes.get(key)?.residents&&facilities.get(c.station.key)!.served<facilities.get(c.station.key)!.capacity)homes.get(key)![c.station.kind]=1;}
 for(const k of SERVICE_KINDS){const s=summary[k];s.coverage=population.residents?s.served/population.residents:0;s.unreachable=Math.max(0,population.residents-s.reachableResidents);s.unservedReachable=Math.max(0,s.reachableResidents-s.served);}
 const quality=SERVICE_KINDS.reduce((sum,k)=>sum+summary[k].coverage,0)/SERVICE_KINDS.length;
 const result={summary,homes,facilities,dispatch,quality,reachable:l.reachable};cache.set(population,{utilities,report:result});return result;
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
 const g=trafficGraph(networkCity(city,size)),r=SERVICE_RULES[kind],starts=frontageCells({...cell,kind,rotation:0}).map(cellKey).filter(k=>{const road=g.roads.get(k);return !!road&&groundFrontage(road.cell);});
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
