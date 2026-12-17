import {getImpact} from '../src/lobby/GambitScreen';
import {describe,it,expect} from 'vitest';
import {allTargets,confirmedCue,type CueRun,type CombatFoe} from '../src/lobby/gambitAssets';
const foe=(slot:number,health:number):CombatFoe=>({slot,enemy:slot,health,maxHealth:20,block:0,poison:0,weak:0,vulnerable:0});
describe('Gambit group combat presentation',()=>{
 it('preserves area targeting on upgraded cards',()=>{for(const id of [11,39,58,79]){expect(allTargets(id)).toBe(true);expect(allTargets(id+80)).toBe(true);}expect(allTargets(0)).toBe(false);});
 it('reports the actual struck slot without ending the encounter on the first kill',()=>{
  const before:CueRun={hero:0,act:1,room:2,enemy:0,phase:'battle',played:0,turn:1,enemyHealth:40,health:84,block:0,log:[],foes:[foe(0,20),foe(1,20)]};
  const after={...before,played:1,enemyHealth:20,log:['card:0'],foes:[foe(0,20),foe(1,0)]};
  expect(confirmedCue(before,after,1,[{damage:20,poison:0,block:0,heal:0,energy:0,hero:0}])).toMatchObject({dead:false,targetSlot:1,foeHits:[{slot:1,loss:20,dead:true}]});
 });
 it('uses the confirmed slot even if an attack is completely blocked',()=>{
  const before:CueRun={hero:0,act:1,room:2,enemy:0,phase:'battle',played:0,turn:1,enemyHealth:40,health:84,block:0,log:[],foes:[foe(0,20),foe(1,20)]};
  const after={...before,played:1,log:['targets:1','card:0']};
  expect(confirmedCue(before,after,2,[{damage:7,poison:0,block:0,heal:0,energy:0,hero:0}])).toMatchObject({targetSlot:1,foeHits:[],dead:false});
 });
});

describe('Confirmed combat feedback',()=>{
 const run={hero:0,difficulty:0,starter:0,seed:42,act:1,room:1,health:84,maxHealth:84,gold:35,energy:3,block:0,strength:0,weak:0,turn:1,enemy:2,enemyHealth:38,enemyMaxHealth:38,enemyBlock:0,enemyPoison:0,enemyWeak:0,enemyVulnerable:0,event:-1,victories:0,played:0,phase:'battle',elite:false,deck:[0,1],hand:[0],draw:[1],discard:[],relics:[],offers:[],routes:[],path:['battle'],log:[]};
 it('only reports state changes within the same encounter',()=>{
  expect(getImpact(null,run,1)).toBeNull();
  expect(getImpact(run,run,2)).toBeNull();
  expect(getImpact(run,{...run,enemyHealth:31,played:1},2)).toEqual({revision:2,enemy:7,player:0,heal:0,block:0});
  expect(getImpact(run,{...run,health:78,turn:2},3)?.player).toBe(6);
  expect(getImpact(run,{...run,enemyHealth:0,phase:'reward',played:1},4)?.enemy).toBe(38);
  expect(getImpact(run,{...run,room:2,enemyHealth:4},4)).toBeNull();
 });
});
