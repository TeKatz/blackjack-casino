import {describe,it,expect} from 'vitest';
import {adjacent,isJewelState,jewelReply,jewelColorGoals} from '../src/lounge/jewelsBridge';
import type {JewelLevel} from '../src/lounge/jewelsBridge';
const uuid='f3700365-661f-433d-8ae1-f3ebcda2331a';
const board=Array.from({length:64},(_,i)=>({id:i+1,color:i%6}));
const zeros=()=>Array<number>(64).fill(0);
const terrain={frost:zeros(),chains:zeros(),marble:zeros(),seals:zeros()};
const levels=Array.from({length:50},(_,i):JewelLevel=>({number:i+1,name:'Room',room:Math.floor(i/10)+1,roomName:'Room',chapter:1,chapterName:'Royal Collection',layoutName:'',palette:[0,1,2,3,4,5],moves:20,score:1800,emeralds:0,rubies:0,sapphires:0,shape:'classic',mask:Array<boolean>(64).fill(true),frostGoal:0,chainGoal:0,marbleGoal:0,sealGoal:0,treasureGoal:0}));
const run={level:1,board,moves:20,score:0,collected:[0,0,0,0,0,0],bestChain:0,result:'playing',terrain,delivered:0,definition:levels[0]};
const state={session:uuid,revision:0,screen:'game',hasSaved:true,unlocked:1,bestScores:Array<number>(50).fill(0),stars:Array<number>(50).fill(0),levels,run};
describe('Midnight Jewels native protocol',()=>{
 it('accepts a playable state and a menu without a board',()=>{
  expect(isJewelState(state)).toBe(true);expect(isJewelState({...state,screen:'menu',run:null})).toBe(true);
 });
 it('rejects duplicate piece identities, invalid colors and malformed campaign state',()=>{
  expect(isJewelState({...state,run:{...run,board:[board[0],...board.slice(0,63)]}})).toBe(false);
  expect(isJewelState({...state,run:{...run,board:[{id:100,color:7},...board.slice(1)]}})).toBe(false);
  expect(isJewelState({...state,unlocked:51})).toBe(false);expect(isJewelState({...state,stars:[4,...state.stars.slice(1)]})).toBe(false);
  expect(isJewelState({...state,levels:levels.slice(0,3)})).toBe(false);
 });
 it('allows masked holes, marble, powers and treasures only with consistent native state',()=>{
  const mask=Array<boolean>(64).fill(true);mask[0]=false;
  const marble=zeros();marble[1]=2;
  const advancedBoard=[null,null,{id:3,color:2,special:'treasure'},{id:4,color:3,special:'crown'},...board.slice(4)];
  const advancedLevels=[...levels];advancedLevels[40]={...levels[40],mask,marbleGoal:2,treasureGoal:1};
  const advanced={...state,unlocked:41,levels:advancedLevels,run:{...run,level:41,board:advancedBoard,terrain:{...terrain,marble},definition:advancedLevels[40]}};
  expect(isJewelState(advanced)).toBe(true);
  expect(isJewelState({...advanced,run:{...advanced.run,board:[board[0],...advancedBoard.slice(1)]}})).toBe(false);
  expect(isJewelState({...advanced,run:{...advanced.run,delivered:1}})).toBe(false);
  expect(isJewelState({...advanced,run:{...advanced.run,board:[...advancedBoard.slice(0,3),{id:4,color:3,special:'unknown'},...advancedBoard.slice(4)]}})).toBe(false);
 });
 it('accepts a longer catalog and a legacy run definition distinct from the current catalog',()=>{
  const extended=Array.from({length:1000},(_,i)=>({...levels[i%50],number:i+1,room:Math.floor(i/10)+1,chapter:Math.floor(i/50)+1,chapterName:'Chapter '+(Math.floor(i/50)+1)}));
  expect(isJewelState({...state,screen:'menu',run:null,levels:extended,unlocked:1000,stars:Array<number>(1000).fill(0),bestScores:Array<number>(1000).fill(0)})).toBe(true);
  const mask=Array<boolean>(64).fill(true);mask[0]=false;
  const modern=[{...levels[0],mask,layoutName:'New board'},...levels.slice(1)];
  expect(isJewelState({...state,levels:modern})).toBe(true);
  expect(isJewelState({...state,levels:modern,run:{...run,definition:modern[0]}})).toBe(false);
 });
 it('validates authoritative effects, terrain and neighbor geometry',()=>{
  const frame={board,removed:[0,1,2],score:150,collected:[1,1,1,0,0,0],chain:1,kind:'clear',terrain,delivered:0,effects:[{kind:'beam-h',origin:0,targets:[0,1,2]}]};
  const data={requestId:uuid,success:true,message:'',revision:1,frames:[frame]};
  expect(jewelReply({type:'lounge.jewels.result',data})).not.toBeNull();
  expect(jewelReply({type:'lounge.jewels.result',data:{...data,frames:[{...frame,removed:[64]}]}})).toBeNull();
  expect(jewelReply({type:'lounge.jewels.result',data:{...data,frames:[{...frame,effects:[{kind:'unknown',origin:0,targets:[0]}]}]}})).toBeNull();
  expect(jewelReply({type:'lounge.jewels.result',data:{...data,frames:[{...frame,effects:[{kind:'beam-h',origin:64,targets:[0]}]}]}})).toBeNull();
  expect(adjacent(7,8)).toBe(false);expect(adjacent(8,16)).toBe(true);expect(adjacent(0,1)).toBe(true);expect(adjacent(0,63)).toBe(false);
 });
 it('validates extended color collection targets and exposes all six colors',()=>{
  const dynasty={...levels[0],diamonds:14,topaz:20,garnets:22};
  expect(jewelColorGoals(dynasty).map(g=>g.goal)).toEqual([14,0,0,0,20,22]);
  const catalog=[dynasty,...levels.slice(1)];
  expect(isJewelState({...state,screen:'menu',run:null,levels:catalog})).toBe(true);
  expect(isJewelState({...state,screen:'menu',run:null,levels:[{...dynasty,topaz:-1},...levels.slice(1)]})).toBe(false);
  expect(isJewelState({...state,screen:'menu',run:null,levels:[{...dynasty,garnets:'22'},...levels.slice(1)]})).toBe(false);
 });
});
