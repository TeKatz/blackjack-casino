import {describe,expect,it} from 'vitest';
import {applyDraft,blankAsset,decodePixels,draftDelta,emptyWorkspace,encodePixels,mergeWorkspaces,paintPixel,place,putAsset,removeAsset,validateWorkspace} from '../src/lobby/valleyAssets';
import {assetCategory,importSummary,moveFrame,recordWorkspace,selectedWorkspace,stepWorkspace,transformFrame,workspaceHistory,workspaceUsage} from '../src/lobby/valleyAssetTools';

describe('Valley Asset Lab studio',()=>{
 it('creates blank terrain with the required origin while preserving decoration anchors',()=>{
  const terrain=blankAsset('terrain-bridge-wood',16,16);expect(terrain.ax).toBe(0);expect(terrain.ay).toBe(0);
  expect(validateWorkspace(putAsset(emptyWorkspace(),terrain)).assets[0]).toEqual(terrain);
  expect(blankAsset('prop-a',16,24)).toMatchObject({ax:8,ay:24});
 });
 it('groups a brush drag into one undo and persists undo/redo as normal draft deltas',()=>{
  const asset=blankAsset('prop-test',3,2),base=putAsset(emptyWorkspace(),asset);
  const first=putAsset(base,paintPixel(asset,0,0,0,'#ff0000'));
  const last=putAsset(first,paintPixel(first.assets[0],0,1,0,'#00ff00'));
  let history=recordWorkspace(recordWorkspace(workspaceHistory(base),first,'stroke-1'),last,'stroke-1');
  expect(history.past).toEqual([base]);
  history=stepWorkspace(history);expect(history.present).toEqual(base);
  expect(applyDraft(base,draftDelta(base,history.present))).toEqual(base);
  history=stepWorkspace(history,true);expect(history.present).toEqual(last);
  expect(applyDraft(base,draftDelta(base,history.present))).toEqual(last);
 });
 it('preserves no-op history and discards redo only after a real new edit',()=>{
  const base=emptyWorkspace(),one=putAsset(base,blankAsset('prop-a',2,2)),two=putAsset(one,blankAsset('prop-b',2,2));
  const history=stepWorkspace(recordWorkspace(recordWorkspace(workspaceHistory(base),one),two));
  expect(recordWorkspace(history,structuredClone(one))).toBe(history);
  expect(stepWorkspace(history,true).present).toBe(two);
  const branch=recordWorkspace(history,putAsset(one,blankAsset('prop-c',2,2)));
  expect(branch.future).toHaveLength(0);expect(stepWorkspace(branch,true)).toBe(branch);
 });
 it('restores deleted assets and all area placements together',()=>{
  const base=place(place(putAsset(emptyWorkspace(),blankAsset('prop-test',2,2)),'prop-test',3,4),'prop-test',45,30,'village');
  let history=recordWorkspace(workspaceHistory(base),removeAsset(base,'prop-test'));
  expect(history.present.placements).toEqual([]);history=stepWorkspace(history);expect(history.present).toEqual(base);
 });
 it('limits history by count and serialized retained size',()=>{
  let history=workspaceHistory(emptyWorkspace());
  for(let i=0;i<60;i++)history=recordWorkspace(history,putAsset(emptyWorkspace(),{...blankAsset('prop-a',2,2),fps:i%20+1}));
  expect(history.past).toHaveLength(40);
  const large={...blankAsset('prop-large',96,96),frames:Array(16).fill(blankAsset('prop-large',96,96).frames[0])};
  history=workspaceHistory(putAsset(emptyWorkspace(),large));
  for(let i=0;i<40;i++)history=recordWorkspace(history,putAsset(emptyWorkspace(),{...large,fps:i%20+1}));
  expect(history.past.length).toBeLessThan(40);
  expect(history.past.reduce((n,w)=>n+JSON.stringify(w).length,0)).toBeLessThanOrEqual(24_000_000);
 });
 it('mirrors straight RGBA pixels on rectangular frames without changing metadata or other frames',()=>{
  const pixels=Uint8ClampedArray.from([1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24]);
  const a={...blankAsset('prop-test',3,2),ax:1,ay:2,collision:[{x:0,y:1,w:2,h:1}],frames:[encodePixels(pixels),encodePixels(new Uint8ClampedArray(24))]};
  const horizontal=transformFrame(a,0,'horizontal'),vertical=transformFrame(a,0,'vertical');
  expect(Array.from(decodePixels(horizontal.frames[0]))).toEqual([9,10,11,12,5,6,7,8,1,2,3,4,21,22,23,24,17,18,19,20,13,14,15,16]);
  expect(Array.from(decodePixels(vertical.frames[0]))).toEqual([...pixels.slice(12),...pixels.slice(0,12)]);
  expect(transformFrame(horizontal,0,'horizontal')).toEqual(a);expect(transformFrame(vertical,0,'vertical')).toEqual(a);
  expect(horizontal.collision).toBe(a.collision);expect(horizontal.ax).toBe(1);expect(horizontal.frames[1]).toBe(a.frames[1]);
  expect(transformFrame(a,-1,'horizontal')).toBe(a);
 });
 it('reorders animation frames without dropping or duplicating pixels',()=>{
  const a=blankAsset('prop-test',2,2),red=paintPixel(a,0,0,0,'#ff0000').frames[0],blue=paintPixel(a,0,0,0,'#0000ff').frames[0];
  const sequence={...a,frames:[a.frames[0],red,blue]},moved=moveFrame(sequence,0,2);
  expect(moved.frames).toEqual([red,blue,a.frames[0]]);expect(moveFrame(moved,2,0)).toEqual(sequence);
  expect(moveFrame(sequence,0,3)).toBe(sequence);expect(moveFrame(sequence,1,1)).toBe(sequence);
 });
 it('exports a valid selected-asset bundle with only its placements across maps',()=>{
  const all=place(place(putAsset(putAsset(emptyWorkspace(),blankAsset('prop-a',2,2)),blankAsset('prop-b',2,2)),'prop-a',3,4,'village'),'prop-b',5,6);
  const selected=selectedWorkspace(all,'prop-a');expect(validateWorkspace(selected)).toEqual(selected);
  expect(selected.assets.map(a=>a.id)).toEqual(['prop-a']);expect(selected.placements).toEqual([{id:'prop-a',x:3,y:4,area:'village'}]);
  expect(workspaceUsage(selected).bytes).toBe(JSON.stringify(selected).length);
 });
 it('previews ID and occupied-tile conflicts by area without mutating either package',()=>{
  const a=blankAsset('prop-a',2,2),b=blankAsset('prop-b',2,2),base=putAsset(putAsset(emptyWorkspace(),a),b);
  const local=place(base,'prop-a',3,4),incoming=place(place(putAsset(putAsset(base,paintPixel(a,0,0,0,'#123456')),blankAsset('prop-c',2,2)),'prop-b',3,4),'prop-a',3,4,'village');
  const before=JSON.stringify([local,incoming]);expect(importSummary(local,incoming)).toEqual({added:1,changed:['prop-a'],unchanged:1,placements:1,placementConflicts:1,scenes:0,sceneConflicts:0});
  expect(JSON.stringify([local,incoming])).toBe(before);
  const history=recordWorkspace(workspaceHistory(local),mergeWorkspaces(local,incoming,true));
  expect(history.present.placements.find(p=>!p.area)?.id).toBe('prop-b');expect(stepWorkspace(history).present).toEqual(local);
 });
 it('classifies existing and town-expansion slots without changing IDs',()=>{
  expect(['house','prop-building-manor'].map(assetCategory)).toEqual(['buildings','buildings']);
  expect(assetCategory('terrain-bridge-stone')).toBe('terrain');expect(assetCategory('crop-carrot-2')).toBe('plants');
  expect(assetCategory('prop-portrait-mara')).toBe('portraits');expect(assetCategory('farmer-down-walk')).toBe('characters');
  expect(assetCategory('prop-icon-apple')).toBe('icons');expect(assetCategory('prop-new')).toBe('props');
 });
});
