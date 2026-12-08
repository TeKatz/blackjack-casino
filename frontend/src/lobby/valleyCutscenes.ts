import {isArea,tileInArea,type AreaId} from './valleyMaps';
export type SceneTrigger={kind:'enter'}|{kind:'tile'|'interact';x:number;z:number};
export type SceneAction={kind:'text';speaker:string;en:string;de:string}|{kind:'wait';ms:number}|{kind:'camera';x:number;z:number;ms:number}|{kind:'fade';opacity:number;ms:number}|{kind:'actor';actor:string;x:number;z:number;ms:number};
export type Cutscene={id:string;name:string;area:AreaId;enabled:boolean;once:boolean;trigger:SceneTrigger;actions:SceneAction[]};
const rec=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const int=(v:unknown,min:number,max:number):v is number=>typeof v==='number'&&Number.isInteger(v)&&v>=min&&v<=max;
export const sceneId=(v:unknown):v is string=>typeof v==='string'&&/^[a-z][a-z0-9-]{0,39}$/.test(v);
const str=(v:unknown,max:number):v is string=>typeof v==='string'&&v.trim().length>0&&v.length<=max;
const point=(v:Record<string,unknown>,area:AreaId)=>typeof v.x==='number'&&typeof v.z==='number'&&tileInArea(area,v.x,v.z);
export function validateCutscenes(input:unknown):Cutscene[]{
 if(input===undefined)return [];
 if(!Array.isArray(input)||input.length>32)throw Error('Maximum 32 cutscenes');
 const ids=new Set<string>();
 return input.map(s=>{
  if(!rec(s)||!sceneId(s.id)||ids.has(s.id)||!str(s.name,80)||!isArea(s.area)||typeof s.enabled!=='boolean'||typeof s.once!=='boolean'||!rec(s.trigger)||!Array.isArray(s.actions)||s.actions.length<1||s.actions.length>16)throw Error('Invalid cutscene');
  ids.add(s.id);const area=s.area,t=s.trigger;
  let trigger:SceneTrigger;
  if(t.kind==='enter')trigger={kind:'enter'};
  else if((t.kind==='tile'||t.kind==='interact')&&point(t,area))trigger={kind:t.kind,x:t.x as number,z:t.z as number};
  else throw Error('Invalid trigger tile');
  const actions:SceneAction[]=s.actions.map(a=>{
   if(!rec(a))throw Error('Invalid scene action');
   if(a.kind==='text'&&str(a.speaker,48)&&str(a.en,500)&&str(a.de,500))return {kind:'text',speaker:a.speaker,en:a.en,de:a.de};
   if(!int(a.ms,0,10000))throw Error('Invalid scene duration');
   if(a.kind==='wait')return {kind:'wait',ms:a.ms};
   if(a.kind==='fade'&&int(a.opacity,0,100))return {kind:'fade',opacity:a.opacity,ms:a.ms};
   if(a.kind==='camera'&&point(a,area))return {kind:'camera',x:a.x as number,z:a.z as number,ms:a.ms};
   if(a.kind==='actor'&&sceneId(a.actor)&&point(a,area))return {kind:'actor',actor:a.actor,x:a.x as number,z:a.z as number,ms:a.ms};
   throw Error('Invalid scene action');
  });
  return {id:s.id,name:s.name,area,enabled:s.enabled,once:s.once,trigger,actions};
 });
}
export function matchesTrigger(scene:Cutscene,area:AreaId,tile:{x:number;z:number},event:'enter'|'tile'|'interact'){
 return scene.enabled&&scene.area===area&&scene.trigger.kind===event&&(scene.trigger.kind==='enter'||scene.trigger.x===tile.x&&scene.trigger.z===tile.z);
}
export function eligibleScene(scenes:readonly Cutscene[],seen:ReadonlySet<string>,area:AreaId,tile:{x:number;z:number},event:'enter'|'tile'|'interact'){
 return scenes.find(s=>(!s.once||!seen.has(s.id))&&matchesTrigger(s,area,tile,event));
}
export type ScreenFrame={origin:[number,number];w:number;h:number};
export function worldDrop(clientX:number,clientY:number,rect:{left:number;top:number;width:number;height:number},frame:ScreenFrame,area:AreaId){
 if(rect.width<=0||rect.height<=0||clientX<rect.left||clientY<rect.top||clientX>=rect.left+rect.width||clientY>=rect.top+rect.height)return null;
 const x=Math.floor(((clientX-rect.left)*frame.w/rect.width+frame.origin[0])/16),z=Math.floor(((clientY-rect.top)*frame.h/rect.height+frame.origin[1])/16);
 return tileInArea(area,x,z)?{x,z}:null;
}
export function wheelZoom(current:number,delta:number){return delta===0||!Number.isFinite(delta)?current:Math.max(2,Math.min(32,current+(delta<0?2:-2)));}
export const DRAG_TYPE='application/x-midnight-valley-asset';
export function placeableId(id:string){return id.startsWith('prop-')&&!/^prop-(icon|portrait|npc|resource|forage|storage)-/.test(id)||['house','tree','fence'].includes(id);}
