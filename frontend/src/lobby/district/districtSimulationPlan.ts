import {freightFacts} from './districtFreightIndex';
import type {FreightFacts} from './districtFreightIndex';
import {metrics,tick,beginEconomyProfile,endEconomyProfile} from './districtEconomy';
import type {World,Metrics,EconomyProfile} from './districtEconomy';
import {airportPlan} from './districtAirport';
import {railPlan,railDiagnostics,prepareRailGeometry,prepareRailDispatch} from './districtRail';
import type {RailPlan,RailNetwork,RailGeometry,RailDispatch} from './districtRail';
import {waterPlan,waterDiagnostics,prepareWaterDispatch} from './districtWater';
import type {WaterPlan,WaterDispatch} from './districtWater';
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
 freight:FreightFacts;railGeometry:Map<string,RailGeometry>;railDispatch:RailDispatch;waterDispatch:WaterDispatch;metricsMs:number;planMs:number;transportMs:{air:number;rail:number;water:number;bus:number;diagnostics:number;goals:number};
};
// Reuse passenger plans only when every structural and staffing dependency is unchanged.
let transitCache:{city:ReturnType<typeof accessCity>;worldCity:World['city'];mode:World['mode'];size:number;seed:number;legacySize:number;parcels:World['parcels'];population:Metrics['population'];utilities:Metrics['utilities'];aviationPlan:SimulationPlan['aviationPlan'];railway:RailPlan;waterways:WaterPlan}|null=null;
export function computeSimulationPlan(w:World,roadBudget:number):SimulationPlan{
 const start=performance.now(),m=metrics(w),metricsMs=performance.now()-start;
 const city=accessCity(w.city,w.zones),old=transitCache;
 const reuse=old&&old.city===city&&old.worldCity===w.city&&old.mode===w.mode&&old.size===w.size&&old.seed===w.seed&&old.legacySize===w.legacySize&&old.parcels===w.parcels&&old.population===m.population&&old.utilities===m.utilities?old:null;
 let t=performance.now();const aviationPlan=reuse?.aviationPlan??airportPlan(w,m),air=performance.now()-t;
 t=performance.now();const railway=reuse?.railway??railPlan(w,m),rail=performance.now()-t;
 t=performance.now();const waterways=reuse?.waterways??waterPlan(w,m,railway.roadPopulation),water=performance.now()-t;
 transitCache={city,worldCity:w.city,mode:w.mode,size:w.size,seed:w.seed,legacySize:w.legacySize,parcels:w.parcels,population:m.population,utilities:m.utilities,aviationPlan,railway,waterways};
 t=performance.now();const buses=busPlan(w,waterways.roadPopulation,roadBudget),bus=performance.now()-t;
 t=performance.now();
 const freight=freightFacts(w),railDispatch=prepareRailDispatch(railway),waterDispatch=prepareWaterDispatch(waterways),railStatus=railDiagnostics(w,m,railway),harborStatus=waterDiagnostics(w,m,waterways),externalConnected=hasExternalFreight(w),railGeometry=prepareRailGeometry(railway);
 const diagnostics=performance.now()-t;t=performance.now();const chapterGoals=chapterCareer(w)?chapterProgress(w,m):[],program=chapterProgramProgress(w,m),goals=performance.now()-t;
 return {metrics:m,freight,railGeometry,railDispatch,waterDispatch,aviationPlan,railway,railStatus,waterways,harborStatus,buses,externalConnected,chapterGoals,program,metricsMs,planMs:performance.now()-start,transportMs:{air,rail,water,bus,diagnostics,goals}};
}
export type SimulationChange={lot:Lot;model:string;rotation:number;developed:boolean};
export type SimulationResult={world:World;plan:SimulationPlan;changes:SimulationChange[];tickMs:number;economy:EconomyProfile};
export function simulate(w:World,seconds:number,roadBudget:number):SimulationResult{
 beginEconomyProfile();
 try{
 const start=performance.now(),next=tick(w,seconds,roadBudget),tickMs=performance.now()-start,plan=computeSimulationPlan(next,roadBudget);
 const changes:SimulationChange[]=[];
 if(next.city!==w.city){
  const old=new Map(w.city.map(l=>[cellKey(l),l.kind])),layout=analyzeCity(accessCity(next.city,next.zones));
  for(const lot of next.city){const key=cellKey(lot);if(old.get(key)===lot.kind||lot.kind==='farm-field'||lot.platform)continue;
   const n=layout.lots.get(key);changes.push({lot,model:visualModel(lot),rotation:!n||n.zone==='nature'||isRailStation(lot.kind)||isAirport(lot.kind)?lot.rotation:frontage(n),developed:old.has(key)});
   if(changes.length>=24)break;
  }
 }
 return {world:next,plan,changes,tickMs,economy:endEconomyProfile()};
 }finally{endEconomyProfile();}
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
export type SimulationResponse={id:number;patch:WorldPatch;plan:Partial<WirePlan>;metricsPatch?:Partial<Metrics>;changes:SimulationChange[];tickMs:number;economy:EconomyProfile;workerCpuMs:number}|{id:number;error:string};
