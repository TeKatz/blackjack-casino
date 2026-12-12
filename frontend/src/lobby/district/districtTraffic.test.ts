import {describe,it,expect} from 'vitest';
import {DistrictTraffic,findRoute,lanePath,trafficGraph,trafficLimit} from './districtTraffic';
import {editCity,cellKey} from './districtModel';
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
  expect(segments[1].claim).toBe('3:2|junction');
  for(let i=1;i<segments.length;i++){const a=segments[i-1].points.at(-1)!,b=segments[i].points[0];expect(a.x).toBeCloseTo(b.x);expect(a.z).toBeCloseTo(b.z);}
  expect(lanePath(graph,['2:2'])).toEqual([]);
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
 it('has a bounded traffic budget even for large cities',()=>{
  expect(trafficLimit(100000,1000,1000)).toBe(80);
  expect(trafficLimit(1000,0,1000)).toBe(0);
  expect(trafficLimit(1000,100,0)).toBe(0);
 });
});
