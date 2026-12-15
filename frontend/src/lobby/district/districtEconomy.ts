import {advanceDistrictMastery,decodeDistrictCityMastery} from './districtMasteryProgress';
import type {DistrictCityMastery} from './districtMasteryProgress';
import {decodeBusNetwork} from './districtBus';
import type {BusNetwork} from './districtBus';
import {ensureEarlySites,decodeEarly,advanceEarly,earlyPlacement,placeEarlySite} from './districtEarlyLandmarks';
import type {EarlyState} from './districtEarlyLandmarks';
import {chooseBridgeSite,decodeBridge,landmarkReserved,bridgeBuilding,bridgeRemaining,ensureDamSite,decodeDam,damBuilding,damRemaining,damComplete,damPowerCell,ensureHubSite,decodeHub,hubBuilding,hubRemaining,hubComplete} from './districtLandmarks';
import type {BridgeSite,DamSite,HubSite} from './districtLandmarks';
import {metroAvailable,metroSites,metroRemaining,decodeMetro} from './districtMetro';
import type {MetroState} from './districtMetro';
import {initialResearch,decodeResearch,researchAvailable,researchCenter,researchRemaining} from './districtResearch';
import type {ResearchState} from './districtResearch';
import {earlySpec,at,BUILDINGS,cellKey,editCity,GRID,MAX_GRID,NEIGHBORS,RANKS,roadMask,validCell,isRoad,farmCells,farmAnchor,isGateway,isOriginalGateway,isPublicRoute,isPublicRail,networkCity,accessCity,accessLinks,isRail,hasRail,roadAllows,roadLevel,roadEdgeLevel,roadNeighbor,hasOverhead,railAllows,isRailStation,stationLots,stationAnchor,stationTrackCell,isWaterBuilding,isWaterDecoration,isShoreBuilding,isDistrictIndustry,isResearch,researchCells,researchAnchor,isMetro,isMetroSite,metroSpec,metroCells,metroAnchor,isService,serviceRules,serviceTier,nextServiceTier} from './districtModel';
import type {Cell,City,Kind,Lot,ServiceTier} from './districtModel';
import {analyzeCity,jobsFor} from './districtNeighborhood';
import {populationReport} from './districtPopulation';
import {serviceReport} from './districtServices';
import {landValues,eligibleDevelopment,evolveCity,awardMilestones,decodeMilestones} from './districtUrban';
import type {UrbanReport,MilestoneId} from './districtUrban';
import type {ServiceReport} from './districtServices';
import type {PopulationReport} from './districtPopulation';
import {initialMarket,marketReport,stepMarket,decodeMarket,recipes,GOODS,stock} from './districtMarket';
import {utilityReport} from './districtUtilities';
import type {UtilityReport} from './districtUtilities';
import {decodeProjects,projectRemaining} from './districtProjects';
import {projectPlanningRate,housingArrivalWeight,housingArrivalHeadroom} from './districtScaling';
import {canUnlockBuilding,growthPace,utilityTransition,starterRetailSupport,systemAvailable} from './districtFlow';
import type {ProjectState} from './districtProjects';
import {chapterCareer,chapterIndex,recordChapterGoals,decodeChapterGoals,migrateChapterProgress,FINAL_CHAPTER,ensureChapterBaseline,migrateChapterBalance} from './districtChapters';
import type {ChapterGoalId} from './districtChapters';
import {decodeChapterProgram,homeDevelopmentQuality} from './districtPrograms';
import type {ChapterProgramState} from './districtPrograms';
import type {MarketState,MarketReport,Taxes} from './districtMarket';
import type {RouteBuildKind,RoadKind,RoadLevel,RoadDirection} from './districtModel';
import {WORLD_SIZE,DENSE_WORLD_SIZE,OPEN_WORLD_SIZE,START_PARCEL,parcelSize,adjacentParcel,validParcel,legacyParcels,parcelOf,cellTerrain} from './districtTerrain';
import {waterSite} from './districtWaterNetwork';
import {clearZones,decodeZones,growZones,upgradeZones,rebalanceIndustry,privateKind,zoneTypeFor,ZONE_GROWTH_INTERVAL,restoreIndustryFrontage} from './districtZones';
import type {ZoneCell} from './districtZones';
export type Mode='career'|'sandbox';
export type AviationRecord={flights:number;passengers:number;revenue:number};
export type World={mastery?:DistrictCityMastery;busNetwork?:BusNetwork;landmarkEarly?:EarlyState;landmarkBridge?:BridgeSite|null;landmarkDam?:DamSite|null;landmarkHub?:HubSite|null;regionalTrade?:number;version:2;mode:Mode;city:City;size:number;cash:number;population:number;rank:number;seconds:number;seed:number;legacySize:number;parcels:readonly number[];market?:MarketState;autoDevelopment?:boolean;milestones?:MilestoneId[];projects?:ProjectState;guided?:boolean;guideSeen?:number;chapter?:number;chapterSchema?:2;chapterBalance?:1;legacyChapter?:number;chapterStarted?:number;chapterBaseline?:number;chapterProgram?:ChapterProgramState;chapterGoals?:ChapterGoalId[];construction?:ConstructionOrder[];commissioning?:Record<string,number>;zones?:ZoneCell[];retool?:{key:string;kind:Kind|null;since:number;last:number};aviation?:AviationRecord;research?:ResearchState;metro?:MetroState};
export type ConstructionOrder={lot:Lot;readyAt:number};
export const initialWorld=(mode:Mode,seed=Math.floor(Math.random()*2147483647),legacySize=0,size=WORLD_SIZE):World=>({version:2,mode,city:[],size:legacySize?WORLD_SIZE:size,cash:5000,population:0,rank:0,seconds:0,seed,legacySize,parcels:legacySize?legacyParcels(legacySize):[START_PARCEL]});
export const newWorld=(mode:Mode,seed?:number):World=>{const w:World={...initialWorld(mode,seed,0,OPEN_WORLD_SIZE),zones:[],...(mode==='career'?{guided:true,guideSeen:-1,chapter:0,chapterSchema:2,chapterBalance:1,chapterStarted:0,chapterGoals:[]}:{})};return ensureEarlySites(ensureHubSite(ensureDamSite({...w,landmarkBridge:chooseBridgeSite(w)})));};
const buildingsByKind=new Map(BUILDINGS.map(b=>[b.id,b]));
export const building=(kind:Kind)=>buildingsByKind.get(kind)!;
export const unlocked=canUnlockBuilding;
export const expansionCost=(w:World)=>1500+Math.max(0,w.parcels.length-1)*750;
export const expansionRank=(w:World)=>Math.min(4,1+Math.floor(w.parcels.length/5));
export const ownsCell=(w:World,c:Cell)=>validCell(c,w.size)&&w.parcels.includes(parcelOf(c,parcelSize(w)));
export const adjacentLand=(w:World,id:number)=>validParcel(id)&&!w.parcels.includes(id)&&w.parcels.some(p=>adjacentParcel(p,id));
export const canBuyParcel=(w:World,id:number)=>adjacentLand(w,id)&&(w.mode==='sandbox'||((chapterCareer(w)?chapterIndex(w)>=Math.min(2,expansionRank(w)):w.rank>=expansionRank(w))&&w.cash>=expansionCost(w)));
export const availableParcels=(w:World)=>Array.from({length:25},(_,id)=>id).filter(id=>adjacentLand(w,id));
export const canExpand=(w:World)=>availableParcels(w).some(id=>canBuyParcel(w,id));
export function buyParcel(w:World,id:number):World{return canBuyParcel(w,id)?{...w,parcels:[...w.parcels,id],cash:w.mode==='sandbox'?w.cash:w.cash-expansionCost(w)}:w;}
export function expand(w:World):World{const id=availableParcels(w).find(p=>canBuyParcel(w,p));return id===undefined?w:buyParcel(w,id);}
export type Metrics={capacity:number;happiness:number;income:number;growth:number;connected:number;homes:number;jobs:number;workers:number;employed:number;employment:number;industryIncome:number;commerceIncome:number;residentialZones:number;industrialZones:number;market:MarketReport;population:PopulationReport;services:ServiceReport;urban:UrbanReport;utilities:UtilityReport;immigration:number;emigration:number};
// Worlds are replaced immutably by the economy and editor. Share the exact snapshot report between UI and tick.
const metricCache=new WeakMap<World,Metrics>();
export type EconomyProfile={metrics:number;population:number;utilities:number;services:number;market:number;urban:number;production:number;growth:number;goals:number};
export const emptyEconomyProfile=():EconomyProfile=>({metrics:0,population:0,utilities:0,services:0,market:0,urban:0,production:0,growth:0,goals:0});
let economyProfile:EconomyProfile|null=null;
export function beginEconomyProfile(){economyProfile=emptyEconomyProfile();}
export function endEconomyProfile(){const result=economyProfile??emptyEconomyProfile();economyProfile=null;return result;}
function timed<T>(key:keyof EconomyProfile,fn:()=>T):T{if(!economyProfile)return fn();const start=performance.now();try{return fn();}finally{if(economyProfile)economyProfile[key]+=performance.now()-start;}}
// Only install a report calculated for this exact immutable snapshot.
export function rememberMetrics(w:World,report:Metrics){metricCache.set(w,report);}
export function metrics(w:World):Metrics{const cached=metricCache.get(w);if(cached)return cached;const report=timed('metrics',()=>computeMetrics(w));metricCache.set(w,report);return report;}
function computeMetrics(w:World):Metrics{
 const city=accessCity(w.city,w.zones),layout=analyzeCity(city),homes=city.filter(l=>building(l.kind).capacity>0);
 let capacity=0,connected=0,bonus=0,amenities=0,recreation=0,penalty=0;
 const weights=homes.map(l=>{
  const b=building(l.kind),n=layout.lots.get(cellKey(l))!,road=n.roads>0,green=n.green;
  if(road)connected++;if(green)bonus++;if(n.commerce)amenities++;if(n.recreation)recreation++;
  const noise=Math.min(12,n.industry*4)*(green?.5:1);penalty+=noise;
  // Preserve the v1 save capacity formula; new bonuses affect growth rather than removing housing.
  const cap=b.capacity+(green?Math.max(1,Math.round(b.capacity*.1)):0);capacity+=cap;
  return {l,cap,road,green,n,noise};
 });
 let neighborhoodHappiness=homes.length?Math.max(45,Math.min(100,Math.round(65+20*connected/homes.length+15*bonus/homes.length+5*amenities/homes.length+5*recreation/homes.length-penalty/homes.length))):65;
 const population=timed('population',()=>populationReport(city,w.size,w.population,utilityTransition(w),w)),jobs=population.employed+population.vacancies,workers=population.workers,employed=population.employed;
 const utilities=timed('utilities',()=>utilityReport(city,w.size,population,utilityTransition(w))),services=timed('services',()=>serviceReport(city,w.size,population,utilities));
 // Civic amenities benefit nearby households, not the entire map.
 const civic=city.flatMap(l=>{const p=earlySpec(l.kind);return p&&p.appeal&&layout.lots.get(cellKey(l))?.roads?[{l,p,factor:l.kind==='landmark-botanical-garden'?(utilities.lots.get(cellKey(l))?.water??0):1}]:[];});
 if(homes.length&&civic.length){let appeal=0;for(const h of homes)appeal+=Math.min(10,civic.reduce((v,a)=>v+a.p.appeal*a.factor*.6*Math.max(0,1-(Math.abs(h.x-a.l.x)+Math.abs(h.z-a.l.z))/(a.p.radius+1)),0));neighborhoodHappiness=Math.min(100,neighborhoodHappiness+appeal/homes.length);}
 const employment=workers?Math.round(employed/workers*100):0;
 const state=w.market??initialMarket();
 const pendingHousing=(w.construction??[]).reduce((n,o)=>n+building(o.lot.kind).capacity,0),pendingJobs=(w.construction??[]).reduce((n,o)=>n+jobsFor(o.lot.kind,o.lot.serviceTier),0);
 const projectDemand=stock(),project=w.projects?.active,center=researchCenter(w);
 for(const good of GOODS)projectDemand[good]=(project&&!w.projects?.paused?projectPlanningRate(projectRemaining(w,project,good),workers):0)+(center?projectPlanningRate(researchRemaining(w,good),workers,true):0);
 if(bridgeBuilding(w)&&!w.landmarkBridge?.paused)for(const good of GOODS)projectDemand[good]+=projectPlanningRate(bridgeRemaining(w,good),workers,true);
 if(damBuilding(w)&&!w.landmarkDam?.paused)for(const good of GOODS)projectDemand[good]+=projectPlanningRate(damRemaining(w,good),workers,true);
 if(hubBuilding(w)&&!w.landmarkHub?.paused)for(const good of GOODS)projectDemand[good]+=projectPlanningRate(hubRemaining(w,good),workers,true);
 for(const site of metroSites(w))for(const good of GOODS)projectDemand[good]+=projectPlanningRate(metroRemaining(w,site,good),workers,true);
 const market=timed('market',()=>marketReport(city,w.population,capacity,workers,employed,state,Math.min(100,neighborhoodHappiness+12*services.quality),population.staffing,pendingHousing,pendingJobs,projectDemand,(w.construction??[]).filter(o=>o.lot.kind==='shop').length*32));
 // Before industrial zoning opens, commercial demand also reflects the need
 // for new jobs. Existing vacancies and construction already cover that need.
 if(!systemAvailable(w,'goods')){
  const employmentGap=workers?Math.max(0,Math.ceil(workers*.8)-jobs-pendingJobs)/workers:0;
  market.demand.commercial=Math.max(market.demand.commercial,Math.min(100,Math.round(employmentGap*150)));
  market.demand.industrial=0;
 }
 const happiness=Math.max(45,Math.min(100,Math.round(neighborhoodHappiness+12*services.quality-9*(1-utilities.quality)-(w.population?8*(1-market.coverage):0)-(workers?Math.min(12,12*Math.max(0,1-employed/workers)):0)-Math.max(0,state.taxes.residential-10)*1.5+Math.max(0,10-state.taxes.residential))));
 // Unemployment is a modest lost growth opportunity, never a loss of residents or money.
 const employmentBoost=.70+.50*(workers?employed/workers:1);
 const urban=timed('urban',()=>landValues(city,services,utilities)),qualityContext={population,services,utilities,urban};
 const qualityFactor=(key:string)=>chapterCareer(w)&&chapterIndex(w)>=1 ? .76+.24*homeDevelopmentQuality(qualityContext,key)/100 : 1;
 const potential=weights.reduce((sum,h)=>sum+qualityFactor(cellKey(h.l))*housingArrivalWeight(h.cap,w.population)*(h.road?1.8:.6)*(h.green?1.2:1)*(1+Math.min(.15,h.n.same*.05)+(h.n.commerce?.05:0))*(1-h.noise/100),0)*employmentBoost*(1+.18*services.quality)*(.85+.15*market.coverage)*(.70+.30*utilities.quality)*(1+(10-state.taxes.residential)*.025);
 const immigration=w.population>=capacity?0:potential*growthPace(w)*housingArrivalHeadroom(w.population,capacity,jobs+pendingJobs-workers);
 const emigration=w.population>0&&state.taxes.residential>=14&&happiness<58?Math.min(w.population*.005,homes.length*.2):0;
 const growth=immigration-emigration;
 urban.eligible=timed('urban',()=>eligibleDevelopment(w,{population,employment,market,urban}).length);
 return {population,services,urban,utilities,immigration,emigration,capacity,happiness,income:market.finance.net,growth,connected,homes:homes.length,jobs,workers,employed,employment,industryIncome:market.industryIncome,commerceIncome:market.commerceIncome,residentialZones:layout.counts.residential,industrialZones:layout.counts.industrial,market};
}
export function orderLots(order:ConstructionOrder):Lot[]{const l=order.lot;return l.kind==='farm'?farmCells(l).map(c=>({...c,kind:cellKey(c)===cellKey(l)?'farm':'farm-field',rotation:l.rotation})):isRailStation(l.kind)?stationLots(l):[l];}
export function pendingAt(w:World,cell:Cell){return w.construction?.find(o=>orderLots(o).some(l=>cellKey(l)===cellKey(cell)));}
const occupiedCity=(w:World):City=>w.construction?.length?[...w.city,...w.construction.flatMap(orderLots)]:w.city;
export const buildDuration=(kind:Kind)=>isResearch(kind)||isMetro(kind)||isRoad(kind)||isRail(kind)||kind==='airport-runway'||kind==='airport-taxiway'||kind==='airport-gate'||building(kind).category==='nature'?0:kind==='farm'?6:building(kind).cost>=2000?8:3;
function finishConstruction(w:World):World{const orders=w.construction;if(!orders?.length)return w;const links=accessLinks(accessCity(w.city,w.zones)),complete=orders.filter(o=>o.readyAt<=w.seconds&&(!o.lot.developer||links.has(cellKey(o.lot))));if(!complete.length){const waiting=orders.filter(o=>!o.lot.developer||links.has(cellKey(o.lot)));return waiting.length===orders.length?w:{...w,construction:waiting};}const commissioning={...w.commissioning};for(const o of complete){const recipe=recipes[o.lot.kind];if(recipe&&!recipe.warehouse)commissioning[cellKey(o.lot)]=w.seconds;}return {...w,city:[...w.city,...complete.flatMap(orderLots)],construction:orders.filter(o=>o.readyAt>w.seconds&&(!o.lot.developer||links.has(cellKey(o.lot)))),...(Object.keys(commissioning).length?{commissioning}:{})};}
export function tick(w:World,seconds:number,roadBudget=250):World{
 if(!Number.isFinite(seconds)||seconds<=0)return w;
 const dt=Math.min(5,seconds),m=metrics(w),factors=new Map(m.utilities.production);for(const [key,started] of Object.entries(w.commissioning??{})){factors.set(key,(factors.get(key)??1)*Math.min(1,.35+.65*Math.max(0,w.seconds-started)/20));}const step=timed('production',()=>stepMarket(accessCity(w.city,w.zones),w.population,m.employed,w.market??initialMarket(),dt,m.population.staffing,factors,starterRetailSupport(w))),population=Math.max(0,Math.min(m.capacity,w.population+m.growth*dt/60));
 let rank=w.rank;
 for(let i=rank+1;i<RANKS.length;i++)if(population>=RANKS[i].population)rank=i;
 let next:World={...ensureChapterBaseline(w,m),population,rank,seconds:w.seconds+dt,market:step.state,cash:w.mode==='sandbox'?w.cash:Math.min(1e9,Math.max(0,w.cash+step.cash))};
 if(w.mastery){const mastery=advanceDistrictMastery(w,m,dt,step.operatingCash);if(mastery)next.mastery=mastery;}
 timed('growth',()=>{if(Math.floor(next.seconds/45)>Math.floor(w.seconds/45)){const city=evolveCity(next,m);if(city!==w.city)next={...next,city};if(next.zones?.length){next=upgradeZones(next,metrics(next));next=rebalanceIndustry(next,metrics(next));}}});
 if(next.commissioning)next={...next,commissioning:Object.fromEntries(Object.entries(next.commissioning).filter(([key,start])=>next.seconds-start<20&&(()=>{const [x,z]=key.split(':').map(Number),l=at(next.city,{x,z});return !!l&&!!recipes[l.kind]&&!recipes[l.kind]!.warehouse;})()))};
 timed('growth',()=>{next=advanceEarly(finishConstruction(next),m,dt,roadBudget);
 if(Math.floor(next.seconds/ZONE_GROWTH_INTERVAL)>Math.floor(w.seconds/ZONE_GROWTH_INTERVAL)&&next.zones?.some(z=>!at(next.city,z)))next=growZones(next,metrics(next));});
 return timed('goals',()=>recordChapterGoals(awardMilestones(next,m),next.city===w.city&&next.zones===w.zones?m:metrics(next)));
}
export type Placement='ok'|'occupied'|'outside'|'empty'|'locked'|'funds'|'land'|'water'|'slope';
export function placement(w:World,cell:Cell,kind:Kind|'erase',rotation=0,legacyPublicOverlap=false):Placement{
 if(!validCell(cell,w.size))return 'outside';
 const early=earlySpec(kind);if(early)return earlyPlacement(w,early.id,cell);
 const occupied=occupiedCity(w),existing=at(occupied,cell);
 if(landmarkReserved(w,cell))return 'occupied';
 if(kind==='erase')return existing?'ok':'empty';
 if(kind==='landmark-freight-hub'||kind==='landmark-hydro-plant'||kind==='farm-field'||kind==='research-pad'||isMetro(kind)&&!isMetroSite(kind))return 'locked';
 if(!isRoad(kind)&&!isRail(kind)&&hasOverhead(occupied,cell))return 'occupied';
 if(isMetroSite(kind)){
  if(!metroAvailable(w)||metroSites(w).some(l=>l.kind===kind))return 'locked';
  const spec=metroSpec(kind)!;
  for(const c of metroCells(cell,spec.size)){if(!validCell(c,w.size))return 'outside';if(!ownsCell(w,c))return 'land';if(at(occupied,c)||hasOverhead(occupied,c)||isPublicRoute(c,w.size)||landmarkReserved(w,c))return 'occupied';const t=cellTerrain(w,c);if(t.wet)return 'water';if(!t.buildable)return 'slope';}
 }
 if(kind==='research-center'){
  if(!researchAvailable(w)||w.city.some(l=>isResearch(l.kind)))return 'locked';
  for(const c of researchCells(cell)){if(!validCell(c,w.size))return 'outside';if(!ownsCell(w,c))return 'land';if(at(occupied,c)||hasOverhead(occupied,c)||isPublicRoute(c,w.size)||landmarkReserved(w,c))return 'occupied';const t=cellTerrain(w,c);if(t.wet)return 'water';if(!t.buildable)return 'slope';}
 }
 const reserved=(c:Cell)=>landmarkReserved(w,c)||(legacyPublicOverlap?isOriginalGateway(c,w.size):isPublicRoute(c,w.size));
 if(kind==='farm'||isRailStation(kind)){for(const c of kind==='farm'?farmCells(cell):stationLots({...cell,kind,rotation:((Math.trunc(rotation)%4)+4)%4})){if(!validCell(c,w.size))return 'outside';if(!ownsCell(w,c))return 'land';if(at(occupied,c)||hasOverhead(occupied,c)||reserved(c))return 'occupied';const t=cellTerrain(w,c);if(t.wet)return 'water';if(!t.buildable)return 'slope';}}
 if(reserved(cell))return 'occupied';
 if(!ownsCell(w,cell))return 'land';
 if(existing)return 'occupied';
 const terrain=cellTerrain(w,cell);
 if(isWaterBuilding(kind)){if(!waterSite(w,{...cell,kind,rotation:((Math.trunc(rotation)%4)+4)%4},legacyPublicOverlap?undefined:c=>!!at(occupied,c)))return 'water';}
 else {if(!isRoad(kind)&&terrain.wet)return 'water';if(isRoad(kind)?!terrain.roadable:!terrain.buildable)return 'slope';}
 if(!unlocked(w,kind))return 'locked';
 if(w.mode==='career'&&w.cash<building(kind).cost)return 'funds';
 return 'ok';
}
export const serviceUpgradePhase=(tier:2|3)=>tier===2?5:8;
export function serviceUpgradeUnlocked(w:World,tier:2|3){
 return w.mode==='sandbox'||(chapterCareer(w)?chapterIndex(w)>=serviceUpgradePhase(tier):w.rank>=(tier===2?4:7));
}
export type ServiceUpgradePlan={tier:2|3;cost:number;available:boolean;reason:'ok'|'locked'|'funds'};
export function planServiceUpgrade(w:World,cell:Cell):ServiceUpgradePlan|null{
 const lot=at(w.city,cell);if(!lot||!isService(lot.kind))return null;
 const tier=nextServiceTier(serviceTier(lot));if(tier===null)return null;
 const cost=w.mode==='sandbox'?0:serviceRules(lot.kind,tier).cost,reason=!serviceUpgradeUnlocked(w,tier)?'locked':w.cash<cost?'funds':'ok';
 return {tier,cost,available:reason==='ok',reason};
}
export function upgradeService(w:World,cell:Cell):World{
 const plan=planServiceUpgrade(w,cell);if(!plan?.available)return w;
 const key=cellKey(cell);return {...w,cash:w.cash-plan.cost,city:w.city.map(l=>cellKey(l)===key?{...l,serviceTier:plan.tier}:l)};
}
export function build(w:World,cell:Cell,kind:Kind|'erase',rotation=0):World{
 const early=earlySpec(kind);if(early)return placeEarlySite(w,early.id,cell);
 if(kind!=='erase'&&isDistrictIndustry(kind))return w; // Blueprint-only private construction.
 if(placement(w,cell,kind,rotation)!=='ok')return w;
 if(isMetroSite(kind)){const spec=metroSpec(kind)!,tiles=metroCells(cell,spec.size),key=cellKey(cell),city:City=[...w.city,...tiles.map((c):Lot=>({...c,kind:cellKey(c)===key?kind:'metro-pad',rotation:0}))];return clearZones({...w,city,metro:{...w.metro,[key]:stock()},cash:w.mode==='sandbox'?w.cash:w.cash-spec.cost},new Set(tiles.map(cellKey)));}
 if(kind==='erase'&&metroAnchor(w.city,cell))return eraseArea(w,cell,cell);
 if(kind==='research-center'){const city:City=[...w.city,...researchCells(cell).map((c):Lot=>({...c,kind:cellKey(c)===cellKey(cell)?'research-center':'research-pad',rotation:0}))];return clearZones({...w,city,research:initialResearch(w.research?.unlocked),cash:w.mode==='sandbox'?w.cash:w.cash-building(kind).cost},new Set(researchCells(cell).map(cellKey)));}
 if(kind==='erase'&&researchAnchor(w.city,cell))return eraseArea(w,cell,cell);
 const pending=pendingAt(w,cell);
 if(kind==='erase'&&pending)return clearZones({...w,construction:w.construction!.filter(o=>o!==pending),cash:Math.min(1e9,w.cash+(pending.lot.developer?0:Math.floor(building(pending.lot.kind).cost*.75)))},new Set(orderLots(pending).map(cellKey)));
 if(kind!=='erase'&&chapterCareer(w)&&buildDuration(kind)>0){const lot:Lot={...cell,kind,rotation:((Math.trunc(rotation)%4)+4)%4};return clearZones({...w,cash:w.cash-building(kind).cost,construction:[...(w.construction??[]),{lot,readyAt:w.seconds+buildDuration(kind)}]},new Set(orderLots({lot,readyAt:0}).map(cellKey)));}
 if(kind==='erase'&&stationAnchor(w.city,cell))return eraseArea(w,cell,cell);
 const existing=at(w.city,cell),farm=existing&&(existing.kind==='farm'||existing.kind==='farm-field')?farmAnchor(w.city,cell):undefined;
 const price=kind==='erase'?(existing?.developer?0:-Math.floor(building(farm?.kind??existing!.kind).cost*.75)):building(kind).cost;
 const r=((Math.trunc(rotation)%4)+4)%4;
 let city:City;
 if(kind!=='erase'&&isRailStation(kind))city=[...w.city,...stationLots({...cell,kind,rotation:r})];
 else if(kind==='farm')city=[...w.city,...farmCells(cell).map((c):Lot=>({...c,kind:c.x===cell.x&&c.z===cell.z?'farm':'farm-field',rotation:r}))];
 else if(kind==='erase'&&farm){const keys=new Set(farmCells(farm).map(cellKey));city=w.city.filter(l=>!keys.has(cellKey(l)));}
 else city=editCity(w.city,cell,kind,rotation,w.size);
 const market=w.market?.nodes&&kind==='erase'?{...w.market,nodes:Object.fromEntries(Object.entries(w.market.nodes).filter(([key])=>analyzeCity(city).index.has(key)))}:w.market;
 const next={...w,city,...(market?{market}:{}),cash:w.mode==='sandbox'?w.cash:Math.min(1e9,w.cash-price)};
 return clearZones({...next,population:Math.min(w.population,metrics(next).capacity)},new Set((kind==='farm'?farmCells(cell):kind!=='erase'&&isRailStation(kind)?stationLots({...cell,kind,rotation:r}):farm?farmCells(farm):[cell]).map(cellKey)));
}
export type RoadPreviewCell=Cell&{status:Placement|'existing';crossing?:0|1;ramp?:RoadDirection;bridge?:boolean};
export type RoadPlan={kind:RouteBuildKind;cells:RoadPreviewCell[];cost:number;count:number;valid:boolean;rotation?:number;level?:RoadLevel;endLevel?:RoadLevel};
export type RoadBuildOptions={level:RoadLevel;ramp?:boolean;endLevel?:RoadLevel};
export function roadPath(start:Cell,end:Cell,alternate=false):Cell[]{
 const cells:Cell[]=[{...start}],p={...start};
 const xFirst=(Math.abs(end.x-start.x)>=Math.abs(end.z-start.z))!==alternate;
 const walk=(axis:'x'|'z')=>{while(p[axis]!==end[axis]){p[axis]+=Math.sign(end[axis]-p[axis]);cells.push({...p});}};
 if(xFirst){walk('x');walk('z');}else{walk('z');walk('x');}return cells;
}
// Elevated decks are independent of ground occupancy. A ramp owns both
// vertical edge heights but is stored on the lower layer for stable keys.
const roadPrice=(c:RoadPreviewCell,kind:RoadKind)=>Math.ceil(building(kind).cost*(1+roadLevel(c)*.65+(c.ramp!==undefined?.8:0)+(c.bridge?.35:0)));
// Plan a continuous route using edge heights, not just the height of each
// tile. A mixed-height drag retains its starting level; ramps go on straight
// interior tiles so both endpoints and corners remain usable.
function stackedRoadPlan(w:World,start:Cell,end:Cell,kind:RoadKind,alternate:boolean,rotation:number,options:RoadBuildOptions):RoadPlan{
 const level=options.level,endLevel=options.ramp?Math.min(2,level+1) as RoadLevel:options.endLevel??level;
 const path=roadPath({x:start.x,z:start.z},{x:end.x,z:end.z},alternate),occupied=occupiedCity(w),network=networkCity(occupied,w.size);
 const cells:RoadPreviewCell[]=[];let valid=true,cost=0,count=0;
 const direction=(a:Cell,b:Cell)=>NEIGHBORS.findIndex(d=>d.x===b.x-a.x&&d.z===b.z-a.z) as RoadDirection;
 const inspect=(p:Cell,h:RoadLevel,ramp?:RoadDirection):RoadPreviewCell=>{
  const c:Cell={x:p.x,z:p.z,...(h?{level:h}:{})},old=at(occupied,c),ground=at(occupied,{x:c.x,z:c.z}),lower=h?at(occupied,{x:c.x,z:c.z,level:(h-1) as RoadLevel}):undefined;
  const terrain=validCell(c,w.size)?cellTerrain(w,c):undefined,upper=h<2?at(occupied,{x:c.x,z:c.z,level:(h+1) as RoadLevel}):undefined;
  const cell:RoadPreviewCell={...c,status:'ok',...(ramp!==undefined?{ramp}:{}),...(terrain?.wet?{bridge:true}:{})};
  if(!terrain)cell.status='outside';
  else if(landmarkReserved(w,c))cell.status='occupied';
   else if(!ownsCell(w,c))cell.status='land';
  else if(!unlocked(w,kind)||ramp!==undefined&&h===2)cell.status='locked';
  else if(!terrain.roadable)cell.status='slope';
  else if(h===0&&isPublicRoute(c,w.size))cell.status=ramp===undefined&&isGateway(c,w.size)?'existing':'occupied';
  else if(h>0&&ground&&!isRoad(ground.kind)&&!isRail(ground.kind))cell.status='occupied';
  else if(lower?.ramp!==undefined||ramp!==undefined&&upper)cell.status='occupied';
  else if(old){
   if(!isRoad(old.kind)||old.platform)cell.status='occupied';
   else if(old.ramp===ramp)cell.status='existing';
   else if(ramp!==undefined&&old.ramp===undefined&&old.rail===undefined&&
    // Upgrading a straight road is legal, but never silently remove a side junction.
    !NEIGHBORS.some((_,i)=>i!==ramp&&i!==(ramp+2)%4&&roadNeighbor(network,old,i)))cell.status='ok';
   else cell.status='occupied';
  }
  return cell;
 };
 const usable=(c:RoadPreviewCell)=>c.status==='ok'||c.status==='existing';
 const delta=endLevel-level,step=Math.sign(delta);
 // Find the earliest feasible straight transition(s). Backtracking at most
 // twice handles a blocked early ramp without discarding the whole drag.
 const candidates=path.map((_,i)=>i).filter(i=>i>0&&i<path.length-1&&direction(path[i-1],path[i])===direction(path[i],path[i+1]));
 let transition:number[]|null=null;
 const make=(indices:readonly number[])=>{
  let h=level;
  return path.map((p,i)=>{
   if(indices.includes(i)){const travel=direction(path[i-1],p),lower=Math.min(h,h+step) as RoadLevel,ramp=(step>0?travel:(travel+2)%4) as RoadDirection;h=(h+step) as RoadLevel;return inspect(p,lower,ramp);}
   return inspect(p,h);
  });
 };
 if(options.ramp){
  const uphill=path.length>1?direction(path[0],path[1]):((rotation%4)+4)%4 as RoadDirection;
  cells.push(inspect(path[0],level,uphill));
  for(const p of path.slice(1))cells.push(inspect(p,endLevel));
 }else if(delta){
  // Test at most O(n^2) pairs only for a two-level change. Validate each
  // candidate segment independently so normal drags stay inexpensive.
  const first:RoadPreviewCell[]=path.map(p=>inspect(p,level)),last=path.map(p=>inspect(p,endLevel));
  const prefix=[0],suffix=new Array<number>(path.length+1).fill(0);
  for(let i=0;i<path.length;i++)prefix.push(prefix[i]+Number(!usable(first[i])));
  for(let i=path.length-1;i>=0;i--)suffix[i]=suffix[i+1]+Number(!usable(last[i]));
  const middle=path.map(p=>inspect(p,(level+step) as RoadLevel)),middlePrefix=[0];
  for(const c of middle)middlePrefix.push(middlePrefix[middlePrefix.length-1]+Number(!usable(c)));
  const rampAt=(i:number,h:RoadLevel)=>{const d=direction(path[i-1],path[i]);return inspect(path[i],Math.min(h,h+step) as RoadLevel,(step>0?d:(d+2)%4) as RoadDirection);};
  for(const i of candidates){
   if(prefix[i]||!usable(rampAt(i,level)))continue;
   if(Math.abs(delta)===1){if(!suffix[i+1]){transition=[i];break;}}
   else for(const j of candidates){if(j<=i||middlePrefix[j]-middlePrefix[i+1]||suffix[j+1]||!usable(rampAt(j,(level+step) as RoadLevel)))continue;transition=[i,j];break;}
   if(transition)break;
  }
  if(transition)cells.push(...make(transition));
  else {valid=false;const fallback=candidates.slice(0,Math.abs(delta));cells.push(...make(fallback));if(cells.every(usable)&&cells.length)cells[cells.length-1].status='occupied';}
 }else cells.push(...path.map(p=>inspect(p,level)));
 // Compare actual edge heights, including existing ramps and public roads.
 const actual=(c:RoadPreviewCell):Lot=>c.status==='existing'?(at(network,c)??{...c,kind,rotation}):{...c,kind,rotation};
 for(let i=1;i<cells.length;i++){const a=cells[i-1],b=cells[i];if(!usable(a)||!usable(b))continue;const d=direction(a,b),h=roadEdgeLevel(actual(a),d);if(h===null||h!==roadEdgeLevel(actual(b),(d+2)%4)){valid=false;if(b.status==='ok')b.status='occupied';else if(a.status==='ok')a.status='occupied';}}
 for(const c of cells){
  if(c.status==='ok'){const price=roadPrice(c,kind);if(w.mode==='career'&&cost+price>w.cash)c.status='funds';else{cost+=price;count++;}}
  if(!usable(c))valid=false;
 }
 return {kind,cells,cost:w.mode==='sandbox'?0:cost,count,valid,level,endLevel};
}
export function planRoad(w:World,start:Cell,end:Cell,kind:RouteBuildKind,alternate=false,rotation=0,options:RoadBuildOptions={level:0}):RoadPlan{
 if(kind==='erase')return planErase(w,start,end,options.level);
 if(isRoad(kind)&&(options.level||options.ramp||options.endLevel!==undefined&&options.endLevel!==options.level))return stackedRoadPlan(w,start,end,kind,alternate,rotation,options);
 if(kind==='airport-runway'||kind==='airport-taxiway'){
  const cells:RoadPreviewCell[]=[],r=kind==='airport-runway'&&(start.x!==end.x||start.z!==end.z)?(Math.abs(end.x-start.x)>=Math.abs(end.z-start.z)?1:0):rotation;
  if(!validCell(start,w.size)||!validCell(end,w.size))return {kind,cells,cost:0,count:0,valid:false,rotation:r};
  const destination=kind==='airport-runway'?(r%2?{x:end.x,z:start.z}:{x:start.x,z:end.z}):end;
  let cost=0,count=0,valid=true;
  for(const c of roadPath(start,destination,alternate)){
   const existing=at(w.city,c);let status:RoadPreviewCell['status']=existing?.kind===kind&&ownsCell(w,c)&&(kind==='airport-taxiway'||existing.rotation%2===r%2)?'existing':placement(w,c,kind,r);
   if(status==='ok'){const price=building(kind).cost;if(w.mode==='career'&&cost+price>w.cash)status='funds';else{cost+=price;count++;}}
   if(status!=='ok'&&status!=='existing')valid=false;cells.push({...c,status});
  }
  return {kind,cells,cost:w.mode==='sandbox'?0:cost,count,valid,rotation:r};
 }
 const cells:RoadPreviewCell[]=[];let count=0,cost=0,valid=true;
 if(!validCell(start,w.size)||!validCell(end,w.size))return {kind,cells,cost,count,valid:false};
 const path=roadPath(start,end,alternate),pathKeys=new Set(path.map(cellKey));
 for(const c of path){
  const existing=at(w.city,c);let status:RoadPreviewCell['status'];
  let crossing:0|1|undefined;
  if(landmarkReserved(w,c))status=existing&&isRoad(existing.kind)&&isRoad(kind)&&ownsCell(w,c)?'existing':'occupied';
   else if(kind==='rail-track'?((!!existing&&hasRail(existing)||!existing&&isPublicRail(c,w.size))&&ownsCell(w,c)):(existing&&isRoad(existing.kind)&&ownsCell(w,c))||!existing&&isGateway(c,w.size)&&(isOriginalGateway(c,w.size)||ownsCell(w,c)))status='existing';
  else if(existing&&ownsCell(w,c)&&(kind==='rail-track'&&isRoad(existing.kind)&&existing.kind!=='highway'&&existing.ramp===undefined||isRail(existing.kind)&&!existing.platform&&kind!=='rail-track'&&kind!=='highway')){
   // A level crossing is only legal where two straight, perpendicular routes intersect.
   const oldMask=NEIGHBORS.reduce((mask,d,i)=>{const other=at(w.city,{x:c.x+d.x,z:c.z+d.z});return mask|((other&&(kind==='rail-track'?isRoad(other.kind)&&roadAllows(other,c):hasRail(other)&&railAllows(other,c)))?1<<i:0);},0);
   const newMask=NEIGHBORS.reduce((mask,d,i)=>{const other={x:c.x+d.x,z:c.z+d.z},lot=at(w.city,other);return mask|((pathKeys.has(cellKey(other))||lot&&(kind==='rail-track'?hasRail(lot)&&railAllows(lot,c):isRoad(lot.kind)&&roadAllows(lot,c)))?1<<i:0);},0);
   if((oldMask===5&&newMask===10||oldMask===10&&newMask===5)&&unlocked(w,kind)&&!cellTerrain(w,c).wet){crossing=(kind==='rail-track'?newMask:oldMask)===5?1:0;status='ok';}else status='occupied';
  }else status=placement(w,c,kind);
  if(status==='ok'){const next=cost+(isRoad(kind)?roadPrice({...c,status,bridge:cellTerrain(w,c).wet},kind):building(kind).cost);if(w.mode==='career'&&next>w.cash)status='funds';else{cost=next;count++;}}
  if(status!=='ok'&&status!=='existing')valid=false;
  cells.push({...c,status,...(isRoad(kind)&&cellTerrain(w,c).wet?{bridge:true}:{}),...(crossing!==undefined?{crossing}:{})});
 }
 // Do not create a turn or spur through an existing level crossing.
 for(const c of cells){const l=at(w.city,c);if(!l||l.rail===undefined&&!l.platform&&l.ramp===undefined)continue;const allowed=kind==='rail-track'?railAllows:roadAllows;if(NEIGHBORS.some(d=>{const other={x:c.x+d.x,z:c.z+d.z};return pathKeys.has(cellKey(other))&&(!allowed(l,other)||isRoad(kind)&&l.ramp!==undefined&&roadEdgeLevel(l,NEIGHBORS.indexOf(d))!==0);})){c.status='occupied';valid=false;}}
 return {kind,cells,cost:w.mode==='sandbox'?0:cost,count,valid};
}
export function buildRoad(w:World,start:Cell,end:Cell,kind:RouteBuildKind,rotation=0,alternate=false,options:RoadBuildOptions={level:0}):World{
 if(kind==='erase')return eraseArea(w,start,end,options.level);
 const plan=planRoad(w,start,end,kind,alternate,rotation,options);if(!plan.valid||!plan.count)return w;
 const lots:Lot[]=plan.cells.filter(c=>c.status==='ok').map(c=>{
  const previous=at(w.city,c),r=((Math.trunc(plan.rotation??rotation)%4)+4)%4;
  return c.crossing===undefined?{x:c.x,z:c.z,kind,rotation:r,...(c.level?{level:c.level}:{}),...(c.ramp!==undefined?{ramp:c.ramp}:{})}:{x:c.x,z:c.z,kind:kind==='rail-track'?previous!.kind:kind,rotation:r,rail:c.crossing};
 });
 const replaced=new Set(lots.map(cellKey));
 const next={...w,city:[...w.city.filter(l=>!replaced.has(cellKey(l))),...lots],cash:w.cash-plan.cost};
 return isRoad(kind)?clearZones(next,new Set(lots.filter(l=>!roadLevel(l)).map(cellKey))):clearZones(next,replaced);
}
// Select a rectangular area, ignoring empty/unowned tiles and the generated public highway.
export function planErase(w:World,start:Cell,end:Cell,level:RoadLevel=0):RoadPlan{
 const cells:RoadPreviewCell[]=[],kind='erase' as const;
 if(!validCell(start,w.size)||!validCell(end,w.size))return {kind,cells,cost:0,count:0,valid:false};
 const minX=Math.min(start.x,end.x),maxX=Math.max(start.x,end.x),minZ=Math.min(start.z,end.z),maxZ=Math.max(start.z,end.z);
 const selected=new Set<string>(),objects=new Set<string>(),occupied=occupiedCity(w);let refund=0;
 for(let z=minZ;z<=maxZ;z++)for(let x=minX;x<=maxX;x++){
  const c:Cell={x,z,...(level?{level}:{})},lot=at(occupied,c);if(!lot||!ownsCell(w,c)||landmarkReserved(w,c))continue;
  if(level){if(!isRoad(lot.kind))continue;objects.add(cellKey(lot));refund+=Math.floor(building(lot.kind).cost*.75);cells.push({...c,status:'ok',...(lot.ramp!==undefined?{ramp:lot.ramp}:{})});continue;}
  const metro=metroAnchor(occupied,c),research=researchAnchor(occupied,c),station=stationAnchor(occupied,c),anchor=metro??research??station??(lot.kind==='farm'||lot.kind==='farm-field'?farmAnchor(occupied,c):undefined);
  const root=anchor??lot,key=cellKey(root);if(objects.has(key))continue;
  objects.add(key);refund+=root.developer?0:metro?Math.floor(building(root.kind).cost*.25):Math.floor(building(root.kind).cost*.75);
  for(const tile of metro?metroCells(metro,metroSpec(metro.kind)!.size):research?researchCells(research):station?[station,...(at(occupied,stationTrackCell(station))?.platform?[stationTrackCell(station)]:[])]:anchor?farmCells(anchor):[c]){
   const k=cellKey(tile);if(selected.has(k)||!at(occupied,tile))continue;
   selected.add(k);cells.push({...tile,status:'ok'});
  }
 }
 return {kind,cells,cost:w.mode==='sandbox'?0:refund,count:objects.size,valid:objects.size>0,...(level?{level}:{})};
}
export function eraseArea(w:World,start:Cell,end:Cell,level:RoadLevel=0):World{
 const plan=planErase(w,start,end,level);if(!plan.valid)return w;
 const keys=new Set(plan.cells.map(cellKey)),city=w.city.filter(l=>!keys.has(cellKey(l)));
 if(level)return {...w,city,cash:w.mode==='sandbox'?w.cash:Math.min(1e9,w.cash+plan.cost)};
 const market=w.market?.nodes?{...w.market,nodes:Object.fromEntries(Object.entries(w.market.nodes).filter(([key])=>!keys.has(key)))}:w.market;
 const next={...w,city,...(w.metro?{metro:Object.fromEntries(Object.entries(w.metro).filter(([key])=>!keys.has(key)))}:{}),...(w.city.some(l=>l.kind==='research-center'&&keys.has(cellKey(l)))?{research:initialResearch(w.research?.unlocked)}:{}),...(w.construction?{construction:w.construction.filter(o=>!orderLots(o).some(l=>keys.has(cellKey(l))))}:{}),...(market?{market}:{}),cash:w.mode==='sandbox'?w.cash:Math.min(1e9,w.cash+plan.cost)};
 return clearZones({...next,population:Math.min(w.population,metrics(next).capacity)},keys);
}
export function changeTax(w:World,key:keyof Taxes,value:number):World{
 if(!Number.isFinite(value))return w;
 const market=w.market??initialMarket();return {...w,market:{...market,taxes:{...market.taxes,[key]:Math.max(5,Math.min(15,Math.round(value)))}}};
}
type Store=Pick<Storage,'getItem'|'setItem'>;
const key=(mode:Mode)=>'midnight-district.world.v1.'+mode;
const finite=(n:unknown):n is number=>typeof n==='number'&&Number.isFinite(n)&&n>=0;
export function decodeWorld(raw:string,mode:Mode):World|null{
 try{
  if(raw.length>5000000)return null;
  const w=JSON.parse(raw);
  if(!w||![1,2].includes(w.version)||w.mode!==mode||!finite(w.cash)||w.cash>1e9||!finite(w.population)||!finite(w.seconds)||!Number.isInteger(w.rank)||w.rank<0||w.rank>=RANKS.length||!Array.isArray(w.city))return null;
  let next:World;
  if(w.version===1){
   if(![12,18,24].includes(w.size)||w.city.length>w.size*w.size)return null;
   // Old coordinates, treasury, ranks and all purchased land survive. The old 18x18
   // area is rounded up to four full parcels, without charging the player.
   next={...initialWorld(mode,41721,w.size),cash:w.cash,population:w.population,rank:w.rank,seconds:w.seconds};
  }else{
   if(![WORLD_SIZE,DENSE_WORLD_SIZE,OPEN_WORLD_SIZE].includes(w.size)||w.size!==WORLD_SIZE&&w.legacySize!==0||!Number.isInteger(w.seed)||w.seed<0||w.seed>2147483647||![0,12,18,24].includes(w.legacySize)||!Array.isArray(w.parcels)||!w.parcels.length||w.parcels.length>25||!w.parcels.every(validParcel)||new Set(w.parcels).size!==w.parcels.length||w.city.length>w.size**2*3)return null;
   const required=w.legacySize?legacyParcels(w.legacySize):[START_PARCEL];
   if(!required.every(p=>w.parcels.includes(p)))return null;
   const connected=new Set<number>([required[0]]);
   for(let i=0;i<25;i++)for(const p of w.parcels)if([...connected].some(q=>adjacentParcel(p,q)))connected.add(p);
   if(connected.size!==w.parcels.length)return null;
   next={version:2,mode,city:[],size:w.size,cash:w.cash,population:w.population,rank:w.rank,seconds:w.seconds,seed:w.seed,legacySize:w.legacySize,parcels:[...w.parcels]};
  }
  if(w.mastery!==undefined){const mastery=decodeDistrictCityMastery(w.mastery,w.seconds);if(mastery&&mode==='career')next.mastery=mastery;}
  const seen=new Set<string>(),city:Lot[]=[];
  for(const l of w.city){
   if(!l||!validCell(l,w.version===1?w.size:next.size)||!ownsCell(next,l)||!BUILDINGS.some(b=>b.id===l.kind)||!Number.isInteger(l.rotation)||l.rotation<0||l.rotation>3||seen.has(cellKey(l)))return null;
   if(l.level!==undefined&&(![0,1,2].includes(l.level)||!isRoad(l.kind)||l.level!==0&&(l.rail!==undefined||l.developer!==undefined||l.platform!==undefined)))return null;
   if(l.ramp!==undefined&&(![0,1,2,3].includes(l.ramp)||!isRoad(l.kind)||(l.level??0)>=2||l.rail!==undefined||l.platform!==undefined||l.developer!==undefined))return null;
   const terrain=cellTerrain(next,l);
   if(isWaterBuilding(l.kind)?!waterSite(next,l):isRoad(l.kind)?!terrain.roadable:!terrain.buildable)return null;
   if(l.serviceTier!==undefined&&(!isService(l.kind)||![1,2,3].includes(l.serviceTier)))return null;if(l.developer!==undefined&&(l.developer!==true||!privateKind(l.kind)))return null;if(l.platform!==undefined&&(l.platform!==true||l.kind!=='rail-track'||l.rail!==undefined))return null;if(l.rail!==undefined&&((l.rail!==0&&l.rail!==1)||!isRoad(l.kind)||l.kind==='highway'))return null;seen.add(cellKey(l));city.push({x:l.x,z:l.z,kind:l.kind,rotation:l.rotation,...(l.level?{level:l.level as RoadLevel}:{}),...(l.ramp!==undefined?{ramp:l.ramp as RoadDirection}:{}),...(l.developer?{developer:true as const}:{}),...(l.rail!==undefined?{rail:l.rail as 0|1}:{}),...(l.platform===true?{platform:true as const}:{}),...(l.serviceTier===2||l.serviceTier===3?{serviceTier:l.serviceTier as ServiceTier}:{})});
  }
  if(w.chapter!==undefined){if(mode!=='career'||!Number.isInteger(w.chapter)||w.chapter<0||w.chapter>FINAL_CHAPTER||!finite(w.chapterStarted)||w.chapterStarted>w.seconds)return null;if(w.chapterSchema===undefined){const migration=migrateChapterProgress(w.chapterGoals,w.chapter);if(!migration)return null;Object.assign(next,migration);}else{if(w.chapterSchema!==2||w.legacyChapter!==undefined&&(!Number.isInteger(w.legacyChapter)||w.legacyChapter<0||w.legacyChapter>4))return null;const goals=decodeChapterGoals(w.chapterGoals,w.chapter);if(!goals)return null;next.chapter=w.chapter;next.chapterSchema=2;next.chapterGoals=goals;if(w.legacyChapter!==undefined)next.legacyChapter=w.legacyChapter;}next.chapterStarted=w.chapterStarted;if(w.chapterBalance!==undefined){if(w.chapterBalance!==1)return null;next.chapterBalance=1;}if(w.chapterBaseline!==undefined){if(!finite(w.chapterBaseline)||w.chapterBaseline>1e9)return null;next.chapterBaseline=w.chapterBaseline;}}
  if(w.chapterProgram!==undefined){if(mode!=='career'||w.chapterSchema!==2||next.chapter===undefined)return null;const program=decodeChapterProgram(w.chapterProgram,next.chapter);if(!program)return null;next.chapterProgram=program;}
  if(w.guided!==undefined){if(typeof w.guided!=='boolean')return null;next.guided=w.guided;}
  if(w.guideSeen!==undefined){if(!Number.isInteger(w.guideSeen)||w.guideSeen< -1||w.guideSeen>5)return null;next.guideSeen=w.guideSeen;}
  if(w.autoDevelopment!==undefined){if(typeof w.autoDevelopment!=='boolean')return null;next.autoDevelopment=w.autoDevelopment;}
  if(w.milestones!==undefined){const milestones=decodeMilestones(w.milestones);if(!milestones)return null;next.milestones=milestones;}
  if(w.projects!==undefined){const projects=decodeProjects(w.projects);if(!projects)return null;next.projects=projects;}
  if(w.market!==undefined){const market=decodeMarket(w.market);if(!market)return null;next={...next,market};}
  if(w.aviation!==undefined){const a=w.aviation;if(!a||![a.flights,a.passengers,a.revenue].every(v=>Number.isSafeInteger(v)&&v>=0&&v<=1e9))return null;next.aviation={flights:a.flights,passengers:a.passengers,revenue:a.revenue};}
  next={...next,city};
  for(const l of city){if(l.level){const ground=at(city,{x:l.x,z:l.z});if(ground&&!isRoad(ground.kind)&&!isRail(ground.kind))return null;}if(l.ramp!==undefined&&at(city,{x:l.x,z:l.z,level:(roadLevel(l)+1) as RoadLevel}))return null;}
  const centers=city.filter(l=>l.kind==='research-center'),pads=city.filter(l=>l.kind==='research-pad');
  if(centers.length>1||pads.length!==(centers.length?35:0)||centers.some(l=>!researchCells(l).every(c=>at(city,c)?.kind===(cellKey(c)===cellKey(l)?'research-center':'research-pad'))))return null;
  if(w.research!==undefined){const research=decodeResearch(w.research);if(!research||!centers.length&&Object.values(research.delivered).some(v=>v>0))return null;next.research=research;}
  if(centers.length&&!next.research)return null;
  if(w.metro!==undefined||city.some(l=>isMetro(l.kind))){const metro=decodeMetro(next,w.metro);if(!metro)return null;next.metro=metro;}
  if(w.zones!==undefined){const zones=decodeZones(w.zones,next);if(!zones)return null;next.zones=zones;}
  const plannedIndustry=new Map((next.zones??[]).filter(z=>z.specialization).map(z=>[cellKey(z),z.specialization!]));
  if(city.some(l=>isDistrictIndustry(l.kind)&&(!l.developer||plannedIndustry.get(cellKey(l))?.kind!==l.kind)))return null;
  if(w.retool!==undefined){
   const r=w.retool;if(!r)return null;
   const kind=r.kind===null?null:BUILDINGS.find(b=>b.id===r.kind)?.id;
   if(typeof r.key!=='string'||(r.key!==''&&!/^\d{1,3}:\d{1,3}$/.test(r.key))||kind===undefined||(kind!==null&&(!privateKind(kind)||!recipes[kind]))||!finite(r.since)||r.since>next.seconds||!finite(r.last)||r.last>next.seconds)return null;
   next.retool={key:r.key,kind,since:r.since,last:r.last};
  }
  if(w.commissioning!==undefined){if((!chapterCareer(next)&&!next.zones)||!w.commissioning||typeof w.commissioning!=='object'||Array.isArray(w.commissioning)||Object.keys(w.commissioning).length>next.size**2)return null;const commissioning:Record<string,number>={};for(const [key,started] of Object.entries(w.commissioning)){if(!/^\d{1,3}:\d{1,3}$/.test(key)||!finite(started)||started>next.seconds||next.seconds-started>20)return null;commissioning[key]=started;}next.commissioning=commissioning;}
  if(w.construction!==undefined){if((!chapterCareer(next)&&!next.zones)||!Array.isArray(w.construction)||w.construction.length>next.size**2)return null;const orders:ConstructionOrder[]=[];let check:World={...next,mode:'sandbox'};for(const o of w.construction){const l=o?.lot;if(!l||!BUILDINGS.some(b=>b.id===l.kind)||!Number.isInteger(l.rotation)||l.rotation<0||l.rotation>3||!finite(o.readyAt)||o.readyAt<next.seconds||o.readyAt>next.seconds+8||buildDuration(l.kind)<=0||placement(check,l,l.kind,l.rotation,true)!=='ok')return null;if(l.developer!==undefined&&(l.developer!==true||!privateKind(l.kind)||!next.zones?.some(z=>cellKey(z)===cellKey(l)&&z.type===zoneTypeFor(l.kind)&&(!z.specialization||z.specialization.kind===l.kind))))return null;const order:ConstructionOrder={lot:{x:l.x,z:l.z,kind:l.kind,rotation:l.rotation,...(l.developer?{developer:true as const}:{})},readyAt:o.readyAt};orders.push(order);check={...check,city:[...check.city,...orderLots(order)]};}next.construction=orders;}
  for(const l of city){if(l.platform){const owner=stationAnchor(city,l);if(!owner||l.rotation%2!==(owner.rotation+1)%2)return null;}if(l.kind==='farm'&&!farmCells(l).every(c=>{const x=at(city,c);return x?.kind===(c.x===l.x&&c.z===l.z?'farm':'farm-field');}))return null;if(l.kind==='farm-field'&&!farmAnchor(city,l))return null;}
  if(next.population>metrics(next).capacity)return null;
  if(w.regionalTrade!==undefined){if(!finite(w.regionalTrade)||w.regionalTrade>1e9)return null;next.regionalTrade=w.regionalTrade;}
  if(w.landmarkBridge!==undefined){const bridge=decodeBridge(next,w.landmarkBridge);if(bridge===undefined)return null;next.landmarkBridge=bridge;}else if(next.size===OPEN_WORLD_SIZE){next.landmarkBridge=chooseBridgeSite(next);}
  if(w.landmarkDam!==undefined){const dam=decodeDam(next,w.landmarkDam);if(dam===undefined)return null;next.landmarkDam=dam;}else if(next.size===OPEN_WORLD_SIZE){next=ensureDamSite(next);}
  const hydro=next.city.filter(l=>l.kind==='landmark-hydro-plant');if(damComplete(next.landmarkDam)?hydro.length!==1||cellKey(hydro[0])!==cellKey(damPowerCell(next.landmarkDam!)):hydro.length!==0)return null;
  if(w.landmarkHub!==undefined){const hub=decodeHub(next,w.landmarkHub);if(hub===undefined)return null;next.landmarkHub=hub;}
  if(next.size>WORLD_SIZE&&!next.landmarkHub)next=ensureHubSite(next);
  const hubs=next.city.filter(l=>l.kind==='landmark-freight-hub');if(hubComplete(next.landmarkHub)?hubs.length!==1||cellKey(hubs[0])!==cellKey(next.landmarkHub!):hubs.length!==0)return null;
  if(w.landmarkEarly!==undefined){const early=decodeEarly(next,w.landmarkEarly);if(!early)return null;next.landmarkEarly=early;}else if(city.some(l=>earlySpec(l.kind)))return null;
  if(next.size===OPEN_WORLD_SIZE||next.landmarkEarly)next=ensureEarlySites(next);
  if(w.busNetwork!==undefined){const bus=decodeBusNetwork(w.busNetwork,next.size);if(!bus)return null;next.busNetwork=bus;}
  return restoreIndustryFrontage(next);
 }catch{return null;}
}
export function loadWorld(mode:Mode,store?:Store):World|null{try{const raw=(store??window.localStorage).getItem(key(mode));const world=raw?decodeWorld(raw,mode):null;return world?migrateChapterBalance(world):null;}catch{return null;}}
export function saveWorld(w:World,store?:Store):boolean{try{(store??window.localStorage).setItem(key(w.mode),JSON.stringify(w));return true;}catch{return false;}}
