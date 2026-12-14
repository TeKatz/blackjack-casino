import {describe,it,expect} from 'vitest';
import {DistrictTraffic,findRoute,lanePath,trafficGraph,trafficLimit,routeTime,claimsConflict,TrafficLoadController,TRAFFIC_PRESETS} from './districtTraffic';
import {editCity,cellKey,ROAD_LEVEL_HEIGHT} from './districtModel';
import {railNetwork,railRoute,railLoop,railTrackStatus,railPlan,railDiagnostics,DistrictRail} from './districtRail';
import {waterNetwork,waterSite,shoreBerth,regionalWaterRoute,waterRoute,navigable} from './districtWaterNetwork';
import {DistrictWater,waterPlan} from './districtWater';
import {initialWorld,metrics} from './districtEconomy';
import type {City,Kind,Lot} from './districtModel';
const add=(city:City,x:number,z:number,kind:Kind)=>editCity(city,{x,z},kind);
function town():City{
 let city:City=[];
 for(let x=1;x<=9;x++)city=add(city,x,4,'road');
 city=add(city,1,3,'house-a');city=add(city,3,3,'house-b');city=add(city,7,3,'shop');
 city=add(city,9,3,'factory');city=add(city,8,5,'warehouse');return city;
}
describe('District traffic',()=>{
 it('uses shortest routes, cached results and separate connected components',()=>{
  let city=town();city=add(city,0,0,'road');const g=trafficGraph(city);
  const route=findRoute(g,'1:4','9:4');expect(route).toEqual(Array.from({length:9},(_,i)=>(i+1)+':4'));
  expect(findRoute(g,'1:4','9:4')).toBe(route);expect(findRoute(g,'1:4','0:0')).toBeNull();
  expect(trafficGraph(city)).toBe(g);
  const split=editCity(city,{x:5,z:4},'erase');expect(findRoute(trafficGraph(split),'1:4','9:4')).toBeNull();
 });
 it('keeps opposite directions in distinct lanes and connects curved segments',()=>{
  const g=trafficGraph(town());
  const forward=lanePath(g,findRoute(g,'1:4','9:4')!),back=lanePath(g,findRoute(g,'9:4','1:4')!);
  expect(forward[4].claim).not.toBe(back[4].claim);
  expect(forward[4].points[6].z).toBeGreaterThan(4);expect(back[4].points[6].z).toBeLessThan(4);
  let c:City=[];c=add(c,2,2,'road');c=add(c,3,2,'road');c=add(c,3,3,'road');
  const graph=trafficGraph(c),segments=lanePath(graph,findRoute(graph,'2:2','3:3')!);
  const reverse=lanePath(graph,findRoute(graph,'3:3','2:2')!);
  expect(segments[1].claim).toBe('3:2|0,1');
  expect(reverse[1].claim).toBe('3:2|-1,0');
  // Both directions use their own curved lane, including trips starting/ending at the bend.
  expect(lanePath(graph,['3:2','3:3'])[0].claim).toBe(segments[1].claim);
  expect(lanePath(graph,['2:2','3:2'])[1].claim).toBe(segments[1].claim);
  const mid=segments[1].points[6],fromBend=lanePath(graph,['3:2','3:3'])[0],toBend=lanePath(graph,['2:2','3:2'])[1];
  expect(fromBend.points[0]).toEqual(mid);expect(toBend.points.at(-1)).toEqual(mid);
  const junction=trafficGraph(add(c,4,2,'road'));
  const first=lanePath(junction,['2:2','3:2','3:3'])[1].claim;
  const second=lanePath(junction,['3:3','3:2','2:2'])[1].claim;
  expect(first).toBe('3:2|1,0>0,1');
  expect(second).toBe('3:2|0,-1>-1,0');
  expect(claimsConflict(first,second)).toBe(false);
  for(let i=1;i<segments.length;i++){const a=segments[i-1].points.at(-1)!,b=segments[i].points[0];expect(a.x).toBeCloseTo(b.x);expect(a.z).toBeCloseTo(b.z);}
  expect(lanePath(graph,['2:2'])).toEqual([]);
 });
 it('allows opposing vehicles on a simple bend without exclusive junction blocking',()=>{
  let city:City=[];
  for(let x=1;x<=6;x++)city=add(city,x,3,'road');
  for(let z=4;z<=8;z++)city=add(city,6,z,'road');
  city=add(city,1,2,'house-a');city=add(city,2,2,'house-b');
  city=add(city,7,8,'shop');city=add(city,7,7,'factory');
  const sim=new DistrictTraffic();let simultaneous=false;
  for(let now=0;now<=90000;now+=50){
   const cars=sim.advance(now,city,120,true,false).filter(v=>Math.round(v.x)===6&&Math.round(v.z)===3);
   for(const a of cars)for(const b of cars){
    if(a.id>=b.id)continue;
    const separation=Math.abs(((a.turn-b.turn+6)%4)-2);
    if(separation>1.3)simultaneous=true;
   }
  }
  expect(sim.stats.completed).toBeGreaterThan(0);
  expect(simultaneous).toBe(true);
 });
 it('allows independent straight and turning movements while protecting crossings and merges',()=>{
  let city:City=[];
  for(let x=1;x<=9;x++)city=add(city,x,4,'road');
  for(let z=1;z<=8;z++)if(z!==4)city=add(city,5,z,'road');
  const g=trafficGraph(city);
  const movement=(a:string,b:string)=>lanePath(g,[a,'5:4',b])[1].claim;
  const east=movement('4:4','6:4'),west=movement('6:4','4:4');
  const right=movement('4:4','5:5'),left=movement('4:4','5:3');
  const north=movement('5:5','5:3'),merge=movement('5:3','6:4');
  expect(claimsConflict(east,west)).toBe(false);
  expect(claimsConflict(right,west)).toBe(false);
  expect(claimsConflict(left,west)).toBe(true);
  expect(claimsConflict(east,north)).toBe(true);
  expect(claimsConflict(east,merge)).toBe(true);
  expect(claimsConflict(east,right)).toBe(true);
  expect(claimsConflict(east,east)).toBe(true);
  expect(claimsConflict(west,right)).toBe(false);
  expect(claimsConflict(east,'6:4|junction')).toBe(false);
 });
 it.each([['8:4','2:4'],['5:8','2:4']] as const)('lets opposing freight trucks pass compatible movements (%s to %s)',(firstEnd,secondEnd)=>{
  let city:City=[];for(let x=1;x<=9;x++)city=add(city,x,4,'road');
  for(let z=1;z<=8;z++)if(z!==4)city=add(city,5,z,'road');
  const g=trafficGraph(city),sim=new DistrictTraffic();let dispatched=0,arrived=0,simultaneous=false;
  // Offset the second approach for the shorter right-turn curve, ensuring actual overlap.
  const routes=[findRoute(g,'2:4',firstEnd)!,findRoute(g,firstEnd==='5:8'?'7:4':'8:4',secondEnd)!];
  for(let now=0;now<20000;now+=50){
   const poses=sim.advance(now,city,120,true,false,{next:()=>{
    if(dispatched>=2)return null;const route=routes[dispatched++],origin={...g.roads.get(route[0])!.cell,kind:'road' as const,rotation:0},destination={...g.roads.get(route[route.length-1])!.cell,kind:'road' as const,rotation:0};
    return {origin,destination,route,kind:'truck' as const,cargo:{from:null,to:null,fromKind:null,toKind:null,good:'food' as const,amount:12}};
   },arrived:()=>{arrived++;}},false);
   const crossing=poses.filter(v=>Math.round(v.x)===5&&Math.round(v.z)===4);
   if(crossing.length===2){simultaneous=true;expect(Math.hypot(crossing[0].x-crossing[1].x,crossing[0].z-crossing[1].z)).toBeGreaterThan(.27);}
  }
  expect(simultaneous).toBe(true);expect(arrived).toBe(2);expect(sim.freightStats.cancelled).toBe(0);
 });
 it('simulates and completes representative trips and stays on roads',()=>{
  const city=town(),t=new DistrictTraffic(),g=trafficGraph(city);let moving=false;
  for(let now=0;now<=90000;now+=50){
   const poses=t.advance(now,city,120,true,false);
   if(poses.length)moving=true;
   expect(poses.length).toBeLessThanOrEqual(trafficLimit(120,g.roads.size,g.homes.length+g.work.length));
   for(const p of poses){
    expect([p.x,p.z,p.turn].every(Number.isFinite)).toBe(true);
    expect(g.roads.has(cellKey({x:Math.round(p.x),z:Math.round(p.z)}))).toBe(true);
   }
  }
  expect(moving).toBe(true);expect(t.stats.completed).toBeGreaterThan(0);
 });
 it('pauses, resumes without catching up, and safely removes trips when roads vanish',()=>{
  const city=town(),t=new DistrictTraffic();
  for(let now=0;now<=5000;now+=50)t.advance(now,city,120,true,false);
  const p=t.advance(5050,city,120,true,true);expect(p.length).toBeGreaterThan(0);
  expect(t.advance(30000,city,120,true,true)).toEqual(p);
  expect(t.advance(31000,city,120,true,false)).toEqual(p);
  const disconnected=city.filter(l=>l.kind!=='road');
  expect(t.advance(31050,disconnected,120,true,false)).toEqual([]);
  expect(t.stats.cancelled).toBeGreaterThan(0);expect(t.active).toBe(false);
  expect(t.advance(31100,city,120,false,false)).toEqual([]);
 });
 it('recomputes route connections on road changes, including while a vehicle is arriving',()=>{
  let city=town(),t=new DistrictTraffic();
  for(let now=0;now<20000;now+=50){
   if(now%500===0)city=now%1000===0?add(city,5,5,'road'):editCity(city,{x:5,z:5},'erase');
   const p=t.advance(now,city,120,true,false);expect(p.every(v=>Number.isFinite(v.x)&&Number.isFinite(v.z))).toBe(true);
  }
  expect(t.stats.completed).toBeGreaterThan(0);
 });
 it('prefers a longer faster highway and excludes direct highway building access',()=>{
  let city:City=[];
  for(let x=1;x<=9;x++)city=add(city,x,5,'country-road');
  for(let x=1;x<=9;x++)city=add(city,x,3,'highway');
  city=add(city,1,4,'avenue');city=add(city,9,4,'avenue');
  city=add(city,5,2,'house-a');city=add(city,1,6,'house-b');city=add(city,9,6,'shop');
  const graph=trafficGraph(city),route=findRoute(graph,'1:5','9:5')!;
  expect(route).toContain('5:3');expect(route.length).toBeGreaterThan(9);
  expect(routeTime(graph,route)).toBeLessThan(routeTime(graph,Array.from({length:9},(_,i)=>(i+1)+':5')));
  expect(graph.homes.some(s=>s.lot.x===5&&s.lot.z===2)).toBe(false);
  expect(lanePath(graph,route).some(s=>s.speed===2.4)).toBe(true);
 });
 it('has a bounded traffic budget even for large cities',()=>{
  expect(trafficLimit(100000,1000,1000)).toBe(250);
  expect(trafficLimit(100000,1000,1000,'performance')).toBe(120);
  expect(trafficLimit(100000,1000,1000,'high')).toBe(400);
  expect(trafficLimit(100000,1000,1000,'experimental')).toBe(600);
  expect(trafficLimit(4000,1000,1000)).toBeGreaterThan(200);
  expect(trafficLimit(120,100,100)).toBe(10);
  const load=new TrafficLoadController();
  for(let i=0;i<80;i++)load.sample(50,12);
  expect(load.scale).toBeLessThan(1);const reduced=load.scale;
  for(let i=0;i<1000;i++)load.sample(16,1);
  expect(load.scale).toBeGreaterThan(reduced);
  expect(load.scale).toBeLessThanOrEqual(1);
  const sim=new DistrictTraffic(),city=town();
  sim.advance(0,city,100000,true,false,undefined,true,undefined,undefined,[],new Set(),'experimental');
  expect(sim.capacity.maximum).toBe(TRAFFIC_PRESETS.experimental.max);
  expect(sim.capacity.target).toBeLessThanOrEqual(sim.capacity.maximum);
  expect(trafficLimit(1000,0,1000)).toBe(0);
  expect(trafficLimit(1000,100,0)).toBe(0);
 });
});

