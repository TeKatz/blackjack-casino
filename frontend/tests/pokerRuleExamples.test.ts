import {describe,it,expect} from 'vitest';
import {pokerRuleExamples} from '../src/lobby/pokerRuleExamples';
// Independent checks for teaching examples, not a second gameplay engine.
describe('poker handbook',()=>{
 it('shows five distinct valid cards in strongest-to-weakest order',()=>{
  expect(pokerRuleExamples.map(h=>h.category)).toEqual([8,8,7,6,5,4,3,2,1,0]);
  for(const h of pokerRuleExamples){
   expect(h.cards.length).toBe(5);expect(new Set(h.cards).size).toBe(5);
   expect(h.cards.every(c=>Number.isInteger(c)&&c>=0&&c<52)).toBe(true);
   const ranks=h.cards.map(c=>c%13).sort((a,b)=>a-b),groups=[...new Set(ranks)].map(r=>ranks.filter(v=>v===r).length).sort((a,b)=>b-a);
   const flush=h.cards.every(c=>Math.floor(c/13)===Math.floor(h.cards[0]/13));
   const straight=new Set(ranks).size===5&&ranks[4]-ranks[0]===4;
   const category=flush&&straight?8:groups[0]===4?7:groups[0]===3&&groups[1]===2?6:flush?5:straight?4:groups[0]===3?3:groups[0]===2&&groups[1]===2?2:groups[0]===2?1:0;
   expect(category,h.name).toBe(h.category);
  }
  expect(pokerRuleExamples[0].cards.map(c=>c%13)).toEqual([8,9,10,11,12]);
 });
});
