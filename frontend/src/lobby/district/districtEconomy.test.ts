import {advanceDistrictMastery,bindDistrictCity,decodeDistrictCityMastery} from './districtMasteryProgress';
import {METRO_SPECS,metroCells,cellKey as metroKey,at as metroAt,facilityRules} from './districtModel';
import {metroTargets,metroStage} from './districtMetro';
import {jobsFor} from './districtNeighborhood';
import {utilityReport} from './districtUtilities';
import {AIRPORT_BLUEPRINTS,planAirportBlueprint,buildAirportBlueprint,airportGuide} from './districtAirportBuilder';
import {airportPlan} from './districtAirport';
import {describe,it,expect} from 'vitest';
import {readSlots,writeSlot} from './districtSession';
import {build,buildRoad,planRoad,planErase,eraseArea,changeTax,canExpand,decodeWorld,expand,initialWorld,loadWorld,metrics,saveWorld,tick,unlocked,placement} from './districtEconomy';
import {FreightDispatcher,receiveFreight,projectSupplyStatus} from './districtFreight';
import {DistrictTraffic,trafficGraph,trafficLimit} from './districtTraffic';
import {networkCity,accessCity,accessRoadKeys,highwayGateways,externalRailEntry,externalRailExit,externalRailLots} from './districtModel';
import {railNetwork} from './districtRail';
import {populationReport} from './districtPopulation';
import {autoDevelopment,eligibleDevelopment} from './districtUrban';
import {guidedCareer,requiredRank,systemAvailable,growthPace,utilityTransition,starterRetailSupport,buildingFacts} from './districtFlow';
import {CHAPTERS,advanceChapter,adoptChapters,chapterProgress,migrateChapterBalance} from './districtChapters';
import type {ChapterGoalId} from './districtChapters';
import {chapterProgramProgress,fundChapterProgram,noteProgramDelivery,noteProgramRiders,PROGRAMS} from './districtPrograms';
import type {World} from './districtEconomy';
import {planGrowth,assessGrowth,industryFit} from './districtGrowth';
import {paintZone,planZone,growZones,zoneUnlocked,zoneDepth} from './districtZones';
import {stock,initialMarket,decodeMarket,marketReport,settleShipment,inputTarget,stepMarket} from './districtMarket';
import {householdRetailDemand,retailCapacityPerShop,roadCargoCapacity,railCargoCapacity,waterCargoCapacity,housingEmploymentFactor,commercialInvestmentDemand} from './districtScaling';
import {acceptProject,projectComplete,projectProgress,toggleProjectPause,neighborRequirements} from './districtProjects';
import {industryBlueprint} from './districtIndustry';
import type {DistrictIndustryKind} from './districtModel';
import {roadShape,roadMask,cellKey,groundCell,cameraBasis} from './districtModel';
describe('District foundations',()=>{
 it('charges only successful construction and refunds less than cost',()=>{
  const w=initialWorld('career',41721,12),a=build(w,{x:2,z:2},'house-a');
  expect(a.cash).toBe(4750);expect(build(a,{x:2,z:2},'tree')).toBe(a);
  expect(build(w,{x:2,z:2},'shop')).toBe(w);
  expect(build({...w,cash:0},{x:2,z:2},'house-a').city).toHaveLength(0);
  expect(build(a,{x:2,z:2},'erase').cash).toBe(4937);
 });
 it('roads and greenery improve growth; residents generate income and ranks persist',()=>{
  const a=build(initialWorld('career',41721,12),{x:2,z:2},'house-a');
  const b=build(build(a,{x:2,z:3},'road'),{x:3,z:2},'tree');
  expect(metrics(b).growth).toBeGreaterThan(metrics(a).growth);
  expect(metrics(b).capacity).toBeGreaterThan(metrics(a).capacity);
  expect(tick(b,5).population).toBeGreaterThan(0);
  expect(tick(b,5).cash).toBeGreaterThan(b.cash);
  let w=initialWorld('career',41721,12);
  for(let i=0;i<4;i++){w=build(w,{x:i,z:1},'house-b');w=build(w,{x:i,z:0},'road');}
  for(let i=0;i<100;i++)w=tick(w,5);
  expect(w.population).toBeGreaterThanOrEqual(24);expect(w.rank).toBeGreaterThanOrEqual(1);
  for(let i=0;i<4;i++)w=build(w,{x:i,z:1},'erase');
  expect(w.population).toBe(0);expect(w.rank).toBeGreaterThanOrEqual(1);
 });
 it('supports independent sandbox and career saves and validates untrusted save data',()=>{
  const records=new Map<string,string>(),store={getItem:(k:string)=>records.get(k)??null,setItem:(k:string,v:string)=>{records.set(k,v);}};
  const w=build(initialWorld('sandbox',41721,12),{x:0,z:0},'office');
  expect(w.cash).toBe(5000);expect(w.city).toHaveLength(1);
  expect(saveWorld(w,store)).toBe(true);expect(loadWorld('sandbox',store)).toEqual(w);expect(loadWorld('career',store)).toBeNull();
  expect(decodeWorld(JSON.stringify({...w,city:[w.city[0],w.city[0]]}),'sandbox')).toBeNull();
  expect(decodeWorld(JSON.stringify({...w,cash:-1}),'sandbox')).toBeNull();
  expect(decodeWorld(JSON.stringify(w),'career')).toBeNull();
 });
 it('opens legacy slots without allocating a second copy, preserving scoped saves and deletion markers',()=>{
  const legacy='midnight-district.slot.v1.0',scoped='midnight-district.slot.v1.123.0',prior='midnight-district.slot.v1.456.1';
  const world=build(initialWorld('sandbox',41721,12),{x:0,z:0},'office');
  const save={name:'Existing city',savedAt:123,world},raw=JSON.stringify(save);
  const records=new Map<string,string>([[legacy,raw]]);let allowWrites=false,writes=0;
  const store={getItem:(k:string)=>records.get(k)??null,setItem:(k:string,v:string)=>{writes++;if(!allowWrites||(!records.has(k)&&v.length>=raw.length))throw Error('Storage quota');records.set(k,v);}};
  expect(readSlots('123',store)[0].save?.world.city).toEqual(world.city);
  expect(readSlots('123',store)[0].save?.name).toBe('Existing city');
  expect(writes).toBe(0);expect(records.get(legacy)).toBe(raw);expect(records.has(scoped)).toBe(false);
  allowWrites=true;
  expect(writeSlot(0,{...save,name:'Continued city'},'123',store)).toBe(true);
  expect(readSlots('123',store)[0].save?.name).toBe('Continued city');expect(records.has(scoped)).toBe(false);
  records.set(scoped,'null');expect(readSlots('123',store)[0].save).toBeNull();
  expect(writeSlot(0,save,'123',store)).toBe(true);expect(JSON.parse(records.get(legacy)!).name).toBe('Continued city');
  records.set('midnight-district.legacy-slot-owner.v1','456');records.set(prior,raw);
  expect(readSlots('123',store)[1].save?.name).toBe('Existing city');
  records.set(prior,'null');expect(readSlots('123',store)[1].save).toBeNull();
 });
 it('expands without moving existing lots or charging sandbox funds',()=>{
  const w=build(initialWorld('sandbox',41721,12),{x:11,z:11},'house-a');
  expect(canExpand(initialWorld('career',41721,12))).toBe(false);
  const a=expand(w),b=expand(a);expect(a.parcels).toHaveLength(2);expect(b.parcels).toHaveLength(3);expect(b.size).toBe(60);expect(b.city).toEqual(w.city);expect(b.cash).toBe(w.cash);let full=b;for(let i=0;i<25;i++)full=expand(full);expect(full.parcels).toHaveLength(25);expect(expand(full)).toBe(full);
 });
 it('selects all road junction shapes by adjacency and rotates masks correctly',()=>{
  expect(roadShape(1)).toEqual({id:'road-end',rotation:0});
  expect(roadShape(2)).toEqual({id:'road-end',rotation:1});
  expect(roadShape(5).id).toBe('road');expect(roadShape(6)).toEqual({id:'road-bend',rotation:0});
  expect(roadShape(7)).toEqual({id:'road-intersection',rotation:0});expect(roadShape(15).id).toBe('road-crossroad');
  const roads=new Set([{x:1,z:0},{x:0,z:1}].map(cellKey));expect(roadMask({x:0,z:0},roads)).toBe(3);
  for(let mask=1;mask<16;mask++)expect(roadShape(mask).rotation).toBeLessThan(4);
 });
 it('picks the same cell after pan and expansion',()=>{
  const [c,s]=cameraBasis(1),x=15.5-9,z=6.5-9;
  expect(groundCell(500+83+(x*c-z*s)*40,350-21+(x*s+z*c)*20,1000,700,1,40,18,83,-21)).toEqual({x:15,z:6});
 });
});

