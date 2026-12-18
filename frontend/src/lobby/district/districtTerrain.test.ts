import {DistrictTraffic} from './districtTraffic';
import {busPlan,busTopology,resolveBusRoute,updateBusNetwork} from './districtBus';
import {earlyBusLines} from './districtEarlyLandmarks';
import {EARLY_LANDMARKS} from './districtModel';
import {earlyComplete,fundEarly,advanceEarly,recordObservatoryVisit,removeEarlySite} from './districtEarlyLandmarks';
import {DistrictRail,railNetwork,railPlan,hubRailReady} from './districtRail';
import type {Lot} from './districtModel';
import {HUB_ID,HUB_COST,hubCenter,hubComplete,fundHub,hubRule,setHubRule,hubReserved,ensureHubSite,surveyHubSite} from './districtLandmarks';
import {externalRailLots,hubSiteCells,networkCity,NEIGHBORS,isPublicRoute} from './districtModel';
import {BRIDGE_COST,BRIDGE_GOODS,BRIDGE_ID,bridgeCells,bridgeComplete,fundBridge,DAM_COST,DAM_GOODS,DAM_ID,damCells,damPowerCell,damComplete,fundDam} from './districtLandmarks';
import {CHAPTERS} from './districtChapters';
import type {ChapterGoalId} from './districtChapters';
import {receiveFreight} from './districtFreight';
import {initialMarket,stock} from './districtMarket';
import type {World} from './districtEconomy';
import {describe,it,expect} from 'vitest';
import {initialWorld,newWorld,build,buildRoad,planRoad,eraseArea,placement,buyParcel,canBuyParcel,decodeWorld,expansionCost,ownsCell,metrics} from './districtEconomy';
import {WORLD_SIZE,DENSE_WORLD_SIZE,OPEN_WORLD_SIZE,WATER_DEPTH,parcelSize,parcelCenter,START_PARCEL,WATER,terrainHeight,terrainBlend,terrainNormal,cellTerrain,roadHeight,roadCorners,roadDeckCorners,pickTerrain,clipWaterTriangle,parcelBorders} from './districtTerrain';
import {cameraBasis,at,ROAD_LEVEL_HEIGHT,roadNeighbor,cellKey} from './districtModel';
import {waterSite} from './districtWaterNetwork';
describe('Beyond the Horizon',()=>{
 it('requires distinct bus stops per leg and counts transferring commuters once',()=>{
  const base=newWorld('sandbox',8721);
  const plan=(work:number,routes:number[][])=>{
   const city:Lot[]=[...Array.from({length:18},(_,i):Lot=>({x:76+i,z:80,kind:'road',rotation:0})),
    {x:78,z:81,kind:'house-g',rotation:0},{x:work,z:81,kind:'shop',rotation:0},
    ...[...new Set(routes.flat())].map((x):Lot=>({x,z:81,kind:'bus-stop',rotation:0}))];
   const w=updateBusNetwork({...base,city,population:4},{mode:'manual',lines:routes.map((xs,i)=>({
    id:'b'+i,name:'Line '+i,color:'#4fd6c7',enabled:true,stops:xs.map(x=>x+':81')
   }))});
   return busPlan(w,metrics(w).population);
  };
  const same=plan(82,[[80,89]]);
  expect(same.lines[0].riders).toBe(0);
  expect(same.roadPopulation.commutingWorkers).toBe(2);
  expect(plan(82,[[80,83]]).assignedRiders).toBe(2);
  const transfer=plan(90,[[77,84],[84,91]]);
  expect(transfer.lines.map(line=>line.riders)).toEqual([2,2]);
  expect(transfer.assignedRiders).toBe(2);
  expect(transfer.roadPopulation.commutingWorkers).toBe(0);
 });
 it('persists ordered multi-stop lines, counts distant city routes and suspends broken routes',()=>{
  const base=newWorld('sandbox',8721),city:Lot[]=[...Array.from({length:18},(_,i):Lot=>({x:76+i,z:80,kind:'road',rotation:0})),...[77,83,91].map((x):Lot=>({x,z:81,kind:'bus-stop',rotation:0}))];
  const w:World={...base,city},network={mode:'manual' as const,lines:[{id:'b1',name:'Central',color:'#4fd6c7',enabled:true,stops:['77:81','83:81','91:81']},{id:'b2',name:'Local',color:'#60a5fa',enabled:true,stops:['77:81','83:81']}]};
  const managed=updateBusNetwork(w,network),topology=busTopology(managed),r=resolveBusRoute(topology,network.lines[0].stops);
  expect(r.valid).toBe(true);expect(r.stopIndices).toHaveLength(3);expect(r.stopIndices[1]).toBeGreaterThan(0);
  expect(r.route.every((k,i)=>i===0||topology.graph.roads.get(r.route[i-1])!.neighbors.includes(k))).toBe(true);
  const plan=busPlan(managed,metrics(managed).population);expect(plan.lines).toHaveLength(2);expect(earlyBusLines({x:140,z:140},plan.lines)).toBe(2);
  const traffic=new DistrictTraffic();let stopped=0,last:string|undefined,seenBus=false;
  for(let now=0;now<60000;now+=100){const poses=traffic.advance(now,networkCity(city,w.size),120,true,false,undefined,false,undefined,undefined,[plan.lines[0]]);const bus=poses.find(v=>v.bus);if(!bus)continue;seenBus=true;const signature=bus.id+':'+bus.x.toFixed(5)+':'+bus.z.toFixed(5);if(Math.abs(bus.x-83)<.5&&signature===last)stopped++;last=signature;}
  expect(seenBus).toBe(true);expect(stopped).toBeGreaterThan(2);expect(traffic.busStats.completed).toBeGreaterThan(0);
  expect(decodeWorld(JSON.stringify(managed),'sandbox')).toEqual(managed);
  const broken={...managed,city:city.filter(l=>l.x!==80||l.z!==80)};
  expect(busPlan(broken,metrics(broken).population).lines).toHaveLength(0);
  expect(decodeWorld(JSON.stringify(broken),'sandbox')?.busNetwork).toEqual(network);
 });
 it('places six unique civic sites manually, migrates old reservations and protects paid projects',()=>{
  const base=newWorld('sandbox',8721);expect(base.landmarkEarly).toEqual({});
  const old={...base,landmarkEarly:{'landmark-market-square':{x:90,z:90,paid:0,progress:0}}};
  const migrated=decodeWorld(JSON.stringify(old),'sandbox');expect(migrated?.landmarkEarly).toEqual({});expect(migrated?.city).toEqual(base.city);
  const w={...base,parcels:Array.from({length:25},(_,i)=>i)};let done:World=w;
  for(let i=0;i<EARLY_LANDMARKS.length;i++){
   const p=EARLY_LANDMARKS[i],cell={x:77+i*5,z:85};
   expect(placement(done,cell,p.id)).toBe('ok');const placed=build(done,cell,p.id);expect(placed.cash).toBe(done.cash);expect(placed.landmarkEarly?.[p.id]?.placed).toBe(true);
   expect(build(placed,{x:77+i*5,z:91},p.id)).toBe(placed);
   expect(placement(placed,cell,'house-a')).toBe('occupied');
   expect(decodeWorld(JSON.stringify(placed),'sandbox')).toEqual(placed);
   expect(removeEarlySite(placed,p.id).landmarkEarly?.[p.id]).toBeUndefined();
   done=fundEarly(placed,p.id,metrics(placed));const s=done.landmarkEarly?.[p.id];expect(earlyComplete(p.id,s)).toBe(true);expect(at(done.city,s!)?.kind).toBe(p.id);expect(eraseArea(done,s!,s!)).toBe(done);expect(removeEarlySite(done,p.id)).toBe(done);
  }
  expect(decodeWorld(JSON.stringify(done),'sandbox')).toEqual(done);
  const observation=done.landmarkEarly!['landmark-observatory']!,visitCity={...done,city:[...done.city,{x:observation.x+2,z:observation.z,kind:'road' as const,rotation:0}]};
  const visited=recordObservatoryVisit(visitCity,observation);expect(visited.landmarkEarly?.['landmark-observatory']?.visits).toBe(1);
  const market={x:90,z:90},career:World={...base,mode:'career',chapter:1,cash:5000,city:[{x:market.x+2,z:market.z,kind:'road',rotation:0}]};
  expect(placement({...career,chapter:0},market,'landmark-market-square')).toBe('locked');
  const reserved=build(career,market,'landmark-market-square');expect(reserved.cash).toBe(career.cash);
  const funded=fundEarly(reserved,'landmark-market-square',metrics(reserved));expect(funded.cash).toBe(4200);expect(earlyComplete('landmark-market-square',funded.landmarkEarly?.['landmark-market-square'])).toBe(false);
  expect(removeEarlySite(funded,'landmark-market-square')).toBe(funded);
  const paused={...funded,city:[]};expect(advanceEarly(paused,metrics(paused),25)).toBe(paused);
  const finished=advanceEarly(funded,metrics(funded),25);expect(earlyComplete('landmark-market-square',finished.landmarkEarly?.['landmark-market-square'])).toBe(true);
 });
 it('reserves an intact public through-track and rejects road construction shipments to the hub',()=>{
  const base=newWorld('career',8721),h=base.landmarkHub;if(!h)throw Error('missing public rail hub site');
  const w:World={...base,chapter:7,cash:30000,parcels:Array.from({length:25},(_,i)=>i),chapterGoals:CHAPTERS.slice(0,7).flatMap<ChapterGoalId>(c=>c.goals.map(g=>g.id))};
  // Previously failed migrations are retried. Compatible saved public tracks
  // are retained, and occupied sites are only proposed, never bulldozed.
  const savedTrack=externalRailLots(w.size).filter(l=>hubReserved(w,l));
  const recovered=decodeWorld(JSON.stringify({...w,landmarkHub:null,city:savedTrack}),'career');
  expect(recovered?.landmarkHub).toEqual(h);
  expect(recovered?.city).toEqual(savedTrack);
  const old=decodeWorld(JSON.stringify({...w,landmarkHub:null}),'career');
  expect(old?.landmarkHub).toEqual(h);
  const blocked:World={...w,landmarkHub:null,city:Array.from({length:35*35},(_,i)=>({x:i%35+1,z:Math.floor(i/35)+1})).filter(c=>!isPublicRoute(c,w.size)&&cellTerrain(w,c).buildable).map(c=>({...c,kind:'road',rotation:0}))};
  expect(surveyHubSite(blocked)?.blocked.length).toBeGreaterThan(0);
  expect(ensureHubSite(blocked)).toBe(blocked);
  expect(ensureHubSite({...blocked,city:[]}).landmarkHub).toEqual(h);
  expect(fundHub(w,false)).toBe(w);
  expect(fundHub({...w,chapter:6},true).landmarkHub?.funded).toBe(false);
  const funded=fundHub(w,true);expect(funded.cash).toBe(w.cash-HUB_COST);
  expect(receiveFreight(funded,{from:'1:1',to:null,fromKind:'warehouse',toKind:null,good:'materials',amount:20,projectId:HUB_ID})).toBe(funded);
  expect(hubSiteCells(h).every(c=>placement(w,c,'road')==='occupied')).toBe(true);
  expect(externalRailLots(w.size).every(c=>at(networkCity(w.city,w.size),c)?.kind==='rail-track')).toBe(true);
  // Put a real road-served city terminal beside another straight part of the
  // public railway. Its legacy side-platform access is already supported.
  const n=railNetwork(w.city,w.size),free=(c:{x:number;z:number})=>c.x>0&&c.z>0&&c.x<w.size-1&&c.z<w.size-1&&!hubReserved(w,c)&&!isPublicRoute(c,w.size)&&cellTerrain(w,c).buildable;
  let lots:Lot[]|undefined;
  for(const t of n.tracks.values()){
   if(t.neighbors.length!==2||hubReserved(w,t.cell))continue;
   const [a,b]=t.neighbors.map(k=>n.tracks.get(k)!.cell);
   if(a.x!==b.x&&a.z!==b.z)continue;
   for(const d of NEIGHBORS){
    if(a.x===b.x&&d.x===0||a.z===b.z&&d.z===0)continue;
    const cells=[1,2,3].map(i=>({x:t.cell.x+d.x*i,z:t.cell.z+d.z*i}));
    if(!cells.every(free))continue;
    lots=[{...cells[0],kind:'freight-terminal',rotation:0},{...cells[1],kind:'road',rotation:0},{...cells[2],kind:'factory',rotation:0}];break;
   }
   if(lots)break;
  }
  if(!lots)throw Error('missing test terminal');
  const source=cellKey(lots[0]);
  let railWorld:World={...funded,city:lots,market:{...initialMarket(),nodes:{[source]:{kind:'freight-terminal',input:stock(),output:stock(0,0,100)}}}};
  const m=metrics(railWorld),operating={...m,population:{...m.population,staffing:new Map([[source,1]])},utilities:{...m.utilities,lots:new Map([[source,{power:1,water:1}]])}};
  expect(hubRailReady(railWorld,operating)).toBe(true);
  const plan=railPlan(railWorld,operating),rail=new DistrictRail();
  let spawned=false;
  for(let now=0;now<120000&&railWorld.landmarkHub!.materials===0;now+=250){
   rail.advance(now,railWorld,plan,true,false,[],cargo=>{const next=receiveFreight(railWorld,cargo,'rail'),changed=next!==railWorld;railWorld=next;return changed;});
   spawned||=rail.activeShipments.some(c=>c.projectId===HUB_ID);
  }
  expect(spawned).toBe(true);expect(railWorld.landmarkHub!.materials).toBeGreaterThan(0);
  expect(railWorld.market?.nodes?.[source].output.materials).toBeLessThan(100);
  expect(railWorld.market?.pending?.exports.materials).toBe(0);
  const sandbox=newWorld('sandbox',8721),done=fundHub({...sandbox,parcels:w.parcels},false);
  expect(hubComplete(done.landmarkHub)).toBe(true);
  expect(at(done.city,done.landmarkHub!)?.kind).toBe('landmark-freight-hub');
  expect(at(networkCity(done.city,done.size),hubCenter(done.landmarkHub!))?.kind).toBe('rail-track');
  const managed=setHubRule(done,'materials','reserve');expect(hubRule(managed,'materials')).toBe('reserve');
  expect(decodeWorld(JSON.stringify(managed),'sandbox')).toEqual(managed);
 });
 it('builds a separate Phase VII dam, activates the real grid and persists the protected crossing',()=>{
  const base=newWorld('career',8721),d=base.landmarkDam;
  if(!d||!base.landmarkBridge)throw Error('missing landmark');
  expect(Math.abs(d.z-base.landmarkBridge.z)).toBeGreaterThanOrEqual(18);
  const w:World={...base,chapter:6,chapterGoals:CHAPTERS.slice(0,6).flatMap<ChapterGoalId>(c=>c.goals.map(g=>g.id)),cash:20000,parcels:Array.from({length:25},(_,i)=>i)};
  expect(fundDam({...w,chapter:5}).landmarkDam?.funded).toBe(false);
  expect(placement(w,damPowerCell(d),'road')).toBe('occupied');
  const approach={x:d.start-1,z:d.z},source={x:d.start-3,z:d.z},sourceKey=cellKey(source);
  const city:World={...w,city:[{...approach,kind:'road',rotation:1},{...source,kind:'warehouse',rotation:0}],market:{...initialMarket(),nodes:{[sourceKey]:{kind:'warehouse',input:stock(),output:stock(0,0,DAM_GOODS.materials,DAM_GOODS.industrial)}}}};
  const funded=fundDam(city);expect(funded.cash).toBe(city.cash-DAM_COST);
  expect(fundDam(funded)).toBe(funded);
  expect(metrics(funded).utilities.facilities.has(cellKey(damPowerCell(d)))).toBe(false);
  const cargo={from:sourceKey,to:null,fromKind:'warehouse',toKind:null,good:'materials',amount:DAM_GOODS.materials,projectId:DAM_ID} as const;
  expect(receiveFreight(funded,cargo,'rail')).toBe(funded);
  const part=receiveFreight(funded,cargo);
  expect(damComplete(part.landmarkDam)).toBe(false);
  const done=receiveFreight(part,{...cargo,good:'industrial',amount:DAM_GOODS.industrial});
  expect(damComplete(done.landmarkDam)).toBe(true);
  expect(done.landmarkBridge).toEqual(base.landmarkBridge);
  expect(bridgeCells(d).every(c=>at(done.city,c)?.kind==='avenue')).toBe(true);
  expect(at(done.city,damPowerCell(d))?.kind).toBe('landmark-hydro-plant');
  expect(metrics(done).utilities.facilities.get(cellKey(damPowerCell(d)))?.capacity.power).toBeGreaterThan(0);
  expect(damCells(d).every(c=>eraseArea(done,c,c)===done)).toBe(true);
  expect(decodeWorld(JSON.stringify(done),'career')).toEqual(done);
 });
 it('reserves the Phase VI bridge, credits real local shipments once and persists an operational road',()=>{
  const base=newWorld('career',8721),site=base.landmarkBridge;
  if(!site)throw Error('missing bridge site');
  const w:World={...base,chapter:5,chapterGoals:CHAPTERS.slice(0,5).flatMap<ChapterGoalId>(c=>c.goals.map(g=>g.id)),cash:10000,parcels:Array.from({length:25},(_,i)=>i)};
  expect(fundBridge({...w,chapter:4}).landmarkBridge?.funded).toBe(false);
  expect(fundBridge(base)).toBe(base);
  expect(placement(w,{x:site.start,z:site.z},'road')).toBe('occupied');
  const approach={x:site.start-1,z:site.z},source={x:site.start-3,z:site.z};
  const sourceKey=cellKey(source);
  const city:World={...w,city:[{...approach,kind:'road',rotation:1},{...source,kind:'materials-plant',rotation:0}],market:{...initialMarket(),nodes:{[sourceKey]:{kind:'materials-plant',input:stock(),output:stock(0,0,BRIDGE_GOODS.materials,BRIDGE_GOODS.industrial)}}}};
  const funded=fundBridge(city);
  expect(funded.cash).toBe(city.cash-BRIDGE_COST);
  expect(fundBridge(funded)).toBe(funded);
  const cargo={from:sourceKey,to:null,fromKind:'materials-plant',toKind:null,good:'materials',amount:BRIDGE_GOODS.materials,projectId:BRIDGE_ID} as const;
  expect(receiveFreight(funded,cargo,'rail')).toBe(funded);
  const halfway=receiveFreight(funded,cargo);
  expect(halfway.landmarkBridge?.materials).toBe(BRIDGE_GOODS.materials);
  expect(bridgeComplete(halfway.landmarkBridge)).toBe(false);
  expect(receiveFreight(halfway,cargo)).toBe(halfway);
  const done=receiveFreight(halfway,{...cargo,good:'industrial',amount:BRIDGE_GOODS.industrial});
  expect(bridgeComplete(done.landmarkBridge)).toBe(true);
  expect(bridgeCells(site).every(c=>at(done.city,c)?.kind==='avenue')).toBe(true);
  expect(roadNeighbor(done.city,at(done.city,{x:site.start,z:site.z})!,0)?.x).toBe(site.start+1);
  expect(eraseArea(done,{x:site.start,z:site.z},{x:site.end,z:site.z})).toBe(done);
  expect(done.market?.pending?.exports.materials).toBe(0);
  expect(decodeWorld(JSON.stringify(done),'career')).toEqual(done);
 });
 it('expands new cities with gentle buildable plains and consistent navigable shores without changing old maps',()=>{
  const w=newWorld('sandbox',8721),classic=initialWorld('sandbox',8721),dense=initialWorld('sandbox',8721,0,DENSE_WORLD_SIZE);
  expect(w.size).toBe(OPEN_WORLD_SIZE);expect(parcelSize(w)).toBe(36);expect(parcelSize(classic)).toBe(12);expect(parcelSize(dense)).toBe(24);
  expect(parcelCenter(12,parcelSize(w))).toEqual({x:89.5,z:89.5});
  for(let z=72;z<108;z++)for(let x=72;x<108;x++)expect(placement(w,{x,z},'house-a')).toBe('ok');
  expect(placement(w,{x:108,z:72},'house-a')).toBe('land');
  const built=build(build(w,{x:72,z:72},'house-a'),{x:73,z:72},'road');
  expect(decodeWorld(JSON.stringify(built),'sandbox')).toEqual(built);
  expect(decodeWorld(JSON.stringify(classic),'sandbox')).toEqual(classic);
  // Expanded legacy maps now receive only the missing landmark reservation.
  const migratedDense=decodeWorld(JSON.stringify(dense),'sandbox');
  expect(migratedDense).toEqual(ensureHubSite(dense));
  expect(migratedDense&&{...migratedDense,landmarkHub:undefined}).toEqual(dense);
  expect(placement(buyParcel(w,13),{x:108,z:72},'road')).toBe('ok');
  let dry=0,buildable=0,roadable=0,riverPorts=0,lakePorts=0,deepRiver=false,deepLake=false;
  for(let z=0;z<w.size;z++)for(let x=0;x<w.size;x++){
   const c={x,z},t=cellTerrain(w,c),h=terrainHeight(w,x,z);
   if(!t.wet){dry++;if(t.buildable)buildable++;}
   if(t.roadable)roadable++;
   if(Math.abs(h-(WATER-WATER_DEPTH))<1e-8){if(x>100)deepRiver=true;else deepLake=true;}
   if(!t.wet&&h<WATER+.29&&[0,1,2,3].some(rotation=>waterSite(w,{...c,kind:'cargo-harbor',rotation}))){if(x>100)riverPorts++;else lakePorts++;}
  }
  expect(dry/w.size**2).toBeGreaterThan(.84);expect(buildable/dry).toBeGreaterThan(.99);expect(roadable).toBe(w.size**2);
  expect(deepRiver&&deepLake).toBe(true);expect(riverPorts).toBeGreaterThan(100);expect(lakePorts).toBeGreaterThan(50);
 });
 it('clips water to the submerged portion of each terrain triangle',()=>{
  const dry=[[0,1,0],[1,1,0],[0,1,1]] as const,wet=[[0,-1,0],[1,-1,0],[0,-1,1]] as const;
  expect(clipWaterTriangle(dry,0)).toEqual([]);expect(clipWaterTriangle(wet,0)).toEqual(wet);
  const one=clipWaterTriangle([[0,-1,0],[1,1,0],[0,1,1]],0);
  expect(one).toEqual([[0,-1,0],[.5,0,0],[0,0,.5]]);
  const two=clipWaterTriangle([[0,-1,0],[1,-1,0],[0,1,1]],0);
  expect(two).toHaveLength(6);expect(two.every(v=>v[1]<=0)).toBe(true);
  const area=(t:readonly (readonly number[])[])=>Math.abs((t[1][0]-t[0][0])*(t[2][2]-t[0][2])-(t[2][0]-t[0][0])*(t[1][2]-t[0][2]))/2;
  expect(area(one)).toBeCloseTo(.125);expect(area(two.slice(0,3))+area(two.slice(3,6))).toBeCloseTo(.375);
 });
 it('matches shoreline intersections across adjacent triangles and stays within the world edge',()=>{
  const a=[59.5,-.4,10] as const,b=[59.5,.4,10.5] as const;
  const left=clipWaterTriangle([a,b,[59,.3,10]],0);
  const right=clipWaterTriangle([b,a,[59,-.3,10.5]],0);
  for(const polygon of [left,right]){
   expect(polygon.some(v=>Math.abs(v[0]-59.5)<1e-8&&Math.abs(v[2]-10.25)<1e-8&&v[1]===0)).toBe(true);
   expect(polygon.every(v=>v[0]<=59.5)).toBe(true);
  }
 });
 it('distinguishes exterior ownership borders from internal parcel divisions without row wrapping',()=>{
  const owned=new Set([12,13,17]);
  expect(parcelBorders(12,owned)).toEqual([1,.28,1,.28]);
  expect(parcelBorders(13,owned)).toEqual([.28,1,1,1]);
  expect(parcelBorders(11,owned)).toEqual([0,0,0,0]);
  expect(parcelBorders(4,new Set([4,5]))).toEqual([1,1,1,1]);
  expect(parcelBorders(12,new Set(Array.from({length:25},(_,i)=>i)))).toEqual([.28,.28,.28,.28]);
 });
 it('keeps the dry starter plateau grassy instead of treating it as shoreline',()=>{
  for(const w of [initialWorld('sandbox',8721),initialWorld('sandbox',8721,24)]){
   const x=w.legacySize?10:29,z=x;
   expect(terrainBlend(w,x,z)[1]).toBe(0);
   expect(terrainBlend(w,x,z)[0]).toBe(0);
  }
 });
 it('generates deterministic continuous landscapes with water, plains and elevated terrain',()=>{
  const a=initialWorld('sandbox',8721),b=initialWorld('sandbox',8721),c=initialWorld('sandbox',8722);
  expect(a.size).toBe(WORLD_SIZE);expect(a.parcels).toEqual([START_PARCEL]);
  const heights:number[]=[];let changed=false;
  for(let z=0;z<WORLD_SIZE;z++)for(let x=0;x<WORLD_SIZE;x++){
   const h=terrainHeight(a,x,z);heights.push(h);expect(h).toBe(terrainHeight(b,x,z));if(h!==terrainHeight(c,x,z))changed=true;
   const mix=terrainBlend(a,x,z);expect(mix.every(n=>n>=0&&n<=1)).toBe(true);
  }
  expect(changed).toBe(true);expect(Math.min(...heights)).toBeLessThan(WATER);expect(Math.max(...heights)).toBeGreaterThan(2);
  for(let z=24;z<36;z++)for(let x=24;x<36;x++)expect(cellTerrain(a,{x,z}).buildable).toBe(true);
  expect(terrainHeight(a,35.5,30)).toBeCloseTo(terrainHeight(a,35.50001,30),4);
  expect(Math.hypot(...terrainNormal(a,48,8))).toBeCloseTo(1);
 });
 it('allows only adjacent purchased parcels and charges career cash exactly once',()=>{
  const w={...initialWorld('career',10),rank:1};
  expect(canBuyParcel(w,0)).toBe(false);expect(placement(w,{x:36,z:24},'house-a')).toBe('land');
  const next=buyParcel(w,13);expect(next.cash).toBe(w.cash-expansionCost(w));expect(next.parcels).toEqual([12,13]);
  expect(buyParcel(next,13)).toBe(next);expect(ownsCell(next,{x:36,z:24})).toBe(true);
  expect(buyParcel({...w,rank:0},13).parcels).toEqual([12]);
 });
 it('preserves legacy coordinates, bank, and entire purchased area',()=>{
  const raw={version:1,mode:'career',size:18,cash:4372,population:5,rank:2,seconds:9,city:[{x:17,z:17,kind:'house-a',rotation:1},{x:17,z:16,kind:'road',rotation:0}]};
  const w=decodeWorld(JSON.stringify(raw),'career')!;
  expect(w.version).toBe(2);expect(w.cash).toBe(raw.cash);expect(w.city).toEqual(raw.city);expect(w.parcels).toEqual([0,1,5,6]);
  expect(terrainHeight(w,17,17)).toBeCloseTo(.34);expect(ownsCell(w,{x:17,z:17})).toBe(true);
  expect(decodeWorld(JSON.stringify(w),'career')).toEqual(w);
  expect(decodeWorld(JSON.stringify({...w,parcels:[0,1,5,6,24]}),'career')).toBeNull();
 });
 it('rejects building on water while enabling road bridge decks and seamless road heights',()=>{
  const w={...initialWorld('sandbox',8721),parcels:Array.from({length:25},(_,i)=>i)};
  let wet:{x:number;z:number}|undefined;
  for(let z=1;z<59&&!wet;z++)for(let x=1;x<59;x++)if(cellTerrain(w,{x,z}).wet&&terrainHeight(w,x,z)<WATER){wet={x,z};break;}
  expect(wet).toBeDefined();const c=wet!;
  expect(placement(w,c,'house-a')).toBe('water');expect(placement(w,c,'road')).toBe('ok');expect(build(w,c,'highway').city).toHaveLength(1);
  expect(roadHeight(w,c.x,c.z)).toBeGreaterThan(WATER);
  const a=roadCorners(w,c),b=roadCorners(w,{x:c.x+1,z:c.z});expect(a[1]).toBe(b[0]);expect(a[3]).toBe(b[2]);
 });
 it('picks the plateau correctly at arbitrary camera rotation',()=>{
  const w=initialWorld('sandbox',123),cell={x:29,z:30},scale=60,width=1000,height=800,panX=17,panY=-32,turn=1.33,[c,s]=cameraBasis(turn),x=cell.x-WORLD_SIZE/2+.5,z=cell.z-WORLD_SIZE/2+.5;
  const px=width/2+panX+(x*c-z*s)*scale,py=height/2+panY+((x*s+z*c)*.5-terrainHeight(w,cell.x,cell.z)*.866)*scale;
  expect(pickTerrain(w,px,py,width,height,turn,scale,panX,panY)).toEqual(cell);
 });
});

