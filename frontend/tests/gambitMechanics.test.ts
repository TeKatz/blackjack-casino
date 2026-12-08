import {describe,it,expect} from 'vitest';
import {negativeCard,upgradeableCard,mechanicLabels,choiceTitle,choiceHelp,combatEventText} from '../src/lobby/gambitMechanics';
describe('Gambit advanced mechanics presentation',()=>{
 it('excludes status and curse cards from upgrades',()=>{
  expect(negativeCard(320)).toBe(true);expect(negativeCard(322)).toBe(true);expect(negativeCard(319)).toBe(false);
  expect(upgradeableCard(322)).toBe(false);expect(upgradeableCard(80)).toBe(false);expect(upgradeableCard(239)).toBe(true);
 });
 it('localizes rule labels, including X cost and the curse penalty',()=>{
  expect(mechanicLabels(322,{},false,'de')).toContain('−2 LP am Zugende auf der Hand');
  expect(mechanicLabels(169,{scry:2},true,'en')).toContain('Scry 3');
  expect(mechanicLabels(218,{xCost:true},false,'de')[0]).toContain('alle Energie');
  expect(choiceTitle('discover','de')).toBe('Entdecken');expect(choiceHelp('scry','en')).toContain('displayed order');
 });
 it('renders actual damage and slot in the journal',()=>{
  expect(combatEventText({turn:2,kind:'hit',slot:1,card:26,amount:7,secondary:3,detail:''},'de',()=> 'Doppelspiel',()=> 'Wächter')).toBe('Doppelspiel → Wächter: −7 HP · −3 Block');
 });
});
