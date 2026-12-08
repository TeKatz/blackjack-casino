import {initialInvestigation,validInvestigation,INVESTIGATOR_ID,investigationMails,investigationLegacy,restoreInvestigationMail,migrateConsolidatedEvidence} from './hotlineInvestigation';
import {initialFour,shiftFourCases,shiftFourBriefing,SHIFT_FOUR_BRIEFING_ID,secretScript,CLUE_ID} from './hotlineShiftFour';
import {initialStory,storyReducer,FIRST_CALL_DELAY} from './hotlineStory';
import type {StoryState} from './hotlineStory';
import {cases,getCase,getIncident,briefing} from './hotlineContent';
import {shiftThreeCases} from './hotlineShiftThree';
import {initialSetup,setupStages,evidenceFiles} from './hotlineEvidence';
import {shiftTwoCases} from './hotlineShiftTwo';
import {CLOSING_CALL_ID,FINAL_LINES,SHIFT_THREE_BRIEFING_ID,shiftThreeBriefing} from './hotlineDay';
import type {WindowRect} from './windowGeometry';
export const slotIds=[1,2,3] as const;
export type SlotId=typeof slotIds[number];
export const appIds=['phone','catalog','cases','mail','notes','calculator','paint','news','trash','setup','evidence','archiveSetup','archive','investigation','persons','vehicles'] as const;
export type AppId=typeof appIds[number];
export type SavedWindow=WindowRect&{id:AppId;min:boolean;max:boolean};
export type Stroke={points:{x:number;y:number}[];color:string;width:number};
export type PaintFile={id:string;name:string;strokes:Stroke[];x:number;y:number;trashed:boolean};
export type DesktopSnapshot={pictures:PaintFile[];story:StoryState;windows:SavedWindow[];active:AppId|null;notes:string;strokes:Stroke[];soundEnabled:boolean};
export type HotlineSave={version:1;savedAt:number;desktop:DesktopSnapshot};
export const freshDesktop=():DesktopSnapshot=>({pictures:[],story:initialStory(),windows:[],active:null,notes:'',strokes:[],soundEnabled:true});
export const saveKey=(slot:SlotId)=>'midnight-hotline.save.v1.'+slot;
type StorageLike=Pick<Storage,'getItem'|'setItem'>;
const obj=(x:unknown):x is Record<string,unknown>=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const num=(x:unknown):x is number=>typeof x==='number'&&Number.isFinite(x);
const str=(x:unknown):x is string=>typeof x==='string';
const bool=(x:unknown):x is boolean=>typeof x==='boolean';
const time=(x:unknown):x is number|null=>x===null||num(x);
const isApp=(x:unknown):x is AppId=>str(x)&&(appIds as readonly string[]).includes(x);
function validFour(x:unknown):boolean{if(!obj(x)||!obj(x.archive)||!setupStages.includes(x.archive.stage as typeof setupStages[number])||!time(x.archive.dueAt)||((x.archive.stage==='downloading'||x.archive.stage==='installing')!==(x.archive.dueAt!==null))||!bool(x.secretDone)||!time(x.secretEndAt)||!Array.isArray(x.secretAnswers)||x.secretAnswers.length>secretScript.length||!x.secretAnswers.every((n,i)=>num(n)&&Number.isInteger(n)&&!!secretScript[i]?.questions[n]))return false;const i=x.investigation;return i===null||obj(i)&&str(i.caseId)&&!!getCase(i.caseId)&&time(i.traceAt)&&bool(i.traced)&&Array.isArray(i.asked)&&i.asked.every(str);}
function validStory(x:unknown):x is StoryState{
 if(!obj(x)||(x.day!==1&&x.day!==2&&x.day!==3&&x.day!==4&&x.day!==5)||(x.clearance!==1&&x.clearance!==2&&x.clearance!==3)||!validInvestigation(x.investigation)||(x.day===5&&x.clearance!==3)||!bool(x.shiftEnded)||!bool(x.finalLost)||!time(x.closingAt)||!bool(x.paintWarning)||!time(x.mysteryAt)||!bool(x.mysteryMail)||!validFour(x.four)||!time(x.briefingAt)||!obj(x.setup)||!setupStages.includes(x.setup.stage as typeof setupStages[number])||!time(x.setup.dueAt)||((x.setup.stage==='downloading'||x.setup.stage==='installing')!==(x.setup.dueAt!==null))||!Array.isArray(x.receivedEvidence)||!x.receivedEvidence.every(id=>str(id)&&evidenceFiles.some(e=>e.caseId===id))||!Array.isArray(x.reviewedEvidence)||!x.reviewedEvidence.every(id=>str(id)&&evidenceFiles.some(e=>e.id===id)))return false;
 if(!obj(x)||!time(x.loginAt)||!time(x.nextCaseAt)||!bool(x.orientationDone)||!bool(x.supervisorMail)||!bool(x.supervisorReached)||!num(x.dialogStep)||!Number.isInteger(x.dialogStep)||x.dialogStep<0||x.dialogStep>=Math.max(briefing.length,FINAL_LINES.length,shiftThreeBriefing.length,shiftFourBriefing.length,...cases.map(c=>c.lines.length+(c.id==='027'||c.id==='036'?1:0)))||!num(x.nextCaseIndex)||!Number.isInteger(x.nextCaseIndex)||x.nextCaseIndex<0||x.nextCaseIndex>(x.day===4?shiftFourCases.length:x.day===3?shiftThreeCases.length:x.day===2?shiftTwoCases.length:6)||!(x.selectingCase===null||str(x.selectingCase)&&!!getCase(x.selectingCase)))return false;
 if(!Array.isArray(x.read)||!x.read.every(str)||!obj(x.locations)||!Object.values(x.locations).every(v=>v==='inbox'||v==='archive'||v==='trash'))return false;
 if(!Array.isArray(x.records)||!x.records.every(r=>obj(r)&&str(r.id)&&!!getCase(r.id)&&str(r.diagnosis)&&!!getIncident(r.diagnosis)&&num(r.closedAt)&&num(r.reportAt)&&bool(r.reported)&&(r.transcript===undefined||Array.isArray(r.transcript)&&r.transcript.every(l=>Array.isArray(l)&&l.length===2&&l.every(str)))&&(r.investigation===undefined||obj(r.investigation)&&(r.investigation.address===undefined||str(r.investigation.address))&&Array.isArray(r.investigation.asked)&&r.investigation.asked.every(str)))||new Set(x.records.map(r=>r.id)).size!==x.records.length)return false;
 if(!Array.isArray(x.incoming)||!x.incoming.every(c=>obj(c)&&str(c.id)&&(!!getCase(c.id)||c.id===CLOSING_CALL_ID||c.id===SHIFT_THREE_BRIEFING_ID||c.id===SHIFT_FOUR_BRIEFING_ID||c.id===INVESTIGATOR_ID)&&str(c.number)&&str(c.caller)))return false;
 const pending=x.pendingDiagnosis;
 if(pending!==null&&(!obj(pending)||!str(pending.caseId)||!getCase(pending.caseId)||!str(pending.id)||!getIncident(pending.id)||!num(pending.submittedAt)||!bool(pending.thanked)||!obj(x.call)||x.call.id!==pending.caseId||x.call.status!=='connected'))return false;
 const c=x.call;
 return c===null||obj(c)&&(c.direction==='outgoing'||c.direction==='incoming')&&(c.status==='dialing'||c.status==='connected'||c.status==='unavailable')&&str(c.number)&&str(c.caller)&&num(c.startedAt)&&(c.direction==='outgoing'||str(c.id)&&(!!getCase(c.id)||c.id===CLOSING_CALL_ID||c.id===SHIFT_THREE_BRIEFING_ID||c.id===SHIFT_FOUR_BRIEFING_ID||c.id===INVESTIGATOR_ID));
}
function validWindow(x:unknown):x is SavedWindow{return obj(x)&&isApp(x.id)&&num(x.x)&&num(x.y)&&num(x.width)&&x.width>0&&num(x.height)&&x.height>0&&bool(x.min)&&bool(x.max);}
function validStroke(x:unknown):x is Stroke{return obj(x)&&str(x.color)&&/^#[0-9a-f]{6}$/i.test(x.color)&&num(x.width)&&x.width>0&&x.width<=24&&Array.isArray(x.points)&&x.points.length>0&&x.points.every(p=>obj(p)&&num(p.x)&&num(p.y));}
function validPicture(x:unknown):x is PaintFile{return obj(x)&&str(x.id)&&str(x.name)&&num(x.x)&&num(x.y)&&bool(x.trashed)&&Array.isArray(x.strokes)&&x.strokes.every(validStroke);}
export function createPicture(pictures:PaintFile[],name:string,strokes:Stroke[],bounds:{width:number;height:number}):PaintFile[]{
 const id='paint-'+Date.now()+'-'+Math.random().toString(36).slice(2,8);
 const n=pictures.filter(p=>!p.trashed).length;
 return [...pictures,{id,name:name.trim().replace(/\.bmp$/i,'').slice(0,40)||'Drawing',strokes:strokes.map(s=>({...s,points:s.points.map(p=>({...p}))})),x:Math.max(0,Math.min(bounds.width-100,120+Math.floor(n/5)*100)),y:Math.max(0,Math.min(bounds.height-82,18+(n%5)*90)),trashed:false}];
}
export function movePicture(pictures:PaintFile[],id:string,x:number,y:number,bounds:{width:number;height:number}){return pictures.map(p=>p.id===id?{...p,x:Math.max(0,Math.min(bounds.width-94,x)),y:Math.max(0,Math.min(bounds.height-78,y))}:p);}
export function trashPicture(pictures:PaintFile[],id:string,trashed=true){return pictures.map(p=>p.id===id?{...p,trashed}:p);}
const shiftFiveMail=(id:string)=>id==='clearance-03'||id.startsWith('investigation-')||id.startsWith('hollander-');
/** Explicit replay: retain shifts 1–4, desktop files, notes and installed software. */
export function restartShiftFive(d:DesktopSnapshot):DesktopSnapshot{if(d.story.day!==5)return d;const s=d.story;const story:StoryState={...s,investigation:initialInvestigation(),hollanderLegacy:undefined,shiftEnded:false,briefingAt:null,loginAt:null,call:null,incoming:[],pendingDiagnosis:null,nextCaseIndex:0,nextCaseAt:null,closingAt:null,selectingCase:null,dialogStep:0,mysteryAt:null,read:s.read.filter(id=>!shiftFiveMail(id)),locations:Object.fromEntries(Object.entries(s.locations).filter(([id])=>!shiftFiveMail(id))),receivedEvidence:s.receivedEvidence.filter(id=>!shiftFiveMail(id)),reviewedEvidence:s.reviewedEvidence.filter(id=>!id.startsWith('H05-'))};return {...d,story,windows:[],active:null};}
export function prepareNextDay(d:DesktopSnapshot):DesktopSnapshot{const story=storyReducer(d.story,{type:'nextDay'});return {...d,story,pictures:story.day===4&&d.story.day!==4?[...d.pictures,{id:CLUE_ID,name:'image_001',strokes:[],x:120,y:20,trashed:true}]:d.pictures,windows:[],active:null};}
export function parseSave(raw:string|null):HotlineSave|null{
 try{
  if(!raw)return null;const v:unknown=JSON.parse(raw);
  if(!obj(v)||v.version!==1||!num(v.savedAt)||!obj(v.desktop))return null;
  const d=v.desktop;
  // Migrate old single-shift slots without discarding notes, decisions or files.
  if(obj(d.story)&&d.story.day===undefined){const old=d.story;const late=Array.isArray(old.records)&&old.records.some(r=>obj(r)&&(r.id==='006'||r.id==='007'));d.story={...initialStory(),...old,...(late?{day:2,clearance:2,shiftEnded:false,finalLost:true,loginAt:null,call:null,incoming:[],nextCaseAt:null,dialogStep:0,selectingCase:null}: num(old.nextCaseIndex)&&old.nextCaseIndex===6?{dialogStep:0,selectingCase:null}: {})};}
  if(obj(d.story)&&d.story.pendingDiagnosis===undefined)d.story.pendingDiagnosis=null;
  // Earlier builds ended on day two before any new calls existed.
  if(obj(d.story)&&(d.story.mysteryAt===undefined||d.story.mysteryMail===undefined)){
   if(d.story.day===2){d.story.nextCaseIndex=0;d.story.nextCaseAt=d.story.loginAt===null?null:v.savedAt+FIRST_CALL_DELAY;d.story.shiftEnded=false;}
   d.story.mysteryAt=null;d.story.mysteryMail=false;
  }
  // Legacy saves migrated above may already have the new default fields.
  if(obj(d.story)&&d.story.day===2&&num(d.story.nextCaseIndex)&&d.story.nextCaseIndex>=6&&Array.isArray(d.story.records)&&!d.story.records.some(r=>obj(r)&&typeof r.id==='string'&&shiftTwoCases.some(c=>c.id===r.id))&&d.story.call===null&&Array.isArray(d.story.incoming)&&!d.story.incoming.length){d.story.nextCaseIndex=0;d.story.nextCaseAt=d.story.loginAt===null?null:v.savedAt+FIRST_CALL_DELAY;}
  if(obj(d.story)){if(d.story.investigation===undefined)d.story.investigation=initialInvestigation();if(d.story.four===undefined)d.story.four=initialFour();if(d.story.setup===undefined)d.story.setup=initialSetup();if(d.story.briefingAt===undefined)d.story.briefingAt=null;if(d.story.receivedEvidence===undefined)d.story.receivedEvidence=[];if(d.story.reviewedEvidence===undefined)d.story.reviewedEvidence=[];}
  if(obj(d.story)&&d.story.day===5&&validInvestigation(d.story.investigation)){d.story.investigation=migrateConsolidatedEvidence(d.story.investigation);if(Array.isArray(d.story.reviewedEvidence)){const map:Record<string,string>={'H05-02':'H05-53','H05-11':'H05-03','H05-12':'H05-53','H05-14':'H05-07'};d.story.reviewedEvidence=[...new Set(d.story.reviewedEvidence.map(id=>typeof id==='string'?map[id]??id:id))];}}
  if(obj(d.story)&&validInvestigation(d.story.investigation)&&d.story.investigation.report)d.story.hollanderLegacy=investigationLegacy(d.story.investigation);
  if(obj(d.story)&&d.story.day===5&&validInvestigation(d.story.investigation))d.story.investigation=restoreInvestigationMail(d.story.investigation,v.savedAt,Array.isArray(d.story.reviewedEvidence)?d.story.reviewedEvidence.filter((id):id is string=>typeof id==='string'):[]);
  // Existing phase-one slots receive newly added attachments without resetting investigation progress.
  if(obj(d.story)&&d.story.day===5&&validInvestigation(d.story.investigation)&&Array.isArray(d.story.receivedEvidence)){d.story.receivedEvidence=[...new Set([...d.story.receivedEvidence,...investigationMails(d.story.investigation).map(m=>m.id).filter(id=>evidenceFiles.some(e=>e.caseId===id))])];}
  if(d.pictures===undefined)d.pictures=[];
  if(!Array.isArray(d.pictures)||!d.pictures.every(validPicture)||new Set(d.pictures.map(p=>p.id)).size!==d.pictures.length||!validStory(d.story)||!Array.isArray(d.windows)||!d.windows.every(validWindow)||new Set(d.windows.map(w=>w.id)).size!==d.windows.length||!(d.active===null||isApp(d.active))||!str(d.notes)||!bool(d.soundEnabled)||!Array.isArray(d.strokes)||!d.strokes.every(validStroke))return null;
  return {version:1,savedAt:v.savedAt,desktop:{pictures:d.pictures,story:d.story,windows:d.windows,active:d.active,notes:d.notes,strokes:d.strokes,soundEnabled:d.soundEnabled}};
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
 return {...d,story:{...s,investigation:{...s.investigation,...(s.investigation.mailClock?{mailClock:{...s.investigation.mailClock,origin:s.investigation.mailClock.origin+delta}}:{}),submissions:s.investigation.submissions.map(x=>({...x,at:x.at+delta})),...(s.investigation.report?{report:{...s.investigation.report,at:s.investigation.report.at+delta}}:{})},loginAt:shift(s.loginAt),nextCaseAt:shift(s.nextCaseAt),closingAt:shift(s.closingAt),mysteryAt:shift(s.mysteryAt),briefingAt:shift(s.briefingAt),setup:{...s.setup,dueAt:shift(s.setup.dueAt)},four:{...s.four,archive:{...s.four.archive,dueAt:shift(s.four.archive.dueAt)},secretEndAt:shift(s.four.secretEndAt),investigation:s.four.investigation?{...s.four.investigation,traceAt:shift(s.four.investigation.traceAt)}:null},pendingDiagnosis:s.pendingDiagnosis?{...s.pendingDiagnosis,submittedAt:s.pendingDiagnosis.submittedAt+delta}:null,call:s.call?{...s.call,startedAt:s.call.startedAt+delta}:null,records:s.records.map(r=>({...r,closedAt:r.closedAt+delta,reportAt:r.reportAt+delta}))}};
}
