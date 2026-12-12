import {describe,it,expect} from 'vitest';
import {BUILDINGS,editCity,groundCell,cameraBasis,GRID,parseObj} from './districtModel';
import type {City} from './districtModel';
describe('Midnight District prototype',()=>{
 it('places each model, rejects occupied/outside lots, and removes only selected lots',()=>{
  let city:City=[];for(let i=0;i<BUILDINGS.length;i++)city=editCity(city,{x:i%GRID,z:Math.floor(i/GRID)},BUILDINGS[i].id,-1);
  expect(city).toHaveLength(BUILDINGS.length);expect(city.every(l=>l.rotation===3)).toBe(true);
  expect(editCity(city,{x:0,z:0},'tree')).toBe(city);expect(editCity(city,{x:GRID,z:0},'tree')).toBe(city);
  expect(editCity(city,{x:1,z:0},'erase')).toHaveLength(BUILDINGS.length-1);expect(editCity(city,{x:10,z:10},'erase')).toBe(city);
 });
 it('picks the projected ground center in all four camera orientations',()=>{
  const scale=40,w=900,h=600;
  for(let turn=0;turn<4;turn++){const [c,s]=cameraBasis(turn),x=2.5-GRID/2,z=8.5-GRID/2;
   expect(groundCell(w/2+(x*c-z*s)*scale,h/2+(x*s+z*c)*scale*.5,w,h,turn,scale)).toEqual({x:2,z:8});}
  expect(groundCell(-900,-900,w,h,0,scale)).toBeNull();
 });
 it('triangulates textured OBJ faces and normalizes footprint',()=>{
  const data=parseObj('v 0 0 0\nv 2 0 0\nv 2 0 2\nv 0 0 2\nvt 0 0\nvt 1 0\nvt 1 1\nvt 0 1\nf 1/1 2/2 3/3 4/4');
  expect(data.length).toBe(48);expect([...data].every(Number.isFinite)).toBe(true);expect(data[0]).toBeCloseTo(-.47);expect(()=>parseObj('')).toThrow();
 });
});
