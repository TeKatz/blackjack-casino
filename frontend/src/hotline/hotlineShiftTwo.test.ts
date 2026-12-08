import {describe,it,expect} from 'vitest';
import {shiftTwoCases} from './hotlineShiftTwo';
import {getIncident,getCase} from './hotlineContent';
import {shiftTwoScore,shiftTwoClosingLines,SHIFT_TWO_MAIL_DELAY,CLOSING_DELAY,CLOSING_CALL_ID} from './hotlineDay';
import {storyReducer,initialStory,storyMail,unreadMail,conversationClosing,nextStoryDeadline,HOTLINE_PASSWORD,AUTH_LOAD_MS,FIRST_CALL_DELAY,THANK_YOU_DELAY,GOODBYE_DELAY,MAIL_REPORT_DELAY,NEWS_REPORT_DELAY} from './hotlineStory';
import type {StoryState} from './hotlineStory';
import {freshDesktop,parseSave,restoreDesktop} from './hotlineSave';
import {newsArticles} from './HotlineCaseApps';
function begin():StoryState{
 const first={...initialStory(),orientationDone:true,supervisorMail:true,shiftEnded:true,finalLost:true,nextCaseIndex:6};
 return storyReducer(first,{type:'nextDay'});
}
function login(s:StoryState,now=1000){return storyReducer(s,{type:'login',password:HOTLINE_PASSWORD,now});}
function resolve(s:StoryState,answer:string){
 const at=s.nextCaseAt!;
 s=storyReducer(s,{type:'tick',now:at});
 const id=s.incoming[0].id;
 s=storyReducer(s,{type:'accept',id,now:at});
 const c=getCase(id)!;
 for(let i=1;i<c.lines.length;i++)s=storyReducer(s,{type:'advance',now:at+i});
 s=storyReducer(s,{type:'openCatalogue'});
 s=storyReducer(s,{type:'diagnose',caseId:id,id:answer,now:at+1000});
 expect(s.pendingDiagnosis?.id).toBe(answer);
 s=storyReducer(s,{type:'tick',now:at+1000+THANK_YOU_DELAY});
 expect(s.pendingDiagnosis?.thanked).toBe(true);
 return storyReducer(s,{type:'tick',now:at+1000+THANK_YOU_DELAY+GOODBYE_DELAY});
}
describe('Second night shift',()=>{
 it('uses eight independent cases, five natural and three paranormal',()=>{
  expect(shiftTwoCases).toHaveLength(8);
  expect(new Set(shiftTwoCases.map(c=>c.id)).size).toBe(8);
  expect(shiftTwoCases.filter(c=>getIncident(c.answer)?.category==='natural')).toHaveLength(5);
  for(const c of shiftTwoCases){expect(getCase(c.id)).toBe(c);expect(c.lines.length).toBeGreaterThanOrEqual(4);expect(getIncident(c.answer)).toBeDefined();}
 });
 it('starts after reauthentication without repeating orientation',()=>{
  const s=begin();expect(s.day).toBe(2);expect(s.nextCaseIndex).toBe(0);
  expect(s.nextCaseAt).toBeNull();expect(storyReducer(s,{type:'login',password:'wrong',now:1000})).toBe(s);
  const l=login(s);expect(l.nextCaseAt).toBe(1000+AUTH_LOAD_MS+FIRST_CALL_DELAY);
  const before=storyReducer(l,{type:'tick',now:l.nextCaseAt!-1});expect(before.incoming).toHaveLength(0);
  const q=storyReducer(before,{type:'tick',now:l.nextCaseAt!});expect(q.incoming.map(c=>c.id)).toEqual([shiftTwoCases[0].id]);
  expect(storyReducer(q,{type:'tick',now:100000}).incoming).toHaveLength(1);
 });
 it('completes exactly eight calls and sends one mysterious mail only after the supervisor hangs up',()=>{
  let s=login(begin());
  const firstDayRecord={id:'001',diagnosis:'N-001',closedAt:0,reportAt:1,reported:true};
  s={...s,records:[firstDayRecord]};
  for(let i=0;i<shiftTwoCases.length;i++){
   const c=shiftTwoCases[i];s=resolve(s,i===1?'N-009':c.answer);
   expect(s.records.at(-1)?.id).toBe(c.id);
   expect(s.mysteryMail).toBe(false);expect(s.shiftEnded).toBe(false);
   if(i<7){expect(s.nextCaseAt).not.toBeNull();expect(s.closingAt).toBeNull();}
  }
  expect(s.records).toHaveLength(9);expect(shiftTwoScore(s.records)).toBe(7);
  expect(s.nextCaseAt).toBeNull();expect(s.closingAt).not.toBeNull();
  const at=s.closingAt!;
  expect(at).toBe(s.records.at(-1)!.closedAt+CLOSING_DELAY);
  s=storyReducer(s,{type:'tick',now:at});expect(s.incoming.map(c=>c.id)).toEqual([CLOSING_CALL_ID]);
  s=storyReducer(s,{type:'accept',id:CLOSING_CALL_ID,now:at});
  expect(conversationClosing(s)).toEqual(shiftTwoClosingLines(7));
  for(let i=0;i<shiftTwoClosingLines(7).length;i++){
   expect(storyMail(s).some(m=>m.id==='internal-unknown-02')).toBe(false);
   s=storyReducer(s,{type:'advance',now:at+i});
  }
  expect(s.shiftEnded).toBe(true);expect(s.day).toBe(2);expect(s.clearance).toBe(2);
  const mailAt=s.mysteryAt!;expect(mailAt).toBe(at+shiftTwoClosingLines(7).length-1+SHIFT_TWO_MAIL_DELAY);
  s=storyReducer(s,{type:'tick',now:mailAt-1});expect(s.mysteryMail).toBe(false);
  const beforeUnread=unreadMail(s);
  s=storyReducer(s,{type:'tick',now:mailAt});expect(s.mysteryMail).toBe(true);expect(s.mysteryAt).toBeNull();
  const m=storyMail(s).find(m=>m.id==='internal-unknown-02')!;
  expect(m.from).toBe('Unknown sender');expect(m.bodyEn).toContain('quiet first night shift tomorrow again');
  expect(unreadMail(s)).toBeGreaterThanOrEqual(beforeUnread+1);
  s=storyReducer(s,{type:'read',id:m.id});
  s=storyReducer(s,{type:'tick',now:mailAt+NEWS_REPORT_DELAY+MAIL_REPORT_DELAY});
  expect(storyMail(s).filter(m=>m.id==='internal-unknown-02')).toHaveLength(1);
  expect(s.read).toContain(m.id);expect(s.incoming).toHaveLength(0);expect(nextStoryDeadline(s)).toBeNull();
  expect(newsArticles(s).some(a=>a.id==='news-010')).toBe(true);
  expect(newsArticles(s).some(a=>a.id==='news-015')).toBe(true);
  const day3=storyReducer(s,{type:'nextDay'});expect(day3.day).toBe(3);expect(day3.mysteryMail).toBe(true);expect(day3.nextCaseIndex).toBe(0);expect(day3.setup.stage).toBe('locked');
  expect(new Set([0,3,6,8].map(n=>shiftTwoClosingLines(n)[1][1])).size).toBe(4);
 });
 it('migrates an old day-two save and preserves pending mystery mail timing',()=>{
  const d=freshDesktop(),old={...begin(),loginAt:100,nextCaseIndex:6};
  const {mysteryAt,mysteryMail,...legacy}=old;
  const migrated=parseSave(JSON.stringify({version:1,savedAt:1000,desktop:{...d,story:legacy}}))!;
  expect(migrated.desktop.story.nextCaseIndex).toBe(0);expect(migrated.desktop.story.nextCaseAt).toBe(1000+FIRST_CALL_DELAY);
  const pending={...begin(),loginAt:100,shiftEnded:true,nextCaseIndex:8,mysteryAt:6000};
  const restored=restoreDesktop({version:1,savedAt:3000,desktop:{...d,story:pending}},103000).story;
  expect(restored.mysteryAt).toBe(106000);
  expect(storyReducer(restored,{type:'tick',now:105999}).mysteryMail).toBe(false);
  expect(storyReducer(restored,{type:'tick',now:106000}).mysteryMail).toBe(true);
 });
});
