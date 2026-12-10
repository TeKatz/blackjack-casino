import {describe,it,expect} from 'vitest';
import {adjacent,isJewelState,jewelReply} from '../src/lounge/jewelsBridge';
const uuid='f3700365-661f-433d-8ae1-f3ebcda2331a';
const board=Array.from({length:64},(_,i)=>({id:i+1,color:i%6}));
const levels=Array.from({length:3},(_,i)=>({number:i+1,name:'Room',moves:20,score:1800,emeralds:0,rubies:0,sapphires:0}));
const run={level:1,board,moves:20,score:0,collected:[0,0,0,0,0,0],bestChain:0,result:'playing'};
const state={session:uuid,revision:0,screen:'game',hasSaved:true,unlocked:1,bestScores:[0,0,0],stars:[0,0,0],levels,run};
describe('Midnight Jewels native protocol',()=>{
 it('accepts a playable state and a menu without a board',()=>{
  expect(isJewelState(state)).toBe(true);expect(isJewelState({...state,screen:'menu',run:null})).toBe(true);
 });
 it('rejects duplicate piece identities, invalid colors and malformed campaign state',()=>{
  expect(isJewelState({...state,run:{...run,board:[board[0],...board.slice(0,63)]}})).toBe(false);
  expect(isJewelState({...state,run:{...run,board:[{id:100,color:7},...board.slice(1)]}})).toBe(false);
  expect(isJewelState({...state,unlocked:4})).toBe(false);expect(isJewelState({...state,stars:[4,0,0]})).toBe(false);
 });
 it('checks receipt frames and actual neighbor geometry',()=>{
  const data={requestId:uuid,success:true,message:'',revision:1,frames:[{board,removed:[0,1,2],score:150,collected:[1,1,1,0,0,0],chain:1,kind:'clear'}]};
  expect(jewelReply({type:'lounge.jewels.result',data})).not.toBeNull();
  expect(jewelReply({type:'lounge.jewels.result',data:{...data,frames:[{...data.frames[0],removed:[64]}]}})).toBeNull();
  expect(adjacent(7,8)).toBe(false);expect(adjacent(8,16)).toBe(true);expect(adjacent(0,1)).toBe(true);expect(adjacent(0,63)).toBe(false);
 });
});
