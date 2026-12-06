import {initialStory} from './hotlineStory';
import type {StoryState} from './hotlineStory';
import {cases,getCase,getIncident,briefing} from './hotlineContent';
import type {WindowRect} from './windowGeometry';
export const slotIds=[1,2,3] as const;
export type SlotId=typeof slotIds[number];
export const appIds=['phone','catalog','cases','mail','notes','calculator','paint','news','trash'] as const;
export type AppId=typeof appIds[number];
export type SavedWindow=WindowRect&{id:AppId;min:boolean;max:boolean};
export type Stroke={points:{x:number;y:number}[];color:string;width:number};
export type DesktopSnapshot={story:StoryState;windows:SavedWindow[];active:AppId|null;notes:string;strokes:Stroke[];soundEnabled:boolean};
export type HotlineSave={version:1;savedAt:number;desktop:DesktopSnapshot};
export const freshDesktop=():DesktopSnapshot=>({story:initialStory(),windows:[],active:null,notes:'',strokes:[],soundEnabled:true});
export const saveKey=(slot:SlotId)=>'midnight-hotline.save.v1.'+slot;
type StorageLike=Pick<Storage,'getItem'|'setItem'>;
const obj=(x:unknown):x is Record<string,unknown>=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const num=(x:unknown):x is number=>typeof x==='number'&&Number.isFinite(x);
const str=(x:unknown):x is string=>typeof x==='string';
const bool=(x:unknown):x is boolean=>typeof x==='boolean';
const time=(x:unknown):x is number|null=>x===null||num(x);
const isApp=(x:unknown):x is AppId=>str(x)&&(appIds as readonly string[]).includes(x);
function validStory(x:unknown):x is StoryState{
 if(!obj(x)||!time(x.loginAt)||!time(x.nextCaseAt)||!bool(x.orientationDone)||!bool(x.supervisorMail)||!bool(x.supervisorReached)||!num(x.dialogStep)||!Number.isInteger(x.dialogStep)||x.dialogStep<0||x.dialogStep>=Math.max(briefing.length,...cases.map(c=>c.lines.length))||!num(x.nextCaseIndex)||!Number.isInteger(x.nextCaseIndex)||x.nextCaseIndex<0||x.nextCaseIndex>cases.length||!(x.selectingCase===null||str(x.selectingCase)&&!!getCase(x.selectingCase)))return false;
 if(!Array.isArray(x.read)||!x.read.every(str)||!obj(x.locations)||!Object.values(x.locations).every(v=>v==='inbox'||v==='archive'||v==='trash'))return false;
 if(!Array.isArray(x.records)||!x.records.every(r=>obj(r)&&str(r.id)&&!!getCase(r.id)&&str(r.diagnosis)&&!!getIncident(r.diagnosis)&&num(r.closedAt)&&num(r.reportAt)&&bool(r.reported))||new Set(x.records.map(r=>r.id)).size!==x.records.length)return false;
 if(!Array.isArray(x.incoming)||!x.incoming.every(c=>obj(c)&&str(c.id)&&!!getCase(c.id)&&str(c.number)&&str(c.caller)))return false;
 const c=x.call;
 return c===null||obj(c)&&(c.direction==='outgoing'||c.direction==='incoming')&&(c.status==='dialing'||c.status==='connected'||c.status==='unavailable')&&str(c.number)&&str(c.caller)&&num(c.startedAt)&&(c.direction==='outgoing'||str(c.id)&&!!getCase(c.id));
}
function validWindow(x:unknown):x is SavedWindow{return obj(x)&&isApp(x.id)&&num(x.x)&&num(x.y)&&num(x.width)&&x.width>0&&num(x.height)&&x.height>0&&bool(x.min)&&bool(x.max);}
function validStroke(x:unknown):x is Stroke{return obj(x)&&str(x.color)&&/^#[0-9a-f]{6}$/i.test(x.color)&&num(x.width)&&x.width>0&&x.width<=24&&Array.isArray(x.points)&&x.points.length>0&&x.points.every(p=>obj(p)&&num(p.x)&&num(p.y));}
export function parseSave(raw:string|null):HotlineSave|null{
 try{
  if(!raw)return null;const v:unknown=JSON.parse(raw);
  if(!obj(v)||v.version!==1||!num(v.savedAt)||!obj(v.desktop))return null;
  const d=v.desktop;
  if(!validStory(d.story)||!Array.isArray(d.windows)||!d.windows.every(validWindow)||new Set(d.windows.map(w=>w.id)).size!==d.windows.length||!(d.active===null||isApp(d.active))||!str(d.notes)||!bool(d.soundEnabled)||!Array.isArray(d.strokes)||!d.strokes.every(validStroke))return null;
  return {version:1,savedAt:v.savedAt,desktop:{story:d.story,windows:d.windows,active:d.active,notes:d.notes,strokes:d.strokes,soundEnabled:d.soundEnabled}};
 }catch{return null;}
}
function localStore():StorageLike|null{try{return typeof window==='undefined'?null:window.localStorage;}catch{return null;}}
export function readSave(slot:SlotId,storage:StorageLike|null=localStore()):HotlineSave|null{try{return parseSave(storage?.getItem(saveKey(slot))??null);}catch{return null;}}
export function writeSave(slot:SlotId,desktop:DesktopSnapshot,now=Date.now(),storage:StorageLike|null=localStore()):boolean{
 try{if(!storage)return false;storage.setItem(saveKey(slot),JSON.stringify({version:1,savedAt:now,desktop}));return true;}catch{return false;}
}
export function listSaves(storage:StorageLike|null=localStore()){return slotIds.map(slot=>({slot,save:readSave(slot,storage)}));}
// Rebase all story deadlines by the time the game was not running. Pending reports
// retain their remaining wait; an active call and dialogue position are preserved.
export function restoreDesktop(save:HotlineSave,now=Date.now()):DesktopSnapshot{
 const d=save.desktop,s=d.story,delta=now-save.savedAt;
 const shift=(t:number|null)=>t===null?null:t+delta;
 return {...d,story:{...s,loginAt:shift(s.loginAt),nextCaseAt:shift(s.nextCaseAt),call:s.call?{...s.call,startedAt:s.call.startedAt+delta}:null,records:s.records.map(r=>({...r,closedAt:r.closedAt+delta,reportAt:r.reportAt+delta}))}};
}
