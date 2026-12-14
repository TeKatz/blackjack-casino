import {loadWorld} from './districtEconomy';
import type {World,Mode} from './districtEconomy';
export const SLOT_IDS=[0,1,2] as const;
export type SlotId=typeof SLOT_IDS[number];
export type CitySave={name:string;savedAt:number;world:World};
export type CitySlot={id:SlotId;save:CitySave|null;damaged:boolean};
const key=(id:SlotId)=>'midnight-district.slot.v1.'+id;
export function writeSlot(id:SlotId,save:CitySave|null):boolean{try{window.localStorage.setItem(key(id),JSON.stringify(save));return true;}catch{return false;}}
export function readSlots():CitySlot[]{return SLOT_IDS.map(id=>{try{
 const raw=window.localStorage.getItem(key(id));
 if(raw===null){const mode:Mode|null=id===0?'career':id===1?'sandbox':null;const world=mode?loadWorld(mode):null;const save=world?{name:mode==='career'?'Midnight City':'Sandbox City',savedAt:0,world}:null;if(save)writeSlot(id,save);return {id,save,damaged:false};}
 const data=JSON.parse(raw);if(data===null)return {id,save:null,damaged:false};
 if(typeof data.name!=='string'||!Number.isFinite(data.savedAt)||!['career','sandbox'].includes(data.world?.mode))return {id,save:null,damaged:true};
 const world=loadWorld(data.world.mode,{getItem:()=>JSON.stringify(data.world),setItem:()=>{}});
 return world?{id,save:{name:data.name.slice(0,48),savedAt:data.savedAt,world},damaged:false}:{id,save:null,damaged:true};
 }catch{return {id,save:null,damaged:true};}});}
export type Graphics='performance'|'balanced'|'quality';
export const GRAPHICS_SCALE:Record<Graphics,number>={performance:.75,balanced:1,quality:1.35};
export type Preferences={graphics:Graphics;sound:boolean;volume:number;motion:boolean;traffic:boolean};
const defaults:Preferences={graphics:'balanced',sound:false,volume:70,motion:true,traffic:true};
const prefKey='midnight-district.preferences.v1';
export function readPreferences():Preferences{try{const p=JSON.parse(window.localStorage.getItem(prefKey)??'null');if(!p)return {...defaults};return {graphics:p.graphics==='performance'||p.graphics==='quality'?p.graphics:'balanced',sound:typeof p.sound==='boolean'?p.sound:false,volume:typeof p.volume==='number'&&Number.isFinite(p.volume)?Math.max(0,Math.min(100,p.volume)):70,motion:typeof p.motion==='boolean'?p.motion:true,traffic:typeof p.traffic==='boolean'?p.traffic:true};}catch{return {...defaults};}}
export function writePreferences(p:Preferences):void{try{window.localStorage.setItem(prefKey,JSON.stringify(p));}catch{/* optional preferences */}}
