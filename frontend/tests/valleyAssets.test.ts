import batch from './fixtures/valley-batch.json';
import approved from '../../src/BlackjackCasino.Assets/Valley/approved.json';
import {describe,it,expect} from 'vitest';
import {blankAsset,emptyWorkspace,paintPixel,paintStroke,floodPixel,treeWindOffset,decodePixels,putAsset,place,removeAsset,parseWorkspace,exportWorkspace,animationFrame,validateWorkspace,mergeWorkspaces,draftDelta,applyDraft,collisionFromDrag,editableCollision,placementAtPoint} from '../src/lobby/valleyAssets';
describe('Valley asset workspace',()=>{
 it('loads the external batch contract, edits a frame and roundtrips collision and placement',()=>{const pack=validateWorkspace(batch),a=pack.assets[0];expect(a.frames).toHaveLength(2);const local=mergeWorkspaces(emptyWorkspace(),pack);const edited=paintPixel(a,1,1,1,'#ffcc11');const restored=parseWorkspace(exportWorkspace(putAsset(local,edited)));expect(restored.assets[0].frames[0]).toBe(a.frames[0]);expect(restored.assets[0].frames[1]).not.toBe(a.frames[1]);expect(restored.assets[0].collision).toEqual(a.collision);expect(restored.placements).toEqual(pack.placements);});
 it('validates the canonical approved bundle before packaging',()=>{expect(validateWorkspace(approved)).toEqual(approved);});
 it('roundtrips exact RGBA pixels, metadata and placements',()=>{let a=blankAsset('prop-flower',16,16);a=paintPixel(a,0,3,5,'#ff8844');const w=place(putAsset(emptyWorkspace(),a),a.id,8,7);expect(parseWorkspace(exportWorkspace(w))).toEqual(w);expect(Array.from(decodePixels(a.frames[0]).slice((5*16+3)*4,(5*16+3)*4+4))).toEqual([255,136,68,255]);});
 it('erases and rejects out-of-range painting',()=>{let a=paintPixel(blankAsset('prop-test',2,2),0,1,1,'#ffffff');expect(paintPixel(a,0,2,1,'#123456')).toBe(a);a=paintPixel(a,0,1,1,null);expect(Array.from(decodePixels(a.frames[0]))).toEqual(Array(16).fill(0));});
 it('replaces a placement and removes orphaned placements with the asset',()=>{let w=putAsset(putAsset(emptyWorkspace(),blankAsset('prop-a',2,2)),blankAsset('prop-b',2,2));w=place(place(w,'prop-a',1,2),'prop-b',1,2);expect(w.placements).toEqual([{id:'prop-b',x:1,y:2}]);expect(removeAsset(w,'prop-b').placements).toEqual([]);expect(place(w,'prop-a',32,0)).toBe(w);});
 it('rejects unsafe IDs, invalid payloads, wrong terrain dimensions and dangling references',()=>{expect(()=>validateWorkspace(putAsset(emptyWorkspace(),blankAsset('../bad',2,2)))).toThrow();expect(()=>validateWorkspace(putAsset(emptyWorkspace(),{...blankAsset('tree',2,2),frames:['bad']}))).toThrow();expect(()=>validateWorkspace(putAsset(emptyWorkspace(),blankAsset('terrain-grass',2,2)))).toThrow();expect(()=>validateWorkspace({...emptyWorkspace(),placements:[{id:'prop-missing',x:1,y:1}]})).toThrow();});
 it('loops animation and respects reduced motion',()=>{const a=blankAsset('prop-test',2,2);a.frames=[a.frames[0],a.frames[0],a.frames[0]];a.fps=4;expect(animationFrame(a,.5,true)).toBe(2);expect(animationFrame(a,.75,true)).toBe(0);expect(animationFrame(a,.5,false)).toBe(0);});
 it('preserves automatic wind on single-frame edited trees, not custom animations or reduced motion',()=>{const a=blankAsset('tree',32,32);expect(treeWindOffset(a,1,true)).toBe(1);expect(treeWindOffset(a,3,true)).toBe(-1);expect(treeWindOffset(a,1,false)).toBe(0);expect(treeWindOffset({...a,frames:[a.frames[0],a.frames[0]]},1,true)).toBe(0);expect(treeWindOffset(blankAsset('prop-tree',32,32),1,true)).toBe(0);});
 it('connects fast brush strokes without gaps',()=>{const a=paintStroke(blankAsset('prop-line',8,8),0,{x:0,y:0},{x:7,y:7},'#ffffff');const data=decodePixels(a.frames[0]);for(let i=0;i<8;i++)expect(data[(i*8+i)*4+3]).toBe(255);expect(data[7]).toBe(0);});
 it('fills only the connected region and supports transparent erasing',()=>{let a=paintStroke(blankAsset('prop-fill',5,5),0,{x:2,y:0},{x:2,y:4},'#ffffff');a=floodPixel(a,0,0,0,'#ff0000');const d=decodePixels(a.frames[0]);expect(Array.from(d.slice(0,4))).toEqual([255,0,0,255]);expect(d[(4*5+4)*4+3]).toBe(0);expect(d[(4*5+2)*4+3]).toBe(255);a=floodPixel(a,0,0,0,null);expect(decodePixels(a.frames[0])[3]).toBe(0);});
 it('preserves collision geometry in exports, rejects out-of-bounds geometry and supports explicit passability',()=>{const a={...blankAsset('prop-rock',16,16),collision:[{x:2,y:8,w:12,h:8}]};const w=putAsset(emptyWorkspace(),a);expect(parseWorkspace(exportWorkspace(w))).toEqual(w);expect(()=>validateWorkspace(putAsset(w,{...a,collision:[{x:2,y:8,w:15,h:8}]}))).toThrow();expect(editableCollision({...a,collision:[]})).toEqual([]);expect(collisionFromDrag({x:8,y:9},{x:2,y:5})).toEqual({x:2,y:5,w:7,h:5});});
 it('imports new assets without discarding local assets or overwriting matching IDs by default',()=>{const a=blankAsset('prop-a',2,2),b=blankAsset('prop-b',2,2),changed=paintPixel(a,0,0,0,'#ff0000');const local=putAsset(emptyWorkspace(),a),incoming=putAsset(putAsset(emptyWorkspace(),changed),b);expect(mergeWorkspaces(local,incoming).assets).toEqual([a,b]);expect(mergeWorkspaces(local,incoming,true).assets).toEqual([changed,b]);});
 it('rebases saved draft edits and deletions onto a newer approved library',()=>{const a=blankAsset('prop-a',2,2),b=blankAsset('prop-b',2,2),c=blankAsset('prop-c',2,2),base=putAsset(putAsset(emptyWorkspace(),a),b),edit=paintPixel(a,0,0,0,'#112233');const local=putAsset(removeAsset(base,b.id),edit),newBase=putAsset(base,c);expect(applyDraft(newBase,draftDelta(base,local)).assets).toEqual([edit,c]);});
 it('receives new approved revisions for untouched assets',()=>{const a=blankAsset('prop-a',2,2),base=putAsset(emptyWorkspace(),a),revision=paintPixel(a,0,0,0,'#123456');expect(applyDraft(putAsset(base,revision),draftDelta(base,base)).assets).toEqual([revision]);});
 it('preserves legacy farm coordinates and distinguishes placements by area in exports and draft deltas',()=>{const a=blankAsset('prop-flower',16,16);const base=place(putAsset(emptyWorkspace(),a),a.id,3,4);const all=place(place(base,a.id,3,4,'home'),a.id,31,25,'woods');expect(all.placements).toHaveLength(3);expect(parseWorkspace(exportWorkspace(all))).toEqual(all);const edited=place(all,null,3,4,'home');expect(applyDraft(all,draftDelta(all,edited))).toEqual(edited);expect(mergeWorkspaces(base,all).placements).toHaveLength(3);expect(place(all,a.id,31,25,'home')).toBe(all);expect(validateWorkspace(base)).toEqual(base);});
 it('roundtrips new town placements beyond the previous bounds and bridge tiles',()=>{
  // Terrain tiles use origin anchors, including bridge tiles.
  const wood={...blankAsset('terrain-bridge-wood',16,16),ax:0,ay:0},stone={...blankAsset('terrain-bridge-stone',16,16),ax:0,ay:0},prop=blankAsset('prop-building-manor',96,80);
  const w=place(putAsset(putAsset(putAsset(emptyWorkspace(),wood),stone),prop),prop.id,50,34,'village');
  expect(parseWorkspace(exportWorkspace(w))).toEqual(w);expect(w.placements).toHaveLength(1);
  expect(place(w,prop.id,52,36,'village')).toBe(w);
 });
});

