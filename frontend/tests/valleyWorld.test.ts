import {farmArt} from '../src/lobby/valleyFarmArt';
import {outsideDistance,outsideSlot,outsideProp} from '../src/lobby/valleyScenicBorder';
import {worldDrop} from '../src/lobby/valleyCutscenes';
import {landmarkArt} from '../src/lobby/valleyLandmarkArt';
import {areaSizes} from '../src/lobby/valleyMaps';
import {townDesigns} from '../src/lobby/valleyTownArt';
import {defaultAnchor,defaultCollision,slotIds} from '../src/lobby/valleyAssets';
import {isValleyMap} from '../src/lobby/valleyFarmBridge';
import {blankAsset,emptyWorkspace,putAsset,place} from '../src/lobby/valleyAssets';
import {commerceTile,type ValleyMap} from '../src/lobby/valleyMaps';
import {describe,it,expect} from 'vitest';
import {initialPlots,project,unproject,walkable,worldCollisions,nearestWalkable,cameraOrigin,pickPlot,farmerDirection,mapTerrain} from '../src/lobby/valleyWorld';
describe('Midnight Valley prototype',()=>{
 it('starts with 20 distinct beds and five plant kinds',()=>{const p=initialPlots();expect(p).toHaveLength(20);expect(new Set(p.map(x=>x.x+':'+x.z)).size).toBe(20);expect(new Set(p.map(x=>x.kind).filter(Boolean)).size).toBe(5);});
 it('round trips the top-down ground projection',()=>{const [x,z]=unproject(...project(8.5,10.5));expect(x).toBeCloseTo(8.5);expect(z).toBeCloseTo(10.5);});
 it('keeps walkers out of house, pond and map edges',()=>{expect(walkable(4,4)).toBe(false);expect(walkable(14,3)).toBe(false);expect(walkable(0,8)).toBe(false);expect(walkable(8,8)).toBe(false);expect(walkable(7,8.5)).toBe(true);});
 it('picks the same bed at different viewport sizes and camera positions',()=>{const plots=initialPlots(),p=plots[0];for(const [w,h] of [[320,180],[240,160],[480,300]]){const origin=cameraOrigin(p.x+.5,p.z+.5,w,h);const [x,y]=project(p.x+.5,p.z+.5);expect(pickPlot(plots,origin,x-origin[0],y-origin[1])).toBe(p);}});
 it('clamps the camera at map edges and centers small maps in larger viewports',()=>{expect(cameraOrigin(0,0,160,160)).toEqual([-48,-48]);expect(cameraOrigin(32,30,160,160)).toEqual([400,368]);expect(cameraOrigin(16,15,640,640)).toEqual([-64,-80]);});
 it('selects four directional poses',()=>{expect([0,Math.PI/2,Math.PI,-Math.PI/2].map(farmerDirection)).toEqual(['right','down','left','up']);});
 it('uses the same placement anchor for collision and sprite rendering',()=>{const a={...blankAsset('prop-rock',16,16),collision:[{x:2,y:8,w:12,h:8}]};const w=place(putAsset(emptyWorkspace(),a),a.id,3,10),rects=worldCollisions(w);expect(rects).toContainEqual({x:50,y:168,w:12,h:8});expect(walkable(3.5,10.75,rects)).toBe(false);expect(walkable(3.5,10.75,worldCollisions())).toBe(true);expect(nearestWalkable(3.5,10.75,rects)).not.toBeNull();});
 it('lets explicit empty collision override a built-in footprint',()=>{const a={...blankAsset('house',80,80),collision:[]};expect(walkable(4,4,worldCollisions(putAsset(emptyWorkspace(),a)))).toBe(true);expect(walkable(4,4)).toBe(false);});
 it('uses live resource and chest snapshots rather than resurrecting harvested trees',()=>{const rects=worldCollisions(emptyWorkspace(),[],[],[{x:3,z:10}]);expect(rects).toContainEqual({x:50,y:168,w:12,h:7});expect(walkable(1.5,2.7,rects)).toBe(true);expect(walkable(3.5,10.75,rects)).toBe(false);});
 it('bounds the camera independently on rectangular maps',()=>{expect(cameraOrigin(36,28,160,160,'woods')).toEqual([464,336]);expect(cameraOrigin(0,0,320,320,'home')).toEqual([-48,-64]);expect(walkable(25,20,[],'woods')).toBe(true);expect(walkable(25,20,[],'farm')).toBe(true);expect(walkable(32,20,[],'farm')).toBe(false);});
 it('only collides with decorations in the active area and uses interior walls',()=>{const map:ValleyMap={id:'home',en:'Home',de:'Haus',width:14,height:12,indoor:true,tiles:Array.from({length:12},(_,z)=>z===0?'s'.repeat(14):'f'.repeat(14)),scenery:[],portals:[]};const a={...blankAsset('prop-box',16,16),collision:[{x:0,y:0,w:16,h:16}]};const w=place(putAsset(emptyWorkspace(),a),a.id,3,10,'home');const rects=worldCollisions(w,[],[],[],map);expect(walkable(3.5,10.5,rects,'home')).toBe(false);expect(walkable(3.5,.5,rects,'home')).toBe(false);expect(walkable(3.5,10.5,worldCollisions(w,[],[],[]),'farm')).toBe(true);});
 it('derives commerce interaction tiles from native scenery anchors',()=>{const map:ValleyMap={id:'farm',en:'Farm',de:'Farm',width:32,height:30,indoor:false,tiles:Array(30).fill('g'.repeat(32)),scenery:[{slot:'prop-shipping-bin',x:88,y:176}],portals:[]};expect(commerceTile(map)).toEqual({kind:'shipping',x:5,z:10});expect(commerceTile({...map,id:'woods'})).toBeUndefined();expect(commerceTile({...map,id:'shop',scenery:[{slot:'prop-interior-counter',x:104,y:80}]})).toEqual({kind:'shop',x:6,z:4});});
 it('supports the expanded town with two walkable bridge materials and blocked river tiles',()=>{
  const map:ValleyMap={id:'village',en:'Village',de:'Dorf',width:52,height:36,indoor:false,tiles:Array.from({length:36},(_,z)=>'g'.repeat(34)+(z===12||z===13?'hhhh':z===27||z===28?'kkkk':'wwww')+'g'.repeat(14)),scenery:[],portals:[]};
  expect(isValleyMap(map)).toBe(true);
  expect(mapTerrain(map,35,12)).toBe('terrain-bridge-wood');expect(mapTerrain(map,35,27)).toBe('terrain-bridge-stone');
  const rects=worldCollisions(emptyWorkspace(),[],[],[],map);
  for(let x=33;x<=38;x++){expect(walkable(x+.5,12.5,rects,'village')).toBe(true);expect(walkable(x+.5,27.5,rects,'village')).toBe(true);}
  expect(walkable(35.5,20.5,rects,'village')).toBe(false);expect(cameraOrigin(52,36,160,160,'village')).toEqual([720,464]);
 });
 it('registers individual town buildings with correct editable anchors and footprints',()=>{
  expect(Object.keys(townDesigns)).toHaveLength(9);
  expect(new Set(Object.values(townDesigns).map(d=>d.w+'x'+d.h)).size).toBeGreaterThanOrEqual(5);
  for(const [id,d] of Object.entries(townDesigns)){
   expect(slotIds).toContain(id);expect(defaultAnchor(id)).toEqual([0,d.h-4]);
   for(const r of defaultCollision(id)){expect(r.x+r.w).toBeLessThanOrEqual(d.w);expect(r.y+r.h).toBeLessThanOrEqual(d.h);}
  }
  expect(slotIds).toContain('terrain-bridge-wood');expect(slotIds).toContain('terrain-bridge-stone');
 });
});
describe('Valley worldbuilding',()=>{
 it('registers new outdoor and indoor areas with shared bounds and landmark validation',()=>{
  expect(Object.keys(areaSizes)).toHaveLength(10);
  expect(areaSizes.lakeside).toEqual([40,30]);expect(areaSizes.orchard).toEqual([32,28]);expect(areaSizes.highlands).toEqual([40,30]);
  expect(areaSizes.inn).toEqual([18,14]);expect(areaSizes.workshop).toEqual([16,12]);
  const map:ValleyMap={id:'lakeside',en:'Lake',de:'See',width:40,height:30,indoor:false,tiles:Array.from({length:30},(_,z)=>z===13?'p'.repeat(14)+'hhhh'+'w'.repeat(22):'m'.repeat(40)),scenery:[],portals:[],landmarks:[{id:'pier',x:16,z:13,en:'Pier',de:'Steg'}]};
  expect(isValleyMap(map)).toBe(true);
  expect(isValleyMap({...map,landmarks:[{...map.landmarks![0],x:40}]})).toBe(false);
  expect(isValleyMap({...map,landmarks:[map.landmarks![0],map.landmarks![0]]})).toBe(false);
  expect(mapTerrain(map,16,13)).toBe('terrain-bridge-wood');expect(mapTerrain(map,20,13)).toBe('terrain-water');expect(mapTerrain(map,20,12)).toBe('terrain-meadow');
  const rects=worldCollisions(emptyWorkspace(),[],[],[],map);
  expect(walkable(16.5,13.5,rects,'lakeside')).toBe(true);expect(walkable(18.5,13.5,rects,'lakeside')).toBe(false);
 });
 it('provides twenty independently editable landmark slots and valid inherited collision bounds',()=>{
  expect(Object.keys(landmarkArt)).toHaveLength(20);
  for(const [id,d] of Object.entries(landmarkArt)){
   expect(slotIds).toContain(id);expect(defaultAnchor(id)).toEqual([d.w/2,d.h]);
   for(const r of defaultCollision(id)){expect(r.x).toBeGreaterThanOrEqual(0);expect(r.y).toBeGreaterThanOrEqual(0);expect(r.x+r.w).toBeLessThanOrEqual(d.w);expect(r.y+r.h).toBeLessThanOrEqual(d.h);}
  }
  for(const id of ['terrain-cobble','terrain-sand','terrain-meadow'])expect(slotIds).toContain(id);
  const a=blankAsset('prop-poi-fountain',32,32),w=place(putAsset(emptyWorkspace(),{...a,ax:16,ay:32}),a.id,35,25,'lakeside');
  expect(w.placements[0]).toMatchObject({area:'lakeside',x:35,y:25});
  const rects=worldCollisions(w,[],[],[],{id:'lakeside',en:'Lake',de:'See',width:40,height:30,indoor:false,tiles:Array(30).fill('g'.repeat(40)),scenery:[],portals:[]});
  expect(walkable(35.5,25.5,rects,'lakeside')).toBe(false);
 });
});

