import {describe,it,expect} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {briefing,cases,incidents,searchIncidents,getIncident} from './hotlineContent';
import {initialStory,storyReducer,HOTLINE_PASSWORD,SUPERVISOR_NUMBER,SUPERVISOR_MAIL_DELAY,CALL_CONNECT_MS,FIRST_CALL_DELAY,NEXT_CALL_DELAY,MAIL_REPORT_DELAY,NEWS_REPORT_DELAY,nextStoryDeadline,storyMail} from './hotlineStory';
import type {StoryState} from './hotlineStory';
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
 expect(new Set(incidents.map(e=>e.id)).size).toBe(25);expect(cases).toHaveLength(7);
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
 expect(s.call).toBeNull();expect(s.records[0].diagnosis).toBe('N-001');expect(s.nextCaseAt).toBe(25000+NEXT_CALL_DELAY);
 expect(storyMail(s).some(m=>m.id==='report-001')).toBe(false);
 s=storyReducer(s,{type:'tick',now:25000+MAIL_REPORT_DELAY-1});
 expect(storyMail(s).some(m=>m.id==='report-001')).toBe(false);
 s=storyReducer(s,{type:'tick',now:25000+MAIL_REPORT_DELAY});
 expect(storyMail(s).find(m=>m.id==='report-001')?.bodyDe).toContain('Nagetierbefall');
 expect(storyReducer(s,{type:'tick',now:100000}).records).toHaveLength(1);
 });
 it('plays all seven cases and delivers conditional news without an immediate score',()=>{
 let s=oriented();let last=20000;
 for(const c of cases){s=finishDialogue(acceptNext(s));last=Math.max(last+20000,s.call!.startedAt+1000);
  s=storyReducer(s,{type:'diagnose',id:c.id==='006'?'N-003':c.answer,caseId:c.id,now:last});
 }
 expect(s.records).toHaveLength(7);expect(s.nextCaseAt).toBeNull();
 s=storyReducer(s,{type:'tick',now:last+NEWS_REPORT_DELAY});
 expect(newsArticles(s).find(a=>a.id==='news-006')?.title[0]).toContain('vermisste');
 expect(storyMail(s).filter(m=>m.id.startsWith('report-'))).toHaveLength(5);
 });
 it('renders independent reference, files and news apps',()=>{
 const s=initialStory(),dispatch=()=>{};
 expect(renderToStaticMarkup(<IncidentCatalogue language="en" story={s} dispatch={dispatch} onSubmitted={()=>{}}/>)).toContain('Reference mode');
 expect(renderToStaticMarkup(<CaseFiles language="de" story={s}/>)).toContain('Keine abgeschlossenen Fälle');
 expect(renderToStaticMarkup(<NewsBrowser language="en" story={s}/>)).toContain('The Local Herald');
 });
});