it('keeps perpendicular rail and road graphs separate at a crossing and routes a branch',()=>{
 const city:City=[...Array.from({length:9},(_,i)=>({x:i+1,z:4,kind:'road' as const,rotation:0,...(i===4?{rail:0 as const}:{})})),...Array.from({length:7},(_,i)=>i+1).filter(z=>z!==4).map(z=>({x:5,z,kind:'rail-track' as const,rotation:0})),{x:6,z:6,kind:'rail-track',rotation:0},{x:7,z:6,kind:'rail-track',rotation:0},{x:4,z:2,kind:'passenger-station',rotation:0},{x:3,z:2,kind:'road',rotation:0},{x:6,z:7,kind:'passenger-station',rotation:0},{x:7,z:7,kind:'road',rotation:0}];
 const graph=trafficGraph(city),rail=railNetwork(city,12);
 expect(graph.roads.get('5:4')!.neighbors.sort()).toEqual(['4:4','6:4']);
 expect(rail.tracks.get('5:4')!.neighbors.sort()).toEqual(['5:3','5:5']);
 expect(rail.tracks.get('5:6')!.neighbors).toHaveLength(3);
 expect(findRoute(graph,'1:4','9:4')).toHaveLength(9);
 const a=rail.stations.find(s=>s.key==='4:2')!,b=rail.stations.find(s=>s.key==='6:7')!;
 expect(railRoute(rail,a,b)?.map(cellKey)).toEqual(['5:2','5:3','5:4','5:5','5:6','5:7']);
});

