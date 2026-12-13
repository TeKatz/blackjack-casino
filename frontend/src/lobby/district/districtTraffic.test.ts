import {describe,it,expect} from 'vitest';
import {DistrictTraffic,findRoute,lanePath,trafficGraph,trafficLimit,routeTime,claimsConflict} from './districtTraffic';
import {editCity,cellKey} from './districtModel';
import {railNetwork,railRoute,railPlan,railDiagnostics,DistrictRail} from './districtRail';
import {initialWorld,metrics} from './districtEconomy';
import type {City,Kind} from './districtModel';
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
  expect(trafficLimit(100000,1000,1000)).toBe(80);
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

it('runs an empty basic passenger service on an operational rail line without inventing riders',()=>{
 const city:City=[{x:2,z:5,kind:'passenger-station',rotation:0},{x:2,z:4,kind:'rail-track',rotation:1,platform:true},{x:8,z:5,kind:'passenger-station',rotation:0},{x:8,z:4,kind:'rail-track',rotation:1,platform:true},...Array.from({length:5},(_,i)=>({x:i+3,z:4,kind:'rail-track' as const,rotation:1})),...Array.from({length:7},(_,i)=>({x:i+2,z:6,kind:'road' as const,rotation:0}))];
 const w={...initialWorld('sandbox',41721,12),city};
 const m=metrics(w),operational={...m,population:{...m.population,staffing:new Map([['2:5',1],['8:5',1]])},utilities:{...m.utilities,lots:new Map([['2:5',{power:1,water:1}],['8:5',{power:1,water:1}]])}};
 const plan=railPlan(w,operational);
 expect(plan.lines).toHaveLength(1);expect(plan.lines[0].riders).toBe(0);
 expect(railDiagnostics(w,operational,plan).map(s=>s.status)).toEqual(['empty-service','empty-service']);
 const simulation=new DistrictRail();let visible=false;
 for(let now=0;now<16000;now+=100){const poses=simulation.advance(now,w,plan,true,false,[],()=>false);visible||=poses.length>0;}
 expect(visible).toBe(true);expect(simulation.stats.completed).toBeGreaterThan(0);expect(simulation.stats.riders).toBe(0);
 expect(railDiagnostics(w,m,railPlan(w,m)).some(s=>s.status==='staff')).toBe(true);
});
