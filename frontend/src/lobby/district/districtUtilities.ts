import {BUILDINGS,UTILITY_RULES,isUtility,isRoad,isRail,isMetroSite,isMetroActive,cellKey,accessRoadKeys,networkCity} from './districtModel';
import type {City,Lot} from './districtModel';
import {jobsFor,categoryOf} from './districtNeighborhood';
import {trafficGraph} from './districtTraffic';
import type {PopulationReport} from './districtPopulation';

export type UtilityPair={power:number;water:number};
export type UtilityReport={demand:UtilityPair;capacity:UtilityPair;served:UtilityPair;coverage:UtilityPair;lots:ReadonlyMap<string,UtilityPair>;facilities:ReadonlyMap<string,{capacity:UtilityPair;connected:boolean}>;production:ReadonlyMap<string,number>;quality:number};
type Group={demand:UtilityPair;capacity:UtilityPair;lots:{key:string;lot:Lot;demand:UtilityPair}[]};
const pair=(power=0,water=0):UtilityPair=>({power,water});
const add=(a:UtilityPair,b:UtilityPair)=>{a.power+=b.power;a.water+=b.water;};
const ratio=(s:number,d:number)=>d>0?Math.min(1,s/d):1;
const base=pair(100,100);
const meta=new Map(BUILDINGS.map(b=>[b.id,b]));
export function utilityDemand(lot:Lot):UtilityPair{
 if(lot.kind==='landmark-botanical-garden')return pair(0,12);
 if(isRoad(lot.kind)||isRail(lot.kind)||lot.kind==='airport-runway'||lot.kind==='airport-taxiway'||lot.kind==='airport-gate'||lot.kind==='district-frontage'||lot.kind==='research-pad'||lot.kind==='research-center'||lot.kind==='metro-pad'||isMetroSite(lot.kind)||lot.kind==='bus-stop'||lot.kind==='farm-field'||categoryOf(lot.kind)==='nature')return pair();
 const b=meta.get(lot.kind)!,jobs=jobsFor(lot.kind,lot.serviceTier);
 if(isUtility(lot.kind))return pair(); // basic municipal operation is included in maintenance
 if(b.capacity)return pair(b.capacity*.28,b.capacity*.34);
 if(b.category==='industrial')return pair(Math.max(2,jobs*1.6),Math.max(1,jobs*1.1));
 return pair(Math.max(1,jobs*.72),Math.max(1,jobs*.5));
}
const reportCache=new WeakMap<City,Map<number,{population:PopulationReport;transition:UtilityPair;report:UtilityReport}>>();
export function utilityReport(city:City,size:number,population:PopulationReport,transition:UtilityPair=pair()):UtilityReport{
 let bySize=reportCache.get(city);if(!bySize){bySize=new Map();reportCache.set(city,bySize);}
 const cached=bySize.get(size);if(cached?.population===population&&cached.transition.power===transition.power&&cached.transition.water===transition.water)return cached.report;
 const graph=trafficGraph(networkCity(city,size)),groups=new Map<number,Group>(),facilities=new Map<string,{capacity:UtilityPair;connected:boolean}>(),demand=pair(),capacity=pair(base.power,base.water),served=pair(),lots=new Map<string,UtilityPair>(),production=new Map<string,number>();
 const group=(id:number)=>{let g=groups.get(id);if(!g){g={demand:pair(),capacity:pair(),lots:[]};groups.set(id,g);}return g;};
 for(const lot of city){
  if(isRoad(lot.kind)||isRail(lot.kind)||lot.kind==='airport-runway'||lot.kind==='airport-taxiway'||lot.kind==='airport-gate'||lot.kind==='district-frontage'||lot.kind==='research-pad'||lot.kind==='research-center'||lot.kind==='metro-pad'||isMetroSite(lot.kind)||lot.kind==='bus-stop'||lot.kind==='farm-field'||categoryOf(lot.kind)==='nature'&&lot.kind!=='landmark-botanical-garden')continue;
  const key=cellKey(lot);
  const road=accessRoadKeys(city,lot).map(k=>graph.roads.get(k)).find(r=>!!r);
  const g=group(road?.component??-1);
  if(isUtility(lot.kind)){
   const r=UTILITY_RULES[lot.kind],staff=population.staffing.get(key)??0,factor=road ? isMetroActive(lot.kind)?staff:.5+.5*staff : 0,c=pair(r.power*factor,r.water*factor);
   facilities.set(key,{capacity:c,connected:!!road});add(g.capacity,c);add(capacity,c);continue;
  }
  const d=utilityDemand(lot);add(g.demand,d);add(demand,d);g.lots.push({key,lot,demand:d});
 }
 // Starter regional service is allocated only to remaining demand, including
 // isolated plots; no pipes/cables to micromanage and old cities keep running.
 const deficit=pair();
 for(const g of groups.values())add(deficit,pair(Math.max(0,g.demand.power-g.capacity.power),Math.max(0,g.demand.water-g.capacity.water)));
 const starter=pair(Math.max(base.power,deficit.power*transition.power),Math.max(base.water,deficit.water*transition.water));capacity.power+=starter.power-base.power;capacity.water+=starter.water-base.water;
 for(const g of groups.values()){
  const powerGap=Math.max(0,g.demand.power-g.capacity.power),waterGap=Math.max(0,g.demand.water-g.capacity.water);
  const power=Math.min(g.demand.power,g.capacity.power+(deficit.power?starter.power*powerGap/deficit.power:0)),water=Math.min(g.demand.water,g.capacity.water+(deficit.water?starter.water*waterGap/deficit.water:0));
  add(served,pair(power,water));const coverage=pair(ratio(power,g.demand.power),ratio(water,g.demand.water));
  for(const l of g.lots){lots.set(l.key,coverage);if(categoryOf(l.lot.kind)==='industrial')production.set(l.key,.75+.25*Math.min(coverage.power,coverage.water));}
 }
 const coverage=pair(ratio(served.power,demand.power),ratio(served.water,demand.water));
 const report={demand,capacity,served,coverage,lots,facilities,production,quality:(coverage.power+coverage.water)/2};bySize.set(size,{population,transition,report});return report;
}
