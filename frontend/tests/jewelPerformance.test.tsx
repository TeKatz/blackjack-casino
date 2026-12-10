import {describe,it,expect} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {JewelEffects,jewelEffectGeometry,jewelVisualBudget,sparksPerGem} from '../src/lounge/jewelMechanics';
import type {JewelEffect} from '../src/lounge/jewelsBridge';

describe('Jewels power-chain rendering budget',()=>{
 it('bounds fragment counts for every legal clear size while retaining small-match detail',()=>{
  expect(sparksPerGem(3)).toBe(8);
  for(let n=1;n<=64;n++){
   const count=Array.from({length:n},(_,i)=>sparksPerGem(n,i)).reduce((a,b)=>a+b,0);
   expect(count).toBeLessThanOrEqual(jewelVisualBudget.particles);
   expect(count).toBeGreaterThan(0);
  }
  expect(Array.from({length:64},(_,i)=>sparksPerGem(64,i)).reduce((a,b)=>a+b,0)).toBe(48);
 });
 it('batches a maximal multicolor cascade, includes all hits, and limits ray and projectile geometry',()=>{
  const all=Array.from({length:64},(_,i)=>i);
  const effects:JewelEffect[]=Array.from({length:128},(_,i)=>({kind:i%2?'crown':'seal',origin:i%64,targets:all}));
  const geometry=jewelEffectGeometry(effects);
  expect((geometry.hits.match(/M/g)||[])).toHaveLength(64);
  expect(geometry.rays.length).toBeLessThanOrEqual(6);
  expect(geometry.rays.reduce((n,r)=>n+(r.d.match(/M/g)||[]).length,0)).toBeLessThanOrEqual(jewelVisualBudget.raySegments);
  expect(geometry.seals.length).toBeLessThanOrEqual(jewelVisualBudget.projectiles);
  const markup=renderToStaticMarkup(<JewelEffects effects={effects}/>);
  expect((markup.match(/<path /g)||[]).length).toBeLessThanOrEqual(14);
  expect((markup.match(/<circle /g)||[]).length).toBeLessThanOrEqual(8);
  expect(markup).not.toContain('<animateMotion');
  expect(markup).not.toContain('<line ');
 });
 it('retains the special creation mark and seal flight for small chains',()=>{
  const g=jewelEffectGeometry([{kind:'create-crown',origin:20,targets:[20]},{kind:'seal',origin:2,targets:[63]}]);
  expect(g.creates).not.toBe('');
  expect(g.seals).toEqual([{x:250,y:50,dx:500,dy:700}]);
  expect(g.rays).toHaveLength(1);
 });
});
