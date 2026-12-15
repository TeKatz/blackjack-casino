import {BUILDINGS,cellKey,networkCity,isUtility,isService,isOffice,serviceCategory} from './districtModel';
import type {City,Lot} from './districtModel';
import {analyzeCity,jobsFor} from './districtNeighborhood';
import {trafficGraph} from './districtTraffic';
import type {Stop} from './districtTraffic';
import {landscapeKey} from './districtTerrain';
import type {Landscape} from './districtTerrain';
import {waterNetwork,waterRoute} from './districtWaterNetwork';
import {railNetwork,railLoop} from './districtRail';
import type {Station} from './districtRail';
import {utilityReport} from './districtUtilities';
import type {UtilityPair} from './districtUtilities';
export type HomePopulation={lot:Lot;capacity:number;residents:number;workers:number;employed:number;connected:boolean;happiness:number};
export type Workplace={lot:Lot;jobs:number;filled:number};
export type CommutePair={home:Stop;work:Stop;workers:number;weight:number;rail?:{from:string;to:string};ferry?:{from:string;to:string}};
export type PopulationReport={residents:number;workers:number;employed:number;unemployed:number;vacancies:number;housingVacancies:number;connectedResidents:number;walkingWorkers:number;commutingWorkers:number;homes:ReadonlyMap<string,HomePopulation>;workplaces:ReadonlyMap<string,Workplace>;staffing:ReadonlyMap<string,number>;commutes:readonly CommutePair[];commuteWeight:number;occupiedStops:readonly Stop[]};
type Home={lot:Lot;capacity:number;stop?:Stop;happiness:number;nearby:readonly string[];components:readonly number[]};
type Work={lot:Lot;jobs:number;stop?:Stop;priority:0|1|2|3};
// Priority is municipal operation first, not distance or construction order.
export const jobPriority=(lot:Lot):0|1|2|3=>isUtility(lot.kind)?0:!!serviceCategory(lot.kind)||lot.kind==='passenger-station'||lot.kind==='landmark-freight-hub'||lot.kind==='freight-terminal'||lot.kind==='cargo-harbor'||lot.kind==='ferry-terminal'?1:isOffice(lot.kind)?3:2;
type Profile={homes:Home[];work:Map<string,Work>;groups:Map<number,string[]>;groupsByPriority:Map<number,string[]>[];priorityMembership:Map<number,Set<string>>[];capacity:number;ferryTerminals:number;railTerminals:number};
const profiles=new WeakMap<City,Map<number,Profile>>();
const reports=new WeakMap<Profile,{report:PopulationReport;power:number;water:number;land:string}>();
const distance=(a:Lot,b:Lot)=>Math.abs(a.x-b.x)+Math.abs(a.z-b.z);
const components=(stop:Stop|undefined,graph:ReturnType<typeof trafficGraph>)=>[...new Set(stop?.roads.map(k=>graph.roads.get(k)!.component)??[])];
const residentialCapacity=new Map(BUILDINGS.filter(b=>b.capacity>0).map(b=>[b.id,b.capacity]));
function profile(city:City,size:number):Profile{
 let bySize=profiles.get(city);if(!bySize){bySize=new Map();profiles.set(city,bySize);}
 const old=bySize.get(size);if(old)return old;
 const layout=analyzeCity(city),graph=trafficGraph(networkCity(city,size)),stops=new Map([...graph.homes,...graph.work].map(s=>[cellKey(s.lot),s]));
 const work=new Map<string,Work>(),groups=new Map<number,string[]>(),homes:Home[]=[];let capacity=0;
 for(const lot of city){const jobs=jobsFor(lot.kind,lot.serviceTier);if(!jobs)continue;const key=cellKey(lot),stop=stops.get(key);work.set(key,{lot,jobs,stop,priority:jobPriority(lot)});for(const id of components(stop,graph)){let g=groups.get(id);if(!g){g=[];groups.set(id,g);}g.push(key);}}
 for(const lot of city){const base=residentialCapacity.get(lot.kind);if(!base)continue;
  const key=cellKey(lot),n=layout.lots.get(key)!,stop=stops.get(key),cap=base+(n.green?Math.max(1,Math.round(base*.1)):0);
  const nearby:string[]=[];for(let dx=-2;dx<=2;dx++)for(let dz=-2;dz<=2;dz++){if(Math.abs(dx)+Math.abs(dz)>2)continue;const k=cellKey({x:lot.x+dx,z:lot.z+dz});if(work.has(k))nearby.push(k);}
  nearby.sort((a,b)=>distance(lot,work.get(a)!.lot)-distance(lot,work.get(b)!.lot)||a.localeCompare(b));
  homes.push({lot,capacity:cap,stop,happiness:Math.max(45,Math.min(100,65+(stop?20:0)+(n.green?15:0)+(n.recreation?5:0)+(n.commerce?5:0)-Math.min(12,n.industry*4)*(n.green?.5:1))),nearby,components:components(stop,graph)});capacity+=cap;
 }
 const groupsByPriority=[0,1,2,3].map(priority=>new Map([...groups].map(([id,keys])=>[id,keys.filter(k=>work.get(k)!.priority===priority)])));
 const priorityMembership=groupsByPriority.map(groups=>new Map([...groups].map(([id,keys])=>[id,new Set(keys)])));
 const result={homes,work,groups,groupsByPriority,priorityMembership,capacity,ferryTerminals:city.filter(l=>l.kind==='ferry-terminal').length,railTerminals:city.filter(l=>l.kind==='passenger-station').length};bySize.set(size,result);return result;
}
// Deterministic resident cohorts; cache by layout, integer population and utility transition.
// Terrain affects commuting only when at least two ferry terminals exist.
export function populationReport(city:City,size:number,population:number,transition:UtilityPair={power:0,water:0},land?:Landscape):PopulationReport{
 const p=profile(city,size),residents=Math.max(0,Math.min(p.capacity,Math.floor(population))),terrainKey=land&&p.ferryTerminals>=2?landscapeKey(land):'',old=reports.get(p);if(old?.report.residents===residents&&old.power===transition.power&&old.water===transition.water&&old.land===terrainKey)return old.report;
 const homes=new Map<string,HomePopulation>(),workplaces=new Map<string,Workplace>(),staffing=new Map<string,number>(),commutes:CommutePair[]=[],occupiedStops:Stop[]=[];
 for(const [key,w] of p.work)workplaces.set(key,{lot:w.lot,jobs:w.jobs,filled:0});
 let allocated=0,allocatedWorkers=0,capacitySoFar=0,employed=0,walkingWorkers=0,commutingWorkers=0,connectedResidents=0,commuteWeight=0;
 const workers=Math.floor(residents*.65);
 const assign=(h:Home,home:HomePopulation,key:string,walking:boolean,limit:number,rail?:CommutePair['rail'],ferry?:CommutePair['ferry'])=>{
  const w=workplaces.get(key)!,count=Math.min(home.workers-home.employed,Math.min(w.jobs,limit)-w.filled);if(count<=0)return;
  w.filled+=count;home.employed+=count;employed+=count;
  const stop=p.work.get(key)!.stop;
  if(walking||!h.stop||!stop||h.stop.roads.some(k=>stop.roads.includes(k))){walkingWorkers+=count;return;}
  commutingWorkers+=count;commuteWeight+=count;commutes.push({home:h.stop,work:stop,workers:count,weight:commuteWeight,...(rail?{rail}:{}),...(ferry?{ferry}:{})});
 };
 for(const h of p.homes){
  capacitySoFar+=h.capacity;const total=p.capacity?Math.floor(residents*capacitySoFar/p.capacity):0,count=total-allocated;allocated=total;
  const workerTotal=residents?Math.floor(workers*allocated/residents):0,n=workerTotal-allocatedWorkers;allocatedWorkers=workerTotal;
  const home={lot:h.lot,capacity:h.capacity,residents:count,workers:n,employed:0,connected:!!h.stop,happiness:h.happiness};homes.set(cellKey(h.lot),home);
  if(h.stop){connectedResidents+=count;if(count)occupiedStops.push(h.stop);}
 }
 // Each pass visits all homes before advancing to the next priority. A
 // connected facility's minimum staffing is protected from private hiring.
 // The original local walking preference still applies inside each pass.
 const {groupsByPriority,priorityMembership}=p;
 const fill=(priority:0|1|2|3,portion:'one'|'half'|'all')=>{
   if(employed>=workers)return;
  const target=(key:string)=>{const w=p.work.get(key)!;return portion==='one'?1:portion==='half'?Math.ceil(w.jobs/2):w.jobs;};
  const eligible=(key:string)=>{const w=p.work.get(key)!;return w.priority===priority&&(priority>=2||!!w.stop);};
  for(const h of p.homes){const home=homes.get(cellKey(h.lot))!;if(home.employed>=home.workers)continue;for(const key of h.nearby){if(eligible(key)&&(priority>=2||!h.stop||p.work.get(key)!.stop!.roads.some(r=>h.stop!.roads.includes(r))||p.groups.size&&h.components.some(id=>priorityMembership[priority].get(id)?.has(key))))assign(h,home,key,true,target(key));if(home.employed>=home.workers)break;}}
  const cursor=new Map<number,number>();
  for(const h of p.homes){const home=homes.get(cellKey(h.lot))!;if(home.employed>=home.workers)continue;
   for(const id of h.components){const group=groupsByPriority[priority].get(id)??[];let i=cursor.get(id)??0;
    while(home.employed<home.workers&&i<group.length){const key=group[i];assign(h,home,key,false,target(key));if(workplaces.get(key)!.filled>=target(key))i++;else break;}
    cursor.set(id,i);if(home.employed>=home.workers)break;
   }
  }
 };
 fill(0,'one');fill(1,'one');fill(0,'half');fill(1,'half');fill(0,'all');fill(1,'all');
 // In zoned cities, establish viable retail and productive businesses before offices.
 // Multiple passes distribute scarce workers instead of filling the first factory entirely.
 fill(2,'one');fill(2,'half');fill(2,'all');fill(3,'all');
 // First finish local hiring, including all municipal priority passes.
 // Rail never supplies its own bootstrap staff: both stations must already be
 // locally staffed and powered before remote jobs become reachable.
 const assignRemote=(mode:'rail'|'ferry')=>{if(employed>=workers||(mode==='rail'?p.railTerminals:p.ferryTerminals)<2||mode==='ferry'&&!land)return;
  for(const [key,work] of workplaces)staffing.set(key,work.filled/work.jobs);
  const local:PopulationReport={residents,workers,employed,unemployed:workers-employed,vacancies:0,housingVacancies:p.capacity-residents,connectedResidents,walkingWorkers,commutingWorkers,homes,workplaces,staffing,commutes,commuteWeight,occupiedStops};
  const power=utilityReport(city,size,local,transition),network=railNetwork(city,size),water=land&&mode==='ferry'?waterNetwork(city,land):undefined,graph=trafficGraph(networkCity(city,size));
  type RemoteStop=Pick<Station,'key'|'lot'|'roadGroups'>;
  const stations:RemoteStop[]=(mode==='rail'?network.stations.filter(s=>s.lot.kind==='passenger-station'):water?.ports.filter(s=>s.lot.kind==='ferry-terminal')??[]).filter(s=>s.roadGroups.length>0&&(staffing.get(s.key)??0)>=.25&&(power.lots.get(s.key)?.power??0)>=.35);
  const connectionCache=new Map<string,boolean>();
   const checkConnection=(a:RemoteStop,b:RemoteStop)=>{if(a.key===b.key)return false;if(mode==='rail'){const from=network.stations.find(s=>s.key===a.key),to=network.stations.find(s=>s.key===b.key);return !!from&&!!to&&!!railLoop(network,from,to);}const from=water?.ports.find(s=>s.key===a.key),to=water?.ports.find(s=>s.key===b.key);return !!water&&!!from&&!!to&&!!waterRoute(water,from.berth,to.berth);};
  const connected=(a:RemoteStop,b:RemoteStop)=>{const key=a.key+'>'+b.key,old=connectionCache.get(key);if(old!==undefined)return old;const result=checkConnection(a,b);connectionCache.set(key,result);return result;};
   const capacity=new Map<string,number>(),nearby=new Map<string,RemoteStop[]>();
  const near=(stop:Stop):RemoteStop[]=>{const key=cellKey(stop.lot),old=nearby.get(key);if(old)return old;const groups=components(stop,graph);const next=stations.filter(s=>distance(s.lot,stop.lot)<=8&&s.roadGroups.some(id=>groups.includes(id))).sort((a,b)=>distance(a.lot,stop.lot)-distance(b.lot,stop.lot)||a.key.localeCompare(b.key)).slice(0,4);nearby.set(key,next);return next;};
  const eligibleWork=[...p.work].filter(([key,work])=>!!work.stop&&work.lot.kind!=='passenger-station'&&work.lot.kind!=='landmark-freight-hub'&&work.lot.kind!=='freight-terminal'&&work.lot.kind!=='ferry-terminal'&&work.lot.kind!=='cargo-harbor'&&workplaces.get(key)!.filled<work.jobs).sort((a,b)=>a[1].priority-b[1].priority||a[0].localeCompare(b[0]));
  const availableHomes=p.homes.filter(h=>h.stop&&homes.get(cellKey(h.lot))!.employed<homes.get(cellKey(h.lot))!.workers);
   for(const [key,work] of eligibleWork){if(employed>=workers)break;const stop=work.stop!,destGroups=components(stop,graph),destinations=near(stop);if(!destinations.length)continue;
   for(const h of availableHomes){const home=homes.get(cellKey(h.lot))!,target=workplaces.get(key)!;if(target.filled>=target.jobs)break;if(!h.stop||home.employed>=home.workers||h.components.some(id=>destGroups.includes(id)))continue;
    let assigned=false;for(const a of near(h.stop)){if(assigned)break;for(const b of destinations){if(!connected(a,b))continue;const line=[a.key,b.key].sort().join('>'),remaining=(mode==='rail'?48:24)-(capacity.get(line)??0);if(remaining<=0)continue;const count=Math.min(remaining,target.jobs-target.filled,home.workers-home.employed);if(count<=0)continue;assign(h,home,key,false,target.filled+count,mode==='rail'?{from:a.key,to:b.key}:undefined,mode==='ferry'?{from:a.key,to:b.key}:undefined);capacity.set(line,(capacity.get(line)??0)+count);assigned=true;break;}}
   }
  }
 };assignRemote('rail');assignRemote('ferry');
 let vacancies=0;for(const [key,w] of workplaces){vacancies+=w.jobs-w.filled;staffing.set(key,w.filled/w.jobs);}
 const result={residents,workers,employed,unemployed:workers-employed,vacancies,housingVacancies:p.capacity-residents,connectedResidents,walkingWorkers,commutingWorkers,homes,workplaces,staffing,commutes,commuteWeight,occupiedStops};
 reports.set(p,{report:result,power:transition.power,water:transition.water,land:terrainKey});return result;
}