describe('Living Economy and road planning',()=>{
 it('plans contiguous L-shaped roads and builds atomically without charging existing roads',()=>{
  let w=initialWorld('career',41721,12);w=build(w,{x:2,z:2},'road');
  const start={x:2,z:2},end={x:5,z:4},plan=planRoad(w,start,end,'road');
  expect(plan.valid).toBe(true);expect(plan.count).toBe(5);expect(plan.cost).toBe(125);
  expect(buildRoad(w,start,end,'road').city).toHaveLength(6);
  expect(buildRoad(w,start,end,'road').cash).toBe(w.cash-125);
  const poor={...w,cash:50};expect(buildRoad(poor,start,end,'road')).toBe(poor);
  const blocked=build(w,{x:3,z:2},'house-a');expect(buildRoad(blocked,start,end,'road')).toBe(blocked);
  expect(planRoad(blocked,start,end,'road',true).valid).toBe(true);
 });
 it('requires actual deliveries before retail or industrial revenues and persists farm stocks',()=>{
  let w=initialWorld('sandbox',41721,12);
  for(const [x,z,k] of [[1,1,'house-g'],[4,4,'farm'],[8,4,'shop'],[8,6,'warehouse']] as const)w=build(w,{x,z},k);
  w=buildRoad(w,{x:1,z:2},{x:8,z:2},'road');w=build(w,{x:8,z:3},'road');w=build(w,{x:8,z:5},'road');
  w={...w,population:60};expect(w.city.filter(l=>l.kind==='farm'||l.kind==='farm-field')).toHaveLength(9);
  for(let i=0;i<10;i++)w=tick(w,5);
  expect(metrics(w).market.goods.food.production).toBeGreaterThan(0);
  expect(metrics(w).market.goods.food.sold).toBe(0);
  expect(metrics(w).industryIncome).toBe(0);
  const cargo={from:'4:4',to:'8:4',fromKind:'farm',toKind:'shop',good:'food',amount:3} as const;
  const campaign:World={...w,mode:'career',chapter:4,chapterSchema:2,chapterStarted:0,chapterGoals:[],cash:100000};
  const funded=fundChapterProgram(campaign),actual=receiveFreight(funded,cargo);expect(actual.chapterProgram?.goods).toBe(3);
  expect(receiveFreight(funded,{...cargo,amount:1e9})).toBe(funded);
  const delivered=receiveFreight(w,cargo);expect(delivered).not.toBe(w);
  const next=tick(delivered,5);expect(metrics(next).market.goods.food.sold).toBeGreaterThan(0);
  expect(metrics(next).industryIncome).toBeGreaterThan(0);
  expect(decodeWorld(JSON.stringify(next),'sandbox')).toEqual(next);
  expect(build(w,{x:3,z:3},'erase').city.some(l=>l.kind==='farm'||l.kind==='farm-field')).toBe(false);
  expect(metrics(changeTax(w,'residential',15)).market.finance.residential).toBeGreaterThan(metrics(w).market.finance.residential);
 });
});

it('moves farm output on real shared-lane truck routes and blocks outside trade without a gateway route',()=>{
 let w=initialWorld('sandbox',41721,12);
 for(const [x,z,k] of [[0,0,'house-g'],[3,3,'farm'],[8,3,'shop']] as const)w=build(w,{x,z},k);
 w=buildRoad(w,{x:0,z:1},{x:3,z:1},'road');w=buildRoad(w,{x:1,z:1},{x:1,z:4},'road');
 w={...w,population:60};
 for(let i=0;i<20;i++)w=tick(w,5);
 const dispatcher=new FreightDispatcher();
 expect(dispatcher.next(w,trafficGraph(networkCity(w.city,w.size)),[])).toBeNull();
 for(let x=1;x<=9;x++)w=build(w,{x,z:5},'road');
 w=build(w,{x:8,z:4},'road');
 const network=networkCity(w.city,w.size),graph=trafficGraph(network);
 const trip=dispatcher.next(w,graph,[]);expect(trip?.cargo.from).toBe('3:3');expect(trip?.cargo.to).toBe('8:3');expect(trip?.route.length).toBeGreaterThan(1);
 const sim=new DistrictTraffic();let completed=0;
 for(let i=0;i<1200&&!completed;i++)sim.advance(i*100,network,60,true,false,{next:(g,active)=>dispatcher.next(w,g,active),arrived:cargo=>{w=receiveFreight(w,cargo);completed++;}},false);
 expect(completed).toBeGreaterThan(0);expect(w.market?.nodes?.['8:3']?.input.food).toBeGreaterThan(0);
});

