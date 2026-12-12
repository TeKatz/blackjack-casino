import {describe,it,expect} from 'vitest';
import {HERO_UNITS,ENEMY_UNITS,confirmedCue,idleFrames,sceneUrl,titleSceneUrl,battleSceneUrl,roomSceneUrl} from '../src/lobby/gambitAssets';
describe('Gambit presentation asset mapping',()=>{
 it('maps all native IDs to distinct locally imported units',()=>{expect(HERO_UNITS).toHaveLength(4);expect(ENEMY_UNITS).toHaveLength(36);expect(new Set([...HERO_UNITS,...ENEMY_UNITS.slice(0,30)]).size).toBe(34);expect(ENEMY_UNITS.slice(30).every(Boolean)).toBe(true);});
 it('selects only confirmed native card and enemy actions',()=>{
  const r={hero:0,act:1,room:1,enemy:0,phase:'battle',played:0,turn:1,enemyHealth:30,health:84,block:0,log:[]};
  const cards=[{damage:7,poison:0,block:0,heal:0,energy:0,hero:0}];
  expect(confirmedCue(r,r,1,cards)).toBeNull();
  expect(confirmedCue({...r,potions:[4]},{...r,potions:[],enemyHealth:16,log:['potion:4','targets:0']},2,cards)).toMatchObject({kind:'magic',enemyLoss:14});
  expect(confirmedCue(r,{...r,played:1,enemyHealth:23,log:['card:0']},2,cards)).toMatchObject({kind:'attack',enemyLoss:7,dead:false});
  expect(confirmedCue(r,{...r,turn:2,health:78},3,cards)).toMatchObject({kind:'enemy',playerLoss:6});
  expect(confirmedCue(r,{...r,room:2},4,cards)).toBeNull();
 });
 it('prefers breathing to idle animation',()=>{const f={i:0,frame:[0,0,80,80] as [number,number,number,number],source:[80,80] as [number,number],trim:[0,0,80,80] as [number,number,number,number],rotated:false};expect(idleFrames({source:'x',sha:'x',frames:{breathing:[f],idle:[]}})).toEqual([f]);});
});
it('uses complete distinct arenas and a separate title illustration',()=>{const scenes=[1,2,3].map(x=>sceneUrl(x));expect(new Set(scenes).size).toBe(3);for(const path of scenes)expect(path).toMatch(/^\//);expect(scenes).not.toContain(titleSceneUrl);expect(sceneUrl(2,true)).toContain('act-2-front.png');});
import {CARD_ABILITY_IDS,STATUS_ABILITY_IDS,MAGIC_FRAMES,abilityPosition,magicFrame,magicEffect} from '../src/lobby/gambitPixelAssets';
describe('CC0 pixel atlas integration',()=>{
 it('maps configured card IDs to distinct valid ability cells',()=>{expect(CARD_ABILITY_IDS.length).toBeGreaterThan(0);expect(new Set(CARD_ABILITY_IDS).size).toBe(CARD_ABILITY_IDS.length);for(const n of [...CARD_ABILITY_IDS,...Object.values(STATUS_ABILITY_IDS)])expect(n).toBeGreaterThanOrEqual(1);expect(Math.max(...CARD_ABILITY_IDS)).toBeLessThanOrEqual(100);expect(abilityPosition(1)).toBe('0% 0%');expect(abilityPosition(100)).toBe('100% 100%');});
 it('covers exactly 100 effect frames and stays inside the atlas',()=>{let index=0;for(const f of Object.values(MAGIC_FRAMES)){expect(f.first).toBe(index);index+=f.count;}expect(index).toBe(100);expect(magicFrame('Wind',1)).toEqual({x:576,y:576,width:64,height:64});expect(magicEffect({kind:'magic',cardId:43,enemyLoss:20,playerLoss:0})).toMatchObject({name:'Fire_Ball',projectile:true});});
 it('uses panoramic variants without replacing every base act or victory mismatch',()=>{expect(battleSceneUrl(1,7,true)).toContain('lava-cavern.png');expect(battleSceneUrl(2,14,true)).toContain('treasure-hoard.png');expect(battleSceneUrl(3,20,false)).toBe(sceneUrl(3));expect(roomSceneUrl(1,'reward',7,true)).toBe(battleSceneUrl(1,7,true));expect(roomSceneUrl(1,'shop',0,false)).toContain('treasure-hoard.png');expect(roomSceneUrl(1,'rest',0,false)).toContain('forest-road.png');});
});
