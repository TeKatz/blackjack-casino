import {decodePixels,encodePixels,MAX_WORKSPACE_BYTES,validateWorkspace,type PixelAsset,type Workspace} from './valleyAssets';

export type WorkspaceChange=(fn:(workspace:Workspace)=>Workspace,group?:string)=>boolean;
export type WorkspaceHistory={present:Workspace;past:Workspace[];future:Workspace[];group?:string};
const HISTORY_LIMIT=40,HISTORY_BYTES=24_000_000;
export const workspaceHistory=(present:Workspace):WorkspaceHistory=>({present,past:[],future:[]});
function bounded(states:Workspace[]):Workspace[]{
 let bytes=0;const kept:Workspace[]=[];
 for(let i=states.length-1;i>=0&&kept.length<HISTORY_LIMIT;i--){
  bytes+=JSON.stringify(states[i]).length;if(bytes>HISTORY_BYTES)break;kept.unshift(states[i]);
 }
 return kept;
}
export function recordWorkspace(h:WorkspaceHistory,next:Workspace,group?:string):WorkspaceHistory{
 if(next===h.present||JSON.stringify(next)===JSON.stringify(h.present))return h;
 return {present:next,past:group&&h.group===group?h.past:bounded([...h.past,h.present]),future:[],group};
}
export function stepWorkspace(h:WorkspaceHistory,redo=false):WorkspaceHistory{
 if(redo){const next=h.future[0];return next?{present:next,past:bounded([...h.past,h.present]),future:h.future.slice(1)}:h;}
 const next=h.past.at(-1);return next?{present:next,past:h.past.slice(0,-1),future:[h.present,...h.future]}:h;
}

export type AssetCategory='all'|'terrain'|'buildings'|'plants'|'characters'|'portraits'|'icons'|'props';
export const assetCategories:AssetCategory[]=['all','terrain','buildings','plants','characters','portraits','icons','props'];
export function assetCategory(id:string):AssetCategory{
 if(id.startsWith('terrain-'))return 'terrain';
 if(id==='house'||id.startsWith('prop-building-'))return 'buildings';
 if(id==='tree'||id.startsWith('crop-')||id==='prop-town-flowers'||id==='prop-town-hedge')return 'plants';
 if(id.startsWith('farmer-')||id.startsWith('prop-npc-'))return 'characters';
 if(id.startsWith('prop-portrait-'))return 'portraits';
 if(id.startsWith('prop-icon-'))return 'icons';
 return 'props';
}
export function transformFrame(a:PixelAsset,index:number,axis:'horizontal'|'vertical'):PixelAsset{
 if(!Number.isInteger(index)||index<0||index>=a.frames.length)return a;
 const source=decodePixels(a.frames[index]),pixels=new Uint8ClampedArray(source.length);
 for(let y=0;y<a.h;y++)for(let x=0;x<a.w;x++){
  const sx=axis==='horizontal'?a.w-1-x:x,sy=axis==='vertical'?a.h-1-y:y;
  pixels.set(source.subarray((sy*a.w+sx)*4,(sy*a.w+sx)*4+4),(y*a.w+x)*4);
 }
 const next=encodePixels(pixels);return next===a.frames[index]?a:{...a,frames:a.frames.map((f,i)=>i===index?next:f)};
}
export function moveFrame(a:PixelAsset,from:number,to:number):PixelAsset{
 if(!Number.isInteger(from)||!Number.isInteger(to)||from<0||to<0||from>=a.frames.length||to>=a.frames.length||from===to)return a;
 const frames=[...a.frames];frames.splice(to,0,frames.splice(from,1)[0]);return {...a,frames};
}
export function selectedWorkspace(w:Workspace,id:string):Workspace{
 return validateWorkspace({schemaVersion:1,assets:w.assets.filter(a=>a.id===id),placements:w.placements.filter(p=>p.id===id)});
}
export function workspaceUsage(w:Workspace){
 return {bytes:JSON.stringify(w).length,limit:MAX_WORKSPACE_BYTES,assets:w.assets.length,placements:w.placements.length};
}
export function importSummary(local:Workspace,incoming:Workspace){
 const assets=new Map(local.assets.map(a=>[a.id,a])),key=(p:Workspace['placements'][number])=>(p.area??'farm')+':'+p.x+':'+p.y;
 const tiles=new Map(local.placements.map(p=>[key(p),p]));
 const changed=incoming.assets.filter(a=>assets.has(a.id)&&JSON.stringify(assets.get(a.id))!==JSON.stringify(a));
 const placementConflicts=incoming.placements.filter(p=>tiles.has(key(p))&&tiles.get(key(p))?.id!==p.id);
 return {scenes:(incoming.cutscenes??[]).length,sceneConflicts:(incoming.cutscenes??[]).filter(s=>(local.cutscenes??[]).some(l=>l.id===s.id&&JSON.stringify(l)!==JSON.stringify(s))).length,added:incoming.assets.filter(a=>!assets.has(a.id)).length,changed:changed.map(a=>a.id),unchanged:incoming.assets.length-changed.length-incoming.assets.filter(a=>!assets.has(a.id)).length,placements:incoming.placements.filter(p=>!tiles.has(key(p))).length,placementConflicts:placementConflicts.length};
}
