import {farmArt} from './valleyFarmArt';
import {landmarkArt} from './valleyLandmarkArt';
import {validateCutscenes,sceneId,type Cutscene} from './valleyCutscenes';
import {townDesign} from './valleyTownArt';
import {dialogueArtIds} from './valleyDialogue';
import {isArea,placementArea,tileInArea,sceneryIds,type AreaId} from './valleyMaps';
// Versioned, self-contained pixel workspace. No file paths or executable content.
export type CollisionRect={x:number;y:number;w:number;h:number};
export type PixelAsset={id:string;w:number;h:number;ax:number;ay:number;fps:number;frames:string[];collision?:CollisionRect[]};
export type Placement={id:string;x:number;y:number;area?:AreaId};
export type Workspace={schemaVersion:1;assets:PixelAsset[];placements:Placement[];cutscenes?:Cutscene[]};
export const STORAGE_KEY='midnight-valley.asset-lab.v1';
export const MAX_WORKSPACE_BYTES=3_000_000;
export const emptyWorkspace=():Workspace=>({schemaVersion:1,assets:[],placements:[]});
export const terrainIds=['terrain-grass','terrain-path','terrain-water','terrain-soil','terrain-wet','terrain-floor','terrain-wall','terrain-bridge-wood','terrain-bridge-stone','terrain-cobble','terrain-sand','terrain-meadow'] as const;
export const cropIds=['carrot','tomato','pumpkin','sunflower','cabbage'].flatMap(k=>Array.from({length:5},(_,i)=>'crop-'+k+'-'+i));
export const farmerIds=['up','down','left','right'].flatMap(d=>['idle','walk'].map(a=>'farmer-'+d+'-'+a));
export const resourceIds=['prop-resource-rock','prop-storage-chest','prop-forage-apple','prop-forage-branch'] as const;
export const itemIconIds=['hand','hoe','water','axe','pick','apple','wood','stone','chest',...['carrot','tomato','pumpkin','sunflower','cabbage'].flatMap(k=>[k,'seed-'+k])].map(k=>'prop-icon-'+k);
export const slotIds=[...terrainIds,'house','tree','fence',...cropIds,...farmerIds,...resourceIds,...itemIconIds,...sceneryIds,...dialogueArtIds];
export const validId=(id:unknown):id is string=>typeof id==='string'&&(slotIds.includes(id)||/^prop-[a-z0-9][a-z0-9-]{0,40}$/.test(id));
export function encodePixels(bytes:Uint8ClampedArray):string{let s='';for(const b of bytes)s+=String.fromCharCode(b);return btoa(s);}
export function decodePixels(frame:string):Uint8ClampedArray{return Uint8ClampedArray.from(atob(frame),c=>c.charCodeAt(0));}
const integer=(n:unknown,min:number,max:number):n is number=>typeof n==='number'&&Number.isInteger(n)&&n>=min&&n<=max;
export function validateWorkspace(input:unknown):Workspace{
 if(!input||typeof input!=='object')throw Error('Invalid workspace');
 const obj=input as Workspace;
 if(obj.schemaVersion!==1||!Array.isArray(obj.assets)||obj.assets.length>100||!Array.isArray(obj.placements)||obj.placements.length>400)throw Error('Invalid workspace schema or limits');
 const ids=new Set<string>();let total=0;
 const assets=obj.assets.map(a=>{
  if(!a||!validId(a.id)||ids.has(a.id)||!integer(a.w,1,96)||!integer(a.h,1,96)||!integer(a.ax,0,a.w)||!integer(a.ay,0,a.h)||!integer(a.fps,1,20)||!Array.isArray(a.frames)||a.frames.length<1||a.frames.length>16)throw Error('Invalid asset metadata');
  if((terrainIds as readonly string[]).includes(a.id)&&(a.w!==16||a.h!==16||a.ax!==0||a.ay!==0))throw Error('Terrain requires 16x16 and origin 0,0');
  ids.add(a.id);const size=a.w*a.h*4;
  const frames=a.frames.map(f=>{if(typeof f!=='string'||f.length!==Math.ceil(size/3)*4||!(/^[A-Za-z0-9+/]+={0,2}$/).test(f)|| (f.endsWith('==')?2:f.endsWith('=')?1:0)!==(3-size%3)%3)throw Error('Invalid pixel frame');total+=f.length;if(total>MAX_WORKSPACE_BYTES-100000)throw Error('Workspace too large');return f;});
  let collision:CollisionRect[]|undefined;
  if(a.collision!==undefined){
   if(a.id.startsWith('farmer-')||!Array.isArray(a.collision)||a.collision.length>16)throw Error('Invalid collision metadata');
   collision=a.collision.map(r=>{if(!r||!integer(r.x,0,a.w-1)||!integer(r.y,0,a.h-1)||!integer(r.w,1,a.w-r.x)||!integer(r.h,1,a.h-r.y))throw Error('Collision rectangle outside sprite');return {x:r.x,y:r.y,w:r.w,h:r.h};});
  }
  return {id:a.id,w:a.w,h:a.h,ax:a.ax,ay:a.ay,fps:a.fps,frames,...(collision===undefined?{}:{collision})};
 });
 const placements=obj.placements.map(p=>{if(!p||!ids.has(p.id)||!p.id.startsWith('prop-')||(p.area!==undefined&&!isArea(p.area))||!tileInArea(placementArea(p),p.x,p.y))throw Error('Invalid placement');return {id:p.id,x:p.x,y:p.y,...(placementArea(p)==='farm'?{}:{area:p.area})};});
 if(new Set(placements.map(tileKey)).size!==placements.length)throw Error('Duplicate placement');
 const cutscenes=validateCutscenes(obj.cutscenes);
 const result:Workspace={schemaVersion:1,assets,placements,...(cutscenes.length?{cutscenes}:{})};
 if(JSON.stringify(result).length>MAX_WORKSPACE_BYTES)throw Error('Workspace too large');return result;
}
export function parseWorkspace(raw:string):Workspace{if(raw.length>MAX_WORKSPACE_BYTES)throw Error('Workspace too large');return validateWorkspace(JSON.parse(raw));}
export function putAsset(w:Workspace,a:PixelAsset):Workspace{return {...w,assets:[...w.assets.filter(b=>b.id!==a.id),a].sort((a,b)=>a.id.localeCompare(b.id))};}
export function removeAsset(w:Workspace,id:string):Workspace{return {...w,assets:w.assets.filter(a=>a.id!==id),placements:w.placements.filter(p=>p.id!==id)};}
export function place(w:Workspace,id:string|null,x:number,y:number,area:AreaId='farm'):Workspace{
 if(!isArea(area)||!tileInArea(area,x,y)||id!==null&&(!id.startsWith('prop-')||!w.assets.some(a=>a.id===id)))return w;
 const placements=w.placements.filter(p=>placementArea(p)!==area||p.x!==x||p.y!==y);
 return {...w,placements:id?[...placements,{id,x,y,...(area==='farm'?{}:{area})}]:placements};
}
export function blankAsset(id:string,w:number,h:number):PixelAsset{
 const terrain=(terrainIds as readonly string[]).includes(id);
 return {id,w,h,ax:terrain?0:Math.floor(w/2),ay:terrain?0:h,fps:6,frames:[encodePixels(new Uint8ClampedArray(w*h*4))]};
}
export type PixelPoint={x:number;y:number};
function rgbaFor(color:string|null):number[]{return color?[parseInt(color.slice(1,3),16),parseInt(color.slice(3,5),16),parseInt(color.slice(5,7),16),255]:[0,0,0,0];}
function writePixels(a:PixelAsset,frame:number,bytes:Uint8ClampedArray):PixelAsset{
 const next=encodePixels(bytes);return next===a.frames[frame]?a:{...a,frames:a.frames.map((f,i)=>i===frame?next:f)};
}
export function paintStroke(a:PixelAsset,frame:number,from:PixelPoint,to:PixelPoint,color:string|null):PixelAsset{
 const inside=(p:PixelPoint)=>integer(p.x,0,a.w-1)&&integer(p.y,0,a.h-1);
 if(!integer(frame,0,a.frames.length-1)||!inside(from)||!inside(to)||color!==null&&!/^#[a-f0-9]{6}$/i.test(color))return a;
 const bytes=decodePixels(a.frames[frame]),rgba=rgbaFor(color);
 let x=from.x,y=from.y;const dx=Math.abs(to.x-x),dy=-Math.abs(to.y-y),sx=x<to.x?1:-1,sy=y<to.y?1:-1;let err=dx+dy;
 for(;;){bytes.set(rgba,(y*a.w+x)*4);if(x===to.x&&y===to.y)break;const e2=err*2;if(e2>=dy){err+=dy;x+=sx;}if(e2<=dx){err+=dx;y+=sy;}}
 return writePixels(a,frame,bytes);
}
export function paintPixel(a:PixelAsset,frame:number,x:number,y:number,color:string|null):PixelAsset{return paintStroke(a,frame,{x,y},{x,y},color);}
export function floodPixel(a:PixelAsset,frame:number,x:number,y:number,color:string|null):PixelAsset{
 if(!integer(frame,0,a.frames.length-1)||!integer(x,0,a.w-1)||!integer(y,0,a.h-1)||color!==null&&!/^#[a-f0-9]{6}$/i.test(color))return a;
 const bytes=decodePixels(a.frames[frame]),index=y*a.w+x,old=Array.from(bytes.slice(index*4,index*4+4)),rgba=rgbaFor(color);
 if(old.every((v,i)=>v===rgba[i]))return a;
 const queue=[index];bytes.set(rgba,index*4);
 for(let i=0;i<queue.length;i++){
  const p=queue[i],px=p%a.w,py=Math.floor(p/a.w);
  for(const n of [px>0?p-1:-1,px<a.w-1?p+1:-1,py>0?p-a.w:-1,py<a.h-1?p+a.w:-1]){
   if(n>=0&&old.every((v,j)=>bytes[n*4+j]===v)){bytes.set(rgba,n*4);queue.push(n);}
  }
 }
 return writePixels(a,frame,bytes);
}
export function treeWindOffset(a:PixelAsset,time:number,motion:boolean):number{
 return a.id==='tree'&&a.frames.length===1&&motion?Math.round(Math.sin(time*1.6)*.8):0;
}
export function animationFrame(a:PixelAsset,time:number,motion:boolean):number{return motion?Math.floor(Math.max(0,time)*a.fps)%a.frames.length:0;}
const cache=new WeakMap<PixelAsset,HTMLCanvasElement[]>();
export function frameCanvas(a:PixelAsset,i:number):HTMLCanvasElement{
 let frames=cache.get(a);if(!frames){frames=[];cache.set(a,frames);}
 if(!frames[i]){const c=document.createElement('canvas');c.width=a.w;c.height=a.h;const ctx=c.getContext('2d')!;const data=ctx.createImageData(a.w,a.h);data.data.set(decodePixels(a.frames[i]));ctx.putImageData(data,0,0);frames[i]=c;}
 return frames[i];
}
export function drawAsset(ctx:CanvasRenderingContext2D,a:PixelAsset|undefined,x:number,y:number,time:number,motion:boolean):boolean{
 if(!a)return false;
 const frame=frameCanvas(a,animationFrame(a,time,motion)),left=Math.round(x-a.ax),top=Math.round(y-a.ay),sway=treeWindOffset(a,time,motion);
 // Single-frame trees keep their original wind behaviour; the lower trunk stays anchored.
 // Explicit multi-frame animations take precedence, including deliberately static frames.
 const split=Math.max(0,Math.min(a.h,a.ay-4));
 if(sway&&split>0&&split<a.h){ctx.drawImage(frame,0,0,a.w,split,left+sway,top,a.w,split);ctx.drawImage(frame,0,split,a.w,a.h-split,left,top+split,a.w,a.h-split);}
 else ctx.drawImage(frame,left,top);
 return true;
}
export async function importPng(file:File,a:PixelAsset,sheet:boolean):Promise<PixelAsset>{
 if(file.size>4_000_000)throw Error('PNG too large');
 // Read IHDR before decoding to bound memory and reject other formats.
 const header=new Uint8Array(await file.slice(0,24).arrayBuffer());
 if(header.length!==24||![137,80,78,71,13,10,26,10].every((v,i)=>header[i]===v)||String.fromCharCode(...header.slice(12,16))!=='IHDR')throw Error('PNG required');
 const dv=new DataView(header.buffer),width=dv.getUint32(16),height=dv.getUint32(20);
 if(!integer(width,1,1536)||!integer(height,1,1536)||width*height>96*96*16)throw Error('PNG dimensions exceed limits');
 const w=sheet?a.w:width,h=sheet?a.h:height;
 if(w>96||h>96||width%w||height%h||width/w*height/h>16)throw Error('Sheet must contain 1–16 complete frames');
 const bitmap=await createImageBitmap(file);
 try{
 const c=document.createElement('canvas');c.width=w;c.height=h;const ctx=c.getContext('2d')!;const frames:string[]=[];
 for(let y=0;y<height;y+=h)for(let x=0;x<width;x+=w){ctx.clearRect(0,0,w,h);ctx.drawImage(bitmap,x,y,w,h,0,0,w,h);frames.push(encodePixels(ctx.getImageData(0,0,w,h).data));}
 return {...a,w,h,ax:Math.min(a.ax,w),ay:Math.min(a.ay,h),frames,collision:a.collision?.flatMap(r=>r.x<w&&r.y<h?[{...r,w:Math.min(r.w,w-r.x),h:Math.min(r.h,h-r.y)}]:[])};
 }finally{bitmap.close();}
}
export function exportWorkspace(w:Workspace):string{return JSON.stringify(validateWorkspace(w),null,2);}

// Additive import: local entries win by default, replacement is explicit.
function tileKey(p:Placement){return (placementArea(p)==='farm'?'':placementArea(p)+':')+p.x+':'+p.y;}
function validTileKey(k:unknown){if(typeof k!=='string')return false;const parts=k.split(':');const area=parts.length===2?'farm':parts.shift();if(parts.length!==2||!isArea(area)||!parts.every(p=>/^\d{1,2}$/.test(p)))return false;return tileInArea(area,Number(parts[0]),Number(parts[1]));}
export function mergeWorkspaces(local:Workspace,incoming:Workspace,replace=false):Workspace{
 const assets=new Map(local.assets.map(a=>[a.id,a]));
 for(const a of incoming.assets)if(replace||!assets.has(a.id))assets.set(a.id,a);
 const placements=new Map(local.placements.map(p=>[tileKey(p),p]));
 for(const p of incoming.placements)if(replace||!placements.has(tileKey(p)))placements.set(tileKey(p),p);
 const scenes=new Map((local.cutscenes??[]).map(s=>[s.id,s]));
 for(const s of incoming.cutscenes??[])if(replace||!scenes.has(s.id))scenes.set(s.id,s);
 return validateWorkspace({schemaVersion:1,assets:[...assets.values()],placements:[...placements.values()],cutscenes:[...scenes.values()]});
}
export type DraftDelta={schemaVersion:1;assets:PixelAsset[];removedAssets:string[];placements:Placement[];removedPlacements:string[];cutscenes?:Cutscene[];removedCutscenes?:string[]};
export const DRAFT_KEY='midnight-valley.asset-lab.delta.v1';
export function draftDelta(base:Workspace,local:Workspace):DraftDelta{
 const equal=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
 const sameAsset=(a:PixelAsset,b:PixelAsset|undefined)=>!!b&&a.id===b.id&&a.w===b.w&&a.h===b.h&&a.ax===b.ax&&a.ay===b.ay&&a.fps===b.fps&&equal(a.frames,b.frames)&&equal(a.collision,b.collision);
 const old=new Map(base.assets.map(a=>[a.id,a])),next=new Set(local.assets.map(a=>a.id));
 const oldP=new Map(base.placements.map(p=>[tileKey(p),p])),nextP=new Set(local.placements.map(tileKey));
 const oldScenes=new Map((base.cutscenes??[]).map(s=>[s.id,s])),nextScenes=new Set((local.cutscenes??[]).map(s=>s.id));
 const cutscenes=(local.cutscenes??[]).filter(s=>!equal(s,oldScenes.get(s.id))),removedCutscenes=(base.cutscenes??[]).filter(s=>!nextScenes.has(s.id)).map(s=>s.id);
 return {...(cutscenes.length?{cutscenes}:{}),...(removedCutscenes.length?{removedCutscenes}:{}),schemaVersion:1,assets:local.assets.filter(a=>!sameAsset(a,old.get(a.id))||local.placements.some(p=>p.id===a.id&&!equal(p,oldP.get(tileKey(p))))),removedAssets:base.assets.filter(a=>!next.has(a.id)).map(a=>a.id),placements:local.placements.filter(p=>!equal(p,oldP.get(tileKey(p)))),removedPlacements:base.placements.filter(p=>!nextP.has(tileKey(p))).map(tileKey)};
}
export function applyDraft(base:Workspace,d:DraftDelta):Workspace{
 if(!d||d.schemaVersion!==1||!Array.isArray(d.assets)||d.assets.length>100||!Array.isArray(d.placements)||d.placements.length>400||!Array.isArray(d.removedAssets)||d.removedAssets.length>100||!d.removedAssets.every(validId)||!Array.isArray(d.removedPlacements)||d.removedPlacements.length>400||!d.removedPlacements.every(validTileKey))throw Error('Invalid draft');
 if(new Set(d.assets.map(a=>a?.id)).size!==d.assets.length||new Set(d.placements.map(p=>p&&tileKey(p))).size!==d.placements.length)throw Error('Duplicate draft entries');
 const assets=new Map(base.assets.filter(a=>!d.removedAssets.includes(a.id)).map(a=>[a.id,a]));
 for(const a of d.assets){if(!a||!validId(a.id))throw Error('Invalid draft asset');assets.set(a.id,a);}
 const placements=new Map(base.placements.filter(p=>!d.removedPlacements.includes(tileKey(p))&&assets.has(p.id)).map(p=>[tileKey(p),p]));
 for(const p of d.placements){if(!p||!assets.has(p.id)||!p.id.startsWith('prop-')||(p.area!==undefined&&!isArea(p.area))||!tileInArea(placementArea(p),p.x,p.y))throw Error('Invalid draft placement');placements.set(tileKey(p),p);}
 const removed=d.removedCutscenes??[];
 if(!Array.isArray(removed)||removed.length>32||!removed.every(sceneId)||new Set(removed).size!==removed.length)throw Error('Invalid scene deletions');
 const scenes=new Map((base.cutscenes??[]).filter(s=>!removed.includes(s.id)).map(s=>[s.id,s]));
 for(const s of validateCutscenes(d.cutscenes))scenes.set(s.id,s);
 return validateWorkspace({schemaVersion:1,assets:[...assets.values()],placements:[...placements.values()],cutscenes:[...scenes.values()]});
}
export function collisionFromDrag(from:PixelPoint,to:PixelPoint):CollisionRect{
 return {x:Math.min(from.x,to.x),y:Math.min(from.y,to.y),w:Math.abs(from.x-to.x)+1,h:Math.abs(from.y-to.y)+1};
}
// Default rectangles are expressed in the original sprite's local pixel coordinates.
// For replacements, undefined inherits the slot footprint; [] explicitly disables it.
export function defaultCollision(id:string):CollisionRect[]{
 if(farmArt[id])return farmArt[id].collision.map(r=>({...r}));
 if(landmarkArt[id])return landmarkArt[id].collision.map(r=>({...r}));
 const d=townDesign(id);if(d)return [{x:4,y:12,w:d.w-8,h:d.h-19}];
 if(id==='prop-town-hedge')return [{x:2,y:9,w:12,h:6}];
 if(id==='terrain-wall')return [{x:0,y:0,w:16,h:16}];
 if(id==='prop-building-shop'||id==='prop-building-cottage')return [{x:6,y:15,w:64,h:48}];
 if(id==='prop-interior-bed')return [{x:1,y:4,w:14,h:11}];
 if(id==='prop-interior-table'||id==='prop-interior-counter'||id==='prop-interior-shelf'||id==='prop-interior-bench')return [{x:1,y:7,w:14,h:8}];
 if(id==='prop-lantern'||id==='prop-signpost')return [{x:6,y:12,w:4,h:4}];
 if(id==='house')return [{x:6,y:15,w:64,h:48}];
 if(id==='tree')return [{x:14,y:24,w:4,h:4}];
 if(id==='fence')return [{x:0,y:8,w:16,h:2}];
 if(id==='terrain-water')return [{x:0,y:0,w:16,h:16}];
 if(id==='prop-resource-rock')return [{x:3,y:9,w:10,h:5}];
 if(id==='prop-shipping-bin')return [{x:1,y:8,w:14,h:8}];
 if(id==='prop-storage-chest')return [{x:2,y:8,w:12,h:7}];
 return [];
}
export function defaultAnchor(id:string):[number,number]{
 if(farmArt[id])return [farmArt[id].w/2,farmArt[id].h];
 if(landmarkArt[id])return [landmarkArt[id].w/2,landmarkArt[id].h];
 const d=townDesign(id);if(d)return [0,d.h-4];
 if(id.startsWith('prop-portrait-'))return [24,48];
 if((resourceIds as readonly string[]).includes(id)||id.startsWith('prop-icon-'))return [8,16];if(id==='house'||id==='prop-building-shop'||id==='prop-building-cottage')return [6,70];if((sceneryIds as readonly string[]).includes(id))return [8,16];if(id==='tree')return [16,26];if(id==='fence')return [0,11];if(id.startsWith('terrain-'))return [0,0];if(id.startsWith('crop-'))return [8,21];return [8,20];
}
export function editableCollision(a:PixelAsset):CollisionRect[]{
 if(a.collision!==undefined)return a.collision;
 const [ax,ay]=defaultAnchor(a.id);
 return defaultCollision(a.id).flatMap(r=>{
 const x=Math.max(0,r.x-ax+a.ax),y=Math.max(0,r.y-ay+a.ay),right=Math.min(a.w,r.x-ax+a.ax+r.w),bottom=Math.min(a.h,r.y-ay+a.ay+r.h);
 return right>x&&bottom>y?[{x,y,w:right-x,h:bottom-y}]:[];
 });
}

/** Pick the topmost visible placed sprite using the same anchor and depth order as drawValley.
 * Fall back to the anchor tile for fully transparent or tiny custom decorations.
 * Native scenery, harvestable resources and inventory chests are not workspace placements.
 */
export function placementAtPoint(w:Workspace,area:AreaId,px:number,py:number,time=0,motion=false):Placement|undefined{
 if(!Number.isFinite(px)||!Number.isFinite(py))return;
 const assets=new Map(w.assets.map(a=>[a.id,a]));
 const candidates=w.placements.filter(p=>placementArea(p)===area).sort((a,b)=>a.y-b.y).reverse();
 for(const p of candidates){
  const a=assets.get(p.id);if(!a)continue;
  const x=Math.floor(px-(p.x*16+8-a.ax)),y=Math.floor(py-((p.y+1)*16-a.ay));
  if(x>=0&&y>=0&&x<a.w&&y<a.h&&decodePixels(a.frames[animationFrame(a,time,motion)])[(y*a.w+x)*4+3]>0)return p;
 }
 return candidates.find(p=>p.x===Math.floor(px/16)&&p.y===Math.floor(py/16));
}
