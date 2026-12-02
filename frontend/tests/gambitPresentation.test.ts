import {describe,it,expect} from 'vitest';
import {battleResult,landscapeFit,readGambitSettings,soundFor,MUSIC} from '../src/lobby/gambitPresentation';
describe('Gambit presentation-only transitions',()=>{
 const r={phase:'battle',hero:0,act:1,room:1,enemy:2,health:70,enemyHealth:8,gold:20,relics:[0]};
 it('holds only a confirmed terminal encounter, never a routine click',()=>{
  expect(battleResult(r,{...r,enemyHealth:3})).toBeNull();
  expect(battleResult(r,{...r,phase:'reward',enemyHealth:0,gold:42,health:73,relics:[0,12]})).toEqual({won:true,gold:22,healed:3,relics:[12]});
  expect(battleResult(r,{...r,phase:'lost',health:0})?.won).toBe(false);
  expect(battleResult(r,{...r,phase:'reward',room:2})).toBeNull();
 });
 it('fits landscapes without stretching or enlarging source pixels',()=>{
  expect(landscapeFit(1700,400,2560,1440).scale).toBeCloseTo(400/1440);
  expect(landscapeFit(3000,1200,2560,600).scale).toBe(1);
 });
 it('validates local audio preferences and maps distinct sounds',()=>{
  expect(readGambitSettings('{"volume":5,"music":false}')).toMatchObject({volume:1,music:false,effects:true});
  expect(readGambitSettings('broken').music).toBe(true);
  expect(soundFor('attack')).not.toBe(soundFor('magic'));
  expect(new Set(Object.values(MUSIC)).size).toBe(3);
 });
});
