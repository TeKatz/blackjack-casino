import {describe,it,expect} from 'vitest';
import {build,buildRoad,planRoad,changeTax,canExpand,decodeWorld,expand,initialWorld,loadWorld,metrics,saveWorld,tick} from './districtEconomy';
import {BUILDINGS,roadShape,roadMask,cellKey,groundCell,cameraBasis} from './districtModel';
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
 it('links output, inputs, stocks, retail and tax settings without risking insolvency',()=>{
  let w=initialWorld('sandbox',41721,12);
  for(const [x,z,k] of [[1,1,'house-g'],[2,1,'workshop'],[3,1,'shop'],[4,1,'warehouse']] as const)w=build(w,{x,z},k);
  w={...w,population:60};const m=metrics(w).market;
  expect(m.goods.food.production).toBeGreaterThan(0);expect(m.goods.industrial.imports).toBeGreaterThan(0);
  expect(m.goods.food.sold).toBeGreaterThan(0);expect(m.storage).toBeGreaterThan(40);
  expect(m.finance.net).toBeGreaterThanOrEqual(15);
  const taxed=changeTax(w,'residential',15);expect(metrics(taxed).market.finance.residential).toBeGreaterThan(m.finance.residential);
  const next=tick(taxed,5);expect(next.market).toBeDefined();expect(decodeWorld(JSON.stringify(next),'sandbox')).toEqual(next);
 });
});