describe('Expanded farm and scenic borders',()=>{
 const map:ValleyMap={id:'farm',en:'Farm',de:'Farm',width:32,height:30,indoor:false,
 tiles:Array.from({length:30},(_,z)=>Array.from({length:32},(_,x)=>x===0&&z===3?'w':x===31&&z===7?'p':x===25&&z===18?'w':x===20&&z===5?'c':x===2&&z===25?'m':'g').join('')),
 scenery:[{slot:'prop-farm-barrel',x:19*16+8,y:5*16}],
 portals:[{id:'farm-village',x:31,z:7,to:'village',arrivalX:1.5,arrivalZ:12.5,en:'Village',de:'Dorf',opens:0,closes:1440}]};
 it('uses the native farm map for new terrains and maintains its true boundaries',()=>{
  expect(isValleyMap(map)).toBe(true);expect(areaSizes.farm).toEqual([32,30]);
  expect(mapTerrain(map,25,18)).toBe('terrain-water');expect(mapTerrain(map,20,5)).toBe('terrain-cobble');expect(mapTerrain(map,2,25)).toBe('terrain-meadow');
  const rects=worldCollisions(emptyWorkspace(),[],[],[],map);
  expect(walkable(25.5,18.5,rects)).toBe(false);expect(walkable(19.5,4.5,rects)).toBe(false);
  expect(walkable(30.5,7.5,rects)).toBe(true);expect(walkable(32.5,7.5,rects)).toBe(false);
  expect(walkable(-.5,10,rects)).toBe(false);
 });
 it('extends scenery, rivers and exit paths without adding interactive world coordinates',()=>{
  expect(outsideDistance(31,29,32,30)).toBe(0);
  expect(outsideSlot(map,'farm',32,7)).toBe('terrain-path');expect(outsideProp('farm',32,7,'terrain-path',1)).toBeNull();
  expect(outsideSlot(map,'farm',-1,3)).toBe('terrain-water');
  expect(outsideSlot(map,'farm',-10,15)).toMatch(/^terrain-(grass|meadow)$/);
  expect(outsideSlot(undefined,'home',-1,0)).toBe('room-surround');
  expect(worldDrop(8,8,{left:0,top:0,width:160,height:160},{origin:[-48,-48],w:160,h:160},'farm')).toBeNull();
  expect(worldDrop(56,56,{left:0,top:0,width:160,height:160},{origin:[-48,-48],w:160,h:160},'farm')).toEqual({x:0,z:0});
 });
 it('registers eighteen original modular decorations with valid editable bounds',()=>{
  expect(Object.keys(farmArt)).toHaveLength(18);
  for(const [id,d] of Object.entries(farmArt)){
   expect(slotIds).toContain(id);expect(defaultAnchor(id)).toEqual([d.w/2,d.h]);
   for(const r of defaultCollision(id)){expect(r.x).toBeGreaterThanOrEqual(0);expect(r.y).toBeGreaterThanOrEqual(0);expect(r.x+r.w).toBeLessThanOrEqual(d.w);expect(r.y+r.h).toBeLessThanOrEqual(d.h);}
  }
  expect(defaultCollision('prop-farm-lilies')).toEqual([]);
  const a=blankAsset('prop-farm-barrel',16,18);
  expect(place(putAsset(emptyWorkspace(),a),a.id,30,29).placements).toHaveLength(1);
 });
});