it('previews and demolishes an area atomically, expands farms once and keeps the public highway',()=>{
 let w=initialWorld('career',41721,12);
 w=build(w,{x:4,z:4},'farm');w=build(w,{x:2,z:3},'road');w=build(w,{x:2,z:4},'house-a');w=build(w,{x:9,z:9},'house-a');
 const before=w.cash,plan=planErase(w,{x:3,z:4},{x:2,z:3});
 expect(plan.count).toBe(3);expect(plan.cells).toHaveLength(11);expect(plan.cost).toBe(675+18+187);
 const after=eraseArea(w,{x:3,z:4},{x:2,z:3});expect(after.cash).toBe(before+plan.cost);
 expect(after.city).toHaveLength(1);expect(after.city[0]).toMatchObject({x:9,z:9});
 expect(eraseArea(after,{x:2,z:0},{x:4,z:0})).toBe(after);
 expect(decodeWorld(JSON.stringify(after),'career')).toEqual(after);
 // Expanded worlds have two actual freight approaches and a continuous
 // external railway, without inserting any public lots into saved cities.
 const size=180,south=highwayGateways(size)[1],entry=externalRailEntry(size),exit=externalRailExit(size);
 const publicLine=externalRailLots(size),middle=publicLine[Math.floor(publicLine.length/2)],adjacent={x:middle.x,z:middle.z+1};
 const city=[{x:south.cell.x,z:south.cell.z-1,kind:'road' as const,rotation:0},{...adjacent,kind:'rail-track' as const,rotation:0}];
 const graph=trafficGraph(networkCity(city,size)),roads=south.cells.map(cellKey);
 expect(highwayGateways(size)).toHaveLength(2);
 expect(south.cells).toEqual([{x:45,z:179}]);
 expect(roads.every(k=>graph.roads.get(k)?.component===graph.roads.get(cellKey(city[0]))?.component&&graph.roads.has(k))).toBe(true);
 const tracks=railNetwork(city,size);
 expect(tracks.gateways.some(g=>g.key===cellKey(exit))).toBe(true);
 expect(tracks.tracks.get(cellKey(entry))?.component).toBe(tracks.tracks.get(cellKey(exit))?.component);
 expect(publicLine.every(l=>l.x>=0&&l.z>=0&&l.x<size&&l.z<size)).toBe(true);
 expect(externalRailLots(60)).toHaveLength(0);
 expect(tracks.tracks.get(cellKey(adjacent))?.component).toBe(tracks.tracks.get(cellKey(exit))?.component);
 expect(city).toHaveLength(2);
});

it('matches resident cohorts to walking or road-accessible jobs and refreshes after road removal',()=>{
 let w=initialWorld('sandbox',41721,12);
 w=build(w,{x:1,z:1},'house-g');w=build(w,{x:7,z:1},'office');w=build(w,{x:2,z:1},'shop');w={...w,population:60};
 const a=populationReport(w.city,w.size,w.population);
 expect(a.workers).toBe(39);expect(a.employed).toBe(6);expect(a.walkingWorkers).toBe(6);expect(a.commutingWorkers).toBe(0);
 w=buildRoad(w,{x:1,z:2},{x:7,z:2},'road');const b=metrics(w).population;
 expect(b.employed).toBe(26);expect(b.commutingWorkers).toBe(20);expect(b.homes.get('1:1')?.residents).toBe(60);expect(b.workplaces.get('7:1')?.filled).toBe(20);
 expect(b.commuteWeight).toBe(20);expect(b.employed+b.unemployed).toBe(b.workers);
 expect(populationReport(w.city,w.size,w.population)).toBe(b);
 w=build(w,{x:4,z:2},'erase');expect(metrics(w).employed).toBe(6);
 expect(decodeWorld(JSON.stringify(w),'sandbox')).toEqual(w);
});

it('provides local service coverage only through accessible streets and dispatches actual response vehicles',()=>{
 let w=initialWorld('sandbox',41721,12);
 w=build(w,{x:1,z:1},'house-g');w=build(w,{x:6,z:1},'police-station');w={...w,population:60};
 expect(metrics(w).services.summary['police-station'].coverage).toBe(0);
 w=buildRoad(w,{x:1,z:2},{x:6,z:2},'road');
 const m=metrics(w),s=m.services;
 expect(s.summary['police-station'].coverage).toBe(1);expect(s.facilities.get('6:1')?.served).toBe(60);
 expect(s.dispatch.length).toBe(1);
 const sim=new DistrictTraffic(),network=networkCity(w.city,w.size);
 for(let i=0;i<800&&!sim.serviceStats.completed;i++)sim.advance(i*100,network,60,true,false,undefined,false,m.population,s);
 expect(sim.serviceStats.completed).toBeGreaterThan(0);expect(sim.serviceStats.averageSeconds).toBeGreaterThan(0);
 expect(metrics(w).market.finance.maintenance).toBeGreaterThan(8);
 w=build(w,{x:3,z:2},'erase');expect(metrics(w).services.summary['police-station'].coverage).toBe(0);
 expect(decodeWorld(JSON.stringify(w),'sandbox')).toEqual(w);
});

it('adds high-density capacity and permanent milestones without changing low-density houses or old saves',()=>{
 let w={...initialWorld('sandbox',41721,12),rank:7};
 w=build(w,{x:1,z:1},'house-f');w=build(w,{x:2,z:1},'botanical-garden');
 w=build(w,{x:1,z:2},'road');w=build(w,{x:3,z:2},'road');
 w=build(w,{x:3,z:1},'office-tower');w=build(w,{x:0,z:1},'house-a');
 w={...w,population:metrics(w).capacity,seconds:44,autoDevelopment:true};
 const m=metrics(w);expect(m.jobs).toBe(64);expect(m.urban.recreation).toBe(1);expect(m.urban.values.get('1:1')).toBeGreaterThanOrEqual(72);
 expect(eligibleDevelopment(w,m).some(l=>l.kind==='house-f')).toBe(true);
 const next=tick(w,2);expect(next.city.find(l=>l.x===1&&l.z===1)?.kind).toBe('apartment-tower');
 expect(next.city.find(l=>l.x===0&&l.z===1)?.kind).toBe('house-a');expect(metrics(next).capacity).toBeGreaterThan(m.capacity);
 expect(tick({...w,autoDevelopment:false},2).city).toBe(w.city);
 expect(autoDevelopment(initialWorld('sandbox',41721,12))).toBe(false);
 expect(decodeWorld(JSON.stringify(next),'sandbox')).toEqual(next);
 const populated={...next,population:100};const achieved=tick(populated,1);expect(achieved.milestones).toContain('population-100');
 expect(tick(achieved,1).milestones).toEqual(achieved.milestones);
 expect(decodeWorld(JSON.stringify(achieved),'sandbox')).toEqual(achieved);
});