it('connects a station platform only on its longitudinal axis',()=>{
 const city:City=[{x:5,z:5,kind:'passenger-station',rotation:0},{x:5,z:4,kind:'rail-track',rotation:1,platform:true},{x:4,z:4,kind:'rail-track',rotation:1},{x:6,z:4,kind:'rail-track',rotation:1},{x:5,z:3,kind:'rail-track',rotation:0},{x:5,z:6,kind:'road',rotation:0}];
 const network=railNetwork(city,12);
 expect(network.tracks.get('5:4')?.neighbors.sort()).toEqual(['4:4','6:4']);
 expect(network.stations.find(s=>s.key==='5:5')?.tracks).toEqual(['5:4']);
});

it('validates a circuit, keeps the full train visible during station stops, and invalidates a broken return path',()=>{
 const straight:City=[{x:3,z:5,kind:'passenger-station',rotation:0},{x:3,z:4,kind:'rail-track',rotation:1,platform:true},{x:7,z:5,kind:'passenger-station',rotation:0},{x:7,z:4,kind:'rail-track',rotation:1,platform:true},...Array.from({length:7},(_,i)=>i+2).filter(x=>x!==3&&x!==7).map(x=>({x,z:4,kind:'rail-track' as const,rotation:1})),...Array.from({length:7},(_,i)=>({x:i+2,z:6,kind:'road' as const,rotation:0}))];
 const city:City=[...straight,...[2,8].flatMap(x=>[2,3].map(z=>({x,z,kind:'rail-track' as const,rotation:0}))),...Array.from({length:5},(_,i)=>({x:i+3,z:2,kind:'rail-track' as const,rotation:1}))];
 const w={...initialWorld('sandbox',41721,12),city};
 const m=metrics(w),operational={...m,population:{...m.population,staffing:new Map([['3:5',1],['7:5',1]])},utilities:{...m.utilities,lots:new Map([['3:5',{power:1,water:1}],['7:5',{power:1,water:1}]])}};
 const plan=railPlan(w,operational),n=plan.network;
 const a=n.stations.find(s=>s.key==='3:5')!,b=n.stations.find(s=>s.key==='7:5')!;
 expect(railLoop(n,a,b)).toHaveLength(16); // 7 + 7 + 2 side tiles
 expect(plan.lines).toHaveLength(1);expect(plan.lines[0].riders).toBe(0);
 expect(railDiagnostics(w,operational,plan).map(s=>s.status)).toEqual(['empty-service','empty-service']);
 expect(railTrackStatus(n,{x:5,z:2})).toBe('loop');
 const simulation=new DistrictRail();let spawned=false,stationary=0,last='',min=2;
 for(let now=0;now<35000;now+=100){const poses=simulation.advance(now,w,plan,true,false,[],()=>false);if(poses.length)spawned=true;if(spawned){min=Math.min(min,poses.length);const sig=JSON.stringify(poses);if(sig===last)stationary++;last=sig;}}
 expect(spawned).toBe(true);expect(min).toBe(2);expect(stationary).toBeGreaterThan(20);expect(simulation.stats.completed).toBeGreaterThan(2);expect(simulation.stats.riders).toBe(0);
 const broken={...w,city:city.filter(l=>cellKey(l)!=='5:2')},invalid=railPlan(broken,operational);
 expect(invalid.lines).toHaveLength(0);expect(railDiagnostics(broken,operational,invalid).every(s=>!s.routeValid&&s.status==='open-loop')).toBe(true);
 expect(simulation.advance(35100,broken,invalid,true,false,[],()=>false)).toEqual([]);
 const repaired=railPlan(w,operational);expect(repaired.lines).toHaveLength(1);
 expect(railDiagnostics(w,m,railPlan(w,m)).some(s=>s.status==='staff')).toBe(true);
});

