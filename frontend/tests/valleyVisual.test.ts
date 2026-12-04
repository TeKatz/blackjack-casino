import {describe,it,expect} from 'vitest';
import {inventoryGains,movementDirection} from '../src/lobby/valleyVisual';
import {stackAt} from '../src/lobby/ValleyInventory';

describe('Valley visual and inventory presentation',()=>{
 it('uses stable slots rather than compact array offsets',()=>{
  const stacks=[{id:'hoe',count:1,slot:1},{id:'apple',count:3,slot:7}];
  expect(stackAt(stacks,0,true)).toBeUndefined();
  expect(stackAt(stacks,1,true)?.id).toBe('hoe');
  expect(stackAt(stacks,7,true)?.id).toBe('apple');
  expect(stackAt(stacks,0,false)?.id).toBe('hoe');
 });
 it('derives rewards only from net confirmed gains, not slot movement',()=>{
  const before=[{id:'wood',count:4,slot:1},{id:'apple',count:2,slot:3}];
  expect(inventoryGains(before,[{id:'apple',count:2,slot:4},{id:'wood',count:4,slot:7}])).toEqual([]);
  expect(inventoryGains(before,[{id:'wood',count:9,slot:1},{id:'apple',count:1,slot:3},{id:'seed-carrot',count:1,slot:8}])).toEqual([{id:'wood',count:5},{id:'seed-carrot',count:1}]);
 });
 it('keeps the previous matching direction while walking diagonally',()=>{
  expect(movementDirection(1,1,0)).toBe(0);
  expect(movementDirection(1,1,Math.PI/2)).toBe(Math.PI/2);
  expect(movementDirection(-1,0,Math.PI/2)).toBe(Math.PI);
  expect(movementDirection(0,0,-Math.PI/2)).toBe(-Math.PI/2);
 });
});