it('migrates old goods, supplies road-connected utilities and credits regional freight only on settlement',()=>{
 const old={food:5,consumer:3,materials:7,industrial:2};
 expect(decodeMarket({stock:old,taxes:{residential:10,commercial:10,industrial:10}})?.stock).toEqual(stock(5,3,7,2));
 let w={...initialWorld('career',41721,12),rank:3,cash:50000};
 w=build(w,{x:1,z:1},'house-g');w=build(w,{x:2,z:1},'house-g');
 w=build(w,{x:4,z:3},'materials-plant');w=build(w,{x:4,z:4},'road');
 w=build(w,{x:5,z:4},'wind-turbine');w=build(w,{x:3,z:4},'water-tower');
 expect(metrics(w).utilities.facilities.get('5:4')?.connected).toBe(true);
 expect(metrics(w).utilities.capacity.power).toBeGreaterThan(100);
 expect(metrics(w).utilities.capacity.water).toBeGreaterThan(100);
 expect(acceptProject({...w,rank:0},'regional-depot').projects).toBeUndefined();
 w=acceptProject(w,'regional-depot');
 const state=initialMarket();
 w={...w,market:{...state,nodes:{'4:3':{kind:'materials-plant',input:stock(),output:stock(0,0,120)}}}};
 const cargo={from:'4:3',to:null,fromKind:'materials-plant',toKind:null,good:'materials',amount:12,projectId:'regional-depot'} as const;
 expect(projectProgress('regional-depot',w.projects!)).toBe(0);
 expect(receiveFreight(w,{...cargo,from:'99:99'})).toBe(w);
 w=receiveFreight(toggleProjectPause(w),cargo);
 expect(w.projects?.delivered['regional-depot']?.materials).toBe(12);
 expect(w.market?.nodes?.['4:3']?.output.materials).toBe(108);
 expect(w.market?.pending?.exports.materials).toBe(0);
 expect(decodeWorld(JSON.stringify(w),'career')).toEqual(w);
 const ready={...w,projects:{active:'regional-depot' as const,paused:false,delivered:{'regional-depot':stock(0,0,228,120)}}};
 const complete=receiveFreight(ready,cargo);
 expect(projectComplete('regional-depot',complete.projects!)).toBe(true);
 expect(complete.cash).toBe(w.cash+3600);
 expect(receiveFreight(complete,cargo)).toBe(complete);
 expect(acceptProject(complete,'regional-depot')).toBe(complete);
});

it('stages new careers without changing old unlocks or sandbox and explains real building functions',()=>{
 const old=initialWorld('career',41721,12),guided={...old,guided:true,guideSeen:-1};
 expect(guidedCareer(guided)).toBe(true);
 expect(requiredRank(guided,'shop')).toBe(0);
 expect(requiredRank(guided,'farm')).toBe(2);
 expect(requiredRank(old,'farm')).toBe(0);
 expect(requiredRank(guided,'wind-turbine')).toBe(3);
 expect(requiredRank(guided,'water-tower')).toBe(4);
 expect(systemAvailable(guided,'projects')).toBe(false);
 expect(systemAvailable({...guided,rank:1},'projects')).toBe(true);
 expect(growthPace(guided)).toBe(.65);
 expect(growthPace(old)).toBe(1);
 expect(utilityTransition({...guided,rank:3,population:290}).power).toBeCloseTo(.5);
 expect(starterRetailSupport({...guided,rank:2,population:130})).toBe(.5);
 expect(starterRetailSupport({...guided,rank:3})).toBe(0);
 expect(buildingFacts('metalworks','de',true).some(f=>f.label==='Produziert Metalle'&&f.value==='+48/min')).toBe(true);
 expect(buildingFacts('water-tower','de',true).some(f=>f.label==='Nennkapazität Wasser'&&f.value==='+150')).toBe(true);
 expect(decodeWorld(JSON.stringify(guided),'career')).toEqual(guided);
});

it('requires manual chapter advancement, preserves earned goals and completes reserved construction without double charging',()=>{
 const w:World={...initialWorld('career',41721,12),guided:true,chapter:0,chapterSchema:2,chapterStarted:0,chapterGoals:[]};
 expect(unlocked({...w,rank:8},'farm')).toBe(false);
 expect(advanceChapter(w,metrics(w)).chapter).toBe(0);
 expect(utilityTransition({...w,rank:8,population:3000,seconds:3600})).toEqual({power:0,water:0});
 expect(systemAvailable(w,'power')).toBe(true);expect(systemAvailable(w,'water')).toBe(true);expect(unlocked(w,'wind-turbine')).toBe(true);expect(unlocked(w,'water-tower')).toBe(true);expect(unlocked(w,'power-station')).toBe(false);
 expect(starterRetailSupport({...w,rank:8,seconds:3600})).toBe(1);
 const cell={x:2,z:2},queued=build(w,cell,'house-a');
 expect(queued.cash).toBe(4750);expect(queued.city).toHaveLength(0);
 expect(queued.construction).toHaveLength(1);expect(placement(queued,cell,'house-b')).toBe('occupied');
 expect(decodeWorld(JSON.stringify(queued),'career')).toEqual(queued);
 expect(tick(queued,2).city).toHaveLength(0);
 const completed=tick(tick(queued,2),1);expect(completed.city).toHaveLength(1);
 expect(completed.construction).toHaveLength(0);expect(metrics(completed).capacity).toBe(8);
 const cancelled=build(queued,cell,'erase');expect(cancelled.cash).toBe(4937);expect(cancelled.construction).toHaveLength(0);
 const erased=eraseArea(queued,cell,cell);expect(erased.cash).toBe(4937);expect(erased.construction).toHaveLength(0);
 const earned:ChapterGoalId[]=CHAPTERS[0].goals.map(g=>g.id),ready={...w,chapterGoals:earned,rank:8};
 expect(tick(ready,1).chapter).toBe(0);expect(chapterProgress(ready,metrics(ready)).every(g=>g.value===g.target)).toBe(true);
 expect(advanceChapter(ready,metrics(ready)).chapter).toBe(0);
 const funded=fundChapterProgram(ready);expect(funded.cash).toBe(ready.cash-PROGRAMS[0].cost);
 expect(fundChapterProgram(funded)).toBe(funded);expect(decodeWorld(JSON.stringify(funded),'career')).toEqual(funded);
 expect(advanceChapter(funded,metrics(funded)).chapter).toBe(0);
 const qualifying=(city:World)=>{const m=metrics(city);return {...m,workers:31,employment:65,population:{...m.population,residents:48,connectedResidents:48}};};
 const next=advanceChapter(funded,qualifying(funded));expect(next.chapter).toBe(1);expect(next.chapterBaseline).toBe(0);expect(next.chapterProgram).toBeUndefined();
 const oldBalance:World={...next,chapterBalance:undefined,chapterGoals:[...earned,'neighborhood-residents','neighborhood-happiness','phase-neighborhood-jobs']};const rebalanced=migrateChapterBalance(oldBalance);
 expect(rebalanced.chapterGoals).toEqual([...earned,'neighborhood-happiness']);expect(migrateChapterBalance(rebalanced)).toBe(rebalanced);
 expect(CHAPTERS[6].goals.find(g=>g.id==='mobility-connected')?.target).toBe(1100);
 const existingJobs:World={...funded,city:[{x:1,z:1,kind:'shop',rotation:0}]};const newPhase=advanceChapter(existingJobs,qualifying(existingJobs));
 expect(newPhase.chapterBaseline).toBe(6);expect(chapterProgress(newPhase,metrics(newPhase)).find(g=>g.id==='phase-neighborhood-jobs')?.value).toBe(0);
 const extraJobs:World={...newPhase,city:[...newPhase.city,{x:2,z:1,kind:'shop',rotation:0}]};expect(chapterProgress(extraJobs,metrics(extraJobs)).find(g=>g.id==='phase-neighborhood-jobs')?.value).toBe(6);expect(decodeWorld(JSON.stringify(extraJobs),'career')).toEqual(extraJobs);
 expect(unlocked(next,'police-station')).toBe(true);expect(unlocked(next,'farm')).toBe(false);
 expect(decodeWorld(JSON.stringify(next),'career')).toEqual(next);
 const allGoals=(i:number)=>CHAPTERS.slice(0,i+1).flatMap<ChapterGoalId>(c=>c.goals.map(g=>g.id));
 for(let i=0;i<10;i++){const stage:World={...ready,chapter:i,cash:100000,chapterGoals:allGoals(i)};expect(advanceChapter(stage,metrics(stage)).chapter).toBe(i);const paid=fundChapterProgram(stage);expect(chapterProgramProgress(paid,metrics(paid))?.funded).toBe(true);expect(decodeWorld(JSON.stringify(paid),'career')).toEqual(paid);}
 const industrial:World={...ready,chapter:4,cash:100000,chapterGoals:allGoals(4)};
 const shipment={from:'1:1',to:'2:2',fromKind:'farm',toKind:'shop',good:'food',amount:3} as const;
 expect(noteProgramDelivery(industrial,shipment)).toBe(industrial);
 const delivered=noteProgramDelivery(fundChapterProgram(industrial),shipment);expect(delivered.chapterProgram?.goods).toBe(3);
 expect(decodeWorld(JSON.stringify(delivered),'career')).toEqual(delivered);
 const mobility=fundChapterProgram({...industrial,chapter:6,chapterGoals:allGoals(6)});const riders=noteProgramRiders(mobility,17);
 expect(riders.chapterProgram?.riders).toBe(17);expect(decodeWorld(JSON.stringify(riders),'career')).toEqual(riders);
 const progression:World={...ready,chapter:10,chapterGoals:allGoals(10)};
 expect(CHAPTERS[10].goals).toHaveLength(0);expect(chapterProgramProgress(progression,metrics(progression))).toBeNull();expect(advanceChapter(progression,metrics(progression)).chapter).toBe(10);
 const legacy=decodeWorld(JSON.stringify({...w,chapterSchema:undefined,chapter:1,chapterGoals:earned}),'career')!;expect(legacy.chapter).toBe(2);expect(legacy.legacyChapter).toBe(1);expect(unlocked(legacy,'ferry-terminal')).toBe(true);
 const migrated=adoptChapters(initialWorld('career',41721,12),['farm','wind-turbine'],false);
 expect(migrated.chapter).toBe(4);expect(unlocked(migrated,'farm')).toBe(true);expect(unlocked(migrated,'wind-turbine')).toBe(true);
});

