import {describe,it,expect} from 'vitest';
import {defaultView,centeredView,interpolateView,buildPose,removePose,projectCell,sameView} from './districtMotion';
import {groundCell} from './districtModel';
describe('District presentation motion',()=>{
 it('animates the requested direction across the four-turn wrap without jumping',()=>{
  const start={...defaultView,turn:3},end={...defaultView,turn:4};
  expect(interpolateView(start,end,0)).toEqual(start);
  expect(interpolateView(start,end,.5).turn).toBe(3.5);
  expect(interpolateView(start,end,1)).toEqual(end);
  expect(interpolateView(start,end,2)).toEqual(end);
  expect(centeredView(3.8).turn).toBe(4);
  expect(centeredView(-.7).turn).toBe(0);
  expect(centeredView(-1.99).turn).toBe(0);
  expect(centeredView(-0).turn).toBe(0);
  expect(centeredView(-2.01).turn).toBe(-4);
  expect(centeredView(-3.8).turn).toBe(-4);
  expect(sameView(centeredView(4),end)).toBe(true);
 });
 it('interpolates zoom and pan together, and allows interruption from the current view',()=>{
  const end={turn:1,zoom:2,panX:80,panY:-40};
  const midway=interpolateView(defaultView,end,.5);
  expect(midway).toEqual({turn:.5,zoom:1.5,panX:40,panY:-20});
  expect(interpolateView(midway,defaultView,0)).toEqual(midway);
  expect(interpolateView(midway,defaultView,1)).toEqual(defaultView);
 });
 it('projects and picks the same ground cell even during a rotation',()=>{
  const cell={x:7,z:3},view={turn:3.37,zoom:1.6,panX:35,panY:-47},scale=62;
  const p=projectCell(cell,18,1200,820,scale,view);
  expect(groundCell(p.x,p.y,1200,820,view.turn,scale,18,view.panX,view.panY)).toEqual(cell);
 });
 it('settles construction to the exact original model and removes it completely',()=>{
  expect(buildPose(0).scale).toBeLessThan(1);expect(buildPose(0).lift).toBeGreaterThan(0);
  expect(buildPose(1).scale).toBeCloseTo(1);expect(buildPose(1).lift).toBe(0);
  expect(removePose(0)).toEqual({scale:1,lift:0,alpha:1});
  expect(removePose(1).alpha).toBe(0);expect(removePose(1).scale).toBeLessThan(.5);
 });
});
