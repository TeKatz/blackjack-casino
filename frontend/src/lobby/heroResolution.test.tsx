import {describe,expect,it} from 'vitest';
import {HERO_IMAGE_WIDTH,HERO_IMAGE_HEIGHT,HERO_OVERSCAN,HERO_PLANES,heroCoverWidth,heroPointerTarget} from './heroResolution';

describe('native-resolution hero geometry',()=>{
 it('preserves the native 3:1 crop and unique layer depth',()=>{
  expect([HERO_IMAGE_WIDTH,HERO_IMAGE_HEIGHT]).toEqual([2172,724]);
  expect(HERO_PLANES).toHaveLength(4);
  expect(new Set(HERO_PLANES.map(p=>p.x)).size).toBe(4);
 });
 it('covers both dimensions even at every pointer extreme, including narrow and ultra-wide banners',()=>{
  for(const [w,h] of [[1032,346],[1380,460],[1600,230],[480,300],[300,500],[1920,300],[0,0]]){
   const width=heroCoverWidth(w,h),height=width*HERO_IMAGE_HEIGHT/HERO_IMAGE_WIDTH;
   expect(width).toBeGreaterThanOrEqual(w+HERO_OVERSCAN);
   expect(height+.00001).toBeGreaterThanOrEqual(h+HERO_OVERSCAN);
   for(const [x,y] of [[0,0],[w,h],[-100,h+100],[w+100,-100]]){
    const t=heroPointerTarget(x,y,w,h);
    for(const plane of HERO_PLANES){
     expect((width-w)/2).toBeGreaterThan(Math.abs(t.x*plane.x));
     expect((height-h)/2).toBeGreaterThan(Math.abs(t.y*plane.y));
    }
   }
  }
 });
 it('clamps pointer values and resets to center',()=>{
  expect(heroPointerTarget(-999,9999,100,100)).toEqual({x:-8,y:6});
  expect(heroPointerTarget(50,50,100,100)).toEqual({x:0,y:0});
 });
});