it('persists zones, develops only road-connected demanded lots without city costs, and never refunds private buildings',()=>{
 const w:World={...initialWorld('career',41721,12),guided:true,chapter:0,chapterSchema:2,chapterStarted:0,chapterGoals:[],zones:[]};
 const road=build(w,{x:2,z:3},'road'),c={x:2,z:2},far={x:5,z:5};
 const tool={type:'residential',density:1} as const;
 const zoned=paintZone(paintZone(road,c,c,tool),far,far,tool);
 expect(zoned.cash).toBe(road.cash);expect(zoned.zones).toHaveLength(1);expect(planZone(road,far,far,tool).count).toBe(0);
 expect(zoneUnlocked(zoned,'industrial',1)).toBe(false);expect(zoneUnlocked(zoned,'residential',3)).toBe(false);
 const developing=growZones(zoned,metrics(zoned));expect(developing.construction).toHaveLength(1);
 expect(developing.construction![0].lot).toMatchObject({...c,developer:true});expect(developing.cash).toBe(zoned.cash);
 expect(decodeWorld(JSON.stringify(developing),'career')).toEqual(developing);
 const complete=tick(developing,3);expect(complete.city.some(l=>l.developer&&cellKey(l)===cellKey(c))).toBe(true);
 const dezoned=paintZone(complete,c,c,{type:'remove'});expect(dezoned.city).toEqual(complete.city);
 const erased=eraseArea(dezoned,c,c);expect(erased.cash).toBe(dezoned.cash);
 expect(paintZone(developing,c,c,{type:'remove'}).construction).toHaveLength(0);
 expect(decodeWorld(JSON.stringify(complete),'career')).toEqual(complete);
});

it('limits zoning to three connected tiles from either street and shares access with the live simulation',()=>{
 const w:World={...initialWorld('sandbox',41721,12),zones:[]};
 const a=buildRoad(w,{x:1,z:1},{x:8,z:1},'road');
 const tool={type:'residential',density:1} as const,start={x:1,z:2},end={x:8,z:8};
 const one=planZone(a,start,end,tool);
 expect(one.count).toBe(24);expect(one.unreachable).toBe(32);
 const both=buildRoad(a,{x:1,z:9},{x:8,z:9},'road');
 const two=planZone(both,start,end,tool);expect(two.count).toBe(48);expect(two.unreachable).toBe(8);
 const zoned=paintZone(both,start,end,tool);expect(zoneDepth(zoned,{x:4,z:4})).toBe(3);expect(zoneDepth(zoned,{x:4,z:5})).toBeUndefined();
 const rear={x:4,z:4,kind:'house-a',rotation:0,developer:true} as const;
 const inhabited:World={...zoned,city:[...zoned.city,rear],population:8};
 const city=accessCity(inhabited.city,inhabited.zones);
 expect(accessRoadKeys(city,rear)).toEqual(['4:1']);
 const graph=trafficGraph(networkCity(city,inhabited.size));
 expect(graph.homes.find(h=>cellKey(h.lot)===cellKey(rear))?.accessDepth).toBe(3);
 expect(metrics(inhabited).population.connectedResidents).toBe(8);
 expect(metrics(inhabited).connected).toBe(1);
 const cut=eraseArea(inhabited,{x:1,z:1},{x:8,z:1});
 expect(zoneDepth(cut,rear)).toBeUndefined();expect(metrics(cut).population.connectedResidents).toBe(0);
 expect(cut.city.some(l=>l.developer)).toBe(true);
 expect(decodeWorld(JSON.stringify(cut),'sandbox')).toEqual(cut);
});

