import {describe,it,expect} from 'vitest';
import {isStudioState} from '../src/lounge/puzzleStudioBridge';
const state={mode:'nonograms',level:0,total:25,completed:[],size:5,rows:[[1],[1],[2],[3],[5]],columns:[[5],[3],[2],[1],[1]],marks:Array(25).fill(0),tiles:[],moves:0,hints:0,finished:false,canUndo:false,hasPair:true,hint:[]};
describe('puzzle studio snapshot',()=>{it('accepts a bounded grid and rejects malformed snapshots',()=>{expect(isStudioState(state)).toBe(true);expect(isStudioState({...state,marks:[0]})).toBe(false);expect(isStudioState({...state,level:25})).toBe(false);expect(isStudioState({...state,rows:[[99]]})).toBe(false);});});
