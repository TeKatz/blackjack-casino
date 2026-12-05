import {describe,it,expect} from 'vitest';
import {validateCutscenes,eligibleScene,worldDrop,wheelZoom,placeableId,type Cutscene} from '../src/lobby/valleyCutscenes';
import {emptyWorkspace,parseWorkspace,exportWorkspace,applyDraft,draftDelta,mergeWorkspaces,validateWorkspace} from '../src/lobby/valleyAssets';
import {recordWorkspace,stepWorkspace,workspaceHistory,selectedWorkspace} from '../src/lobby/valleyAssetTools';

const scene:Cutscene={id:'scene-intro',name:'Intro',area:'farm',enabled:true,once:true,trigger:{kind:'tile',x:6,z:8},actions:[{kind:'camera',x:5,z:6,ms:1000},{kind:'actor',actor:'mara',x:7,z:7,ms:500},{kind:'fade',opacity:50,ms:500},{kind:'text',speaker:'Mara',en:'Hello!',de:'Hallo!'},{kind:'wait',ms:200}]};
describe('Valley cutscene packages',()=>{
 it('roundtrips scenes and leaves legacy bundles unchanged',()=>{
  const base=emptyWorkspace(),w={...base,cutscenes:[scene]};
  expect(validateWorkspace(base)).toEqual(base);
  expect(parseWorkspace(exportWorkspace(w))).toEqual(w);
  expect(applyDraft(base,draftDelta(base,w))).toEqual(w);
  expect(applyDraft(w,draftDelta(w,base))).toEqual(base);
  expect(selectedWorkspace(w,'tree')).toEqual(base);
 });
 it('merges by stable scene ID and retains local deletions through rebasing',()=>{
  const base={...emptyWorkspace(),cutscenes:[scene]};
  const incoming={...emptyWorkspace(),cutscenes:[{...scene,name:'Updated'},{...scene,id:'scene-new'}]};
  expect(mergeWorkspaces(base,incoming).cutscenes?.map(s=>s.name)).toEqual(['Intro','Intro']);
  expect(mergeWorkspaces(base,incoming,true).cutscenes?.[0].name).toBe('Updated');
  expect(applyDraft(incoming,draftDelta(base,emptyWorkspace())).cutscenes?.map(s=>s.id)).toEqual(['scene-new']);
  expect(stepWorkspace(recordWorkspace(workspaceHistory(emptyWorkspace()),base)).present).toEqual(emptyWorkspace());
 });
 it('rejects invalid IDs, duplicate scenes, out-of-map triggers and unsafe actions',()=>{
  expect(()=>validateCutscenes([scene,scene])).toThrow();
  expect(()=>validateCutscenes([{...scene,trigger:{kind:'tile',x:18,z:0}}])).toThrow();
  expect(()=>validateCutscenes([{...scene,actions:[{kind:'script',code:'x'}]}])).toThrow();
  expect(()=>validateCutscenes([{...scene,actions:[{kind:'fade',opacity:101,ms:0}]}])).toThrow();
  expect(()=>validateCutscenes([{...scene,actions:[{kind:'wait',ms:10001}]}])).toThrow();
  expect(()=>validateCutscenes([{...scene,actions:[{kind:'text',speaker:'Mara',en:'Hi',de:''}]}])).toThrow();
 });
 it('matches only enabled triggers of the proper area and event, with session-once semantics',()=>{
  const tile={x:6,z:8},seen=new Set<string>();
  expect(eligibleScene([scene],seen,'farm',tile,'tile')).toBe(scene);
  expect(eligibleScene([scene],seen,'farm',tile,'enter')).toBeUndefined();
  expect(eligibleScene([scene],seen,'village',tile,'tile')).toBeUndefined();
  expect(eligibleScene([{...scene,enabled:false}],seen,'farm',tile,'tile')).toBeUndefined();
  seen.add(scene.id);expect(eligibleScene([scene],seen,'farm',tile,'tile')).toBeUndefined();
  expect(eligibleScene([{...scene,once:false}],seen,'farm',tile,'tile')).toBeDefined();
 });
});
describe('World placement and drawing zoom',()=>{
 it('converts scaled canvas coordinates using the actual camera origin',()=>{
  const rect={left:10,top:20,width:480,height:240},frame={origin:[160,80] as [number,number],w:160,h:80};
  expect(worldDrop(58,68,rect,frame,'village')).toEqual({x:11,z:6});
  expect(worldDrop(9,68,rect,frame,'village')).toBeNull();
  expect(worldDrop(490,68,rect,frame,'village')).toBeNull();
  expect(worldDrop(58,68,rect,{...frame,origin:[900,80]},'village')).toBeNull();
 });
 it('keeps zoom integral and bounded and excludes non-decorative slots',()=>{
  expect(wheelZoom(12,-120)).toBe(14);expect(wheelZoom(12,120)).toBe(10);expect(wheelZoom(2,120)).toBe(2);expect(wheelZoom(32,-120)).toBe(32);
  expect(placeableId('tree')).toBe(true);expect(placeableId('prop-building-inn')).toBe(true);expect(placeableId('prop-my-crate')).toBe(true);
  expect(placeableId('prop-portrait-mara')).toBe(false);expect(placeableId('prop-icon-apple')).toBe(false);expect(placeableId('terrain-water')).toBe(false);
 });
});
