import {describe,it,expect} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {baseCardId,cardIndex,upgradedCard,cardPrice,battleCardCost,bloodContractActive,specialDescription,uniqueRelicStatus} from '../src/lobby/gambitCardRules';
import {CardIllustration,RelicGlyph} from '../src/lobby/GambitHud';
import {cardAbilityId,EXPANSION_ABILITY_IDS} from '../src/lobby/gambitPixelAssets';
import {allTargets} from '../src/lobby/gambitAssets';
import {relicDescription} from '../src/lobby/gambitPresentation';
describe('Gambit content expansion',()=>{
 it('preserves legacy and expansion identifiers and atlas presentation',()=>{
  expect(EXPANSION_ABILITY_IDS).toHaveLength(80);
  for(const id of [...Array.from({length:80},(_,i)=>i),...Array.from({length:80},(_,i)=>i+160)]){
   expect(upgradedCard(id)).toBe(false);expect(upgradedCard(id+80)).toBe(true);
   expect(baseCardId(id+80)).toBe(id);expect(cardIndex(id)).toBe(cardIndex(id+80));
   expect(cardAbilityId(id)).toBeGreaterThanOrEqual(1);expect(cardAbilityId(id)).toBeLessThanOrEqual(100);
   const html=renderToStaticMarkup(<CardIllustration id={id}/>);expect(html).toContain('ability-atlas.png');expect(html).toBe(renderToStaticMarkup(<CardIllustration id={id+80}/>));expect(html).not.toContain('<svg');
  }
  expect(cardIndex(160)).toBe(80);expect(cardIndex(240)).toBe(80);
  expect(allTargets(179)).toBe(true);expect(allTargets(259)).toBe(true);expect(allTargets(160)).toBe(false);
 });
 it('keeps prices and first attack cost including frost consistent',()=>{
  expect(['common','uncommon','rare','legendary'].map(cardPrice)).toEqual([25,35,50,70]);
  const c={cost:3,damage:20},run={relics:[50],frost:1,firstAttackUsed:false};
  expect(battleCardCost(c,run)).toBe(1);expect(bloodContractActive(c,run)).toBe(true);
  expect(battleCardCost(c,{...run,firstAttackUsed:true})).toBe(4);
  expect(battleCardCost({cost:1,damage:0},run)).toBe(2);
 });
 it('exposes new relic effects and spent state in both languages',()=>{
  for(let i=10;i<18;i++){expect(relicDescription(i,1,'de')).not.toBe('');expect(relicDescription(i,1,'en')).not.toBe('');expect(renderToStaticMarkup(<RelicGlyph effect={i} id={i+40}/>)).toContain('unique-relic');}
  expect(uniqueRelicStatus(54,{phoenixUsed:true},'en')).toBe('Spent');
  expect(uniqueRelicStatus(51,{relicCards:4},'de')).toBe('4/5');
  expect(specialDescription('mirrorbreak','en')).toContain('reflection');
 });
});
