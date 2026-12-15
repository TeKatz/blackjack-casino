import {BRIDGE_ID,bridgeApproachKeys,bridgeBuilding,bridgeRemaining,creditBridge,DAM_ID,damApproachKeys,damBuilding,damRemaining,creditDam,HUB_ID,hubRemaining,creditHub,hubRule} from './districtLandmarks';
import {metroSites,metroRemaining,receiveMetro} from './districtMetro';
import {freightReservations} from './districtFreightIndex';
import {researchCenter,researchRemaining,researchStage,RESEARCH_STAGES,receiveResearch} from './districtResearch';
import {cellKey,gatewayCells,accessRoadKeys,accessCity,networkCity,isMetroSite,isFreightTerminal} from './districtModel';
import type {Lot} from './districtModel';
import {GOODS,marketProfile,nodeStock,inputTarget,initialMarket,settleShipment,inventoryCapacity} from './districtMarket';
import type {Shipment,Good} from './districtMarket';
import {findRoute,routeTime,trafficGraph} from './districtTraffic';
import type {TrafficGraph,FreightTrip} from './districtTraffic';
import type {World} from './districtEconomy';
import type {IndustrySpecialization,ZoneCell} from './districtZones';
import {noteLocalDelivery,chapterCareer,chapterReached} from './districtChapters';
import {noteProgramDelivery} from './districtPrograms';
import {projectRemaining,canCreditProject,creditProject} from './districtProjects';
import {railNetwork,railRegionalGroups,railFeederTargets,validHubDelivery} from './districtRail';
import {waterRegionalGroups,waterFeederTargets} from './districtWater';
import {populationReport} from './districtPopulation';
import {utilityReport} from './districtUtilities';
import {utilityTransition} from './districtFlow';
import {MAX_ROAD_LOAD,roadCargoCapacity,freightScanBudget,logisticsBlend} from './districtScaling';
type Stop={lot:Lot;roads:string[];key:string|null};
const stopCache=new WeakMap<TrafficGraph,Map<string,Stop>>();
function stops(g:TrafficGraph,w:World){
 let result=stopCache.get(g);if(result)return result;
 const city=accessCity(w.city,w.zones);result=new Map();for(const n of marketProfile(city).nodes){const roads=accessRoadKeys(city,n.lot).filter(k=>g.roads.has(k));if(roads.length)result.set(n.key,{lot:n.lot,roads,key:n.key});}
 stopCache.set(g,result);return result;
}
function railContext(w:World){
 if(!w.city.some(l=>isFreightTerminal(l.kind)||l.kind==='cargo-harbor'))return null;
 const city=accessCity(w.city,w.zones),network=railNetwork(city,w.size);
 if(!network.stations.some(s=>isFreightTerminal(s.lot.kind))&&!city.some(l=>l.kind==='cargo-harbor'))return null;
 const transition=utilityTransition(w),population=populationReport(city,w.size,w.population,transition,w),utilities=utilityReport(city,w.size,population,transition);
 return {population,utilities};
}
export function hasExternalFreight(w:World):boolean{
 const graph=trafficGraph(networkCity(accessCity(w.city,w.zones),w.size)),components=new Set(gatewayCells(w.size).map(cellKey).flatMap(k=>{const r=graph.roads.get(k);return r?[r.component]:[];}));
 if([...stops(graph,w).values()].some(s=>s.roads.some(k=>components.has(graph.roads.get(k)!.component))))return true;
 const context=railContext(w);return !!context&&(railRegionalGroups(w,context).size>0||waterRegionalGroups(w,context).size>0);
}
function bestRoute(graph:TrafficGraph,from:Stop,to:Stop):readonly string[]|null{
 let best:readonly string[]|null=null,time=Infinity;
 for(const a of from.roads)for(const b of to.roads){if(a===b){if(from.key!==null&&to.key!==null&&from.key!==to.key)return [a];continue;}const route=findRoute(graph,a,b);if(!route||route.length<2)continue;const cost=routeTime(graph,route);if(cost<time){best=route;time=cost;}}
 return best;
}
// The district's own output is moved by the same real freight agents as other
// goods. Only the district warehouse can sell or export its finished product;
// intermediate inputs and outputs never leave the designated production chain.
const districtGroups=new WeakMap<readonly ZoneCell[],ReadonlyMap<string,IndustrySpecialization>>();
function specializations(w:World):ReadonlyMap<string,IndustrySpecialization>{
 const zones=w.zones;if(!zones)return new Map();let result=districtGroups.get(zones);
 if(!result){result=new Map(zones.flatMap(z=>z.specialization?[[cellKey(z),z.specialization] as const]:[]));districtGroups.set(zones,result);}
 return result;
}
function districtShipmentAllowed(groups:ReadonlyMap<string,IndustrySpecialization>,from:string|null,to:string|null,g:Good):boolean{
 const a=from===null?undefined:groups.get(from),b=to===null?undefined:groups.get(to);
 if(!a&&!b)return true;
 if(a&&b&&a.district===b.district)return b.kind!=='district-storage'||g===b.product;
 if(b)return false;
 return !!a&&a.kind==='district-storage'&&g===a.product;
}
export class FreightDispatcher{
 private cursor=0;
 private projectTurn=0;
 private landmarkTurn=0;
 private projectGoodCursor=0;
 private projectCursor=0;
 private feederCursor=0;
 private districtTurn=0;
 private dispatchTurn=0;
 private researchTurn=0;
 private metroTurn=0;
 next(w:World,graph:TrafficGraph,active:readonly Shipment[]):FreightTrip|null{
  const CAPACITY=MAX_ROAD_LOAD,state=w.market??initialMarket(),p=marketProfile(accessCity(w.city,w.zones)),access=stops(graph,w),groups=specializations(w);
  const external:Stop[]=(chapterCareer(w)&&!chapterReached(w,4,2)?[]:gatewayCells(w.size)).flatMap(c=>{const key=cellKey(c),r=graph.roads.get(key);return r?[{key:null,lot:{...c,kind:r.kind,rotation:0},roads:[key]}]:[];});
  // Reserve quantities from each source and destination until its truck arrives or is cancelled.
  const reserved=freightReservations(active),outgoing=new Map<string,number>(),incoming=new Map<string,number>();
   for(const [key,values] of reserved.from)for(const g of GOODS)if(values[g])outgoing.set(key+'|'+g,values[g]);
   for(const [key,values] of reserved.to)for(const g of GOODS)if(values[g])incoming.set(key+'|'+g,values[g]);
   const candidates=p.nodes.filter(n=>access.has(n.key)),inventories=new Map(candidates.map(n=>[n.key,nodeStock(state,n.key,n.lot.kind)]));
  const available=(n:typeof candidates[number],g:Good)=>Math.max(0,inventories.get(n.key)!.output[g]-(outgoing.get(n.key+'|'+g)??0));
  const needed=(n:typeof candidates[number],g:Good)=>{const inv=inventories.get(n.key)!,channel=n.recipe.warehouse?'output':'input';return Math.max(0,inputTarget(n.lot.kind,g,w.population)-inv[channel][g]-(incoming.get(n.key+'|'+g)??0));};
  const order=(from:Stop,to:Stop,good:Good,amount:number,projectId?:string):FreightTrip|null=>{
   if(!districtShipmentAllowed(groups,from.key,to.key,good))return null;
   const same=(projectId===BRIDGE_ID||projectId===DAM_ID)?from.roads.find(k=>to.roads.includes(k)):undefined;
   const route=same?[same]:bestRoute(graph,from,to);if(!route)return null;
   const loadingCapacity=Math.max(inventoryCapacity(from.lot.kind,w.population),inventoryCapacity(to.lot.kind,w.population));
   amount=Math.min(amount,roadCargoCapacity(w.population,route.length,loadingCapacity));if(!(amount>0))return null;
   // Use actual graph lots for gateway endpoints, so road edits can invalidate the trip.
   const endpoint=(s:Stop,key:string):Lot=>s.key===null?{...graph.roads.get(key)!.cell,kind:graph.roads.get(key)!.kind,rotation:0}:s.lot;
   const origin=endpoint(from,route[0]),destination=endpoint(to,route[route.length-1]);
   return {origin,destination,route,kind:'truck',cargo:{from:from.key,to:to.key,fromKind:from.key===null?null:origin.kind,toKind:to.key===null?null:destination.kind,good,amount,...(projectId?{projectId}:{})}};
  };
  if(!candidates.length)return null;
  const suppliers=new Map<Good,typeof candidates>();for(const g of GOODS)suppliers.set(g,candidates.filter(n=>available(n,g)>=3));
  const scan=freightScanBudget(candidates.length),start=this.cursor%candidates.length;this.cursor=(this.cursor+Math.max(1,Math.floor(scan/4)))%candidates.length;
  const preferInternal=this.dispatchTurn++%2===0;
  type ProjectDispatch={id:string;need:(g:Good)=>number;targets:Stop[]};
  const approaches=(keys:string[]):Stop[]=>keys.flatMap(key=>{const r=graph.roads.get(key);return r?[{key:null,lot:{...r.cell,kind:r.kind,rotation:0},roads:[key]}]:[];});
  const projectPlans:ProjectDispatch[]=[];
  if(bridgeBuilding(w)&&!w.landmarkBridge?.paused)projectPlans.push({id:BRIDGE_ID,need:g=>bridgeRemaining(w,g),targets:approaches(bridgeApproachKeys(w))});
  if(damBuilding(w)&&!w.landmarkDam?.paused)projectPlans.push({id:DAM_ID,need:g=>damRemaining(w,g),targets:approaches(damApproachKeys(w))});
  const regionalProject=w.projects?.active;if(regionalProject&&!w.projects?.paused)projectPlans.push({id:regionalProject,need:g=>projectRemaining(w,regionalProject,g),targets:external});
  const researchTrip=():FreightTrip|null=>{
   if(!w.research||researchStage(w)>=RESEARCH_STAGES.length)return null;const center=researchCenter(w);if(!center)return null;const key=cellKey(center);
   const roads=accessRoadKeys(accessCity(w.city,w.zones),center).filter(k=>graph.roads.has(k));if(!roads.length)return null;
   const to:Stop={lot:center,key,roads};
   const components=new Set(roads.map(k=>graph.roads.get(k)!.component));
   for(const g of GOODS){const room=researchRemaining(w,g)-(incoming.get(key+'|'+g)??0);if(room<=1e-8)continue;
    const sources=candidates.filter(n=>districtShipmentAllowed(groups,n.key,key,g)&&available(n,g)>=Math.min(3,room)&&access.get(n.key)!.roads.some(k=>components.has(graph.roads.get(k)!.component))).sort((a,b)=>Math.abs(a.lot.x-center.x)+Math.abs(a.lot.z-center.z)-Math.abs(b.lot.x-center.x)-Math.abs(b.lot.z-center.z));
    for(const from of sources.slice(0,16)){const result=order(access.get(from.key)!,to,g,Math.min(CAPACITY,room,available(from,g)));if(result)return result;}
   }return null;
  };
  const sites=metroSites(w);
  const metroTrip=():FreightTrip|null=>{
   for(let i=0;i<sites.length;i++){const site=sites[(this.metroTurn+i)%sites.length],key=cellKey(site),roads=accessRoadKeys(accessCity(w.city,w.zones),site).filter(k=>graph.roads.has(k));if(!roads.length)continue;
    const to:Stop={lot:site,key,roads},components=new Set(roads.map(k=>graph.roads.get(k)!.component));
    for(const g of GOODS){const room=metroRemaining(w,site,g)-(incoming.get(key+'|'+g)??0);if(room<=1e-8)continue;
     const sources=(suppliers.get(g)??[]).filter(n=>districtShipmentAllowed(groups,n.key,key,g)&&available(n,g)>=Math.min(3,room)&&access.get(n.key)!.roads.some(k=>components.has(graph.roads.get(k)!.component))).sort((a,b)=>Math.abs(a.lot.x-site.x)+Math.abs(a.lot.z-site.z)-Math.abs(b.lot.x-site.x)-Math.abs(b.lot.z-site.z));
     for(const from of sources.slice(0,16)){const trip=order(access.get(from.key)!,to,g,Math.min(CAPACITY,room,available(from,g)));if(trip){this.metroTurn=(this.metroTurn+i+1)%sites.length;return trip;}}
     // A small final delivery must also be allowed when supplier stock is below 3.
     if(room<3)for(const from of candidates){if(available(from,g)<room||!districtShipmentAllowed(groups,from.key,key,g))continue;const trip=order(access.get(from.key)!,to,g,room);if(trip){this.metroTurn=(this.metroTurn+i+1)%sites.length;return trip;}}
    }
   }return null;
  };
  const constructionTrip=()=>this.researchTurn%2===0?metroTrip()??researchTrip():researchTrip()??metroTrip();
  const researchScheduled=(!!w.research||sites.length>0)&&this.researchTurn++%3===0;
  if(researchScheduled){const trip=constructionTrip();if(trip)return trip;}
  const internalTrip=():FreightTrip|null=>{
   if(!groups.size)return null;
   const targets=candidates.filter(n=>groups.has(n.key));if(!targets.length)return null;
   const scan=freightScanBudget(targets.length),offset=this.districtTurn%targets.length;this.districtTurn=(offset+scan)%targets.length;
   const localSuppliers=new Map<string,typeof candidates>();for(const from of targets){const id=groups.get(from.key)!.district;const group=localSuppliers.get(id)??[];group.push(from);localSuppliers.set(id,group);}
   for(let i=0;i<scan;i++){
    const to=targets[(i+offset)%targets.length],special=groups.get(to.key)!;
    for(const g of GOODS){
     if(to.recipe.warehouse&&g!==special.product)continue;
     const room=needed(to,g);if(room<3)continue;
     for(const from of localSuppliers.get(special.district)??[]){
      if(from.key===to.key||from.recipe.warehouse||available(from,g)<3)continue;
      const trip=order(access.get(from.key)!,access.get(to.key)!,g,Math.min(CAPACITY,room,available(from,g)));if(trip)return trip;
     }
    }
   }
   return null;
  };
  if(groups.size&&preferInternal){const trip=internalTrip();if(trip)return trip;}
  const projectTrip=():FreightTrip|null=>{
  const offset=this.landmarkTurn++;
  for(let pi=0;pi<projectPlans.length;pi++){
  const {id:project,need:projectNeed,targets:projectTargets}=projectPlans[(offset+pi)%projectPlans.length];
  // Second: one active regional project draws only local output surplus.
  // Active truck reservations prevent duplicate deliveries and protect local stocks.
  if(projectTargets.length){
   // Determine local deficits once per component rather than scanning the
   // entire economy again for every candidate exporter.
   const components=new Map(candidates.map(n=>[n.key,[...new Set(access.get(n.key)!.roads.map(k=>graph.roads.get(k)!.component))]]));
   const gateways=new Set(projectTargets.flatMap(n=>n.roads.map(k=>graph.roads.get(k)!.component)));
   const localNeeds=new Map<number,Set<Good>>();
   for(const n of candidates){if(n.recipe.warehouse||groups.has(n.key))continue;for(const g of GOODS)if(needed(n,g)>2)for(const id of components.get(n.key)!){let set=localNeeds.get(id);if(!set){set=new Set();localNeeds.set(id,set);}set.add(g);}}
   const goodsOffset=this.projectGoodCursor++%GOODS.length,sourceOffset=this.projectCursor;this.projectCursor+=scan;
   for(let gi=0;gi<GOODS.length;gi++){
    const g=GOODS[(gi+goodsOffset)%GOODS.length];
    const reserved=active.filter(a=>a.projectId===project&&a.good===g).reduce((sum,a)=>sum+a.amount,0);
    const remaining=projectNeed(g)-reserved;if(remaining<=1e-8)continue;
    const sources=(remaining<3?candidates:suppliers.get(g)!).filter(n=>districtShipmentAllowed(groups,n.key,null,g)&&(n.lot.kind!=='landmark-freight-hub'||project===BRIDGE_ID||project===DAM_ID)&&components.get(n.key)!.some(id=>gateways.has(id))&&available(n,g)>=Math.min(3,remaining));
    for(let i=0;i<Math.min(scan,sources.length);i++){
     const from=sources[(sourceOffset+i)%sources.length],ids=components.get(from.key)!;
     const localNeed=ids.some(id=>localNeeds.get(id)?.has(g));
     const capacity=inventoryCapacity(from.lot.kind,w.population),surplus=Math.max(0,available(from,g)-(localNeed?Math.min(capacity*.10,Math.max(6,capacity*.06)):0));
     if(surplus<Math.min(3,remaining))continue;
     for(const to of projectTargets){const result=order(access.get(from.key)!,to,g,Math.min(CAPACITY,surplus,remaining),project);if(result)return result;}
    }
   }
  }
   }
   return null;
  };
  const feederTrip=():FreightTrip|null=>{
  // Deliver actual local surplus to an operational rail terminal before generic
  // warehouse stocking/export. Other freight terminals are not feeder sources.
  const rail=railContext(w);
  if(rail){const targets=new Map([...railFeederTargets(w,rail,active),...waterFeederTargets(w,rail,active)]);
   const feeders=candidates.filter(n=>(isFreightTerminal(n.lot.kind)||n.lot.kind==='cargo-harbor')&&targets.has(n.key)),offset=feeders.length?this.feederCursor++%feeders.length:0;
   for(let i=0;i<feeders.length;i++){const to=feeders[(i+offset)%feeders.length],components=new Set(access.get(to.key)!.roads.map(k=>graph.roads.get(k)!.component));
    for(const g of GOODS){const room=Math.min(needed(to,g),targets.get(to.key)![g]-nodeStock(state,to.key,to.lot.kind).output[g]-(incoming.get(to.key+'|'+g)??0));if(room<3)continue;
     const sources=suppliers.get(g)!.filter(n=>n.key!==to.key&&districtShipmentAllowed(groups,n.key,to.key,g)&&!isFreightTerminal(n.lot.kind)&&n.lot.kind!=='cargo-harbor'&&access.get(n.key)!.roads.some(k=>components.has(graph.roads.get(k)!.component))).sort((a,b)=>Math.abs(a.lot.x-to.lot.x)+Math.abs(a.lot.z-to.lot.z)-Math.abs(b.lot.x-to.lot.x)-Math.abs(b.lot.z-to.lot.z));
     for(const from of sources.slice(0,12)){const result=order(access.get(from.key)!,access.get(to.key)!,g,Math.min(CAPACITY,room,available(from,g)));if(result)return result;}
    }
   }
  }

   return null;
  };
  const preferFeeder=this.dispatchTurn%4===0;if(preferFeeder){const trip=feederTrip();if(trip)return trip;}
  // Contracts get every third opportunity; other opportunities prefer local needs.
  const scheduled=projectPlans.length>0&&this.projectTurn++%3===0;
  if(scheduled){const trip=projectTrip();if(trip)return trip;}
  // First: feed local processors and retailers. Try nearby suppliers before the outside highway.
  const localTargets=Array.from({length:scan},(_,i)=>candidates[(start+i)%candidates.length]).filter(n=>!n.recipe.warehouse&&!groups.has(n.key));
  const mature=logisticsBlend(w.population)>0.25;
  const fullness=(n:typeof candidates[number],g:Good)=>{const target=inputTarget(n.lot.kind,g,w.population);return target?1-needed(n,g)/target:1;};
  const prioritized=mature?localTargets.map(n=>({n,score:Math.min(...GOODS.map(g=>fullness(n,g)))-(n.lot.kind==='shop'&&this.dispatchTurn%3===0?.12:0)})).sort((a,b)=>a.score-b.score).map(v=>v.n):localTargets;
  for(const to of prioritized){
   // The emptiest input is supplied first, including consumer goods instead
   // of repeatedly topping up food. Small towns retain their original order.
   const goods=mature?[...GOODS].sort((a,b)=>fullness(to,a)-fullness(to,b)):GOODS;
   for(const g of goods){const room=needed(to,g),target=inputTarget(to.lot.kind,g,w.population);if(!target||room<(mature?Math.max(6,target*.30):Math.min(6,target*.5)))continue;
    const targetComponents=new Set(access.get(to.key)!.roads.map(k=>graph.roads.get(k)!.component));
    const sources=suppliers.get(g)!.filter(n=>n.key!==to.key&&districtShipmentAllowed(groups,n.key,to.key,g)&&access.get(n.key)!.roads.some(k=>targetComponents.has(graph.roads.get(k)!.component))).sort((a,b)=>Math.abs(a.lot.x-to.lot.x)+Math.abs(a.lot.z-to.lot.z)-Math.abs(b.lot.x-to.lot.x)-Math.abs(b.lot.z-to.lot.z));
    for(const from of sources.slice(0,12)){const result=order(access.get(from.key)!,access.get(to.key)!,g,Math.min(CAPACITY,room,available(from,g)));if(result)return result;}
    for(const from of external){const result=order(from,access.get(to.key)!,g,Math.min(CAPACITY,room));if(result)return result;}
   }
  }
  if(groups.size&&!preferInternal){const trip=internalTrip();if(trip)return trip;}
  if(!scheduled){const trip=projectTrip();if(trip)return trip;}
  if(!preferFeeder){const trip=feederTrip();if(trip)return trip;}
  if(!researchScheduled&&(sites.length||w.research)){const trip=constructionTrip();if(trip)return trip;}
  // Third: use reachable warehouses as buffers, or export surplus if a truck can reach the edge.
  for(let i=0;i<scan;i++){
   const from=candidates[(start+i)%candidates.length];
   for(const g of GOODS){const qty=available(from,g);if(qty<8)continue;
    if(!from.recipe.warehouse){const stores=candidates.filter(n=>n.recipe.warehouse&&n.lot.kind!=='cargo-harbor'&&districtShipmentAllowed(groups,from.key,n.key,g)&&needed(n,g)>=8).sort((a,b)=>Math.abs(a.lot.x-from.lot.x)+Math.abs(a.lot.z-from.lot.z)-Math.abs(b.lot.x-from.lot.x)-Math.abs(b.lot.z-from.lot.z));
     for(const to of stores.slice(0,8)){const result=order(access.get(from.key)!,access.get(to.key)!,g,Math.min(CAPACITY,qty,needed(to,g)));if(result)return result;}}
    // Do not drain a project's requested goods through normal export while it is active.
    if(projectPlans.some(p=>p.targets.length&&p.need(g)>1e-8))continue;
    if(from.lot.kind!=='landmark-freight-hub'&&qty>=Math.min(inventoryCapacity(from.lot.kind,w.population)*.55,16))for(const to of external){const result=order(access.get(from.key)!,to,g,Math.min(CAPACITY,qty));if(result)return result;}
   }
  }
  return null;
 }
}
export type ProjectGoodStatus={good:Good;remaining:number;reachableStock:number;producers:number;connectedProducers:number;staffedProducers:number;waitingInputs:boolean};
export function projectSupplyStatus(w:World,staffing:ReadonlyMap<string,number>):ProjectGoodStatus[]{
 const id=w.projects?.active;if(!id)return [];
 const city=accessCity(w.city,w.zones),graph=trafficGraph(networkCity(city,w.size)),access=stops(graph,w),state=w.market??initialMarket();
 const external=new Set(gatewayCells(w.size).map(cellKey).flatMap(k=>{const r=graph.roads.get(k);return r?[r.component]:[];}));
 const rail=railContext(w);if(rail){for(const component of railRegionalGroups(w,rail))external.add(component);for(const component of waterRegionalGroups(w,rail))external.add(component);}
 const reachable=(key:string)=>access.get(key)?.roads.some(k=>external.has(graph.roads.get(k)!.component))??false;
 const nodes=marketProfile(city).nodes,groups=specializations(w);
 return GOODS.filter(g=>projectRemaining(w,id,g)>1e-8).map(g=>{
  const producers=nodes.filter(n=>n.recipe.output[g]>0&&(!groups.has(n.key)||groups.get(n.key)!.product===g)),connected=producers.filter(n=>reachable(n.key)),staffed=connected.filter(n=>(staffing.get(n.key)??0)>0);
  const reachableStock=nodes.reduce((sum,n)=>sum+(reachable(n.key)&&districtShipmentAllowed(groups,n.key,null,g)?nodeStock(state,n.key,n.lot.kind).output[g]:0),0);
  return {good:g,remaining:projectRemaining(w,id,g),reachableStock,producers:producers.length,connectedProducers:connected.length,staffedProducers:staffed.length,waitingInputs:staffed.length>0&&staffed.every(n=>GOODS.some(k=>n.recipe.input[k]>0&&nodeStock(state,n.key,n.lot.kind).input[k]<.1))};
 });
}
export function receiveFreight(w:World,cargo:Shipment,transport:'road'|'rail'|'water'='road'):World{
 if(!districtShipmentAllowed(specializations(w),cargo.from,cargo.to,cargo.good))return w;
 if(cargo.projectId===HUB_ID){
  if(transport!=='rail'||cargo.from===null||cargo.fromKind!=='freight-terminal'||cargo.to!==null||cargo.toKind!==null||!validHubDelivery(w,cargo.from)||!Number.isFinite(cargo.amount)||cargo.amount<=0||cargo.amount>hubRemaining(w,cargo.good)+1e-8)return w;
  const state=w.market??initialMarket(),market=settleShipment(w.city,state,cargo,w.population);if(market===state)return w;
  return creditHub({...w,market},cargo.good,cargo.amount);
 }
 if(cargo.fromKind==='landmark-freight-hub'&&cargo.to===null&&cargo.projectId!==BRIDGE_ID&&cargo.projectId!==DAM_ID&&(transport!=='rail'||hubRule(w,cargo.good)==='reserve'||hubRule(w,cargo.good)==='import'))return w;
 if(cargo.projectId===BRIDGE_ID||cargo.projectId===DAM_ID){
  const dam=cargo.projectId===DAM_ID,remaining=dam?damRemaining:bridgeRemaining,keys=dam?damApproachKeys:bridgeApproachKeys;
  if(transport!=='road'||cargo.from===null||cargo.to!==null||!keys(w).length||!Number.isFinite(cargo.amount)||cargo.amount<=0||cargo.amount>remaining(w,cargo.good)+1e-8)return w;
  const state=w.market??initialMarket(),market=settleShipment(w.city,state,cargo,w.population);if(market===state)return w;
  return (dam?creditDam:creditBridge)({...w,market},cargo.good,cargo.amount);
 }
 if(cargo.projectId&&!canCreditProject(w,cargo))return w;
 if(cargo.toKind==='research-center')return transport==='road'?receiveResearch(w,cargo):w;
 if(cargo.toKind&&isMetroSite(cargo.toKind))return transport==='road'?receiveMetro(w,cargo):w;
 const state=w.market??initialMarket(),next=settleShipment(w.city,state,cargo,w.population);if(next===state)return w;
 const regional=!cargo.projectId&&(cargo.from===null||cargo.to===null);const updated=noteProgramDelivery({...w,market:next,...(regional?{regionalTrade:Math.min(1e9,(w.regionalTrade??0)+cargo.amount)}:{})},cargo,transport);return cargo.projectId?creditProject(updated,cargo):cargo.from!==null&&cargo.to!==null?noteLocalDelivery(updated):updated;
}
