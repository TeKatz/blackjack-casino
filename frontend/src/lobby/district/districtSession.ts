import {DEFAULT_KEYS,readDistrictKeys} from './districtControls';
import type {DistrictKeys} from './districtControls';
import {loadWorld} from './districtEconomy';
import type {World,Mode} from './districtEconomy';
export const SLOT_IDS=[0,1,2] as const;
export type SlotId=typeof SLOT_IDS[number];
export type CitySave={name:string;savedAt:number;world:World};
export type CitySlot={id:SlotId;save:CitySave|null;damaged:boolean};
const key=(id:SlotId,owner?:string)=>'midnight-district.slot.v1.'+(owner?owner+'.':'')+id;
const migrationKey='midnight-district.legacy-slot-owner.v1';
type SlotStore=Pick<Storage,'getItem'|'setItem'>;
// NativeProfileManager gives every profile its own directory and WebView2 store.
// Reuse legacy slots in place: copying a large city can exhaust localStorage
// before it can even be opened. Existing scoped values (including explicit
// deletion tombstones) take precedence. The old migration marker identifies
// earlier scoped saves inside this same isolated profile store.
function storageKey(storage:SlotStore,id:SlotId,owner?:string):string{
 const scoped=key(id,owner);
 if(!owner||storage.getItem(scoped)!==null)return scoped;
 const previous=storage.getItem(migrationKey);
 if(previous&&previous!==owner&&/^\d{1,20}$/.test(previous)){
  const prior=key(id,previous);if(storage.getItem(prior)!==null)return prior;
 }
 const legacy=key(id);
 return storage.getItem(legacy)!==null?legacy:scoped;
}
export function writeSlot(id:SlotId,save:CitySave|null,owner?:string,store?:SlotStore):boolean{try{
 const storage=store??window.localStorage;storage.setItem(storageKey(storage,id,owner),JSON.stringify(save));return true;
 }catch{return false;}}
export function readSlots(owner?:string,store?:SlotStore):CitySlot[]{return SLOT_IDS.map(id=>{try{
 const storage=store??window.localStorage;const raw=storage.getItem(storageKey(storage,id,owner));
 // Reads must never write migration markers, copies or empty slots. Keep any
 // undecodable record intact and make it visible as damaged, not an empty slot.
 if(raw===null){const mode:Mode|null=id===0?'career':id===1?'sandbox':null;const world=mode?loadWorld(mode,storage):null;const save=world?{name:mode==='career'?'Midnight City':'Sandbox City',savedAt:0,world}:null;return {id,save,damaged:false};}
 const data=JSON.parse(raw);if(data===null)return {id,save:null,damaged:false};
 if(typeof data.name!=='string'||!Number.isFinite(data.savedAt)||!['career','sandbox'].includes(data.world?.mode))return {id,save:null,damaged:true};
 const world=loadWorld(data.world.mode,{getItem:()=>JSON.stringify(data.world),setItem:()=>{}});
 return world?{id,save:{name:data.name.slice(0,48),savedAt:data.savedAt,world},damaged:false}:{id,save:null,damaged:true};
 }catch{return {id,save:null,damaged:true};}});}
export type Graphics='performance'|'balanced'|'quality';
export const GRAPHICS_SCALE:Record<Graphics,number>={performance:.75,balanced:1,quality:1.35};
export type Preferences={
 graphics:Graphics;renderScale:number;fpsLimit:30|60|0;trees:0|50|100;waterMotion:boolean;adaptiveDetail:boolean;keys:DistrictKeys;missionWidget:boolean;
 sound:boolean;volume:number;buildVolume:number;demolishVolume:number;
 motion:boolean;cameraMotion:boolean;zoomSpeed:number;panSpeed:number;invertZoom:boolean;invertPan:boolean;
 traffic:boolean;regionalMarkers:boolean;constructionMarkers:boolean;floatingFeedback:boolean;notifications:boolean;fpsOverlay:boolean;
 autosave:15|30|60|120;pauseInBackground:boolean;startPaused:boolean;
};
export const DEFAULT_PREFERENCES:Preferences={graphics:'balanced',renderScale:100,fpsLimit:30,trees:100,waterMotion:true,adaptiveDetail:false,keys:{...DEFAULT_KEYS},missionWidget:true,sound:false,volume:70,buildVolume:100,demolishVolume:100,motion:true,cameraMotion:true,zoomSpeed:100,panSpeed:100,invertZoom:false,invertPan:false,traffic:true,regionalMarkers:true,constructionMarkers:true,floatingFeedback:true,notifications:true,fpsOverlay:false,autosave:15,pauseInBackground:false,startPaused:false};
// The original LOD release enabled the option automatically. Treat legacy
// values as opt-out until preferences have been saved under the new default.
const prefKey='midnight-district.preferences.v1';
export function readPreferences():Preferences{
 try{
  const p=JSON.parse(window.localStorage.getItem(prefKey)??'null');if(!p||typeof p!=='object')return {...DEFAULT_PREFERENCES};
  const bool=(k:keyof Preferences)=>typeof p[k]==='boolean'?p[k] as boolean:DEFAULT_PREFERENCES[k] as boolean;
  const num=(k:keyof Preferences,min:number,max:number,fallback:number)=>typeof p[k]==='number'&&Number.isFinite(p[k])?Math.round(Math.max(min,Math.min(max,p[k]))):fallback;
  const graphics:Graphics=p.graphics==='performance'||p.graphics==='quality'?p.graphics:'balanced';
  return {graphics,renderScale:num('renderScale',50,150,Math.round(GRAPHICS_SCALE[graphics]*100)),fpsLimit:p.fpsLimit===60||p.fpsLimit===0?p.fpsLimit:30,trees:p.trees===0||p.trees===50?p.trees:100,waterMotion:bool('waterMotion'),adaptiveDetail:p.adaptiveDetailOptIn===true&&p.adaptiveDetail===true,keys:readDistrictKeys(p.keys),missionWidget:bool('missionWidget'),sound:bool('sound'),volume:num('volume',0,100,70),buildVolume:num('buildVolume',0,100,100),demolishVolume:num('demolishVolume',0,100,100),motion:bool('motion'),cameraMotion:bool('cameraMotion'),zoomSpeed:num('zoomSpeed',50,200,100),panSpeed:num('panSpeed',50,200,100),invertZoom:bool('invertZoom'),invertPan:bool('invertPan'),traffic:bool('traffic'),regionalMarkers:bool('regionalMarkers'),constructionMarkers:bool('constructionMarkers'),floatingFeedback:bool('floatingFeedback'),notifications:bool('notifications'),fpsOverlay:bool('fpsOverlay'),autosave:p.autosave===30||p.autosave===60||p.autosave===120?p.autosave:15,pauseInBackground:bool('pauseInBackground'),startPaused:bool('startPaused')};
 }catch{return {...DEFAULT_PREFERENCES};}
}
export function writePreferences(p:Preferences):void{try{window.localStorage.setItem(prefKey,JSON.stringify({...p,adaptiveDetailOptIn:true}));}catch{/* optional preferences */}}
