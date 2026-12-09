import {describe,it,expect} from 'vitest';
import {markedRuns,lineMatches,previewMark,applyPaintPreview,paintAcknowledged} from '../src/lounge/nonogramPresentation';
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

it('reconciles an acknowledged absolute batch without toggling cells twice',()=>{
 const edits=[{index:0,mark:1},{index:1,mark:2},{index:0,mark:0}];
 expect(applyPaintPreview([0,0,0],edits)).toEqual([0,2,0]);
 expect(applyPaintPreview([1,2,0],edits)).toEqual([0,2,0]);
});

it('does not retire a sent batch on an unrelated render or snapshot',()=>{
 expect(paintAcknowledged(7,7)).toBe(false);
 expect(paintAcknowledged(7,6)).toBe(false);
 expect(paintAcknowledged(7,8)).toBe(true);
 expect(paintAcknowledged(8,8)).toBe(false);
});
