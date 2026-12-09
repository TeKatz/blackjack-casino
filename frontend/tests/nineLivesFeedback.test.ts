import {describe,it,expect} from 'vitest';
import {afterStake,nineOutcome,interpolateBalance,balanceDuration,signedMoney} from '../src/nineLives/resultFeedback';
const result=(net:string,payout:string,stake='100')=>({net,payout,stake,bonusSpinsAwarded:0,fullGridFrenzy:false});
describe('Nine Lives result presentation',()=>{
 it('distinguishes actual wins, losses, partial returns, even results and free misses',()=>{
  expect(nineOutcome(result('50','150'))).toBe('win');
  expect(nineOutcome(result('-100','0'))).toBe('loss');
  expect(nineOutcome(result('-25','75'))).toBe('partial');
  expect(nineOutcome(result('0','100'))).toBe('even');
  expect(nineOutcome(result('0','0','0'))).toBe('neutral');
  expect(nineOutcome({...result('-100','0'),bonusSpinsAwarded:9})).toBe('bonus');
 });
 it('counts to exact endpoints and leaves free spin stakes untouched',()=>{
  expect(afterStake({bankrollBefore:'12087.26',stake:'100'})).toBe('11987.26');
  expect(afterStake({bankrollBefore:'12087.26',stake:'0'})).toBe('12087.26');
  expect(interpolateBalance(100,75.25,0)).toBe(100);
  expect(interpolateBalance(100,75.25,1)).toBe(75.25);
  expect(interpolateBalance(100,75.25,.5)).toBeGreaterThan(75.25);
  expect(interpolateBalance(100,200,.5)).toBeLessThan(200);
  expect(balanceDuration('turbo')).toBeLessThan(balanceDuration('fast'));
  expect(signedMoney('-25')).toBe('−$25.00');
 });
});
