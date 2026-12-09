import {describe,it,expect} from 'vitest';
import {markedRuns,lineMatches,previewMark} from '../src/lounge/nonogramPresentation';
describe('nonogram presentation',()=>{
 it('matches ordered contiguous runs, including empty lines and crosses',()=>{
  expect(markedRuns([1,1,2,1,0,1,1,1])).toEqual([2,1,3]);
  expect(lineMatches([0,2,0],[0])).toBe(true);
  expect(lineMatches([1,1,0,1],[1,2])).toBe(false);
  expect(lineMatches([1,1,2,1],[2,1])).toBe(true);
 });
 it('previews the same mark toggle as the native rules',()=>{
  expect(previewMark(0,1)).toBe(1);expect(previewMark(1,1)).toBe(0);
  expect(previewMark(1,2)).toBe(2);expect(previewMark(2,0)).toBe(0);
 });
});
