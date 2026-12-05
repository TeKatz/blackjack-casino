import {farmArt,drawFarmArt} from './valleyFarmArt';
import {outsideDistance,outsideSlot,outsideProp,drawRoomSurround} from './valleyScenicBorder';
import {landmarkArt,drawLandmark,drawLandmarkTerrain} from './valleyLandmarkArt';
import {townDesign,drawTownBuilding,drawTownDecor,drawBridgeTile,bridgeEdge,drawLegacyTownBuilding} from './valleyTownArt';
import {portalMarker,markerAboveActor,fieldCorners} from './valleyInteraction';
import {dialogueArtIds,type DialogueActor} from './valleyDialogue';
import {areaSizes,placementArea,sceneryIds,type AreaId,type ValleyMap} from './valleyMaps';
import {blankAsset,drawAsset,encodePixels,terrainIds,resourceIds,itemIconIds,defaultAnchor,defaultCollision,type CollisionRect,type PixelAsset,type Workspace} from './valleyAssets';
// Original procedural art and simulation for the Midnight Valley visual prototype.
export type CropKind='carrot'|'tomato'|'pumpkin'|'sunflower'|'cabbage';
export type Plot={x:number;z:number;kind:CropKind|null;stage:number;wet:boolean};
export const crops:readonly CropKind[]=['carrot','tomato','pumpkin','sunflower','cabbage'];
export const cropNames:Record<CropKind,[string,string]>={carrot:['Carrot','Karotte'],tomato:['Tomato','Tomate'],pumpkin:['Pumpkin','Kürbis'],sunflower:['Sunflower','Sonnenblume'],cabbage:['Cabbage','Kohl']};
export const initialPlots=():Plot[]=>Array.from({length:20},(_,i)=>({x:8+i%5,z:9+Math.floor(i/5),kind:i<15?crops[i%5]:null,stage:i<15?1+Math.floor(i/5):0,wet:false}));
// Pixel world coordinates: 16 logical pixels per tile, no fractional sprite scaling.
export const TILE=16;
export const SIZE=areaSizes.farm[0];
export const trees:readonly [number,number][]=[[1,2],[1,6],[1,10],[2,15],[4,16],[7,16],[10,16],[15,15],[16,12],[16,8],[12,1],[9,1],[7,1],[16,1]];
export function project(x:number,z:number):[number,number]{return [x*TILE,z*TILE];}
export function unproject(x:number,y:number):[number,number]{return [x/TILE,y/TILE];}
export function terrainSlot(x:number,z:number,p?:Plot):string{
 if(p)return p.wet?'terrain-wet':'terrain-soil';
 if(x>=13&&x<=16&&z>=2&&z<=5)return 'terrain-water';
 if((x===5&&z>=6&&z<=12)||(z===7&&x>=5&&x<=13)||(x===13&&z>=6&&z<=9))return 'terrain-path';
 return 'terrain-grass';
}
export type WorldResource={x:number;z:number;kind:'tree'|'rock'|'apple'|'branch';health:number;returnDay:number;area?:AreaId};
export type WorldChest={x:number;z:number};
const resourceSlot=(kind:WorldResource['kind'])=>kind==='tree'?'tree':kind==='rock'?'prop-resource-rock':'prop-forage-'+kind;
const previewResources:WorldResource[]=trees.map(([x,z])=>({x,z,kind:'tree',health:3,returnDay:0}));
export function worldCollisions(workspace?:Workspace,plots:readonly Plot[]=initialPlots(),resources:readonly WorldResource[]=previewResources,chests:readonly WorldChest[]=[],map?:ValleyMap):CollisionRect[]{
 const assets=new Map(workspace?.assets.map(a=>[a.id,a])??[]),rects:CollisionRect[]=[];
 const add=(id:string,x:number,y:number)=>{
  const a=assets.get(id),custom=a?.collision!==undefined;
  const [ax,ay]=custom&&a?[a.ax,a.ay]:defaultAnchor(id);
  for(const r of custom&&a?a.collision!:defaultCollision(id))rects.push({x:x-ax+r.x,y:y-ay+r.y,w:r.w,h:r.h});
 };
 const area=map?.id??'farm',width=map?.width??SIZE,height=map?.height??areaSizes.farm[1];
 if(map)for(const s of map.scenery)add(s.slot,s.x,s.y);else add('house',48,103);
 for(const o of resources)if(o.health>0&&(o.area??'farm')===area)add(resourceSlot(o.kind),o.x*TILE+8,o.z*TILE+(o.kind==='tree'?11:16));
 for(const chest of chests)add('prop-storage-chest',chest.x*TILE+8,(chest.z+1)*TILE);
 if(!map)for(let x=8;x<13;x++)add('fence',x*TILE,8*TILE+3);
 const lookup=new Map(plots.map(p=>[p.x+':'+p.z,p]));
 for(let z=0;z<height;z++)for(let x=0;x<width;x++){
  const p=lookup.get(x+':'+z);add(mapTerrain(map,x,z,p),x*TILE,z*TILE);
  if(p?.kind)add('crop-'+p.kind+'-'+p.stage,x*TILE+8,z*TILE+13);
 }
 for(const p of workspace?.placements??[])if(placementArea(p)===area)add(p.id,p.x*TILE+8,(p.y+1)*TILE);
 return rects;
}
export function mapTerrain(map:ValleyMap|undefined,x:number,z:number,p?:Plot):string{
 if(p)return p.wet?'terrain-wet':'terrain-soil';if(!map)return terrainSlot(x,z);
 const t=map.tiles[z]?.[x];return t==='m'?'terrain-meadow':t==='c'?'terrain-cobble':t==='a'?'terrain-sand':t==='h'?'terrain-bridge-wood':t==='k'?'terrain-bridge-stone':t==='w'?'terrain-water':t==='p'?'terrain-path':t==='s'?'terrain-wall':t==='f'?'terrain-floor':'terrain-grass';
}
const defaultWorld=worldCollisions();
const radius=5.6;
export function walkable(x:number,z:number,rects:readonly CollisionRect[]=defaultWorld,area:AreaId='farm'):boolean{
 const [width,height]=areaSizes[area];if(x<=.35||z<=.35||x>=width-.35||z>=height-.35)return false;
 return !rects.some(r=>x*TILE>r.x-radius&&x*TILE<r.x+r.w+radius&&z*TILE>r.y-radius&&z*TILE<r.y+r.h+radius);
}
export function nearestWalkable(x:number,z:number,rects:readonly CollisionRect[],area:AreaId='farm'):[number,number]|null{
 const [width,height]=areaSizes[area];if(walkable(x,z,rects,area))return [x,z];
 let best:[number,number]|null=null,distance=Infinity;
 for(let j=0;j<height;j++)for(let i=0;i<width;i++){const a=i+.5,b=j+.5,d=(a-x)**2+(b-z)**2;if(d<distance&&walkable(a,b,rects,area)){distance=d;best=[a,b];}}
 return best;
}
export type WorldView={x:number;z:number;hour:number;time:number;rain:boolean;motion:boolean;plots:readonly Plot[];player:{x:number;z:number;moving:boolean;direction:number};selected:{x:number;z:number}|null;selectionColor?:string;workspace?:Workspace;map?:ValleyMap;minute?:number;collisionOverlay?:readonly CollisionRect[];resources?:readonly WorldResource[];chests?:readonly WorldChest[];actors?:readonly DialogueActor[];effect?:{x:number;z:number;until:number;kind:string;item?:string;gains?:{id:string;count:number}[]}};
export function cameraOrigin(x:number,z:number,w:number,h:number,area:AreaId='farm'):[number,number]{
 const [width,height]=areaSizes[area],margin=['home','shop','inn','workshop'].includes(area)?0:3*TILE;const offset=(v:number,span:number,size:number)=>Math.round(span>=size*TILE?(size*TILE-span)/2:Math.max(-margin,Math.min(size*TILE-span+margin,v*TILE-span/2)));
 return [offset(x,w,width),offset(z,h,height)];
}
export function pickPlot(plots:readonly Plot[],origin:readonly [number,number],px:number,py:number):Plot|null{
 const [x,z]=unproject(px+origin[0],py+origin[1]);
 return plots.find(p=>p.x===Math.floor(x)&&p.z===Math.floor(z))??null;
}
type Ctx=CanvasRenderingContext2D;
type Palette=Record<string,string>;
const noise=(x:number,z:number)=>{const a=Math.sin(x*127.1+z*311.7)*43758.5453;return a-Math.floor(a);};
function box(c:Ctx,x:number,y:number,w:number,h:number,color:string){c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),w,h);}
function sprite(c:Ctx,x:number,y:number,rows:readonly string[],palette:Palette,flip=false){
 rows.forEach((row,j)=>{for(let i=0;i<row.length;i++){const color=palette[row[i]];if(color)box(c,x+(flip?row.length-1-i:i),y+j,1,1,color);}});
}
const leaf:Palette={o:'#324b39',d:'#456d42',m:'#638c48',l:'#8eae59',h:'#b1c86d',b:'#75503b',t:'#a77a4b'};
const treeArt=[
 '.........oooooo.........',
 '......ooommmmmm oo......'.replace(' ','m'),
 '....oommllllmmmmmoo.....',
 '...omlllhhlllmmmmddo....',
 '..omllhhhhlllmmmmdddo...',
 '.omllllhhllmmmmmmmdddo..',
 '.omllllmmmmmmllmmmmddo..',
 'ommmllmmmmlllllmmmmdddo.',
 'ommmmmmmmllllmmmmmmdddo.',
 'ommmddmmmmmmmmmmmdddddo.',
 '.ommmddmmmmmmmmddddddo..',
 '.odmmmddddmmmmdddddddo..',
 '..odddddddddddddddddo...',
 '...ooddddddddddddooo....',
 '.....ooooobboo ooo......'.replace(' ','o'),
 '.........obto...........',
 '.........obto...........',
 '.........obto...........',
 '........oobtoo..........',
 '........oooooo..........'
];
function tree(c:Ctx,x:number,y:number,t:number,motion:boolean,seed:number){
 box(c,x-8,y-2,17,5,'#405e384d');
 const sway=motion?Math.round(Math.sin(t*1.6+seed)*.8):0;
 sprite(c,x-12+sway,y-19,treeArt.slice(0,15),leaf);
 sprite(c,x-12,y-19+15,treeArt.slice(15),leaf);
}
const farmerPalette:Palette={o:'#463b36',h:'#e4b46c',j:'#a97443',s:'#f2c69a',f:'#bd8764',e:'#453a34',g:'#618c79',l:'#9dbba0',b:'#52667a',d:'#35495b',p:'#80563e'};
export function farmerDirection(angle:number):'up'|'down'|'left'|'right'{
 return Math.abs(Math.cos(angle))>Math.abs(Math.sin(angle))?(Math.cos(angle)>0?'right':'left'):(Math.sin(angle)>0?'down':'up');
}
function farmer(c:Ctx,x:number,y:number,angle:number,moving:boolean,t:number,motion:boolean){
 const dir=farmerDirection(angle),side=dir==='left'||dir==='right';
 const head=dir==='up'?['..oooooo..','.ohhhhhho.','ohhhhhhhho','ojjjjjjjjo','.ojjjjjjo.','.ojjjjjjo.']:side?['..oooooo..','.ohhhhhho.','ohhhhhhhho','ojjjssso..','.ojjsseo..','.ojjssso..']:['..oooooo..','.ohhhhhho.','ohhhhhhhho','ojssssssjo','.ose s eso.'.replaceAll(' ','s'),'.ofssssfo.'];
 const body=dir==='up'?['..oooooo..','.olgggglo.','osggggggso','osgbbbbgso','.odbbbbdo.']:side?['..oooooo..','.olggggso.','.ogggggso.','.ogbbbgso.','..odbbdo..']:['..oooooo..','.olgggglo.','osgbbbbgso','osgbbbbgso','.odbbbbdo.'];
 const flip=dir==='left',step=moving&&motion?Math.floor(t*8)%4:0;
 box(c,x-5,y-2,10,3,'#33433166');
 sprite(c,x-5,y-16-(step===1||step===3?1:0),[...head,...body],farmerPalette,flip);
 const a=step===1?1:step===3?-1:0;
 box(c,x-3,y-5+a,3,4,'#405467');box(c,x+1,y-5-a,3,4,'#405467');
 box(c,x-4,y-2+a,4,2,'#674b39');box(c,x+1,y-2-a,4,2,'#674b39');
}
function house(c:Ctx){
 const x=48,y=48;
 box(c,x+3,y+42,67,13,'#415a3860');
 box(c,x,y+14,64,34,'#72503c');box(c,x+2,y+16,60,30,'#d7ad78');
 for(let i=0;i<6;i++)box(c,x+2,y+18+i*5,60,1,'#b68b5c');
 box(c,x+2,y+43,60,4,'#958a76');
 // Stepped gable and tiled roof, all integer pixel rectangles.
 for(let i=0;i<15;i++){const inset=Math.max(0,13-i);box(c,x-4+inset,y-13+i*2,72-inset*2,2,i%3===0?'#874838':'#af654b');}
 box(c,x-5,y+15,74,3,'#694137');box(c,x-3,y+13,70,2,'#d88b60');
 for(let i=0;i<7;i++)for(let j=0;j<3;j++)box(c,x+5+i*9+(j%2)*2,y-2+j*5,1,3,'#814938');
 box(c,x+45,y-12,9,13,'#886d60');box(c,x+44,y-14,11,3,'#b9a18b');box(c,x+47,y-10,6,1,'#63534e');
 for(const wx of [8,42]){
  box(c,x+wx,y+23,13,13,'#79583e');box(c,x+wx+2,y+25,9,9,'#edc782');
  box(c,x+wx+6,y+25,1,9,'#9b7954');box(c,x+wx+2,y+29,9,1,'#9b7954');
  box(c,x+wx-1,y+36,15,2,'#9c7049');
 }
 box(c,x+25,y+27,15,21,'#654738');box(c,x+27,y+29,11,19,'#9c7048');
 box(c,x+29,y+31,7,10,'#b58a54');box(c,x+35,y+40,2,2,'#ebc878');
 box(c,x+22,y+48,21,4,'#b4a184');box(c,x+20,y+52,25,3,'#8e8067');
 for(const px of [4,55]){box(c,x+px,y+41,5,5,'#af7956');box(c,x+px-1,y+39,7,3,'#608c4e');box(c,x+px+1,y+37,3,2,'#e7bf76');}
}
function crop(c:Ctx,p:Plot,t:number,motion:boolean){
 const x=p.x*TILE,y=p.z*TILE,s=p.stage;
 if(!p.kind)return;
 if(s===0){box(c,x+7,y+8,2,2,'#e1c38a');return;}
 const shift=motion&&s>1?Math.round(Math.sin(t*2+p.x)*.65):0;
 const a=x+8+shift,b=y+12,h=3+s*2;
 box(c,x+4,y+12,8,2,'#3f382b50');
 if(p.kind==='cabbage'){
  const r=s+1;box(c,a-r,b-r-2,r*2,r+2,'#3e7145');box(c,a-r+1,b-r-3,r*2-2,r+2,'#7fa45a');box(c,a-2,b-r-4,4,3,'#b1c77b');return;
 }
 box(c,a,b-h,1,h,'#416c38');
 for(let i=0;i<s;i++){box(c,a-3,b-3-i*2,3,2,'#65984b');box(c,a+1,b-4-i*2,3,2,'#90b05c');}
 if(s<3)return;
 const ripe=s===4;
 if(p.kind==='carrot'){box(c,a-2,b-2,4,4,ripe?'#e98b42':'#b09a57');box(c,a-1,b+2,2,1,'#b96b35');}
 if(p.kind==='tomato'){for(const [dx,dy] of [[-3,-5],[2,-7],[0,-2]]){box(c,a+dx,b+dy,3,3,ripe?'#c95442':'#a0ae63');box(c,a+dx,b+dy,1,1,ripe?'#ed9870':'#c4ce83');}}
 if(p.kind==='pumpkin'){box(c,a-4,b-4,8,5,ripe?'#d57f3d':'#8d9f52');box(c,a-3,b-5,6,7,ripe?'#e9a14e':'#a7ad64');box(c,a-1,b-5,1,6,ripe?'#b96a35':'#718a47');}
 if(p.kind==='sunflower'){const yy=b-h;box(c,a-3,yy-2,7,5,ripe?'#f0c35e':'#c9b36b');box(c,a-2,yy-3,5,7,ripe?'#e9ae42':'#b3a057');box(c,a-1,yy-1,3,3,'#795438');box(c,a,yy-1,1,1,'#ae8050');}
}
export function drawValley(c:Ctx,w:number,h:number,v:WorldView){
 c.imageSmoothingEnabled=false;box(c,0,0,w,h,'#354f43');
 const area=v.map?.id??'farm',[width,height]=areaSizes[area],indoor=!!v.map?.indoor;
 const origin=cameraOrigin(v.x,v.z,w,h,area);
 c.save();c.translate(-origin[0],-origin[1]);
 const lookup=new Map(v.plots.map(p=>[p.x+':'+p.z,p]));
 const assets=new Map(v.workspace?.assets.map(a=>[a.id,a])??[]);
 const art=(id:string,x:number,y:number,animate=v.motion)=>drawAsset(c,assets.get(id),x,y,v.time,animate);
 const objects:{depth:number;draw:()=>void}[]=[];
 for(let z=Math.floor(origin[1]/TILE)-1;z<Math.ceil((origin[1]+h)/TILE)+2;z++)for(let x=Math.floor(origin[0]/TILE)-1;x<Math.ceil((origin[0]+w)/TILE)+1;x++){
  const a=x*TILE,b=z*TILE,n=noise(x,z);
  const dist=outsideDistance(x,z,width,height);
  const p=dist?undefined:lookup.get(x+':'+z),slot=dist?outsideSlot(v.map,area,x,z):mapTerrain(v.map,x,z,p),pond=slot==='terrain-water',path=slot==='terrain-path';
  if(slot==='room-surround'){drawRoomSurround(c,x,z,dist);continue;}
  if(dist){
   const prop=outsideProp(area,x,z,slot,dist);
   if(prop){const px=a+8,py=b+16;objects.push({depth:py,draw:()=>{if(prop==='tree'){if(!art('tree',px,py))tree(c,px,py,v.time,v.motion,x+z);}else if(!art(prop,px,py))drawFarmArt(c,prop,px,py);}});}
  }
  box(c,a,b,16,16,'#7e9f59');
  for(let i=0;i<4;i++){const ox=Math.floor(noise(x+i*7,z)*14),oy=Math.floor(noise(x,z+i*9)*14);box(c,a+ox,b+oy,2,1,i%2?'#8bac64':'#63874d');}
  if(n>.86){box(c,a+3,b+10,1,3,'#567849');box(c,a+2,b+9,3,2,'#e9d39b');}
  if(path){box(c,a,b,16,16,'#c4aa79');box(c,a+2,b+3,2,1,'#d9c18e');box(c,a+10,b+11,3,1,'#ad9265');}
  if(pond){
   box(c,a,b,16,16,'#4e8d92');
   shore(c,a,b,x,z,v.map);
   const wave=v.motion?Math.floor((v.time*2+x+z)%4):0;
   box(c,a+2+wave,b+5,7,1,'#9bc7b9');box(c,a+3,b+11,9,1,'#39747f');
   if(n>.7){box(c,a+8,b+8,5,3,'#659b68');box(c,a+10,b+7,2,1,'#d9b7a3');}
  }
  if(p){
   box(c,a,b,16,16,p.wet?'#67503f':'#a07953');box(c,a,b+15,16,1,p.wet?'#45392f':'#765238');
   for(let i=0;i<3;i++){box(c,a+2,b+3+i*4,12,1,p.wet?'#4d3e33':'#805a3d');box(c,a+3,b+4+i*4,9,1,p.wet?'#7b6250':'#b58b5e');}
  }
  if(indoor)drawInteriorTile(c,slot,a,b);
  if(slot==='terrain-cobble'||slot==='terrain-sand'||slot==='terrain-meadow')drawLandmarkTerrain(c,slot,a,b);
  if(slot.startsWith('terrain-bridge-'))drawBridgeTile(c,slot,a,b);
  const replaced=art(slot,a,b);
  if(replaced&&pond&&!p){shore(c,a,b,x,z,v.map);}
  if(slot.startsWith('terrain-bridge-'))bridgeEdge(c,slot,a,b,mapTerrain(v.map,x,z-1)!==slot,mapTerrain(v.map,x,z+1)!==slot);

 }
 const scenery=v.map?.scenery??[{slot:'house',x:48,y:103}];
 for(const [i,o] of scenery.entries()){
  const x=Math.floor(o.x/16),z=Math.floor((o.y-1)/16);
  if(area==='farm'&&farmArt[o.slot]?.collision.length===0&&(lookup.has(x+':'+z)||(v.chests??[]).some(c=>c.x===x&&c.z===z)))continue;
  objects.push({depth:o.y,draw:()=>{if(!art(o.slot,o.x,o.y)){if(o.slot==='tree')tree(c,o.x,o.y,v.time,v.motion,i);else drawScenery(c,o.slot,o.x,o.y);}}});
 }
 (v.resources??previewResources).forEach((o,i)=>{
  if(o.health<=0||(o.area??'farm')!==area)return;
  const x=o.x*TILE+8,y=o.z*TILE+(o.kind==='tree'?11:16);
  objects.push({depth:y,draw:()=>{const hit=v.effect;const shake=v.motion&&hit?.kind==='hit'&&hit.x===o.x&&hit.z===o.z&&hit.until>v.time?Math.round(Math.sin((hit.until-v.time)*35)*Math.min(1,(hit.until-v.time)*2)):0;
   c.save();c.translate(shake,0);if(o.kind==='tree'){if(!drawAsset(c,assets.get('tree'),x,y,v.time+i/1.6,v.motion))tree(c,x,y,v.time,v.motion,i);}
   else if(!art(resourceSlot(o.kind),x,y))drawResource(c,resourceSlot(o.kind),x,y);c.restore();
   if(o.health<(o.kind==='tree'?3:o.kind==='rock'?2:1)){box(c,x-4,y+1,8,2,'#30392c');box(c,x-4,y+1,Math.ceil(8*o.health/(o.kind==='tree'?3:2)),2,'#e1ba72');}
  }});
 });
 for(const chest of v.chests??[]){const x=chest.x*TILE+8,y=(chest.z+1)*TILE;objects.push({depth:y,draw:()=>{if(!art('prop-storage-chest',x,y))drawResource(c,'prop-storage-chest',x,y);}});}
 if(!v.map)for(let x=8;x<13;x++)objects.push({depth:8*TILE+3,draw:()=>{const a=x*TILE,b=8*TILE;if(art('fence',a,b+3))return;box(c,a,b-5,16,2,'#a68155');box(c,a,b-1,16,2,'#bc9966');box(c,a,b-8,3,12,'#755638');box(c,a+1,b-8,1,10,'#d3b17b');}});
 v.plots.forEach(p=>objects.push({depth:p.z*TILE+13,draw:()=>{if(!p.kind||!art('crop-'+p.kind+'-'+p.stage,p.x*TILE+8,p.z*TILE+13))crop(c,p,v.time,v.motion);}}));
 for(const p of v.workspace?.placements??[])if(placementArea(p)===area)objects.push({depth:(p.y+1)*TILE,draw:()=>{art(p.id,p.x*TILE+8,(p.y+1)*TILE);}});
 for(const actor of v.actors??[]){const x=(actor.x+.5)*TILE,y=(actor.z+.5)*TILE,dir=actor.facing??'down',moving=!!actor.moving;objects.push({depth:y,draw:()=>{
  const pose=actor.sprite+'-'+dir+'-'+(moving?'walk':'idle');
  if(art(pose,x,y))return;
  const legacy=assets.get(actor.sprite);
  if(legacy){const bob=moving&&v.motion&&legacy.frames.length===1?Math.floor(v.time*8)%2:0;drawAsset(c,legacy,x,y-bob,v.time,v.motion);}
  else drawNpc(c,x,y,dir,moving,v.time,v.motion);
 }});}
 objects.push({depth:v.player.z*TILE,draw:()=>{const x=Math.round(v.player.x*TILE),y=Math.round(v.player.z*TILE),dir=farmerDirection(v.player.direction);if(!art('farmer-'+dir+'-'+(v.player.moving?'walk':'idle'),x,y,v.motion))farmer(c,x,y,v.player.direction,v.player.moving,v.time,v.motion);
 const e=v.effect;if(e&&v.motion&&e.until>v.time+(e.gains?.length ? .6 : 0)&&['hoe','axe','pick','water'].includes(e.item??'')){
  const progress=1-(e.until-v.time-(e.gains?.length ? .6 : 0))/.6,dir=v.player.direction,dx=Math.cos(dir),dy=Math.sin(dir),swing=Math.sin(Math.max(0,Math.min(1,progress))*Math.PI)*6;
  const px=x+Math.round(dx*(8+swing)),py=y+Math.round(dy*(8+swing))-3;
  const icon='prop-icon-'+e.item;
  if(!art(icon,px,py,false)){c.save();c.translate(px-8,py-16);drawItem(c,icon);c.restore();}
 }
 }});
 objects.sort((a,b)=>a.depth-b.depth).forEach(o=>o.draw());
 if(v.effect&&v.effect.until>v.time&&v.motion){const e=v.effect,x=e.x*TILE,y=e.z*TILE,alpha=Math.max(0,Math.min(1,(e.until-v.time)*2));
  c.save();c.globalAlpha=alpha;
  const col=e.kind==='watered'?'#9adbe0':e.kind==='hit'?'#e7d4a9':'#f9df92';
  for(let i=0;i<5;i++){const d=(1-alpha)*5;box(c,x+3+i*2,y+5+Math.round(Math.sin(i*2)*3-d),2,2,col);}
  if(e.gains?.length){
   const remaining=e.until-v.time,progress=Math.max(0,Math.min(1,1-remaining/1.2));c.globalAlpha=Math.min(1,remaining*3);
   for(const [i,g] of e.gains.slice(0,3).entries()){
    const px=x+8+i*14-Math.floor((e.gains.length-1)*7),py=y-4-Math.round(progress*19);
    const icon='prop-icon-'+g.id;
    if(!art(icon,px,py,false)){c.save();c.translate(px-8,py-16);drawItem(c,icon);c.restore();}
    c.font='bold 8px monospace';c.textAlign='center';c.lineWidth=2;c.strokeStyle='#253026';c.strokeText('+'+g.count,px,py+5);c.fillStyle='#ffedbd';c.fillText('+'+g.count,px,py+5);
   }
  }
  c.restore();
 }
 for(const r of v.collisionOverlay??[]){box(c,r.x,r.y,r.w,r.h,'#e8575360');c.strokeStyle='#ffb6a2';c.lineWidth=1;c.strokeRect(r.x+.5,r.y+.5,Math.max(0,r.w-1),Math.max(0,r.h-1));}
 c.restore();
 const night=Math.max(0,Math.min(.5,(Math.abs(v.hour-12)-5)/12));
 if(night&&!indoor)box(c,0,0,w,h,'rgba(24,35,78,'+night+')');
 if(!indoor&&v.hour>=16&&v.hour<20)box(c,0,0,w,h,'#ed9a481b');
 if(!indoor&&(v.hour>=21||v.hour<5)&&!v.rain){
  for(let i=0;i<16;i++){
   const x=Math.floor(noise(i,17)*width*TILE-origin[0]+(v.motion?Math.sin(v.time*.7+i)*3:0)),y=Math.floor(noise(i,21)*height*TILE-origin[1]+(v.motion?Math.cos(v.time*.8+i)*2:0));
   if(x<0||y<0||x>=w||y>=h)continue;
   const glow=v.motion?.25+.5*(.5+.5*Math.sin(v.time*1.5+i)):.6;
   c.save();c.globalAlpha=glow;box(c,x-1,y-1,3,3,'#c6da7760');box(c,x,y,1,1,'#e5e9a1');c.restore();
  }
 }
 if(v.rain&&!indoor){box(c,0,0,w,h,'#435c7425');for(let i=0;i<100;i++){const x=Math.floor(noise(i,9)*w),y=Math.floor((noise(i,5)*h+(v.motion?v.time*85:0))%h);box(c,x,y,1,4,'#d8e9e879');}}
 // Interaction overlays are drawn in world coordinates after lighting, so they remain legible at night.
 c.save();c.translate(-origin[0],-origin[1]);
 if(v.selected){const x=v.selected.x*TILE,y=v.selected.z*TILE;for(const r of fieldCorners(TILE))box(c,x+r.x,y+r.y,r.w,r.h,v.selectionColor??'#fff0b5');}
 if(v.map)for(const p of v.map.portals){
  const m=portalMarker(v.map,p,v.time,v.motion),open=(v.minute??480)>=p.opens&&(v.minute??480)<p.closes;
  const color=open?'#f7d88e':'#c3847d',angle=m.direction==='left'?Math.PI/2:m.direction==='right'?-Math.PI/2:m.direction==='up'?Math.PI:0;
  c.save();c.translate(m.x,m.y);c.rotate(angle);
  box(c,-3,-5,6,6,'#392b20');box(c,-5,0,10,3,'#392b20');box(c,-3,3,6,2,'#392b20');box(c,-1,5,2,1,'#392b20');
  box(c,-2,-4,4,5,color);box(c,-4,1,8,1,color);box(c,-3,2,6,1,color);box(c,-2,3,4,1,color);box(c,-1,4,2,1,color);box(c,-2,-4,1,4,'#fff0bd');
  c.restore();
 }
 for(const actor of v.actors??[]){
  const active=v.selected?.x===Math.round(actor.x)&&v.selected.z===Math.round(actor.z);
  if(!actor.questAvailable&&!active)continue;
  const pose=actor.sprite+'-'+(actor.facing??'down')+'-'+(actor.moving?'walk':'idle');
  const m=markerAboveActor(actor.x,actor.z,(assets.get(pose)??assets.get(actor.sprite))?.ay??20,v.time,v.motion);
  if(actor.questAvailable){box(c,m.x-4,m.y-6,9,13,'#392b20');box(c,m.x-3,m.y-7,7,15,'#392b20');box(c,m.x-2,m.y-5,5,6,'#f6cf67');box(c,m.x-1,m.y+1,3,1,'#f6cf67');box(c,m.x-1,m.y+4,3,2,'#ffe9a8');box(c,m.x-2,m.y-5,1,4,'#fff0bd');}
  else {box(c,m.x-4,m.y-3,9,6,'#392b20');box(c,m.x-3,m.y-2,7,4,'#f3d9a1');box(c,m.x-1,m.y+3,2,2,'#392b20');}
 }
 c.restore();
}

