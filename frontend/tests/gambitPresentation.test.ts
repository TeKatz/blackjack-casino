import {describe,it,expect} from 'vitest';
import {battleResult,landscapeFit,readGambitSettings,soundFor,MUSIC,musicScene,relicDescription,normalizedEffectGain,sceneChanged,GAMBIT_TIMING} from '../src/lobby/gambitPresentation';
describe('Gambit presentation-only transitions',()=>{
 const r={phase:'battle',hero:0,act:1,room:1,enemy:2,health:70,enemyHealth:8,gold:20,relics:[0]};
 it('holds only a confirmed terminal encounter, never a routine click',()=>{
  expect(battleResult(r,{...r,enemyHealth:3})).toBeNull();
  expect(battleResult(r,{...r,phase:'reward',enemyHealth:0,gold:42,health:73,relics:[0,12]})).toEqual({won:true,gold:22,healed:3,relics:[12]});
  expect(battleResult({...r,potions:[0]},{...r,phase:'reward',enemyHealth:0,potions:[0,0]})?.potions).toEqual([0]);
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
describe('Gambit audio and relic presentation',()=>{
 it('keeps combat music through rewards and uses menu music for setup',()=>{expect(musicScene('play','reward')).toBe('battle');expect(musicScene('play','route')).toBe('journey');expect(musicScene('setup','battle')).toBe('menu');});
 it('describes native relic effects in both languages',()=>{for(let effect=0;effect<10;effect++){expect(relicDescription(effect,3,'en')).toContain('3');expect(relicDescription(effect,3,'de')).toContain('3');}expect(relicDescription(8,2,'en')).toContain('damages your HP');});
 it('normalizes audible effects while retaining peak headroom',()=>{expect(normalizedEffectGain(.07,.2)).toBeCloseTo(2);expect(normalizedEffectGain(.28,.8)).toBeCloseTo(.5);expect(normalizedEffectGain(.02,1)).toBeLessThanOrEqual(.85);expect(normalizedEffectGain(0,0)).toBe(1);});
});

describe('Gambit cinematic pacing',()=>{
 const run={phase:'battle',hero:0,act:1,room:2,enemy:3,health:70,enemyHealth:8,gold:20,relics:[0]};
 it('fades between scenes but never for HP or gold changes',()=>{expect(sceneChanged(run,{...run,health:63,gold:24})).toBe(false);expect(sceneChanged(run,{...run,phase:'reward'})).toBe(true);expect(sceneChanged(run,{...run,room:3})).toBe(true);expect(sceneChanged(null,run)).toBe(true);expect(sceneChanged(null,null)).toBe(false);});
 it('allows the action and final hit to breathe',()=>{expect(GAMBIT_TIMING.combat).toBeGreaterThanOrEqual(900);expect(GAMBIT_TIMING.battleResult).toBeGreaterThan(GAMBIT_TIMING.combat);expect(GAMBIT_TIMING.feedback).toBeGreaterThan(GAMBIT_TIMING.combat);});
 it('uses the menu score for finished campaigns',()=>{expect(musicScene('play','won')).toBe('menu');expect(musicScene('play','lost')).toBe('menu');});
});
