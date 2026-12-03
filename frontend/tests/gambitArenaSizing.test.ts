import {describe,it,expect} from 'vitest';
import {fighterBounds,fighterScale,fighterAnchorY} from '../src/lobby/gambitArenaSizing';
import type {UnitAtlas,UnitFrame} from '../src/lobby/gambitAssets';
const frame=(trim:UnitFrame['trim']):UnitFrame=>({i:0,frame:[0,0,trim[2],trim[3]],source:[300,300],trim,rotated:false});
const atlas:UnitAtlas={source:'test',sha:'test',frames:{idle:[frame([100,100,60,80])],attack:[frame([70,75,120,110])]}};
describe('Gambit arena sizing',()=>{
 it('uses the visible idle image rather than the padded source canvas',()=>{
  const b=fighterBounds(atlas),scale=fighterScale(b,600,300,1);
  expect(b.idleHeight).toBe(80);
  expect(b.idleHeight*scale).toBeGreaterThan(180);
  expect(b.maxHeight*scale).toBeLessThanOrEqual(252+1e-8);
 });
 it('respects narrow formation lanes and clamps animated frames above the HUD',()=>{
  const b=fighterBounds(atlas),scale=fighterScale(b,160,300,1);
  expect(b.maxWidth*scale).toBeLessThanOrEqual(128+1e-8);
  const a=fighterAnchorY(b,scale,288,300,-101,-21);
  const c=fighterAnchorY(b,scale,288,300,-126,-16);
  expect(a-101*scale).toBeGreaterThanOrEqual(36-1e-8);
  expect(c-16*scale).toBeLessThanOrEqual(288+1e-8);
 });
});