function shore(c:Ctx,a:number,b:number,x:number,z:number,map?:ValleyMap){
 const water=(i:number,j:number)=>{const area=map?.id??'farm',[w,h]=areaSizes[area];const slot=outsideDistance(i,j,w,h)?outsideSlot(map,area,i,j):mapTerrain(map,i,j);return slot==='terrain-water'||slot.startsWith('terrain-bridge-');};
 if(!water(x-1,z))box(c,a,b,2,16,'#b6b17c');if(!water(x+1,z))box(c,a+14,b,2,16,'#547c60');
 if(!water(x,z-1))box(c,a,b,16,2,'#b6b17c');if(!water(x,z+1))box(c,a,b+14,16,2,'#547c60');
}
function drawInteriorTile(c:Ctx,id:string,x:number,y:number){
 if(id==='terrain-wall'){box(c,x,y,16,16,'#694f3c');box(c,x,y,16,3,'#9b7954');box(c,x+1,y+4,14,9,'#b69a73');box(c,x,y+13,16,3,'#574033');return;}
 box(c,x,y,16,16,'#c29b67');for(let j=0;j<4;j++){box(c,x,y+j*4,16,1,'#92704d');box(c,x+((j%2)*8),y+j*4+1,1,3,'#a37b52');box(c,x+2,y+j*4+2,4,1,'#d0ac79');}
}
function drawScenery(c:Ctx,id:string,x:number,y:number){
 if(drawFarmArt(c,id,x,y)||drawLandmark(c,id,x,y))return;
 const d=townDesign(id);if(d){drawTownBuilding(c,d,x,y);return;}if(drawTownDecor(c,id,x,y)||drawLegacyTownBuilding(c,id,x,y))return;
 if(id==='house'||id==='prop-building-shop'||id==='prop-building-cottage'){
  c.save();c.translate(x-48,y-103);house(c);c.restore();
  if(id==='prop-building-shop'){box(c,x+17,y-21,31,9,'#473f32');box(c,x+18,y-20,29,6,'#e2bf7b');for(let j=0;j<4;j++)box(c,x+20+j*7,y-18,4,2,'#806246');}
  if(id==='prop-building-cottage'){box(c,x+7,y-17,7,8,'#6e5940');box(c,x+8,y-16,5,6,'#d9b274');}
  return;
 }
 if(id==='fence'){box(c,x,y-8,16,2,'#a68155');box(c,x,y-4,16,2,'#bc9966');box(c,x,y-11,3,12,'#755638');box(c,x+1,y-11,1,10,'#d3b17b');return;}
 const a=x-8,b=y-16;
 if(id==='prop-shipping-bin'){box(c,a,b+13,16,3,'#405e384d');box(c,a+1,b+3,14,13,'#523c2c');box(c,a+2,b+4,12,11,'#aa7845');box(c,a+3,b+5,10,5,'#4e392b');box(c,a+3,b+11,10,1,'#d0a469');box(c,a+4,b+12,8,2,'#d9b677');box(c,a+7,b+12,2,2,'#6e7848');box(c,a+1,b+2,14,2,'#c3965d');return;}
 if(id==='prop-lantern'){box(c,a+7,b+4,2,12,'#5a4835');box(c,a+4,b+1,8,7,'#493f2d');box(c,a+5,b+2,6,5,'#f3d37d');box(c,a+3,b,10,2,'#6c5340');return;}
 if(id==='prop-signpost'){box(c,a+7,b+4,2,12,'#624831');box(c,a+1,b+3,14,6,'#7c5437');box(c,a+2,b+4,12,4,'#c8a06a');box(c,a+4,b+5,7,1,'#74543b');return;}
 if(id==='prop-interior-rug'){box(c,a,b+3,16,13,'#84564d');box(c,a+1,b+4,14,11,'#aa7263');box(c,a+3,b+6,10,7,'#d7ad82');box(c,a+5,b+8,6,3,'#aa7263');return;}
 if(id==='prop-interior-bed'){box(c,a+1,b+1,14,15,'#65432e');box(c,a+2,b+2,12,5,'#eee0bd');box(c,a+2,b+7,12,7,'#739a84');box(c,a+3,b+8,10,1,'#aac1a0');return;}
 if(id==='prop-interior-shelf'){box(c,a+1,b+1,14,15,'#61422d');box(c,a+2,b+2,12,12,'#a77b51');for(let j=0;j<2;j++){box(c,a+2,b+6+j*6,12,2,'#65432e');for(let i=0;i<3;i++)box(c,a+3+i*4,b+3+j*6,3,3,['#af7661','#82927b','#d3b678'][i]);}return;}
 box(c,a+1,b+5,14,10,'#69462f');box(c,a+2,b+4,12,6,'#b78c5c');box(c,a+3,b+5,10,2,'#dbb780');box(c,a+2,b+10,2,5,'#65432e');box(c,a+12,b+10,2,5,'#65432e');
 if(id==='prop-interior-counter'){box(c,a+3,b+2,4,3,'#e0c599');box(c,a+9,b+1,4,4,'#647d72');}
}

