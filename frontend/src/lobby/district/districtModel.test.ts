import {DEFAULT_KEYS,readDistrictKeys,rebindDistrictKey} from './districtControls';
import {meshBounds,renderLod,simplifyRenderMesh,supportsRenderLod} from './districtRenderLod';
import {originalModel,originalModelIds} from './districtOriginalModels';
import {describe,it,expect} from 'vitest';
import {BUILDINGS,editCity,groundCell,cameraBasis,GRID,parseObj,MODELS,visualModel,visualVariantCount,cellKey} from './districtModel';
import type {City,Lot} from './districtModel';
import {urbanAppearance,urbanComplexAt} from './districtArchitecture';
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
  const remapped=rebindDistrictKey({...DEFAULT_KEYS},'panUp','a');expect(remapped.panUp).toBe('a');expect(remapped.panLeft).toBe('w');expect(readDistrictKeys(remapped)).toEqual(remapped);expect(readDistrictKeys({})).toEqual(DEFAULT_KEYS);
 });
 it('triangulates textured OBJ faces and normalizes footprint',()=>{
  const data=parseObj('v 0 0 0\nv 2 0 0\nv 2 0 2\nv 0 0 2\nvt 0 0\nvt 1 0\nvt 1 1\nvt 0 1\nf 1/1 2/2 3/3 4/4');
  expect(data.length).toBe(48);expect([...data].every(Number.isFinite)).toBe(true);expect(data[0]).toBeCloseTo(-.47);expect(()=>parseObj('')).toThrow();
  expect([renderLod(60),renderLod(24),renderLod(8)]).toEqual([0,1,2]);
  let full=0,reduced=0;
  for(const id of originalModelIds){
   const model=originalModel(id)!;expect(model.mesh.length,id).toBeGreaterThan(0);
   expect(model.mesh.length%24,id).toBe(0);
   expect(model.mesh.length/24,id).toBeLessThan(6000);
   for(let i=0;i<model.mesh.length;i+=8){
    const x=model.mesh[i],y=model.mesh[i+1],z=model.mesh[i+2];
    if(!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(z)||Math.abs(x)>.50001||Math.abs(z)>.50001||y<-.00001)throw Error('Invalid original mesh bounds: '+id);
   }
   expect(originalModel(id),id).toBe(model);
   if(supportsRenderLod(id,'original')){const bounds=meshBounds(model.mesh),middle=simplifyRenderMesh(model.mesh,1,bounds),far=simplifyRenderMesh(model.mesh,2,bounds);full+=model.mesh.length;reduced+=Math.min(middle.length,far.length);for(const data of [middle,far]){expect(data.length%24,id).toBe(0);expect(data.length,id).toBeLessThanOrEqual(model.mesh.length);expect(data.every(Number.isFinite),id).toBe(true);}}
  
  }
  expect(reduced).toBeLessThan(full);
 });
});

it('uses stable seeded urban variants and assembles disjoint visual complexes without changing the lots',()=>{
 const models=new Set(MODELS.map(m=>m.id));
 for(const kind of ['apartment-tower','residential-skyscraper','office-tower','business-skyscraper','factory','shop'] as const){
  const variants=new Set<string>(),sizes=new Set<number>();
  for(let x=0;x<40;x++){
   const lot:Lot={x,z:12,kind,rotation:0,developer:true};
   const model=visualModel(lot,41721),appearance=urbanAppearance(lot,41721)!;
   expect(models.has(model)).toBe(true);
   expect(visualModel({...lot},41721)).toBe(model);
   expect(urbanAppearance({...lot},41721)).toEqual(appearance);
   variants.add(model);sizes.add(appearance.scale);
  }
  expect(visualVariantCount(kind)).toBeGreaterThanOrEqual(3);
  expect(variants.size).toBeGreaterThanOrEqual(3);
  expect(sizes.size).toBe(3);
 }
 const city:City=Array.from({length:64},(_,i):Lot=>({x:i%8,z:Math.floor(i/8),kind:'residential-skyscraper',rotation:0,developer:true}));
 const index=new Map(city.map(l=>[cellKey(l),l])),seen=new Set<string>();
 const groups=city.flatMap(l=>{const group=urbanComplexAt(index,l,41721);return group?[group]:[];});
 expect(groups.length).toBeGreaterThan(0);
 for(const group of groups){
  expect(group.members).toHaveLength(4);expect(models.has(group.model)).toBe(true);
  for(const member of group.members){const key=cellKey(member);expect(seen.has(key)).toBe(false);seen.add(key);}
  const missing=new Map(index);missing.delete(cellKey(group.members[3]));
  expect(urbanComplexAt(missing,group.members[0],41721)).toBeNull();
 }
 expect(city).toHaveLength(64);
 expect(city.every(l=>l.kind==='residential-skyscraper')).toBe(true);
});
