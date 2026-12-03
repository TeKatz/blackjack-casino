import {describe,it,expect} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {GambitLegacyPanel,masteryLevel,alternateDeck} from '../src/lobby/GambitLegacyPanel';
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
