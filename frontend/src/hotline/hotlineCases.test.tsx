import {describe,it,expect} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {briefing,cases,incidents,searchIncidents,getIncident} from './hotlineContent';
import {initialStory,storyReducer,HOTLINE_PASSWORD,SUPERVISOR_NUMBER,SUPERVISOR_MAIL_DELAY,CALL_CONNECT_MS,FIRST_CALL_DELAY,NEXT_CALL_DELAY,THANK_YOU_DELAY,GOODBYE_DELAY,MAIL_REPORT_DELAY,NEWS_REPORT_DELAY,nextStoryDeadline,storyMail} from './hotlineStory';
import type {StoryState} from './hotlineStory';
import {FINAL_DURATION,FINAL_LINE_OFFSETS,CLOSING_DELAY,CLOSING_CALL_ID,routineScore,closingLines} from './hotlineDay';
import {availableIncident,conversationClosing,canSelectDiagnosis} from './hotlineStory';
import {IncidentCatalogue,CaseFiles,NewsBrowser,newsArticles} from './HotlineCaseApps';
function oriented():StoryState{
 let s=storyReducer(initialStory(),{type:'login',password:HOTLINE_PASSWORD,now:100});
 s=storyReducer(s,{type:'tick',now:100+SUPERVISOR_MAIL_DELAY});
 s=storyReducer(s,{type:'dial',number:SUPERVISOR_NUMBER,now:12000});
 s=storyReducer(s,{type:'tick',now:12000+CALL_CONNECT_MS});
 for(let i=0;i<briefing.length;i++)s=storyReducer(s,{type:'advance',now:15000+i});
 return s;
}
function acceptNext(s:StoryState){
 const at=s.nextCaseAt!;s=storyReducer(s,{type:'tick',now:at});
 return storyReducer(s,{type:'accept',id:s.incoming[0].id,now:at});
}
function finishDialogue(s:StoryState){
 const c=cases.find(c=>c.id===s.call?.id)!;
 for(let i=1;i<c.lines.length;i++)s=storyReducer(s,{type:'advance',now:0});
 return storyReducer(s,{type:'openCatalogue'});
}
describe('First shift cases',()=>{
 it('has 15 natural and 10 paranormal entries with valid references and answers',()=>{
 expect(incidents).toHaveLength(25);expect(incidents.filter(e=>e.category==='natural')).toHaveLength(15);
 expect(new Set(incidents.map(e=>e.id)).size).toBe(25);expect(cases).toHaveLength(15);
 for(const e of incidents)for(const id of e.related)expect(getIncident(id)).toBeDefined();
 for(const c of cases)expect(getIncident(c.answer)).toBeDefined();
 expect(searchIncidents('Kratzen','all','de').length).toBeGreaterThan(1);
 expect(searchIncidents('television','all','en').length).toBeGreaterThan(1);
 expect(searchIncidents('','natural','de')).toHaveLength(15);
 });
 it('only queues the first caller after the complete briefing and delay',()=>{
 const s=oriented();expect(s.orientationDone).toBe(true);expect(s.call).toBeNull();expect(s.incoming).toHaveLength(0);
 expect(nextStoryDeadline(s)).toBe(15000+briefing.length-1+FIRST_CALL_DELAY);
 expect(storyReducer(s,{type:'tick',now:s.nextCaseAt!-1})).toBe(s);
 const q=storyReducer(s,{type:'tick',now:s.nextCaseAt!});expect(q.incoming[0].id).toBe('001');
 expect(storyReducer(q,{type:'tick',now:99999}).incoming).toHaveLength(1);
 });
 it('requires the complete dialogue and catalogue selection; hides outcome until follow-up',()=>{
 let s=acceptNext(oriented());
 expect(storyReducer(s,{type:'diagnose',id:'N-001',caseId:'001',now:25000})).toBe(s);
 expect(storyReducer(s,{type:'hangup'})).toBe(s);
 s=finishDialogue(s);expect(s.selectingCase).toBe('001');
 expect(storyReducer(s,{type:'diagnose',id:'N-001',caseId:'002',now:25000})).toBe(s);
 expect(storyReducer(s,{type:'diagnose',id:'missing',caseId:'001',now:25000})).toBe(s);
 s=storyReducer(s,{type:'diagnose',id:'N-001',caseId:'001',now:25000});
 expect(s.call?.id).toBe('001');expect(s.pendingDiagnosis?.id).toBe('N-001');expect(s.records).toHaveLength(0);
 expect(storyReducer(s,{type:'diagnose',id:'N-003',caseId:'001',now:25001})).toBe(s);
 s=storyReducer(s,{type:'tick',now:25000+THANK_YOU_DELAY});expect(s.pendingDiagnosis?.thanked).toBe(true);
 const closedAt=25000+THANK_YOU_DELAY+GOODBYE_DELAY;
 expect(storyReducer(s,{type:'tick',now:closedAt-1}).call?.id).toBe('001');
 s=storyReducer(s,{type:'tick',now:closedAt});expect(s.call).toBeNull();expect(s.records[0].diagnosis).toBe('N-001');expect(s.nextCaseAt).toBe(closedAt+NEXT_CALL_DELAY);
 expect(storyMail(s).some(m=>m.id==='report-001')).toBe(false);
 s=storyReducer(s,{type:'tick',now:closedAt+MAIL_REPORT_DELAY-1});
 expect(storyMail(s).some(m=>m.id==='report-001')).toBe(false);
 s=storyReducer(s,{type:'tick',now:closedAt+MAIL_REPORT_DELAY});
 expect(storyMail(s).find(m=>m.id==='report-001')?.bodyDe).toContain('Nagetierbefall');
 expect(storyReducer(s,{type:'tick',now:100000}).records).toHaveLength(1);
 });
 it('runs five ordinary cases, a timed interrupted call and a performance-dependent closing call',()=>{
 let s=oriented();let last=20000;
 for(const c of cases.slice(0,5)){s=finishDialogue(acceptNext(s));last=Math.max(last+20000,s.call!.startedAt+1000);
  expect(storyReducer(s,{type:'diagnose',id:'I-001',caseId:c.id,now:last})).toBe(s);
  s=storyReducer(s,{type:'diagnose',id:c.id==='003'?'N-002':c.answer,caseId:c.id,now:last});
  s=storyReducer(s,{type:'tick',now:last+THANK_YOU_DELAY+GOODBYE_DELAY});
 }
 expect(s.records).toHaveLength(5);expect(routineScore(s.records)).toBe(4);
 s=acceptNext(s);const at=s.call!.startedAt;expect(s.call?.id).toBe('006');
 expect(canSelectDiagnosis(s)).toBe(false);expect(storyReducer(s,{type:'advance',now:at})).toBe(s);
 expect(storyReducer(s,{type:'hangup'})).toBe(s);
 for(let i=1;i<FINAL_LINE_OFFSETS.length;i++){
  s=storyReducer(s,{type:'tick',now:at+FINAL_LINE_OFFSETS[i]});expect(s.dialogStep).toBe(i);
 }
 s=storyReducer(s,{type:'tick',now:at+FINAL_DURATION-1});expect(s.call?.id).toBe('006');
 s=storyReducer(s,{type:'tick',now:at+FINAL_DURATION});expect(s.call).toBeNull();expect(s.finalLost).toBe(true);expect(s.records).toHaveLength(5);
 expect(newsArticles(s).some(a=>a.id==='brook-lane')).toBe(false);
 s=storyReducer(s,{type:'tick',now:at+FINAL_DURATION+CLOSING_DELAY});expect(s.incoming[0].id).toBe(CLOSING_CALL_ID);
 s=storyReducer(s,{type:'accept',id:CLOSING_CALL_ID,now:at+FINAL_DURATION+CLOSING_DELAY});
 expect(conversationClosing(s)).toEqual(closingLines(4));
 for(let i=0;i<closingLines(4).length;i++)s=storyReducer(s,{type:'advance',now:at+70000+i});
 expect(s.shiftEnded).toBe(true);expect(s.clearance).toBe(1);
 s=storyReducer(s,{type:'nextDay'});expect(s.day).toBe(2);expect(s.clearance).toBe(2);expect(s.loginAt).toBeNull();
 expect(storyMail(s).some(m=>m.id==='clearance-02')).toBe(true);expect(newsArticles(s).some(a=>a.id==='brook-lane')).toBe(true);
 expect(s.records).toHaveLength(5);expect(s.nextCaseAt).toBeNull();
 });
 it('hides restricted entries and references on day one and unlocks all entries on day two',()=>{
 const s=initialStory(),dispatch=()=>{};
 expect(incidents.filter(e=>availableIncident(s,e.id))).toHaveLength(15);
 const first=renderToStaticMarkup(<IncidentCatalogue language="en" story={s} dispatch={dispatch} onSubmitted={()=>{}}/>);
 expect(first).toContain('15 approved entries');expect(first).not.toContain('Familiar voice');expect(first).not.toContain('Imitation phenomena');
 const second=storyReducer({...s,shiftEnded:true},{type:'nextDay'});
 const html=renderToStaticMarkup(<IncidentCatalogue language="en" story={second} dispatch={dispatch} onSubmitted={()=>{}}/>);
 expect(html).toContain('25 approved entries');expect(html).toContain('Familiar voice');
 });
 it('delivers the paint warning once without changing the shift or results',()=>{
 const s=initialStory(),w=storyReducer(s,{type:'paintWarning'});
 expect(storyMail(w).filter(m=>m.id==='paint-warning')).toHaveLength(1);
 expect(storyReducer(w,{type:'paintWarning'})).toBe(w);
 const {paintWarningDay,...rest}=w;expect(paintWarningDay).toBe(1);expect({...rest,paintWarning:false}).toEqual(s);
 expect(newsArticles(s).some(a=>a.id==='yuki-sora'&&a.body[0].includes('Yuki')&&a.body[0].includes('Sora'))).toBe(true);
 expect(new Set([0,2,4,5].map(n=>closingLines(n)[1][0])).size).toBe(4);
 });
 it('renders independent reference, files and news apps',()=>{
 const s=initialStory(),dispatch=()=>{};
 expect(renderToStaticMarkup(<IncidentCatalogue language="en" story={s} dispatch={dispatch} onSubmitted={()=>{}}/>)).toContain('Reference mode');
 expect(renderToStaticMarkup(<CaseFiles language="de" story={s}/>)).toContain('Keine abgeschlossenen Fälle');
 expect(renderToStaticMarkup(<NewsBrowser language="en" story={s}/>)).toContain('The Local Herald');
 });
});
