import {describe,it,expect} from 'vitest';
import {freshDesktop,writeSave,readSave,parseSave,listSaves,restoreDesktop,saveKey} from './hotlineSave';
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
