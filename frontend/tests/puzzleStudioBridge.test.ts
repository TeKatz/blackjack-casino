import {describe,it,expect} from 'vitest';
import {isStudioState} from '../src/lounge/puzzleStudioBridge';
const state={mode:'nonograms',level:0,total:25,completed:[],size:5,rows:[[1],[1],[2],[3],[5]],columns:[[5],[3],[2],[1],[1]],marks:Array(25).fill(0),tiles:[],moves:0,hints:0,finished:false,canUndo:false,hasPair:true,hint:[]};
describe('puzzle studio snapshot',()=>{it('accepts a bounded grid and rejects malformed snapshots',()=>{expect(isStudioState(state)).toBe(true);expect(isStudioState({...state,marks:[0]})).toBe(false);expect(isStudioState({...state,level:25})).toBe(false);expect(isStudioState({...state,rows:[[99]]})).toBe(false);});});

it('validates Mahjong library metadata and half-tile coordinates',()=>{
 const board={...state,mode:'mahjong',screen:'menu',total:30,size:0,rows:[],columns:[],marks:[],
 levels:Array.from({length:30},(_,level)=>({level,tiles:24,layers:2,started:false,legacy:false})),
 tiles:[{x:1.5,y:2,z:1,face:2,removed:false,free:true}]};
 expect(isStudioState(board)).toBe(true);
 expect(isStudioState({...board,screen:'invalid'})).toBe(false);
 expect(isStudioState({...board,levels:[]})).toBe(false);
 expect(isStudioState({...board,tiles:[{...board.tiles[0],x:1.25}]})).toBe(false);
});

it('validates the nonogram library metadata and rejects malformed level sizes',()=>{
 const library={...state,screen:'menu',nonogramLevels:Array.from({length:25},(_,level)=>({level,size:5*(1+Math.floor(level/5)),started:false}))};
 expect(isStudioState(library)).toBe(true);
 expect(isStudioState({...library,screen:'other'})).toBe(false);
 expect(isStudioState({...library,nonogramLevels:library.nonogramLevels.slice(1)})).toBe(false);
 expect(isStudioState({...library,nonogramLevels:library.nonogramLevels.map(l=>({...l,size:99}))})).toBe(false);
});