it('builds and saves separate road levels with ramps and removes only the selected layer',()=>{
 let w=initialWorld('sandbox',41721,12);
 w=buildRoad(w,{x:2,z:5},{x:8,z:5},'road');
 w=buildRoad(w,{x:5,z:2},{x:5,z:8},'road',0,false,{level:1});
 expect(at(w.city,{x:5,z:5})?.kind).toBe('road');expect(at(w.city,{x:5,z:5,level:1})?.kind).toBe('road');
 expect(placement(w,{x:5,z:3},'house-a')).toBe('occupied');
 w=buildRoad(w,{x:5,z:1},{x:5,z:2},'road',0,false,{level:0,ramp:true});
 const ramp=at(w.city,{x:5,z:1})!;expect(ramp.ramp).toBe(1);
 expect(roadDeckCorners(w,ramp)[2]-roadCorners(w,ramp)[2]).toBeCloseTo(ROAD_LEVEL_HEIGHT);
 expect(planRoad(w,{x:5,z:1},{x:5,z:1},'road',false,0,{level:1}).valid).toBe(false);
 w=buildRoad(w,{x:6,z:5},{x:6,z:5},'road',0,false,{level:2});
 expect(decodeWorld(JSON.stringify(w),'sandbox')).toEqual(w);
 const erased=eraseArea(w,{x:5,z:5},{x:5,z:5},1);
 expect(at(erased.city,{x:5,z:5,level:1})).toBeUndefined();expect(at(erased.city,{x:5,z:5})?.kind).toBe('road');
});

