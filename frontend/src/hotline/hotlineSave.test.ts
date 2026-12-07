import {describe,it,expect} from 'vitest';
import {freshDesktop,writeSave,readSave,parseSave,listSaves,restoreDesktop,saveKey,createPicture,movePicture,trashPicture,prepareNextDay,restartShiftFive} from './hotlineSave';
import {storyReducer,HOTLINE_PASSWORD,SUPERVISOR_MAIL_DELAY,CALL_CONNECT_MS,SUPERVISOR_NUMBER} from './hotlineStory';
function storage(){const map=new Map<string,string>();return {getItem:(k:string)=>map.get(k)??null,setItem:(k:string,v:string)=>{map.set(k,v);}};}
describe('Hotline durable save slots',()=>{
 it('round trips independent slots, notes, paint, geometry and sound',()=>{
  const store=storage(),d=freshDesktop();
  d.notes='Test note';d.soundEnabled=false;d.active='mail';d.windows=[{id:'mail',x:10,y:15,width:780,height:520,min:false,max:false}];d.strokes=[{points:[{x:2,y:3}],width:3,color:'#111111'}];
  expect(writeSave(1,d,500,store)).toBe(true);
  expect(readSave(1,store)?.desktop).toEqual(d);
  expect(readSave(2,store)).toBeNull();
  expect(writeSave(2,freshDesktop(),600,store)).toBe(true);
  expect(listSaves(store).map(s=>s.save?.savedAt??null)).toEqual([500,600,null]);
  expect(readSave(1,store)?.desktop.notes).toBe('Test note');
 });
 it('rejects invalid payloads and tolerates blocked storage',()=>{
  const store=storage();store.setItem(saveKey(1),'{"version":99}');
  expect(readSave(1,store)).toBeNull();expect(parseSave('{bad')).toBeNull();
  expect(writeSave(1,freshDesktop(),0,null)).toBe(false);
  expect(writeSave(1,freshDesktop(),0,{getItem:()=>null,setItem:()=>{throw Error('quota');}})).toBe(false);
 });
 it('pauses login and call deadlines across closed-game time',()=>{
  const d=freshDesktop();d.story=storyReducer(d.story,{type:'login',password:HOTLINE_PASSWORD,now:1000});
  const resumed=restoreDesktop({version:1,savedAt:4000,desktop:d},104000);
  expect(resumed.story.loginAt).toBe(101000);
  expect(storyReducer(resumed.story,{type:'tick',now:101000+SUPERVISOR_MAIL_DELAY-1}).supervisorMail).toBe(false);
  let s=storyReducer(resumed.story,{type:'tick',now:101000+SUPERVISOR_MAIL_DELAY});
  expect(s.supervisorMail).toBe(true);
  s=storyReducer(s,{type:'dial',number:SUPERVISOR_NUMBER,now:112000});
  const call=restoreDesktop({version:1,savedAt:112500,desktop:{...resumed,story:s}},200000).story;
  expect(call.call?.startedAt).toBe(199500);
  expect(storyReducer(call,{type:'tick',now:199500+CALL_CONNECT_MS}).call?.status).toBe('connected');
 });
 it('retains the active dialogue, diagnosis and pending report when loaded',()=>{
  const d=freshDesktop();d.story={...d.story,loginAt:100,orientationDone:true,supervisorMail:true,supervisorReached:true,nextCaseIndex:2,dialogStep:1,call:{direction:'incoming',status:'connected',startedAt:400,caller:'Martin Bell',number:'5501002',id:'002'},records:[{id:'001',diagnosis:'N-001',closedAt:200,reportAt:35200,reported:false}],read:['it'],locations:{welcome:'archive'}};
  const store=storage();expect(writeSave(3,d,1000,store)).toBe(true);
  const s=restoreDesktop(readSave(3,store)!,101000).story;
  expect(s.dialogStep).toBe(1);expect(s.call?.id).toBe('002');expect(s.records[0].reportAt).toBe(135200);expect(s.read).toEqual(['it']);expect(s.locations.welcome).toBe('archive');
  expect(storyReducer(s,{type:'tick',now:135199}).records[0].reported).toBe(false);
  expect(storyReducer(s,{type:'tick',now:135200}).records[0].reported).toBe(true);
 });
});

