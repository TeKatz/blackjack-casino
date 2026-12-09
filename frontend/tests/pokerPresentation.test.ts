import {describe,it,expect} from 'vitest';
import {handNet,openingBet,replayEvent,replayStart} from '../src/lobby/pokerPresentation';
import type {PokerTable,PokerSeat} from '../src/lobby/pokerBridge';
const seat=(stack:number):PokerSeat=>({stack,streetBet:0,contribution:0,folded:false,action:'',award:0,cards:[],hasCards:true});
const table=(overrides:Partial<PokerTable>={}):PokerTable=>({id:'test',mode:'cash',difficulty:0,buyIn:100,hand:1,dealer:0,bigBlind:2,street:1,board:[1,2,3],complete:false,showdown:false,placement:0,pot:6,toCall:0,minRaise:2,maxRaise:98,canRaise:true,canNext:false,canCashout:false,cashout:0,seats:[seat(98),seat(98)],currentBet:0,...overrides});
describe('poker presentation',()=>{
 it('distinguishes payout from actual net and does not invent legacy data',()=>{
  const t=table({complete:true,heroContributionAtFinish:6,seats:[{...seat(104),award:10},seat(96)]});
  expect(handNet(t)).toBe(4);expect(handNet({...t,heroContributionAtFinish:null})).toBeNull();
  expect(handNet({...t,complete:false})).toBeNull();
 });
 it('uses the table bet rather than the call amount for bet versus raise',()=>{
  expect(openingBet(table())).toBe(true);
  expect(openingBet(table({street:0,currentBet:2,toCall:0}))).toBe(false);
 });
 it('replays public actions without mutating the authoritative snapshot or revealing cards',()=>{
  const before=table(),final=table({street:2,board:[1,2,3,4],seats:[seat(94),{...seat(94),cards:[5,6]}]});
  const bet=replayEvent(before,{seat:1,action:'bet',amount:4,street:1},final);
  expect(bet.seats[1].stack).toBe(94);expect(before.seats[1].stack).toBe(98);
  const turn=replayEvent(bet,{seat:-1,action:'street',amount:0,street:2},final);
  expect(turn.board).toEqual([1,2,3,4]);expect(turn.seats[1].cards).toEqual([]);
  expect(replayStart(final)).toBeNull();
 });
});
