import {describe,it,expect} from 'vitest';
import {HERO_UNITS,ENEMY_UNITS,confirmedCue,idleFrames,sceneUrl,titleSceneUrl} from '../src/lobby/gambitAssets';
describe('Gambit presentation asset mapping',()=>{
 it('maps all native IDs to distinct locally imported units',()=>{expect(HERO_UNITS).toHaveLength(4);expect(ENEMY_UNITS).toHaveLength(30);expect(new Set([...HERO_UNITS,...ENEMY_UNITS]).size).toBe(34);});
 it('selects only confirmed native card and enemy actions',()=>{
  const r={hero:0,act:1,room:1,enemy:0,phase:'battle',played:0,turn:1,enemyHealth:30,health:84,block:0,log:[]};
  const cards=[{damage:7,poison:0,block:0,heal:0,energy:0,hero:0}];
  expect(confirmedCue(r,r,1,cards)).toBeNull();
  expect(confirmedCue(r,{...r,played:1,enemyHealth:23,log:['card:0']},2,cards)).toMatchObject({kind:'attack',enemyLoss:7,dead:false});
  expect(confirmedCue(r,{...r,turn:2,health:78},3,cards)).toMatchObject({kind:'enemy',playerLoss:6});
  expect(confirmedCue(r,{...r,room:2},4,cards)).toBeNull();
 });
 it('prefers breathing to idle animation',()=>{const f={i:0,frame:[0,0,80,80] as [number,number,number,number],source:[80,80] as [number,number],trim:[0,0,80,80] as [number,number,number,number],rotated:false};expect(idleFrames({source:'x',sha:'x',frames:{breathing:[f],idle:[]}})).toEqual([f]);});
});
it('uses complete distinct arenas and a separate title illustration',()=>{const scenes=[1,2,3].map(x=>sceneUrl(x));expect(new Set(scenes).size).toBe(3);for(const path of scenes)expect(path).toMatch(/-arena\.svg$/);expect(scenes).not.toContain(titleSceneUrl);expect(sceneUrl(2,true)).toContain('act-2-front.png');});