it('reserves reachable essential jobs ahead of private employment and keeps traffic roles separate',()=>{
 let w=initialWorld('sandbox',41721,12);
 w=buildRoad(w,{x:1,z:2},{x:9,z:2},'road');
 w=build(w,{x:1,z:1},'house-f');w=build(w,{x:2,z:1},'office-tower');
 w=build(w,{x:7,z:1},'wind-turbine');w=build(w,{x:8,z:1},'water-tower');w=build(w,{x:9,z:1},'police-station');
 const small={...w,population:16},m=metrics(small);
 expect(m.workers).toBe(10);expect(m.population.workplaces.get('7:1')?.filled).toBe(2);expect(m.population.workplaces.get('8:1')?.filled).toBe(2);
 expect(m.population.workplaces.get('9:1')?.filled).toBe(6);expect(m.population.workplaces.get('2:1')?.filled).toBe(0);
 expect(m.employed+m.population.unemployed).toBe(m.workers);
 const disconnected=build(small,{x:5,z:2},'erase'),d=metrics(disconnected);
 expect(d.population.workplaces.get('7:1')?.filled).toBe(0);expect(d.population.workplaces.get('2:1')?.filled).toBe(10);
 expect(trafficLimit(0,100,100)).toBe(0);expect(trafficLimit(1,100,100)).toBe(0);expect(trafficLimit(120,100,100)).toBe(10);
 const sim=new DistrictTraffic(),one={...w,population:1};const onePlan=metrics(one).population;
 for(let i=0;i<100;i++)sim.advance(i*100,networkCity(one.city,one.size),1,true,false,{next:()=>null,arrived:()=>{}},true,onePlan);
 expect(sim.stats.vehicles).toBe(0);
});

it('dispatches regional cargo despite continuous local import demand and counts actual deliveries towards phase X',()=>{
 let w:World={...initialWorld('sandbox',41721,12),rank:8};
 const x=Math.floor(w.size/2);
 // Synthetic road graph: independent of the legacy parcel/terrain fixture.
 w={...w,city:[...Array.from({length:5},(_,i)=>({x,z:i+1,kind:'road' as const,rotation:0})),{x:x-1,z:2,kind:'materials-plant',rotation:0},{x:x+1,z:3,kind:'shop',rotation:0}]};
 w=acceptProject(w,'regional-depot');
 w={...w,market:{...initialMarket(),nodes:{[cellKey({x:x-1,z:2})]:{kind:'materials-plant',input:stock(),output:stock(0,0,120)}}}};
 const graph=trafficGraph(networkCity(w.city,w.size)),dispatcher=new FreightDispatcher();
 const first=dispatcher.next(w,graph,[]);expect(first?.cargo.projectId).toBe('regional-depot');
 const second=dispatcher.next(w,graph,first?[first.cargo]:[]);expect(second?.cargo.projectId).toBeUndefined();expect(second?.cargo.to).not.toBeNull();
 expect(projectSupplyStatus(w,new Map()).find(v=>v.good==='materials')?.reachableStock).toBe(120);
 if(!first)throw Error('missing project truck');
 const delivered=receiveFreight(w,first.cargo);expect(delivered.projects?.delivered['regional-depot']?.materials).toBe(12);
 const career:World={...delivered,mode:'career',chapter:9,chapterSchema:2,chapterStarted:0,chapterGoals:CHAPTERS.slice(0,9).flatMap<ChapterGoalId>(c=>c.goals.map(g=>g.id))};
 expect(chapterProgress(career,metrics(career)).find(g=>g.id==='region-project')?.value).toBe(12);
});

it('forecasts pending jobs and production capacity per road component instead of building into a labor or supply surplus',()=>{
 // Reproduce a phase-II city with one fully staffed shop, enough retail
 // capacity, but twelve residents seeking work and no industrial zoning.
 const early:World={...initialWorld('career',41721,12),guided:true,chapter:1,chapterSchema:2,chapterStarted:0,chapterGoals:CHAPTERS[0].goals.map(g=>g.id),population:28,zones:[{x:4,z:2,type:'commercial',density:1}],city:[
  ...Array.from({length:6},(_,i)=>({x:i+1,z:3,kind:'road' as const,rotation:0})),
  {x:1,z:2,kind:'house-f',rotation:0},{x:2,z:2,kind:'shop',rotation:0}
 ]};
 const em=metrics(early),ep=planGrowth(early,em),site={x:4,z:2};
 expect(em.employed).toBe(6);expect(em.workers).toBe(18);
 expect(assessGrowth(early,em,ep,site,'shop','commercial').score).toBeGreaterThan(0);
 expect(assessGrowth(early,em,ep,site,'office','commercial').score).toBeGreaterThan(0);
 expect(assessGrowth(early,em,ep,site,'workshop','industrial').reason).toBe('locked');
 const developing=growZones(early,em);expect(developing.construction?.[0].lot.kind).toBe('shop');
 const reserved={...developing,construction:[...developing.construction!,{lot:{x:5,z:2,kind:'shop' as const,rotation:0},readyAt:8}]};
 const rm=metrics(reserved);expect(assessGrowth(reserved,rm,planGrowth(reserved,rm),site,'shop','commercial').score).toBe(0);
 const industrialOpen={...early,chapter:4};const im=metrics(industrialOpen);
 expect(assessGrowth(industrialOpen,im,planGrowth(industrialOpen,im),site,'shop','commercial').reason).toBe('goods');
 const w:World={...initialWorld('sandbox',41721,12),population:80,zones:[{x:3,z:2,type:'industrial',density:2},{x:4,z:2,type:'industrial',density:2}],city:[
  ...Array.from({length:8},(_,i)=>({x:i+1,z:3,kind:'road' as const,rotation:0})),
  {x:1,z:2,kind:'house-g',rotation:0},{x:1,z:4,kind:'shop',rotation:0},{x:2,z:4,kind:'wind-turbine',rotation:0},{x:3,z:4,kind:'water-tower',rotation:0},
  {x:4,z:4,kind:'workshop',rotation:0,developer:true}
 ],construction:[{lot:{x:4,z:2,kind:'office',rotation:0},readyAt:8},{lot:{x:5,z:2,kind:'office',rotation:0},readyAt:8}]};
 const m=metrics(w),plan=planGrowth(w,m);
 expect(plan.pendingJobs).toBe(40);expect(plan.freeWorkers).toBe(0);
 expect(assessGrowth(w,m,plan,{x:3,z:2},'office','commercial').reason).toBe('workers');
 // Necessary goods production can reclaim labor reserved by speculative offices.
 expect(assessGrowth(w,m,plan,{x:3,z:2},'workshop','industrial').reason).toBe('inputs');
 const free={...w,construction:[]},p=planGrowth(free,metrics(free)),g=p.groups.get(p.component({x:3,z:2})!)!;
 // Workshop cannot create food, and this isolated road component has no import route.
 expect(industryFit(g,'workshop').inputs).toBe(false);
 expect(g.supply.consumer).toBeGreaterThan(0);
 expect(g.viableSupply.consumer).toBe(0);
 expect(assessGrowth(free,metrics(free),p,{x:3,z:2},'workshop','industrial').reason).toBe('inputs');
 const stocked:World={...w,city:w.city.map(l=>cellKey(l)==='4:4'?{...l,kind:'warehouse',developer:undefined}:l),market:{...initialMarket(),nodes:{'4:4':{kind:'warehouse',input:stock(),output:stock(24)}}}};
 const sm=metrics(stocked),sp=planGrowth(stocked,sm);
 expect(assessGrowth(stocked,sm,sp,{x:3,z:2},'workshop','industrial').score).toBeGreaterThan(0);
});

