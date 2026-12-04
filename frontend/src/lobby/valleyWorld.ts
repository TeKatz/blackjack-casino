import {blankAsset,drawAsset,encodePixels,terrainIds,defaultAnchor,defaultCollision,type CollisionRect,type PixelAsset,type Workspace} from './valleyAssets';
// Original procedural art and simulation for the Midnight Valley visual prototype.
export type CropKind='carrot'|'tomato'|'pumpkin'|'sunflower'|'cabbage';
export type Plot={x:number;z:number;kind:CropKind|null;stage:number;wet:boolean};
export const crops:readonly CropKind[]=['carrot','tomato','pumpkin','sunflower','cabbage'];
export const cropNames:Record<CropKind,[string,string]>={carrot:['Carrot','Karotte'],tomato:['Tomato','Tomate'],pumpkin:['Pumpkin','Kürbis'],sunflower:['Sunflower','Sonnenblume'],cabbage:['Cabbage','Kohl']};
export const initialPlots=():Plot[]=>Array.from({length:20},(_,i)=>({x:8+i%5,z:9+Math.floor(i/5),kind:i<15?crops[i%5]:null,stage:i<15?1+Math.floor(i/5):0,wet:false}));
export function nextDay(plots:readonly Plot[]):Plot[]{return plots.map(p=>({...p,stage:p.kind&&p.wet?Math.min(4,p.stage+1):p.stage,wet:false}));}
export function tendPlot(p:Plot,tool:'seed'|'water'|'harvest',kind:CropKind):{plot:Plot;harvested:boolean}{
 if(tool==='seed'&&!p.kind)return {plot:{...p,kind,stage:0},harvested:false};
 if(tool==='water'&&p.kind)return {plot:{...p,wet:true},harvested:false};
 if(tool==='harvest'&&p.kind&&p.stage===4)return {plot:{...p,kind:null,stage:0,wet:false},harvested:true};
 return {plot:p,harvested:false};
}
// Pixel world coordinates: 16 logical pixels per tile, no fractional sprite scaling.
export const TILE=16;
export const SIZE=18;
export const trees:readonly [number,number][]=[[1,2],[1,6],[1,10],[2,15],[4,16],[7,16],[10,16],[15,15],[16,12],[16,8],[12,1],[9,1],[7,1],[16,1]];
export function project(x:number,z:number):[number,number]{return [x*TILE,z*TILE];}
export function unproject(x:number,y:number):[number,number]{return [x/TILE,y/TILE];}
export function terrainSlot(x:number,z:number,p?:Plot):string{
 if(p)return p.wet?'terrain-wet':'terrain-soil';
 if(x>=13&&x<=16&&z>=2&&z<=5)return 'terrain-water';
 if((x===5&&z>=6&&z<=12)||(z===7&&x>=5&&x<=13)||(x===13&&z>=6&&z<=9))return 'terrain-path';
 return 'terrain-grass';
}
export function worldCollisions(workspace?:Workspace,plots:readonly Plot[]=initialPlots()):CollisionRect[]{
 const assets=new Map(workspace?.assets.map(a=>[a.id,a])??[]),rects:CollisionRect[]=[];
 const add=(id:string,x:number,y:number)=>{
  const a=assets.get(id),custom=a?.collision!==undefined;
  const [ax,ay]=custom&&a?[a.ax,a.ay]:defaultAnchor(id);
  for(const r of custom&&a?a.collision!:defaultCollision(id))rects.push({x:x-ax+r.x,y:y-ay+r.y,w:r.w,h:r.h});
 };
 add('house',48,103);
 for(const [x,z] of trees)add('tree',x*TILE+8,z*TILE+11);
 for(let x=8;x<13;x++)add('fence',x*TILE,8*TILE+3);
 const lookup=new Map(plots.map(p=>[p.x+':'+p.z,p]));
 for(let z=0;z<SIZE;z++)for(let x=0;x<SIZE;x++){
  const p=lookup.get(x+':'+z);add(terrainSlot(x,z,p),x*TILE,z*TILE);
  if(p?.kind)add('crop-'+p.kind+'-'+p.stage,x*TILE+8,z*TILE+13);
 }
 for(const p of workspace?.placements??[])add(p.id,p.x*TILE+8,(p.y+1)*TILE);
 return rects;
}
const defaultWorld=worldCollisions();
const radius=5.6;
export function walkable(x:number,z:number,rects:readonly CollisionRect[]=defaultWorld):boolean{
 if(x<=.35||z<=.35||x>=SIZE-.35||z>=SIZE-.35)return false;
 return !rects.some(r=>x*TILE>r.x-radius&&x*TILE<r.x+r.w+radius&&z*TILE>r.y-radius&&z*TILE<r.y+r.h+radius);
}
export function nearestWalkable(x:number,z:number,rects:readonly CollisionRect[]):[number,number]|null{
 if(walkable(x,z,rects))return [x,z];
 let best:[number,number]|null=null,distance=Infinity;
 for(let j=0;j<SIZE;j++)for(let i=0;i<SIZE;i++){const a=i+.5,b=j+.5,d=(a-x)**2+(b-z)**2;if(d<distance&&walkable(a,b,rects)){distance=d;best=[a,b];}}
 return best;
}
export type WorldView={x:number;z:number;hour:number;time:number;rain:boolean;motion:boolean;plots:readonly Plot[];player:{x:number;z:number;moving:boolean;direction:number};selected:Plot|null;workspace?:Workspace;collisionOverlay?:readonly CollisionRect[]};
export function cameraOrigin(x:number,z:number,w:number,h:number):[number,number]{
 const offset=(v:number,span:number)=>Math.round(span>=SIZE*TILE?(SIZE*TILE-span)/2:Math.max(0,Math.min(SIZE*TILE-span,v*TILE-span/2)));
 return [offset(x,w),offset(z,h)];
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
 const origin=cameraOrigin(v.x,v.z,w,h);
 c.save();c.translate(-origin[0],-origin[1]);
 const lookup=new Map(v.plots.map(p=>[p.x+':'+p.z,p]));
 const assets=new Map(v.workspace?.assets.map(a=>[a.id,a])??[]);
 const art=(id:string,x:number,y:number,animate=v.motion)=>drawAsset(c,assets.get(id),x,y,v.time,animate);
 for(let z=0;z<SIZE;z++)for(let x=0;x<SIZE;x++){
  const a=x*TILE,b=z*TILE,n=noise(x,z);
  const p=lookup.get(x+':'+z),pond=x>=13&&x<=16&&z>=2&&z<=5;
  const path=(x===5&&z>=6&&z<=12)||(z===7&&x>=5&&x<=13)||(x===13&&z>=6&&z<=9);
  box(c,a,b,16,16,'#7e9f59');
  for(let i=0;i<4;i++){const ox=Math.floor(noise(x+i*7,z)*14),oy=Math.floor(noise(x,z+i*9)*14);box(c,a+ox,b+oy,2,1,i%2?'#8bac64':'#63874d');}
  if(n>.86){box(c,a+3,b+10,1,3,'#567849');box(c,a+2,b+9,3,2,'#e9d39b');}
  if(path){box(c,a,b,16,16,'#c4aa79');box(c,a+2,b+3,2,1,'#d9c18e');box(c,a+10,b+11,3,1,'#ad9265');}
  if(pond){
   box(c,a,b,16,16,'#4e8d92');
   if(x===13)box(c,a,b,2,16,'#b6b17c');if(x===16)box(c,a+14,b,2,16,'#547c60');
   if(z===2)box(c,a,b,16,2,'#b6b17c');if(z===5)box(c,a,b+14,16,2,'#547c60');
   const wave=v.motion?Math.floor((v.time*2+x+z)%4):0;
   box(c,a+2+wave,b+5,7,1,'#9bc7b9');box(c,a+3,b+11,9,1,'#39747f');
   if(n>.7){box(c,a+8,b+8,5,3,'#659b68');box(c,a+10,b+7,2,1,'#d9b7a3');}
  }
  if(p){
   box(c,a,b,16,16,p.wet?'#67503f':'#a07953');box(c,a,b+15,16,1,p.wet?'#45392f':'#765238');
   for(let i=0;i<3;i++){box(c,a+2,b+3+i*4,12,1,p.wet?'#4d3e33':'#805a3d');box(c,a+3,b+4+i*4,9,1,p.wet?'#7b6250':'#b58b5e');}
  }
  const replaced=art(terrainSlot(x,z,p),a,b);
  if(replaced&&pond&&!p){if(x===13)box(c,a,b,2,16,'#b6b17c');if(x===16)box(c,a+14,b,2,16,'#547c60');if(z===2)box(c,a,b,16,2,'#b6b17c');if(z===5)box(c,a,b+14,16,2,'#547c60');}
  if(p){
   if(v.selected?.x===x&&v.selected.z===z){box(c,a,b,16,1,'#fff0b5');box(c,a,b+15,16,1,'#fff0b5');box(c,a,b,1,16,'#fff0b5');box(c,a+15,b,1,16,'#fff0b5');}
  }
 }
 const objects:{depth:number;draw:()=>void}[]=[{depth:103,draw:()=>{if(!art('house',48,103))house(c);}}];
 trees.forEach(([x,z],i)=>objects.push({depth:(z+.7)*TILE,draw:()=>{if(!drawAsset(c,assets.get('tree'),x*TILE+8,z*TILE+11,v.time+i/1.6,v.motion))tree(c,x*TILE+8,z*TILE+11,v.time,v.motion,i);}}));
 for(let x=8;x<13;x++)objects.push({depth:8*TILE+3,draw:()=>{const a=x*TILE,b=8*TILE;if(art('fence',a,b+3))return;box(c,a,b-5,16,2,'#a68155');box(c,a,b-1,16,2,'#bc9966');box(c,a,b-8,3,12,'#755638');box(c,a+1,b-8,1,10,'#d3b17b');}});
 v.plots.forEach(p=>objects.push({depth:p.z*TILE+13,draw:()=>{if(!p.kind||!art('crop-'+p.kind+'-'+p.stage,p.x*TILE+8,p.z*TILE+13))crop(c,p,v.time,v.motion);}}));
 for(const p of v.workspace?.placements??[])objects.push({depth:(p.y+1)*TILE,draw:()=>{art(p.id,p.x*TILE+8,(p.y+1)*TILE);}});
 objects.push({depth:v.player.z*TILE,draw:()=>{const x=Math.round(v.player.x*TILE),y=Math.round(v.player.z*TILE),dir=farmerDirection(v.player.direction);if(!art('farmer-'+dir+'-'+(v.player.moving?'walk':'idle'),x,y,v.motion&&v.player.moving))farmer(c,x,y,v.player.direction,v.player.moving,v.time,v.motion);}});
 objects.sort((a,b)=>a.depth-b.depth).forEach(o=>o.draw());
 for(const r of v.collisionOverlay??[]){box(c,r.x,r.y,r.w,r.h,'#e8575360');c.strokeStyle='#ffb6a2';c.lineWidth=1;c.strokeRect(r.x+.5,r.y+.5,Math.max(0,r.w-1),Math.max(0,r.h-1));}
 c.restore();
 const night=Math.max(0,Math.min(.5,(Math.abs(v.hour-12)-5)/12));
 if(night)box(c,0,0,w,h,'rgba(24,35,78,'+night+')');
 if(v.hour>=16&&v.hour<20)box(c,0,0,w,h,'#ed9a481b');
 if(v.rain){box(c,0,0,w,h,'#435c7425');for(let i=0;i<100;i++){const x=Math.floor(noise(i,9)*w),y=Math.floor((noise(i,5)*h+(v.motion?v.time*85:0))%h);box(c,x,y,1,4,'#d8e9e879');}}
}

