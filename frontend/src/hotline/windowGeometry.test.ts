import {describe,it,expect} from 'vitest';
import {fitWindow,moveWindow,resizeWindow,resizeEdges,windowSize} from './windowGeometry';
const bounds={width:1000,height:700};
const rect={x:100,y:80,width:560,height:350};
describe('Hotline window geometry',()=>{
 it('resizes each edge without moving the opposite edge',()=>{
  expect(resizeWindow(rect,'w',50,0,bounds,'notes')).toEqual({x:150,y:80,width:510,height:350});
  expect(resizeWindow(rect,'n',0,40,bounds,'notes')).toEqual({x:100,y:120,width:560,height:310});
  expect(resizeWindow(rect,'e',100,0,bounds,'notes')).toEqual({...rect,width:660});
  expect(resizeWindow(rect,'s',0,80,bounds,'notes')).toEqual({...rect,height:430});
 });
 it('resizes all corners and respects bounds and minimums',()=>{
  expect(resizeWindow(rect,'nw',-500,-500,bounds,'notes')).toEqual({x:0,y:0,width:660,height:430});
  expect(resizeWindow(rect,'se',999,999,bounds,'notes')).toEqual({x:100,y:80,width:900,height:620});
  for(const edge of resizeEdges){const r=resizeWindow(rect,edge,9999,9999,bounds,'notes');expect(r.width).toBeGreaterThanOrEqual(260);expect(r.height).toBeGreaterThanOrEqual(180);expect(r.x+r.width).toBeLessThanOrEqual(bounds.width);expect(r.y+r.height).toBeLessThanOrEqual(bounds.height);}
 });
 it('fits a smaller viewport and preserves program defaults',()=>{
  expect(fitWindow(rect,{width:200,height:100},'mail')).toEqual({x:0,y:0,width:200,height:100});
  expect(moveWindow(rect,999,999,bounds,'notes')).toEqual({...rect,x:440,y:350});
  expect(windowSize('calculator')).toEqual({width:300,height:350});
  expect(windowSize('evidence')).toEqual({width:780,height:680});
  expect(fitWindow({x:20,y:80,width:780,height:520},{width:1200,height:800},'evidence')).toMatchObject({width:780,height:560});
  expect(fitWindow({x:0,y:0,width:780,height:680},{width:500,height:400},'evidence')).toEqual({x:0,y:0,width:500,height:400});
 });
});
