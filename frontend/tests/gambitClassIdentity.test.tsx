import {describe,it,expect} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {ClassIdentity,classCardLabel,classDescription,classEventText} from '../src/lobby/GambitClassIdentity';
describe('Gambit class identity',()=>{
 it('renders resource counts and the stored reagent using native state',()=>{
  const html=renderToStaticMarkup(<ClassIdentity run={{hero:0,classResource:3}} language="de"/>);
  expect(html).toContain('Entschlossenheit');expect(html).toContain('3/6');expect((html.match(/class="filled"/g)??[]).length).toBe(3);
  const alchemy=renderToStaticMarkup(<ClassIdentity run={{hero:3,reagent:'catalyst'}} language="en"/>);
  expect(alchemy).toContain('class="stored"');expect(alchemy).toContain('Stored: Catalyst');
 });
 it('explains native card rules and current damage bonuses',()=>{
  expect(classCardLabel({id:35,kind:'spend',amount:3},1,'en',4)?.text).toBe('+12 bonus damage');
  expect(classCardLabel({id:44,kind:'gain',amount:2},2,'de')?.text).toBe('+2 Ladung');
  expect(classCardLabel({id:60,kind:'toxin',amount:0},3,'en')?.detail).toContain('5 Poison');
  expect(classDescription(2,'en')).toContain('1 energy');
  expect(classEventText({hero:3,classEvent:'distill',classEventAmount:1},'de')).toBe('Destillation: +1 Energie');
 });
});
