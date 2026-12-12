import {describe,it,expect} from 'vitest';
import {initialWorld,build,placement,buyParcel,canBuyParcel,decodeWorld,expansionCost,ownsCell} from './districtEconomy';
import {WORLD_SIZE,START_PARCEL,WATER,terrainHeight,terrainBlend,terrainNormal,cellTerrain,roadHeight,roadCorners,pickTerrain,parcelOf} from './districtTerrain';
import {cameraBasis} from './districtModel';
describe('Beyond the Horizon',()=>{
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
