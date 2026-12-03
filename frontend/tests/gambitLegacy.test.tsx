import {describe,it,expect} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {GambitLegacyPanel,masteryLevel,alternateDeck,masteryProgress,achievementStatus,achievementPercent,filterAchievements} from '../src/lobby/GambitLegacyPanel';
const a={hero:0,starter:0,name:'Bastion',nameDe:'Bastion',description:'Defense',descriptionDe:'Schutz',deck:[0,0,1,1,2,3,4,5,6,7],synergies:[1,8,9]};
const props={language:'de' as const,heroes:[{id:0,name:'Warden',nameDe:'Wächter'}],archetypes:[a],trials:[],achievements:[{id:'gambit-wins-1',name:'Erstes Blut',description:'Gewinne eine Kampagne.',progress:1,goal:1,claimed:false}],cardName:(id:number)=>String(id),relicName:(id:number)=>String(id),potionName:(id:number)=>String(id),enemyName:(id:number)=>String(id),roomName:(id:string)=>id,onTrial:()=>{}};
describe('Gambit legacy UI',()=>{
 it('uses the same alternate starter deck and mastery thresholds as the engine',()=>{
  expect(masteryLevel(199)).toBe(2);expect(masteryLevel(200)).toBe(3);expect(alternateDeck(a,true)).toEqual([8,9,1,1,2,3,4,5,6,7]);expect(a.deck[0]).toBe(0);
 });
 it('shows global claim availability, not a local fake reward',()=>{
  const html=renderToStaticMarkup(<GambitLegacyPanel {...props} page="achievements"/>);
  expect(html).toContain('Im Casino abholbar');expect(html).toContain('globalen Casino-Challenges');
 });
});

describe('Gambit progression showcase',()=>{
 it('uses the existing mastery thresholds including the level cap',()=>{
  expect(masteryProgress(199)).toEqual({level:2,percent:99,remaining:1});
  expect(masteryProgress(200)).toEqual({level:3,percent:0,remaining:100});
  expect(masteryProgress(9900)).toEqual({level:100,percent:100,remaining:0});
 });
 it('separates ready global rewards from claimed achievements and filters without mutation',()=>{
  const ready=props.achievements[0],claimed={...ready,id:'claimed',claimed:true},partial={...ready,id:'partial',progress:1,goal:4,name:'Other'};
  const items=[partial,ready,claimed];
  expect(achievementStatus(ready)).toBe('ready');expect(achievementStatus(claimed)).toBe('claimed');
  expect(achievementPercent(partial)).toBe(25);
  expect(filterAchievements(items,'ready','','default')).toEqual([ready]);
  expect(filterAchievements(items,'all','other','progress')).toEqual([partial]);
  expect(filterAchievements(items,'all','','progress')[0]).toBe(ready);expect(items[0]).toBe(partial);
 });
 it('renders class selection and the existing alternate deck milestone',()=>{
  const html=renderToStaticMarkup(<GambitLegacyPanel {...props} page="mastery"/>);
  expect(html).toContain('Wächter');expect(html).toContain('Alternativdeck ab Stufe 3');expect(html).toContain('aria-pressed="true"');
 });
});
