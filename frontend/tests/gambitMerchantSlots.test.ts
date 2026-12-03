import {describe,it,expect} from 'vitest';
import {updateMerchantSlots} from '../src/lobby/gambitMerchantSlots';
const stock={phase:'shop',seed:42,act:1,room:2,offers:[0,1,2,3],shopRelic:5,shopPotions:[1,6]};
describe('stable merchant slots',()=>{
 it('preserves card and potion positions after purchases, including sold slots',()=>{
  const first=updateMerchantSlots(null,stock)!;
  const after=updateMerchantSlots(first,{...stock,offers:[0,2,3],shopPotions:[6],shopRelic:-1})!;
  expect(after.cards).toEqual([0,1,2,3]);expect(after.potions).toEqual([1,6]);expect(after.relic).toBe(5);
  expect(after.cards.map(id=>id===null?-1:[0,2,3].indexOf(id))).toEqual([0,-1,1,2]);
 });
 it('refreshes cards only and resets all slots on room change',()=>{
  const first=updateMerchantSlots(null,stock)!;
  const refreshed=updateMerchantSlots(first,{...stock,offers:[5,6,7,8],shopPotions:[6]},true)!;
  expect(refreshed.cards).toEqual([5,6,7,8]);expect(refreshed.potions).toEqual([1,6]);
  const next=updateMerchantSlots(refreshed,{...stock,room:6,offers:[9],shopPotions:[],shopRelic:-1})!;
  expect(next.cards).toEqual([9,null,null,null]);expect(next.potions).toEqual([null,null]);expect(next.relic).toBeNull();
  expect(updateMerchantSlots(next,{...stock,phase:'route'})).toBeNull();
 });
});
