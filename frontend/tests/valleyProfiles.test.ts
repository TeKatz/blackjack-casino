import {describe,it,expect} from 'vitest';
import {isProfileList} from '../src/lobby/ValleyMenu';
const empty=Array.from({length:5},(_,i)=>({slot:i+1,status:'empty',day:0,minute:0,coins:0,area:'',hp:100}));
describe('Valley profile listing contract',()=>{
 it('requires exactly five ordered profile IDs and valid metadata',()=>{
  expect(isProfileList(empty)).toBe(true);
  expect(isProfileList(empty.slice(0,4))).toBe(false);
  expect(isProfileList(empty.map(p=>({...p,slot:1})))).toBe(false);
  expect(isProfileList([{...empty[0],status:'saved',day:6,minute:690,coins:282,area:'farm',hp:82},...empty.slice(1)])).toBe(true);
  expect(isProfileList([{...empty[0],status:'saved',day:6,area:'missing'},...empty.slice(1)])).toBe(false);
  expect(isProfileList([{...empty[0],hp:101},...empty.slice(1)])).toBe(false);
 });
 it('keeps damaged saves distinct from empty profiles',()=>{
  expect(isProfileList([{...empty[0],status:'unreadable'},...empty.slice(1)])).toBe(true);
 });
});
