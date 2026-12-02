import {describe,it,expect} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {ClassIdentity,classDescription,type Archetype} from '../src/lobby/GambitClassIdentity';
const a:Archetype={hero:0,starter:0,name:'Bastion',nameDe:'Bastion',description:'First defensive card grants Block.',descriptionDe:'Erste Verteidigungskarte gibt Block.',deck:[0,1],synergies:[1]};
describe('Gambit archetype identity',()=>{
 it('exposes specialization and its once-per-turn state',()=>{
  const ready=renderToStaticMarkup(<ClassIdentity run={{hero:0,starter:0,classVersion:1,archetypeTriggers:0}} language="de" archetype={a}/>);
  const used=renderToStaticMarkup(<ClassIdentity run={{hero:0,starter:0,classVersion:1,archetypeTriggers:1}} language="de" archetype={a}/>);
  expect(ready).toContain('Bastion · Bereit');expect(used).toContain('Bastion · Verbraucht');
 });
 it('keeps legacy and specialized alchemy descriptions accurate',()=>{
  expect(classDescription(3,'en')).toContain('5 Poison');
  expect(classDescription(3,'en',1)).toContain('3 Poison');expect(classDescription(3,'en',1)).toContain('5 Block');
 });
});
