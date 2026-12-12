import {BUILDINGS,cellKey,networkCity} from './districtModel';
import type {City,Lot} from './districtModel';
import {analyzeCity,jobsFor} from './districtNeighborhood';
import {trafficGraph} from './districtTraffic';
import type {Stop} from './districtTraffic';
export type HomePopulation={lot:Lot;capacity:number;residents:number;workers:number;employed:number;connected:boolean;happiness:number};
export type Workplace={lot:Lot;jobs:number;filled:number};
export type CommutePair={home:Stop;work:Stop;workers:number;weight:number};
export type PopulationReport={residents:number;workers:number;employed:number;unemployed:number;vacancies:number;housingVacancies:number;connectedResidents:number;walkingWorkers:number;commutingWorkers:number;homes:ReadonlyMap<string,HomePopulation>;workplaces:ReadonlyMap<string,Workplace>;staffing:ReadonlyMap<string,number>;commutes:readonly CommutePair[];commuteWeight:number;occupiedStops:readonly Stop[]};
type Home={lot:Lot;capacity:number;stop?:Stop;happiness:number;nearby:readonly string[];components:readonly number[]};
type Work={lot:Lot;jobs:number;stop?:Stop};
type Profile={homes:Home[];work:Map<string,Work>;groups:Map<number,string[]>;capacity:number};
const profiles=new WeakMap<City,Map<number,Profile>>();
const reports=new WeakMap<Profile,PopulationReport>();
const distance=(a:Lot,b:Lot)=>Math.abs(a.x-b.x)+Math.abs(a.z-b.z);
const components=(stop:Stop|undefined,graph:ReturnType<typeof trafficGraph>)=>[...new Set(stop?.roads.map(k=>graph.roads.get(k)!.component)??[])];
function profile(city:City,size:number):Profile{
 let bySize=profiles.get(city);if(!bySize){bySize=new Map();profiles.set(city,bySize);}
 const old=bySize.get(size);if(old)return old;
 const layout=analyzeCity(city),graph=trafficGraph(networkCity(city,size)),stops=new Map([...graph.homes,...graph.work].map(s=>[cellKey(s.lot),s]));
 const work=new Map<string,Work>(),groups=new Map<number,string[]>(),homes:Home[]=[];let capacity=0;
 for(const lot of city){const jobs=jobsFor(lot.kind);if(!jobs)continue;const key=cellKey(lot),stop=stops.get(key);work.set(key,{lot,jobs,stop});for(const id of components(stop,graph)){let g=groups.get(id);if(!g){g=[];groups.set(id,g);}g.push(key);}}
 for(const lot of city){const b=BUILDINGS.find(b=>b.id===lot.kind)!;if(!b.capacity)continue;
  const key=cellKey(lot),n=layout.lots.get(key)!,stop=stops.get(key),cap=b.capacity+(n.green?Math.max(1,Math.round(b.capacity*.1)):0);
  const nearby:string[]=[];for(let dx=-2;dx<=2;dx++)for(let dz=-2;dz<=2;dz++){if(Math.abs(dx)+Math.abs(dz)>2)continue;const k=cellKey({x:lot.x+dx,z:lot.z+dz});if(work.has(k))nearby.push(k);}
  nearby.sort((a,b)=>distance(lot,work.get(a)!.lot)-distance(lot,work.get(b)!.lot)||a.localeCompare(b));
  homes.push({lot,capacity:cap,stop,happiness:Math.max(45,Math.min(100,65+(stop?20:0)+(n.green?15:0)+(n.recreation?5:0)+(n.commerce?5:0)-Math.min(12,n.industry*4)*(n.green?.5:1))),nearby,components:components(stop,graph)});capacity+=cap;
 }
 const result={homes,work,groups,capacity};bySize.set(size,result);return result;
}
// Deterministic resident cohorts; cache until the layout or integer population changes.
export function populationReport(city:City,size:number,population:number):PopulationReport{
 const p=profile(city,size),residents=Math.max(0,Math.min(p.capacity,Math.floor(population))),old=reports.get(p);if(old?.residents===residents)return old;
 const homes=new Map<string,HomePopulation>(),workplaces=new Map<string,Workplace>(),staffing=new Map<string,number>(),commutes:CommutePair[]=[],occupiedStops:Stop[]=[];
 for(const [key,w] of p.work)workplaces.set(key,{lot:w.lot,jobs:w.jobs,filled:0});
 let allocated=0,allocatedWorkers=0,capacitySoFar=0,employed=0,walkingWorkers=0,commutingWorkers=0,connectedResidents=0,commuteWeight=0;
 const workers=Math.floor(residents*.65),cursor=new Map<number,number>();
 const assign=(h:Home,home:HomePopulation,key:string,walking:boolean)=>{
  const w=workplaces.get(key)!,count=Math.min(home.workers-home.employed,w.jobs-w.filled);if(count<=0)return;
  w.filled+=count;home.employed+=count;employed+=count;
  const stop=p.work.get(key)!.stop;
  if(walking||!h.stop||!stop||h.stop.roads.some(k=>stop.roads.includes(k))){walkingWorkers+=count;return;}
  commutingWorkers+=count;commuteWeight+=count;commutes.push({home:h.stop,work:stop,workers:count,weight:commuteWeight});
 };
 for(const h of p.homes){
  capacitySoFar+=h.capacity;const total=p.capacity?Math.floor(residents*capacitySoFar/p.capacity):0,count=total-allocated;allocated=total;
  const workerTotal=residents?Math.floor(workers*allocated/residents):0,n=workerTotal-allocatedWorkers;allocatedWorkers=workerTotal;
  const home={lot:h.lot,capacity:h.capacity,residents:count,workers:n,employed:0,connected:!!h.stop,happiness:h.happiness};homes.set(cellKey(h.lot),home);
  if(h.stop){connectedResidents+=count;if(count)occupiedStops.push(h.stop);}
  for(const key of h.nearby)assign(h,home,key,true);
 }
 for(const h of p.homes){
  const home=homes.get(cellKey(h.lot))!;
  for(const id of h.components){const group=p.groups.get(id)??[];let i=cursor.get(id)??0;
   while(home.employed<home.workers&&i<group.length){const key=group[i];assign(h,home,key,false);const w=workplaces.get(key)!;if(w.filled>=w.jobs)i++;else break;}
   cursor.set(id,i);
  }
 }
 let vacancies=0;for(const [key,w] of workplaces){vacancies+=w.jobs-w.filled;staffing.set(key,w.filled/w.jobs);}
 const result={residents,workers,employed,unemployed:workers-employed,vacancies,housingVacancies:p.capacity-residents,connectedResidents,walkingWorkers,commutingWorkers,homes,workplaces,staffing,commutes,commuteWeight,occupiedStops};
 reports.set(p,result);return result;
}
