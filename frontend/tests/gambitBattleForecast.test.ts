import {describe,it,expect} from 'vitest';
import {battleForecast,type CardForecast} from '../src/lobby/gambitBattleForecast';
describe('revision-bound battle preview',()=>{
 const previews:CardForecast[]=[{handIndex:0,cost:1,playable:true,targets:[{slot:0,healthLoss:3},{slot:2,healthLoss:7}]}],hover={index:0,id:20,revision:8};
 it('selects the exact native target outcome',()=>{expect(battleForecast(previews,hover,8,[20],2,true)?.healthLoss).toBe(7);expect(battleForecast(previews,hover,8,[20],1,true)).toBeUndefined();});
 it('clears previews for stale revisions, changed cards, blocked commands and unplayable cards',()=>{expect(battleForecast(previews,hover,9,[20],2,true)).toBeUndefined();expect(battleForecast(previews,hover,8,[21],2,true)).toBeUndefined();expect(battleForecast(previews,hover,8,[20],2,false)).toBeUndefined();expect(battleForecast([{...previews[0],playable:false}],hover,8,[20],2,true)).toBeUndefined();});
});