describe('World placement deletion',()=>{
 it('selects a tall sprite outside its anchor tile and removes only its placement',()=>{
  const a=paintPixel({...blankAsset('prop-tall',16,32),ax:8,ay:32,collision:[{x:6,y:28,w:4,h:4}]},0,7,2,'#447733');
  const w=place(place(putAsset(emptyWorkspace(),a),a.id,4,5),a.id,8,5);
  const picked=placementAtPoint(w,'farm',71,66);
  expect(picked).toMatchObject({id:a.id,x:4,y:5});
  const next=place(w,null,picked!.x,picked!.y,'farm');
  expect(next.assets).toEqual(w.assets);
  expect(next.placements).toEqual([{id:a.id,x:8,y:5}]);
  expect(placementAtPoint(next,'farm',71,66)).toBeUndefined();
  expect(placementAtPoint(w,'village',71,66)).toBeUndefined();
 });
 it('chooses the topmost painted sprite by depth and uses anchor tile fallback',()=>{
  const a=paintPixel(blankAsset('prop-back',16,32),0,3,20,'#ffffff');
  const b=paintPixel(blankAsset('prop-front',16,32),0,3,4,'#ffffff');
  const w=place(place(putAsset(putAsset(emptyWorkspace(),a),b),a.id,3,4),b.id,3,5);
  expect(placementAtPoint(w,'farm',51,68)?.id).toBe('prop-front');
  expect(placementAtPoint(w,'farm',62,94)?.id).toBe('prop-front');
 });
});
