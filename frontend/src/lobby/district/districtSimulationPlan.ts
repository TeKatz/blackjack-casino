import {metrics,tick} from './districtEconomy';
import type {World,Metrics} from './districtEconomy';
import {airportPlan} from './districtAirport';
import {railPlan,railDiagnostics} from './districtRail';
import type {RailPlan,RailNetwork} from './districtRail';
import {waterPlan,waterDiagnostics} from './districtWater';
import type {WaterPlan} from './districtWater';
import type {WaterNetwork} from './districtWaterNetwork';
import {busPlan} from './districtBus';
import {hasExternalFreight} from './districtFreight';
import {chapterCareer,chapterProgress} from './districtChapters';
import {chapterProgramProgress} from './districtPrograms';
import {accessCity,cellKey,visualModel,isRailStation,isAirport} from './districtModel';
import type {Lot} from './districtModel';
import {analyzeCity,frontage} from './districtNeighborhood';

export type SimulationPlan={
 metrics:Metrics;aviationPlan:ReturnType<typeof airportPlan>;
 railway:RailPlan;railStatus:ReturnType<typeof railDiagnostics>;
 waterways:WaterPlan;harborStatus:ReturnType<typeof waterDiagnostics>;
 buses:ReturnType<typeof busPlan>;externalConnected:boolean;
 chapterGoals:ReturnType<typeof chapterProgress>;program:ReturnType<typeof chapterProgramProgress>;
 metricsMs:number;planMs:number;
};
export function computeSimulationPlan(w:World,roadBudget:number):SimulationPlan{
 const start=performance.now(),m=metrics(w),metricsMs=performance.now()-start;
 const aviationPlan=airportPlan(w,m),railway=railPlan(w,m),waterways=waterPlan(w,m,railway.roadPopulation),buses=busPlan(w,waterways.roadPopulation,roadBudget);
 const railStatus=railDiagnostics(w,m,railway),harborStatus=waterDiagnostics(w,m,waterways),externalConnected=hasExternalFreight(w);
 const chapterGoals=chapterCareer(w)?chapterProgress(w,m):[],program=chapterProgramProgress(w,m);
 return {metrics:m,aviationPlan,railway,railStatus,waterways,harborStatus,buses,externalConnected,chapterGoals,program,metricsMs,planMs:performance.now()-start};
}
export type SimulationChange={lot:Lot;model:string;rotation:number;developed:boolean};
export type SimulationResult={world:World;plan:SimulationPlan;changes:SimulationChange[];tickMs:number};
export function simulate(w:World,seconds:number,roadBudget:number):SimulationResult{
 const start=performance.now(),next=tick(w,seconds),tickMs=performance.now()-start,plan=computeSimulationPlan(next,roadBudget);
 const changes:SimulationChange[]=[];
 if(next.city!==w.city){
  const old=new Map(w.city.map(l=>[cellKey(l),l.kind])),layout=analyzeCity(accessCity(next.city,next.zones));
  for(const lot of next.city){const key=cellKey(lot);if(old.get(key)===lot.kind||lot.kind==='farm-field'||lot.platform)continue;
   const n=layout.lots.get(key);changes.push({lot,model:visualModel(lot),rotation:!n||n.zone==='nature'||isRailStation(lot.kind)||isAirport(lot.kind)?lot.rotation:frontage(n),developed:old.has(key)});
   if(changes.length>=24)break;
  }
 }
 return {world:next,plan,changes,tickMs};
}
// Immutable top-level fields are sent only when their identity changes.
// This preserves the worker's topology caches between ordinary economy ticks.
export type WorldPatch=Partial<World>;
export function worldPatch(before:World|null,after:World):WorldPatch{
 if(!before)return after;
 const patch:Record<string,unknown>={},a=before as unknown as Record<string,unknown>,b=after as unknown as Record<string,unknown>;
 for(const key of new Set([...Object.keys(a),...Object.keys(b)]))if(a[key]!==b[key])patch[key]=b[key];
 return patch as WorldPatch;
}
export function applyWorldPatch(base:World|null,patch:WorldPatch):World{
 return base?Object.keys(patch).length?{...base,...patch}:base:patch as World;
}
export type SimulationRequest={id:number;patch:WorldPatch;seconds:number;roadBudget:number};
// Rail and water graph objects are expensive to clone. Network identity is
// independent of population and inventory. Keep both sides synchronized even
// for a result that is later rejected because the player edited the city.
export type WirePlan=Omit<SimulationPlan,'railway'|'waterways'>&{
 railway:Omit<RailPlan,'network'>;waterways:Omit<WaterPlan,'network'>;
 railNetwork?:RailNetwork;
 waterNetwork?:{ports:WaterNetwork['ports'];tiles?:WaterNetwork['tiles'];gateways?:WaterNetwork['gateways'];routes?:WaterNetwork['routes']};
};
export type SimulationResponse={id:number;patch:WorldPatch;plan:WirePlan;changes:SimulationChange[];tickMs:number}|{id:number;error:string};