it('distinguishes a landlocked lake from a regional waterway and keeps ferry service on navigable water',()=>{
 const w={...initialWorld('sandbox',41721,12),parcels:Array.from({length:25},(_,i)=>i)};
 const buoy:City=[{x:0,z:0,kind:'navigation-buoy',rotation:0}];
 const network=waterNetwork(buoy,w),sites:Lot[]=[];
 for(let z=1;z<w.size-1;z++)for(let x=1;x<w.size-1;x++)for(let rotation=0;rotation<4;rotation++){
  const lot:Lot={x,z,kind:'ferry-terminal',rotation};if(waterSite(w,lot))sites.push(lot);
 }
 const connected=sites.map(lot=>({lot,berth:shoreBerth(w,lot)!})).filter(s=>network.tiles.has(cellKey(s.berth)));
 const inland=connected.filter(s=>!network.gateways.has(network.tiles.get(cellKey(s.berth))!.component));
 const regional=connected.find(s=>network.gateways.has(network.tiles.get(cellKey(s.berth))!.component));
 expect(inland.length).toBeGreaterThan(1);expect(regional).toBeDefined();
 const a=inland[0],b=inland.find(s=>Math.abs(s.lot.x-a.lot.x)+Math.abs(s.lot.z-a.lot.z)>4&&!!waterRoute(network,a.berth,s.berth))!;
 expect(b).toBeDefined();
 const path=waterRoute(network,a.berth,b.berth)!;expect(path.every(c=>navigable(w,c))).toBe(true);
 const harbor=(s:typeof a)=>({lot:{...s.lot,kind:'cargo-harbor' as const},key:cellKey(s.lot),berth:s.berth,component:network.tiles.get(cellKey(s.berth))!.component,roadGroups:[]});
 expect(regionalWaterRoute(network,harbor(a))).toBeNull();expect(regionalWaterRoute(network,harbor(regional!))).not.toBeNull();
 const roads:City=[a,b].map(s=>{const dx=Math.sign(s.berth.x-s.lot.x),dz=Math.sign(s.berth.z-s.lot.z);return {x:s.lot.x-dx,z:s.lot.z-dz,kind:'road' as const,rotation:0};});
 const city:City=[a.lot,b.lot,...roads],world={...w,city},m=metrics(world),keys=[cellKey(a.lot),cellKey(b.lot)];
 const operational={...m,population:{...m.population,staffing:new Map(keys.map(k=>[k,1]))},utilities:{...m.utilities,lots:new Map(keys.map(k=>[k,{power:1,water:1}]))}};
 const plan=waterPlan(world,operational);expect(plan.lines).toHaveLength(1);
 const sim=new DistrictWater();let spawned=false,stationary=0,last='';
 for(let now=0;now<60000;now+=200){const poses=sim.advance(now,world,plan,true,false,[],()=>false);if(poses.length){spawned=true;const sig=poses.map(p=>p.x+':'+p.z).join();if(sig===last)stationary++;last=sig;expect(poses.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.z))).toBe(true);}else if(spawned)throw Error('Local ferry despawned');}
 expect(spawned).toBe(true);expect(stationary).toBeGreaterThan(5);expect(sim.stats.completed).toBeGreaterThan(0);expect(sim.stats.riders).toBe(0);
});