it('builds a perpendicular crossing without replacing the road kind and saves its rail axis',()=>{
 const w=initialWorld('sandbox',41721,12);
 const street=buildRoad(w,{x:2,z:4},{x:8,z:4},'avenue');
 const plan=planRoad(street,{x:5,z:1},{x:5,z:7},'rail-track');
 expect(plan.valid).toBe(true);
 const built=buildRoad(street,{x:5,z:1},{x:5,z:7},'rail-track');
 const crossing=built.city.find(l=>l.x===5&&l.z===4);
 expect(crossing).toMatchObject({kind:'avenue',rail:0});
 expect(built.city.filter(l=>l.x===5&&l.z===4)).toHaveLength(1);
 expect(decodeWorld(JSON.stringify(built),'sandbox')?.city.find(l=>l.x===5&&l.z===4)).toEqual(crossing);
});

it('places a station and its rotated rear platform atomically and demolishes both together',()=>{
 const w=initialWorld('sandbox',41721,12);
 const built=build(w,{x:5,z:5},'passenger-station',0);
 expect(built.city).toHaveLength(2);
 expect(built.city.find(l=>l.kind==='rail-track')).toMatchObject({x:5,z:4,rotation:1,platform:true});
 expect(build(built,{x:5,z:4},'house-a')).toBe(built);
 expect(decodeWorld(JSON.stringify(built),'sandbox')?.city).toEqual(built.city);
 expect(eraseArea(built,{x:5,z:4},{x:5,z:4}).city).toHaveLength(0);
 const rotated=build(w,{x:5,z:5},'freight-terminal',1);
 expect(rotated.city.find(l=>l.kind==='rail-track')).toMatchObject({x:6,z:5,rotation:2,platform:true});
});


describe('Airport builder',()=>{
 it('places each rotated modular layout with a route for every stand, or rejects the whole plan',()=>{
  const anchor={x:11,z:11},base=initialWorld('sandbox',41721,24);
  for(const blueprint of AIRPORT_BLUEPRINTS)for(let rotation=0;rotation<4;rotation++){
   const p=planAirportBlueprint(base,blueprint.id,anchor,rotation);
   expect(p.valid,blueprint.id+' rotation '+rotation+' '+p.reason).toBe(true);
   const next=buildAirportBlueprint(base,blueprint.id,anchor,rotation);
   expect(next.city.length).toBe(blueprint.lots.length);
   expect(next.cash).toBe(base.cash);
   const air=airportPlan(next,metrics(next));
   expect(new Set(air.routes.map(r=>cellKey(r.gate))).size,blueprint.id+' gate access').toBe(blueprint.stands);
   expect(airportGuide(next,air,air.routes[0].runway[0],'airport-taxiway').stage).toBe(6);
   expect(buildAirportBlueprint(next,blueprint.id,anchor,rotation)).toBe(next);
  }
  const career={...initialWorld('career',41721,24),rank:8,cash:100000};
  const p=planAirportBlueprint(career,'regional',anchor,0);
  expect(p.valid).toBe(true);
  expect(buildAirportBlueprint(career,'regional',anchor,0).cash).toBe(career.cash-p.cost);
  const broke={...career,cash:p.cost-1};
  expect(buildAirportBlueprint(broke,'regional',anchor,0)).toBe(broke);
  expect(buildAirportBlueprint(base,'metropolitan',{x:0,z:0},0)).toBe(base);
 });
});

it('balances metropolitan household demand and bulk freight without inventing retail stock or changing starter rates',()=>{
 const population=248230,city=[{x:1,z:1,kind:'shop' as const,rotation:0},{x:1,z:2,kind:'road' as const,rotation:0}];
 expect(householdRetailDemand(100)).toBeCloseTo(54);
 expect(retailCapacityPerShop(100)).toBe(32);
 expect(householdRetailDemand(population)).toBeGreaterThan(householdRetailDemand(100000));
 expect(householdRetailDemand(population)).toBeLessThan(5000);
 expect(retailCapacityPerShop(population)).toBe(96);
 const state=initialMarket(),report=marketReport(city,population,population,100000,6,state,65,new Map([['1:1',1]]));
 expect(report.goods.food.demand+report.goods.consumer.demand).toBeCloseTo(householdRetailDemand(population));
 expect(report.retailCapacity).toBe(96);
 expect(stepMarket(city,population,6,state,5,new Map([['1:1',1]])).state.rates?.sold.food).toBe(0);
 expect(inputTarget('shop','food',population)).toBe(240);
 expect(inputTarget('shop','food',100)).toBe(80);
 const shipment={from:null,to:'1:1',fromKind:null,toKind:'shop' as const,good:'food' as const,amount:160};
 expect(settleShipment(city,state,shipment,100)).toBe(state);
 const delivered=settleShipment(city,state,shipment,population);
 expect(delivered.nodes?.['1:1'].input.food).toBe(160);
 expect(stepMarket(city,population,6,delivered,5,new Map([['1:1',1]])).state.rates?.sold.food).toBeGreaterThan(0);
 expect(roadCargoCapacity(population,24,240)).toBeGreaterThan(roadCargoCapacity(100,24,80));
 expect(railCargoCapacity(24,720,population)).toBeGreaterThan(railCargoCapacity(24,240));
 expect(waterCargoCapacity(24,960,population)).toBeGreaterThan(waterCargoCapacity(24,320));
});

it('suppresses metropolitan housing demand when employment is low and restores it as jobs become available',()=>{
 const residents=248632,workers=160233,employed=88128;
 expect(housingEmploymentFactor(residents,workers,employed)).toBe(0);
 expect(marketReport([],residents,residents,workers,employed).demand.residential).toBe(0);
 expect(housingEmploymentFactor(residents,workers,workers*.75)).toBeCloseTo(.5);
 expect(housingEmploymentFactor(residents,workers,workers*.85)).toBeCloseTo(1);
 expect(housingEmploymentFactor(100,65,0)).toBe(1);
 expect(housingEmploymentFactor(residents,workers,workers*.85,10000)).toBeLessThan(1);
 expect(commercialInvestmentDemand(residents,workers,88212,householdRetailDemand(residents))).toBeGreaterThan(60);
 const start=buildRoad(initialWorld('sandbox',41721,12),{x:1,z:1},{x:8,z:1},'road'),cell={x:2,z:2};
 const w={...paintZone({...start,zones:[]},cell,cell,{type:'residential',density:1}),population:residents};
 const base=metrics(w),m={...base,workers,employed,employment:55},plan=planGrowth(w,m);
 expect(assessGrowth(w,m,plan,cell,'house-a','residential')).toEqual({score:0,reason:'employment'});
 expect(growZones(w,m)).toBe(w);
});