it('plans ascending and descending drags atomically, including converting a straight road to a ramp',()=>{
 let w=initialWorld('sandbox',41721,12);
 w=buildRoad(w,{x:2,z:5},{x:3,z:5},'road');
 const start={x:2,z:5},end={x:8,z:5};
 const plan=planRoad(w,start,end,'road',false,0,{level:0,endLevel:2});
 expect(plan.valid).toBe(true);
 expect(plan.cells.filter(c=>c.ramp!==undefined)).toHaveLength(2);
 expect(plan.cells[0].level??0).toBe(0);
 expect(plan.cells.at(-1)?.level).toBe(2);
 const built=buildRoad(w,start,end,'road',0,false,{level:0,endLevel:2});
 expect(built).not.toBe(w);
 expect(at(built.city,{x:3,z:5})?.ramp).toBe(0);
 for(let i=0;i<plan.cells.length-1;i++){
  const lot=at(built.city,plan.cells[i])!;
  expect(cellKey(roadNeighbor(built.city,lot,0)!)).toBe(cellKey(plan.cells[i+1]));
 }
 const descent=planRoad(built,{x:8,z:5},{x:8,z:9},'road',false,0,{level:2,endLevel:0});
 expect(descent.valid).toBe(true);
 expect(descent.cells.filter(c=>c.ramp!==undefined).map(c=>c.ramp)).toEqual([3,3]);
 const down=buildRoad(built,{x:8,z:5},{x:8,z:9},'road',0,false,{level:2,endLevel:0});
 expect(at(down.city,{x:8,z:9})?.kind).toBe('road');
 expect(decodeWorld(JSON.stringify(down),'sandbox')).toEqual(down);
 expect(planRoad(w,{x:2,z:5},{x:2,z:5},'road',false,0,{level:0,endLevel:2}).valid).toBe(false);
 const junction=buildRoad(w,{x:3,z:4},{x:3,z:5},'road');
 const unsafe=planRoad(junction,{x:3,z:5},{x:4,z:5},'road',false,0,{level:0,ramp:true});
 expect(unsafe.valid).toBe(false);
});
