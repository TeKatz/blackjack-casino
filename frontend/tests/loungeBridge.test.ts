import { describe, expect, it } from 'vitest';
import { isLoungeId, isLoungeSnapshot, loungeIds, readLoungeSnapshot } from '../src/lounge/bridge';

const games = loungeIds.map(id => ({id,status:null}));
const state = {version:1,language:'en',
  session:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',revision:0,sudoku:null,
  solitaireSession:'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',solitaireRevision:0,solitaire:null,
  wordSearchSession:'cccccccc-cccc-4ccc-8ccc-cccccccccccc',wordSearchRevision:0,wordSearch:null,
  memorySession:'dddddddd-dddd-4ddd-8ddd-dddddddddddd',memoryRevision:0,memory:null,
  jigsawSession:'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',jigsawRevision:0,jigsaw:null,
  adventureSession:'ffffffff-ffff-4fff-8fff-ffffffffffff',adventureRevision:0,adventure:null,
  towerDefenseSession:'11111111-1111-4111-8111-111111111111',towerDefenseRevision:0,towerDefense:null,
  minesweeperSession:'22222222-2222-4222-8222-222222222222',minesweeperRevision:0,minesweeper:null,
  musicEnabled:true,soundEnabled:true,
  animationsEnabled:true,games};

describe('Chill Lounge native navigation snapshot',()=>{
  it('accepts the twelve supported routes and their read-only statuses',()=>{
    expect(isLoungeSnapshot(state)).toBe(true);
    expect(isLoungeSnapshot({...state,language:'de',games:games.map(g=>({...g,status:'Saved'}))})).toBe(true);
    expect(readLoungeSnapshot({type:'lounge.snapshot',data:state})).toEqual(state);
  });
  it('rejects incomplete, duplicated, unknown or oversized routes',()=>{
    expect(isLoungeSnapshot({...state,games:games.slice(1)})).toBe(false);
    expect(isLoungeSnapshot({...state,games:[...games.slice(0,5),games[0]]})).toBe(false);
    expect(isLoungeSnapshot({...state,games:[...games.slice(0,5),{id:'blackjack',status:null}]})).toBe(false);
    expect(isLoungeSnapshot({...state,games:games.map(g=>({...g,status:'x'.repeat(241)}))})).toBe(false);
    expect(isLoungeSnapshot({...state,musicEnabled:'true'})).toBe(false);
    expect(readLoungeSnapshot({type:'untrusted.snapshot',data:state})).toBe(null);
    expect(isLoungeId('tales-backroom')).toBe(true);
    expect(isLoungeId('tower-defense')).toBe(true);
    expect(isLoungeId('minesweeper')).toBe(true);
    expect(isLoungeId('chess')).toBe(true);
    expect(isLoungeId('jewels')).toBe(true);
    expect(isLoungeId('transfer-bankroll')).toBe(false);
  });
});

describe('Lounge Mastery snapshot',()=>{
  const mastery={total:350,available:250,spent:100,lifetimePayout:500,exchangeRate:5,balanceVersion:1,
    games:[{id:'sudoku',english:'Sudoku',german:'Sudoku',points:350,level:2,levelStart:250,nextLevel:750}]};
  it('accepts native balances and future game ids without hardcoded rows',()=>{
    expect(isLoungeSnapshot({...state,mastery})).toBe(true);
    expect(isLoungeSnapshot({...state,mastery:{...mastery,total:360,available:260,games:[...mastery.games,
      {id:'new-game',english:'New',german:'Neu',points:10,level:1,levelStart:0,nextLevel:250}]}})).toBe(true);
  });
  it('rejects mismatched balances, duplicate rows and bad progress',()=>{
    expect(isLoungeSnapshot({...state,mastery:{...mastery,available:350}})).toBe(false);
    expect(isLoungeSnapshot({...state,mastery:{...mastery,games:[...mastery.games,...mastery.games]}})).toBe(false);
    expect(isLoungeSnapshot({...state,mastery:{...mastery,games:[{...mastery.games[0],levelStart:400}]}})).toBe(false);
  });
});