it('counts operational food districts without requiring decorative frontage to have staff or utilities',()=>{
 const blueprint=industryBlueprint('food'),district='food:3:3:0';
 const city=blueprint.lots.map(l=>({...l,x:l.x+2,z:l.z+2,...(l.kind==='road'?{}:{developer:true as const})}));
 const zones=city.filter(l=>l.kind!=='road').map(l=>({x:l.x,z:l.z,type:'industrial' as const,density:3 as const,specialization:{kind:l.kind as DistrictIndustryKind,product:'food' as const,district}}));
 const w:World={...initialWorld('sandbox',41721,12),city,zones};
 const base=metrics(w),functional=city.filter(l=>l.kind!=='road'&&l.kind!=='district-frontage');
 const staffing=new Map(functional.map(l=>[cellKey(l),1])),lots=new Map(functional.map(l=>[cellKey(l),{power:1,water:1}]));
 const m={...base,population:{...base.population,staffing},utilities:{...base.utilities,lots}};
 expect(neighborRequirements(w,'neighbor-food-2',m)?.count).toBe(1);
 const legacy={...w,city:city.filter(l=>l.kind!=='district-frontage'),zones:zones.filter(z=>z.specialization.kind!=='district-frontage')};
 expect(neighborRequirements(legacy,'neighbor-food-2',m)?.count).toBe(1);
 const storage=functional.find(l=>l.kind==='district-storage')!;
 expect(neighborRequirements({...w,city:city.filter(l=>cellKey(l)!==cellKey(storage))},'neighbor-food-2',m)?.count).toBe(0);
 const unstaffed={...m,population:{...m.population,staffing:new Map(staffing).set(cellKey(storage),.49)}};
 expect(neighborRequirements(w,'neighbor-food-2',unstaffed)?.count).toBe(0);
 const underpowered={...m,utilities:{...m.utilities,lots:new Map(lots).set(cellKey(storage),{power:.64,water:1})}};
 expect(neighborRequirements(w,'neighbor-food-2',underpowered)?.count).toBe(0);
});

it('constructs metropolitan facilities only through staged freight, then operates and demolishes their entire footprint',()=>{
 for(const spec of METRO_SPECS){
  expect(jobsFor(spec.site)).toBe(0);
  expect(jobsFor(spec.kind)).toBe(spec.jobs);
  if(spec.service)expect(facilityRules(spec.kind)?.capacity).toBe(spec.capacity);
 }
 let w=initialWorld('sandbox',41721,12);
 const spec=METRO_SPECS.find(p=>p.id==='power')!,center={x:6,z:6},warehouse={x:2,z:2},key=metroKey(center),sourceKey=metroKey(warehouse);
 w=build(w,warehouse,'warehouse');w=buildRoad(w,{x:2,z:3},{x:9,z:3},'road');
 const before=w;w=build(w,center,spec.site);expect(w).not.toBe(before);
 expect(metroCells(center,spec.size).every(c=>!!metroAt(w.city,c))).toBe(true);
 expect(placement(w,{x:10,z:8},spec.site)).toBe('locked');
 expect(metrics(w).utilities.facilities.has(key)).toBe(false);
 expect(decodeWorld(JSON.stringify(w),'sandbox')).toEqual(w);
 const source=(amount:number,good:keyof ReturnType<typeof stock>)=>{w={...w,market:{...initialMarket(),nodes:{[sourceKey]:{kind:'warehouse',input:stock(),output:{...stock(),[good]:amount}}}}};};
 source(100,'materials');
 const cargo={from:sourceKey,to:key,fromKind:'warehouse',toKind:spec.site,good:'materials',amount:100} as const;
 expect(receiveFreight(w,{...cargo,good:'technology'})).toBe(w);
 expect(receiveFreight(w,{...cargo,amount:101})).toBe(w);
 const trip=new FreightDispatcher().next(w,trafficGraph(networkCity(w.city,w.size)),[]);expect(trip?.cargo.to).toBe(key);
 w=receiveFreight(w,cargo);expect(w.metro?.[key].materials).toBe(100);
 expect(w.market?.nodes?.[sourceKey].output.materials).toBe(0);
 const targets=metroTargets(spec);
 for(let i=0;i<3;i++){
  const site=metroAt(w.city,center)!;
  expect(metroStage(spec,w.metro![key])).toBe(i);
  for(const g of Object.keys(stock()) as (keyof ReturnType<typeof stock>)[]){
   let room=Math.max(0,targets[i][g]-(w.metro?.[key]?.[g]??targets[i][g]));
   while(room>0){const amount=Math.min(100,room);source(amount,g);const next=receiveFreight(w,{...cargo,good:g,amount});expect(next).not.toBe(w);w=next;room-=amount;}
  }
  if(i<2)expect(metroAt(w.city,center)?.kind).toBe(spec.site);
 }
 expect(metroAt(w.city,center)?.kind).toBe(spec.kind);
 expect(w.metro?.[key]).toBeUndefined();
 expect(decodeWorld(JSON.stringify(w),'sandbox')).toEqual(w);
 const m=metrics(w),pop=m.population;
 expect(m.utilities.facilities.get(key)?.capacity.power).toBe(0);
 const staffed={...pop,staffing:new Map(pop.staffing).set(key,1)};
 expect(utilityReport(w.city,w.size,staffed).facilities.get(key)?.capacity.power).toBe(spec.power);
 const isolated=w.city.filter(l=>l.kind!=='road');
 expect(utilityReport(isolated,w.size,staffed).facilities.get(key)?.capacity.power).toBe(0);
 const pad=metroCells(center,spec.size)[0];const erased=eraseArea(w,pad,pad);
 expect(metroCells(center,spec.size).every(c=>!metroAt(erased.city,c))).toBe(true);
 expect(decodeWorld(JSON.stringify(erased),'sandbox')).toEqual(erased);
});

// Pure reward accounting: no additional full-city simulation in the regression.
it('binds a legacy city once and only records actual positive operating surplus',()=>{
 const legacy={...initialWorld('career',817),population:1000,seconds:3600};
 const city=bindDistrictCity(legacy,'12345'),again=bindDistrictCity(city,'67890');
 expect(again).toBe(city);expect(city.mastery?.productiveSeconds).toBe(0);
 expect(bindDistrictCity(legacy,'12345').mastery?.cityId).toBe(city.mastery?.cityId);
 const m=metrics(city);
 expect(advanceDistrictMastery(city,m,5,0)).toBe(city.mastery);
 const earned=advanceDistrictMastery(city,m,5,1000)!;
 expect(earned.productiveSeconds).toBe(5);expect(earned.units).toBeGreaterThan(0);expect(earned.units).toBeLessThanOrEqual(15);
 expect(decodeDistrictCityMastery(earned,3605)).toEqual(earned);
 expect(advanceDistrictMastery({...city,mode:'sandbox'},m,5,1000)).toBe(city.mastery);
 expect(bindDistrictCity(initialWorld('sandbox',817),'12345').mastery).toBeUndefined();
});