describe('Day checkpoints and desktop image files',()=>{
 it('preserves independent image snapshots and trash state',()=>{
  let d=freshDesktop();const strokes=[{points:[{x:2,y:3}],width:3,color:'#111111'}];
  for(let i=0;i<3;i++)d.pictures=createPicture(d.pictures,'Drawing '+i,strokes,{width:800,height:600});
  expect(d.pictures).toHaveLength(3);expect(new Set(d.pictures.map(p=>p.id)).size).toBe(3);
  const id=d.pictures[0].id;strokes[0].points[0].x=500;expect(d.pictures[0].strokes[0].points[0].x).toBe(2);
  d.pictures=movePicture(d.pictures,id,9000,-10,{width:800,height:600});expect(d.pictures[0].x).toBe(706);expect(d.pictures[0].y).toBe(0);
  d.pictures=trashPicture(d.pictures,id);expect(d.pictures.filter(f=>!f.trashed)).toHaveLength(2);
  const store=storage();expect(writeSave(1,d,1000,store)).toBe(true);expect(readSave(1,store)?.desktop.pictures).toEqual(d.pictures);
  d.pictures=trashPicture(d.pictures,id,false);expect(d.pictures.filter(f=>!f.trashed)).toHaveLength(3);
 });
 it('keeps files and records while clearing login and windows for day two',()=>{
  const d=freshDesktop();d.story={...d.story,shiftEnded:true,finalLost:true,paintWarning:true,loginAt:100};d.notes='Keep me';d.pictures=createPicture([],'Test',[{points:[{x:2,y:3}],width:3,color:'#111111'}],{width:800,height:600});
  const next=prepareNextDay(d);expect(next.story.day).toBe(2);expect(next.story.clearance).toBe(2);expect(next.story.loginAt).toBeNull();expect(next.notes).toBe(d.notes);expect(next.pictures).toEqual(d.pictures);expect(next.story.paintWarning).toBe(true);
 });
 it('migrates existing version one snapshots',()=>{
  const d=freshDesktop();const {day,clearance,shiftEnded,finalLost,closingAt,paintWarning,...legacyStory}=d.story;
  const {pictures,...legacy}=d;
  const old=JSON.stringify({version:1,savedAt:1000,desktop:{...legacy,story:legacyStory}});
  expect(parseSave(old)?.desktop.story.day).toBe(1);expect(parseSave(old)?.desktop.pictures).toEqual([]);
 });
 it('pauses the final call and closing callback while the game is closed',()=>{
  const d=freshDesktop();d.story={...d.story,loginAt:0,orientationDone:true,supervisorMail:true,nextCaseIndex:6,call:{direction:'incoming',status:'connected',startedAt:1000,caller:'Evelyn Shaw',number:'5501006',id:'006'},dialogStep:2};
  const restored=restoreDesktop({version:1,savedAt:31000,desktop:d},131000).story;
  expect(restored.call?.startedAt).toBe(101000);
  expect(storyReducer(restored,{type:'tick',now:160999}).call?.id).toBe('006');
  const end=storyReducer(restored,{type:'tick',now:161000});expect(end.finalLost).toBe(true);
  const closing=restoreDesktop({version:1,savedAt:162000,desktop:{...d,story:end}},262000).story;
  expect(closing.closingAt).toBe(266000);
 });
});

describe('Pending diagnosis persistence',()=>{
 it('preserves the remaining farewell delay when resuming an existing call',()=>{
 const d=freshDesktop();
 d.story={...d.story,pendingDiagnosis:{caseId:'001',id:'N-001',submittedAt:1000,thanked:true},call:{id:'001',direction:'incoming',status:'connected',startedAt:100,caller:'Helen Ward',number:'5501001'}};
 const store=storage();expect(writeSave(1,d,2000,store)).toBe(true);
 const restored=restoreDesktop(readSave(1,store)!,102000).story;
 expect(restored.pendingDiagnosis?.submittedAt).toBe(101000);
 expect(storyReducer(restored,{type:'tick',now:104649}).call?.id).toBe('001');
 expect(storyReducer(restored,{type:'tick',now:104650}).records[0].diagnosis).toBe('N-001');
 });
});

import {connectInvestigator,answerInvestigator} from './hotlineInvestigation';
import {evidenceFiles} from './hotlineEvidence';
it('restarts only shift five after confirmation, keeping earlier evidence and desktop data',()=>{const d=freshDesktop();expect(restartShiftFive(d)).toBe(d);const old=evidenceFiles.find(e=>!e.id.startsWith('H05-'))!;let inv=connectInvestigator(d.story.investigation,1000);for(const id of ['confirm','situation','tools','effects','scene'])inv=answerInvestigator(inv,id,1000);d.notes='Keep my notes';d.soundEnabled=false;d.story={...d.story,day:5,clearance:3,loginAt:1,setup:{stage:'installed',dueAt:null},four:{...d.story.four,archive:{stage:'installed',dueAt:null}},mysteryMail:true,investigation:inv,receivedEvidence:[old.caseId,'investigation-intake','investigation-property','investigation-scene-material'],reviewedEvidence:[old.id,'H05-01','H05-53'],read:['welcome','internal-unknown-02','clearance-03','investigation-intake'],locations:{welcome:'archive','investigation-intake':'archive'}};const reset=restartShiftFive(d);expect(reset.story.day).toBe(5);expect(reset.story.clearance).toBe(3);expect(reset.story.investigation.connected).toBe(false);expect(reset.story.loginAt).toBeNull();expect(reset.story.receivedEvidence).toEqual([old.caseId]);expect(reset.story.reviewedEvidence).toEqual([old.id]);expect(reset.story.read).toEqual(['welcome','internal-unknown-02']);expect(reset.story.locations).toEqual({welcome:'archive'});expect(reset.story.setup).toEqual(d.story.setup);expect(reset.story.four).toEqual(d.story.four);expect(reset.story.mysteryMail).toBe(true);expect(reset.notes).toBe(d.notes);expect(reset.soundEnabled).toBe(false);expect(d.story.investigation.connected).toBe(true);expect(parseSave(JSON.stringify({version:1,savedAt:2000,desktop:reset}))).not.toBeNull();});