// New gameplay art uses the same editable pixel slots as all imported graphics.
function drawResource(c:Ctx,id:string,x:number,y:number){
 const a=x-8,b=y-16;
 if(id==='prop-resource-rock'){
  box(c,a+2,b+12,12,3,'#405e384d');box(c,a+2,b+8,12,5,'#4e585b');box(c,a+4,b+5,8,8,'#78898b');box(c,a+5,b+4,5,3,'#b3c1b5');box(c,a+3,b+8,3,3,'#9baba7');box(c,a+10,b+8,3,5,'#596b70');box(c,a+7,b+6,3,1,'#d0d5bf');
 }else if(id==='prop-storage-chest'){
  box(c,a+1,b+13,14,3,'#405e384d');box(c,a+1,b+5,14,10,'#4c352a');box(c,a+2,b+4,12,9,'#a87544');box(c,a+3,b+3,10,5,'#c69b5c');box(c,a+2,b+9,12,4,'#805130');box(c,a+2,b+8,12,1,'#e0bc78');box(c,a+7,b+7,2,4,'#e7c56e');box(c,a+4,b+10,1,4,'#543b2e');box(c,a+11,b+10,1,4,'#543b2e');
 }else if(id==='prop-forage-apple'){
  box(c,a+4,b+9,8,6,'#87453b');box(c,a+5,b+8,6,6,'#ce694b');box(c,a+6,b+9,2,2,'#f1a36b');box(c,a+8,b+6,1,3,'#775638');box(c,a+9,b+6,3,2,'#7da552');
 }else if(id==='prop-forage-branch'){
  box(c,a+2,b+12,12,3,'#405e384d');for(let i=0;i<9;i++)box(c,a+3+i,b+13-Math.floor(i/2),2,2,i%2?'#a77a4b':'#75503b');box(c,a+7,b+7,2,5,'#956b43');box(c,a+7,b+7,1,3,'#c7a46d');
 }
}
function drawItem(c:Ctx,id:string){
 const key=id.slice('prop-icon-'.length),metal='#9aadb0',dark='#4f6269',wood='#946239',light='#ddad72';
 if(key==='stone'){drawResource(c,'prop-resource-rock',8,16);return;}
 if(key==='chest'){drawResource(c,'prop-storage-chest',8,16);return;}
 if(key==='apple'){drawResource(c,'prop-forage-apple',8,16);return;}
 if(key==='wood'){drawResource(c,'prop-forage-branch',8,16);return;}
 if(key==='hand'){box(c,5,5,8,8,'#895d44');box(c,6,4,6,8,'#e6b487');box(c,4,7,3,4,'#e6b487');box(c,7,2,2,7,'#f4cea0');box(c,9,3,2,5,'#f4cea0');return;}
 if(key==='water'){box(c,3,6,9,7,dark);box(c,4,5,7,7,metal);box(c,1,6,2,4,dark);box(c,1,5,3,1,metal);box(c,11,7,3,2,metal);box(c,13,5,2,3,metal);box(c,6,4,3,1,'#d0d7c9');return;}
 if(key==='hoe'||key==='axe'||key==='pick'){
  for(let i=0;i<10;i++){box(c,3+i,13-i,2,2,wood);box(c,3+i,13-i,1,1,light);}
  if(key==='hoe'){box(c,8,2,7,3,dark);box(c,8,2,6,1,metal);box(c,13,4,2,4,metal);}
  else if(key==='axe'){box(c,8,2,6,7,dark);box(c,10,2,5,5,metal);box(c,14,3,1,3,'#d2dacf');}
  else {box(c,4,2,11,2,dark);box(c,5,1,9,2,metal);box(c,4,4,2,2,metal);box(c,13,4,2,2,metal);}return;
 }
 if(key.startsWith('seed-')){box(c,3,2,10,12,'#805e3b');box(c,4,3,8,10,'#d8bd84');box(c,4,4,8,1,'#eee0aa');box(c,6,7,4,4,'#608c4e');box(c,7,8,2,2,'#b0c679');return;}
 if(crops.includes(key as CropKind)){crop(c,{x:0,z:0,kind:key as CropKind,stage:4,wet:false},0,false);return;}
}
// Capture the existing procedural art as editable, transparent source frames.
function drawNpc(c:Ctx,x:number,y:number,dir='down',moving=false,time=0,motion=true){
 const a=Math.round(x)-8,b=Math.round(y)-20;
 const step=moving&&motion?Math.floor(time*8)%4:0,leg=step===1?1:step===3?-1:0;
 box(c,a+2,b+18,12,3,'#35442e66');box(c,a+4,b+15+leg,3,4,'#573d31');box(c,a+9,b+15-leg,3,4,'#573d31');
 box(c,a+3,b+9,10,7,'#52796a');box(c,a+5,b+10,6,6,'#a5a66f');box(c,a+4,b+1,8,9,'#694633');
 if(dir==='up'){box(c,a+4,b+2,8,8,'#754a36');box(c,a+5,b+2,6,2,'#885b43');box(c,a+7,b+9,2,2,'#80513b');return;}
 box(c,a+5,b+3,6,6,'#e5b58c');box(c,a+4,b+2,8,2,'#885b43');box(c,a+4,b+4,2,4,'#754a36');box(c,a+10,b+4,2,4,'#754a36');if(dir==='left'){box(c,a+5,b+5,1,1,'#423b32');box(c,a+4,b+7,2,1,'#d7a47f');}else if(dir==='right'){box(c,a+10,b+5,1,1,'#423b32');box(c,a+10,b+7,2,1,'#d7a47f');}else{box(c,a+6,b+5,1,1,'#423b32');box(c,a+9,b+5,1,1,'#423b32');box(c,a+7,b+8,2,1,'#a56651');}
}
function drawPortrait(c:Ctx,id:string){
 const player=id.startsWith('prop-portrait-player'),hair=player?'#946c48':'#704733',light=player?'#be9162':'#a67550';
 box(c,2,2,44,46,'#435c48');box(c,3,3,42,45,'#60795b');box(c,7,5,34,42,'#6d8a64');
 box(c,6,35,36,13,player?'#577d8b':'#52796a');box(c,12,33,24,15,player?'#6f9aa4':'#879b79');
 box(c,11,9,26,28,hair);box(c,8,13,5,20,hair);box(c,35,13,5,20,hair);
 box(c,15,14,18,18,'#e5b58c');box(c,14,18,2,8,'#d19a77');box(c,32,18,2,8,'#d19a77');
 box(c,13,10,22,6,hair);box(c,15,8,18,3,light);box(c,13,14,5,7,hair);box(c,31,14,4,8,hair);
 box(c,20,31,8,5,'#c38c68');box(c,20,35,8,3,'#e5b58c');
 const happy=id.endsWith('-happy'),sad=id.endsWith('-sad'),surprised=id.endsWith('-surprised'),thoughtful=id.endsWith('-thoughtful');
 box(c,17,20,4,happy?1:2,'#453a31');box(c,27,20,4,happy?1:2,'#453a31');
 if(sad){box(c,17,17,4,1,'#704733');box(c,27,17,4,1,'#704733');box(c,22,28,4,1,'#a26554');box(c,21,29,1,1,'#a26554');box(c,26,29,1,1,'#a26554');}
 else if(surprised){box(c,23,26,3,4,'#915747');box(c,17,17,4,1,hair);box(c,27,17,4,1,hair);}
 else {box(c,21,27,6,1,'#a26554');if(happy){box(c,21,26,1,1,'#a26554');box(c,26,26,1,1,'#a26554');box(c,18,24,3,1,'#d88f77');box(c,28,24,3,1,'#d88f77');}if(thoughtful)box(c,27,18,4,1,hair);}
 box(c,9,40,9,8,'#3f5e54');box(c,30,40,9,8,'#3f5e54');
}