// Capture the existing procedural art as editable, transparent source frames.
export function makeDefaultAsset(id:string):PixelAsset{
 let w=16,h=16,ax=8,ay=13,count=1;
 if((terrainIds as readonly string[]).includes(id)){ax=0;ay=0;if(id==='terrain-water')count=4;}
 else if(id==='tree'){w=32;h=32;ax=16;ay=26;}
 else if(id==='house'){w=80;h=80;ax=6;ay=70;}
 else if(id==='fence'){ax=0;ay=11;}
 else if(id.startsWith('farmer-')){h=24;ay=20;count=id.endsWith('-walk')?4:1;}
 else if(id.startsWith('crop-')){h=24;ay=21;if(Number(id.split('-')[2])>1&& !id.startsWith('crop-cabbage'))count=4;}
 const asset={...blankAsset(id,w,h),ax,ay,fps:id==='terrain-water'?2:id.startsWith('crop-')?2:8};
 if(id.startsWith('prop-'))return asset;
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;const c=canvas.getContext('2d')!;
 const frames:string[]=[];
 for(let i=0;i<count;i++){
  c.clearRect(0,0,w,h);c.save();
  if(id==='house'){c.translate(ax-48,ay-103);house(c);}
  else if(id==='tree')tree(c,ax,ay,0,false,0);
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
