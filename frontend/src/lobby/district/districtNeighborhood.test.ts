import {describe,it,expect} from 'vitest';
import {analyzeCity,lotDetails,frontage,influence,jobsFor} from './districtNeighborhood';
import {build,initialWorld,metrics,decodeWorld,tick} from './districtEconomy';
import {cellKey} from './districtModel';
import type {World} from './districtEconomy';
import type {Kind} from './districtModel';
const add=(w:World,x:number,z:number,kind:Kind)=>build(w,{x,z},kind);
const n=(w:World,x:number,z:number)=>analyzeCity(w.city).lots.get(cellKey({x,z}))!;
describe('District neighborhoods',()=>{
 it('joins orthogonal lots, removes shared borders, and splits after demolition',()=>{
  let w=initialWorld('sandbox',41721,12);w=add(w,1,1,'house-a');w=add(w,2,1,'house-b');w=add(w,3,1,'house-c');w=add(w,4,2,'house-e');
  const layout=analyzeCity(w.city);expect(layout.counts.residential).toBe(2);expect(layout.components.get('1:1')).toBe(3);expect(n(w,2,1).same).toBe(2);
  expect(lotDetails(n(w,2,1)).filter(d=>d.surface==='fence')).toHaveLength(2);
  expect(analyzeCity(w.city)).toBe(layout);
  w=build(w,{x:2,z:1},'erase');expect(analyzeCity(w.city).counts.residential).toBe(3);expect(n(w,1,1).same).toBe(0);
  expect(lotDetails(n(w,1,1)).filter(d=>d.surface==='fence')).toHaveLength(4);
 });
 it('creates a road access instead of a fence and adjusts frontage',()=>{
  let w=add(initialWorld('sandbox',41721,12),3,3,'house-a');expect(frontage(n(w,3,3))).toBe(0);
  w=add(w,4,3,'road');const home=n(w,3,3);
  expect(home.sides[0]).toBe('infrastructure');expect(frontage(home)).toBe(3);
  expect(lotDetails(home).filter(d=>d.surface==='path')).toHaveLength(2);
  expect(lotDetails(home).filter(d=>d.surface==='fence')).toHaveLength(3);
 });
 it('creates continuous industrial paving, no internal fences, and a distinct zone layer',()=>{
  let w=add(initialWorld('sandbox',41721,12),4,4,'factory');w=add(w,5,4,'warehouse');
  const a=n(w,4,4),b=n(w,5,4);
  expect(a.same).toBe(1);expect(b.same).toBe(1);expect(a.industrialBonus).toBeCloseTo(.14);
  expect(lotDetails(a).filter(d=>d.surface==='industrialFence')).toHaveLength(3);
  expect(lotDetails(a)[0].surface).toBe('concrete');expect(lotDetails(a,true)[0].surface).toBe('industrialZone');
 });
 it('industrial production requires inputs and logistics clustering remains bounded',()=>{
  let w=add(initialWorld('sandbox',41721,12),4,4,'factory');expect(metrics(w).industryIncome).toBe(0);
  w=add(w,4,5,'road');w=add(w,0,0,'house-g');w={...w,population:80};
  const base=metrics(w);expect(base.jobs).toBe(jobsFor('factory'));expect(base.industryIncome).toBe(0);
  w=add(w,5,4,'tank');expect(metrics(w).industryIncome).toBe(0);expect(n(w,4,4).industrialBonus).toBeGreaterThan(0);expect(metrics(w).jobs).toBe(base.jobs);
  expect(n(w,4,4).industrialBonus).toBeLessThanOrEqual(.4);
 });
 it('industry lowers nearby happiness without eviction; nature mitigates it',()=>{
  let w=add(initialWorld('sandbox',41721,12),2,2,'house-a');const base=metrics(w);
  w=add(w,3,2,'factory');expect(metrics(w).happiness).toBeLessThan(base.happiness);
  expect(influence(n(w,2,2).lot,n(w,3,2).lot)).toBe('negative');
  w=add(w,2,3,'park');expect(metrics(w).happiness).toBeGreaterThan(base.happiness);
  expect(influence(n(w,2,2).lot,n(w,2,3).lot)).toBe('positive');
  expect(tick({...w,population:5},5).population).toBeGreaterThanOrEqual(5);
 });
 it('round-trips migrated and new lots, with no zone data persisted',()=>{
  let w=add(initialWorld('career',41721,12),0,0,'house-a');w={...w,population:7};
  expect(decodeWorld(JSON.stringify(w),'career')).toEqual(w);
  let s=add(initialWorld('sandbox',41721,12),0,0,'large-factory');s=add(s,1,0,'house-g');
  expect(decodeWorld(JSON.stringify(s),'sandbox')).toEqual(s);
 });
});
