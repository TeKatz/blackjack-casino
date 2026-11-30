import {describe,expect,it} from 'vitest';
import {categories,isDiceReply,isDiceSnapshot} from '../src/dice/bridge';
import type {DiceSnapshot} from '../src/dice/bridge';
import {DICE_ROLL_MS,dieOrientation,dieSpin,nextPresentedRoll,receiptHasSnapshot,scoreKind} from '../src/dice/presentation';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {DiceCube} from '../src/dice/DiceCube';
const guid='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const game={gameId:guid,dice:[0,0,0,0,0],held:[false,false,false,false,false],
 rollsUsed:0,filledCount:0,isComplete:false,canScore:false,canRoll:true,isAdditionalKniffel:false,
 kniffelsScored:0,upperSubtotal:0,upperBonus:0,lowerSubtotal:0,additionalKniffelBonus:0,total:0,
 categories:categories.map((id,i)=>({id,name:id,stored:null,preview:null,upper:i<6}))};
const state={language:'en',mode:'casual',bankroll:'500',stakeOptions:['100','500','2500','10000','50000','100000'],
 stakePrizes:['100','500','2500','10000','50000','100000'].map(stake=>({stake,prizes:['5250','2110','500','250']})),
 casualHasSaved:false,casualCompleted:false,game,table:null,profile:null,diceVariant:'dice-aurora',
 dicePalette:{top:'#389E97',bottom:'#573776',pips:'#E1FFF4',edge:'#8BE5D3',glow:'#86EDDA',engraved:false},
 soundEnabled:true,animationsEnabled:true,musicEnabled:true,musicVolume:0.5,notice:'Ready',completionNotice:'',
 events:[],rollToken:0,rollingIndices:[],completionXp:200,completionSeasonXp:100};
const snapshot={version:1,session:guid,revision:0,state};
describe('Midnight Dice native snapshot validation',()=>{
 it('accepts exact C# dice, 13 categories and established casino price list',()=>expect(isDiceSnapshot(snapshot)).toBe(true));
 it('rejects forged, malformed or duplicate scoring data',()=>{
   expect(isDiceSnapshot({...snapshot,state:{...state,game:{...game,dice:[1,1,1,1,9]}}})).toBe(false);
   expect(isDiceSnapshot({...snapshot,state:{...state,game:{...game,rollsUsed:1,dice:[0,0,0,0,0]}}})).toBe(false);
   expect(isDiceSnapshot({...snapshot,state:{...state,game:{...game,categories:[...game.categories.slice(0,12),game.categories[0]]}}})).toBe(false);
   expect(isDiceSnapshot({...snapshot,state:{...state,bankroll:'Infinity'}})).toBe(false);
   expect(isDiceSnapshot({...snapshot,state:{...state,mode:'casino',table:null}})).toBe(false);
   expect(isDiceSnapshot({...snapshot,state:{...state,dicePalette:{...state.dicePalette,edge:'javascript:evil'}}})).toBe(false);
 });
 it('receipts require a matching canonical GUID, revision and status',()=>{
   expect(isDiceReply({requestId:guid,success:true,revision:2,message:'saved'})).toBe(true);
   expect(isDiceReply({requestId:'not-a-guid',success:true,revision:2,message:'saved'})).toBe(false);
   expect(isDiceReply({requestId:guid,success:true,revision:-1,message:'saved'})).toBe(false);
 });
});

describe('Midnight Dice presentation',()=>{
 const initial=snapshot as DiceSnapshot;
 const rolled:DiceSnapshot={...initial,revision:1,state:{...initial.state,rollToken:1,
   rollingIndices:[0,1,2,3,4],game:{...initial.state.game,dice:[1,2,3,4,5],rollsUsed:1,canScore:true}}};
 it('starts only a new roll within the same game/session; preserves previous faces',()=>{
  expect(DICE_ROLL_MS).toBe(620);
  expect(nextPresentedRoll(initial,rolled,true)).toEqual({token:1,indices:[0,1,2,3,4],previous:initial.state.game});
  expect(nextPresentedRoll(rolled,rolled,true)).toBeNull();
  expect(nextPresentedRoll(null,rolled,true)).toBeNull();
  expect(nextPresentedRoll(initial,rolled,false)).toBeNull();
  expect(nextPresentedRoll(initial,{...rolled,session:'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'},true)).toBeNull();
  expect(nextPresentedRoll(initial,{...rolled,state:{...rolled.state,game:{...rolled.state.game,
   gameId:'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'}}},true)).toBeNull();
  const reroll={...rolled,revision:3,state:{...rolled.state,rollToken:2,rollingIndices:[1,3,4]}};
  expect(nextPresentedRoll(rolled,reroll,true)?.indices).toEqual([1,3,4]);
 });
 it('keeps command serialization until the corresponding authoritative snapshot',()=>{
  const reply={requestId:guid,success:true,message:'Saved',revision:1};
  expect(receiptHasSnapshot(reply,null)).toBe(false);
  expect(receiptHasSnapshot(reply,initial)).toBe(false);
  expect(receiptHasSnapshot(reply,rolled)).toBe(true);
  expect(receiptHasSnapshot(reply,{...rolled,revision:2})).toBe(true);
 });
 it('distinguishes positive, scratch-only, booked and not-yet-available categories',()=>{
  const row=initial.state.game.categories[0];
  expect(scoreKind(row,false)).toBe('unavailable');
  expect(scoreKind({...row,preview:4},true)).toBe('positive');
  expect(scoreKind({...row,preview:0},true)).toBe('scratch');
  expect(scoreKind({...row,stored:0},true)).toBe('filled');
  expect(scoreKind({...row,preview:5},false)).toBe('unavailable');
 });
 it('lands on the native face for every starting/ending orientation without reversing',()=>{
  const faces=[0,1,2,3,4,5,6];
  for(const from of faces)for(const to of faces.slice(1)){
   const start=dieOrientation(from),end=dieOrientation(to);
   for(let axis=0;axis<2;axis++){
    const spin=dieSpin(start[axis],end[axis]);
    expect(spin).toBeGreaterThanOrEqual(360);
    expect(spin).toBeLessThan(720);
    expect((start[axis]+spin-end[axis])%360).toBe(0);
   }
  }
 });
 it('keeps the same face renderer and exposes the roll layer only during motion',()=>{
  const props={value:6,previousValue:3,palette:initial.state.dicePalette,index:0};
  const idle=renderToStaticMarkup(createElement(DiceCube,{...props,rolling:false}));
  const moving=renderToStaticMarkup(createElement(DiceCube,{...props,rolling:true}));
  expect(idle).toContain('data-testid="dice-flat-face"');
  expect(idle).not.toContain('data-testid="dice-rolling-3d"');
  expect(idle).toContain('class="md-die-roll-3d" style="visibility:hidden"');
  expect(idle).toContain('class="md-die-flat-face" style="visibility:visible"');
  expect(moving).toContain('class="md-die-roll-3d" style="visibility:visible"');
  expect(moving).toContain('class="md-die-flat-face" style="visibility:hidden"');
  expect(moving).toContain('data-testid="dice-rolling-3d"');
  expect(moving).toContain('--die-duration:620ms');
  expect((idle.match(/class="md-cube-face md-face-/g)??[]).length).toBe(6);
  expect((moving.match(/class="md-cube-face md-face-/g)??[]).length).toBe(6);
 });
});
