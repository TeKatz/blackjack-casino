import {describe,it,expect} from 'vitest';
import {facingField,interactionTarget,cycleHotbar,portalMarker,markerAboveActor} from '../src/lobby/valleyInteraction';
import {retainSnapshot} from '../src/lobby/valleyFarmBridge';
import type {DialogueActor} from '../src/lobby/valleyDialogue';
import type {ValleyMap,Portal} from '../src/lobby/valleyMaps';
const house:Portal={id:'farm-home',x:5,z:6,to:'home',arrivalX:6.5,arrivalZ:10.5,en:'Home',de:'Haus',opens:0,closes:1440};
const edge:Portal={...house,id:'farm-village',x:17,z:7,to:'village'};
const map:ValleyMap={id:'farm',en:'Farm',de:'Farm',width:18,height:18,indoor:false,tiles:Array(18).fill('g'.repeat(18)),scenery:[{slot:'house',x:48,y:103},{slot:'prop-shipping-bin',x:88,y:176}],portals:[house,edge]};
const actor:DialogueActor={id:'mara',name:{en:'Mara',de:'Mara'},area:'farm',x:7,z:7,sprite:'prop-npc-mara',questAvailable:true};
describe('Valley interaction targeting and markers',()=>{
 it('uses the cardinal facing tile independently of mouse coordinates',()=>{
  const pose={x:6.5,z:8.5,direction:Math.PI/2};
  expect(facingField(pose,'farm')).toEqual({x:6,z:9});
  expect(facingField({...pose,direction:0},'farm')).toEqual({x:7,z:8});
  expect(facingField({...pose,direction:-Math.PI/2},'farm')).toEqual({x:6,z:7});
  expect(facingField({...pose,direction:Math.PI},'farm')).toEqual({x:5,z:8});
  expect(facingField({x:.5,z:1.5,direction:Math.PI},'farm')).toBeNull();
 });
 it('resolves actor, door, service and chest on the same highlighted tile',()=>{
  expect(interactionTarget({x:7.5,z:8.5,direction:-Math.PI/2},map,[actor],[])?.kind).toBe('actor');
  expect(interactionTarget({x:5.5,z:7.5,direction:-Math.PI/2},map,[actor],[])?.kind).toBe('portal');
  expect(interactionTarget({x:5.5,z:9.5,direction:Math.PI/2},map,[actor],[])?.kind).toBe('commerce');
  expect(interactionTarget({x:6.5,z:8.5,direction:Math.PI/2},map,[actor],[{x:6,z:9}])?.kind).toBe('chest');
  expect(interactionTarget({x:17.5,z:7.5,direction:0},map,[actor],[])?.kind).toBe('portal');
  expect(interactionTarget({x:6.5,z:8.5,direction:Math.PI/2},map,[actor],[])?.kind).toBe('field');
 });
 it('aligns the doorway arrow to the building and points outward at the border',()=>{
  expect(portalMarker(map,house,0,false)).toEqual({x:80,y:94,direction:'down'});
  expect(portalMarker(map,edge,0,false)).toEqual({x:280,y:120,direction:'right'});
  expect(portalMarker(map,house,Math.PI/5.4,true).y).not.toBe(94);
  expect(portalMarker(map,house,7,false).y).toBe(94);
 });
 it('anchors quest markers to changing actor coordinates and artwork height',()=>{
  const a=markerAboveActor(7,7,20),b=markerAboveActor(8,9,20);
  expect(b.x-a.x).toBe(16);expect(b.y-a.y).toBe(32);
  expect(markerAboveActor(7,7,28).y).toBe(a.y-8);
 });
 it('cycles the ten slots without scrolling past either end',()=>{
  expect(cycleHotbar(9,120)).toBe(0);expect(cycleHotbar(0,-120)).toBe(9);
  expect(cycleHotbar(3,120)).toBe(4);expect(cycleHotbar(3,0)).toBe(3);
  expect(cycleHotbar(22,-120)).toBe(9);
 });
 it('keeps unchanged native snapshot slices referentially stable',()=>{
  const old=[{id:'hoe',count:1,slot:1}],next=[{id:'hoe',count:1,slot:1}];
  expect(retainSnapshot(old,next)).toBe(old);
  const changed=[{id:'hoe',count:1,slot:2}];expect(retainSnapshot(old,changed)).toBe(changed);
 });
 it('offers the bed only in the farmhouse and near its actual tile',()=>{
  const home:ValleyMap={id:'home',en:'Home',de:'Haus',width:14,height:12,indoor:true,tiles:Array(12).fill('f'.repeat(14)),scenery:[{slot:'prop-interior-bed',x:56,y:64}],portals:[]};
  expect(interactionTarget({x:3.5,z:4.5,direction:-Math.PI/2},home,[],[])?.kind).toBe('bed');
  expect(interactionTarget({x:4.5,z:3.5,direction:0},home,[],[])?.kind).toBe('bed');
  expect(interactionTarget({x:10.5,z:10.5,direction:0},home,[],[])?.kind).toBe('field');
 });
});