it('keeps overpass traffic independent and connects different road levels only through ramps',()=>{
 const road=(x:number,z:number,level?:1|2,ramp?:0|1|2|3):Lot=>({x,z,kind:'road',rotation:0,...(level?{level}:{}),...(ramp!==undefined?{ramp}:{})});
 const lower:City=[road(1,4),road(2,4),road(3,4),road(4,4),road(5,4)];
 const upper:City=[road(3,2,1),road(3,3,1),road(3,4,1),road(3,5,1)];
 const split=trafficGraph([...lower,...upper]);
 expect(findRoute(split,'1:4','3:2:1')).toBeNull();
 expect(claimsConflict('3:4|junction','3:4:1|junction')).toBe(false);
 const c:City=[...lower,...upper,road(3,6,undefined,3),road(3,7),road(2,7),road(1,7),road(1,6),road(1,5),road(3,1,1,3),road(3,0,2)];
 const g=trafficGraph(c),route=findRoute(g,'1:4','3:0:2')!;
 expect(route).toContain('3:6');expect(route).toContain('3:4:1');expect(route).toContain('3:1:1');
 const path=lanePath(g,route);for(let i=1;i<path.length;i++)expect(path[i-1].elevations.at(-1)).toBeCloseTo(path[i].elevations[0]);
 expect(path.find(p=>p.key==='3:6')!.elevations.at(-1)).toBeCloseTo(ROAD_LEVEL_HEIGHT);
 expect(path.find(p=>p.key==='3:1:1')!.elevations.at(-1)).toBeCloseTo(ROAD_LEVEL_HEIGHT*2);
});