export function makeDefaultAsset(id:string):PixelAsset{
 let w=16,h=16,ax=8,ay=13,count=1;
 if((terrainIds as readonly string[]).includes(id)){ax=0;ay=0;if(id==='terrain-water')count=4;}
 else if(id.startsWith('prop-portrait-')){w=48;h=48;ax=24;ay=48;}
 else if(id.startsWith('prop-npc-')){h=24;ay=20;count=id.endsWith('-walk')?4:1;}
 else if(id==='tree'){w=32;h=32;ax=16;ay=26;}
 else if(farmArt[id]||landmarkArt[id]){const d=farmArt[id]??landmarkArt[id];w=d.w;h=d.h;ax=w/2;ay=h;}
 else if(townDesign(id)){const d=townDesign(id)!;w=d.w;h=d.h;ax=0;ay=h-4;}
 else if(id==='house'||id.startsWith('prop-building-')){w=80;h=80;ax=6;ay=70;}
 else if(id==='fence'){ax=0;ay=11;}
 else if((resourceIds as readonly string[]).includes(id)||itemIconIds.includes(id)||(sceneryIds as readonly string[]).includes(id)){ax=8;ay=16;}
 else if(id.startsWith('farmer-')){h=24;ay=20;count=id.endsWith('-walk')?4:1;}
 else if(id.startsWith('crop-')){h=24;ay=21;if(Number(id.split('-')[2])>1&& !id.startsWith('crop-cabbage'))count=4;}
 const asset={...blankAsset(id,w,h),ax,ay,fps:id==='terrain-water'?2:id.startsWith('crop-')?2:8};
 if(id.startsWith('prop-')&&!(resourceIds as readonly string[]).includes(id)&&!itemIconIds.includes(id)&&!(sceneryIds as readonly string[]).includes(id)&&!dialogueArtIds.includes(id))return asset;
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;const c=canvas.getContext('2d')!;
 const frames:string[]=[];
 for(let i=0;i<count;i++){
  c.clearRect(0,0,w,h);c.save();
  if(id==='house'){c.translate(ax-48,ay-103);house(c);}
  else if(id.startsWith('prop-portrait-'))drawPortrait(c,id);
  else if(id.startsWith('prop-npc-'))drawNpc(c,ax,ay,id.split('-')[3]??'down',count>1,i/8+.001,true);
  else if(id==='tree')tree(c,ax,ay,0,false,0);
  else if((sceneryIds as readonly string[]).includes(id))drawScenery(c,id,ax,ay);
  else if(id.startsWith('terrain-bridge-'))drawBridgeTile(c,id,0,0);
  else if(id==='terrain-cobble'||id==='terrain-sand'||id==='terrain-meadow')drawLandmarkTerrain(c,id,0,0);
  else if(id==='terrain-floor'||id==='terrain-wall')drawInteriorTile(c,id,0,0);
  else if((resourceIds as readonly string[]).includes(id))drawResource(c,id,ax,ay);
  else if(itemIconIds.includes(id))drawItem(c,id);
  else if(id==='fence'){box(c,0,3,16,2,'#a68155');box(c,0,7,16,2,'#bc9966');box(c,0,0,3,12,'#755638');box(c,1,0,1,10,'#d3b17b');}
  else if(id.startsWith('farmer-')){const dir=id.split('-')[1];const angle=dir==='up'?-Math.PI/2:dir==='down'?Math.PI/2:dir==='left'?Math.PI:0;farmer(c,ax,ay,angle,count>1,i/8+.001,true);}
  else if(id.startsWith('crop-')){const [,kind,stage]=id.split('-');c.translate(ax-8,ay-13);crop(c,{x:0,z:0,kind:kind as CropKind,stage:Number(stage),wet:false},i*Math.PI/4,count>1);}
  else {
   const color=id==='terrain-grass'?'#7e9f59':id==='terrain-path'?'#c4aa79':id==='terrain-water'?'#4e8d92':id==='terrain-wet'?'#67503f':'#a07953';
   box(c,0,0,16,16,color);
   if(id==='terrain-grass')for(let j=0;j<5;j++)box(c,(j*7)%14,(j*11)%14,2,1,j%2?'#8bac64':'#63874d');
   if(id==='terrain-path'){box(c,2,3,2,1,'#d9c18e');box(c,10,11,3,1,'#ad9265');}
   if(id==='terrain-water'){box(c,2+i,5,7,1,'#9bc7b9');box(c,3,11,9,1,'#39747f');}
   if(id==='terrain-soil'||id==='terrain-wet')for(let j=0;j<3;j++)box(c,2,3+j*4,12,1,id==='terrain-wet'?'#4d3e33':'#805a3d');
  }
  c.restore();frames.push(encodePixels(c.getImageData(0,0,w,h).data));
 }
 return {...asset,frames};
}
