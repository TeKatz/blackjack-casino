import {describe,it,expect} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {storyReducer,initialStory,HOTLINE_PASSWORD,AUTH_LOAD_MS,FIRST_CALL_DELAY,THANK_YOU_DELAY,GOODBYE_DELAY,storyMail,availableIncident,customerLines,canSelectDiagnosis,nextStoryDeadline} from './hotlineStory';
import type {StoryState} from './hotlineStory';
import {shiftFourCases,shiftFourBriefing,shiftFourClosing,shiftFourScore,SHIFT_FOUR_BRIEFING_ID,ARCHIVE_MAIL_ID,SECRET_NUMBER,SECRET_CONNECT_MS,SECRET_END_MS,TRACE_MS,secretScript,callerChecks,CLUE_ID} from './hotlineShiftFour';
import {archiveRecords,searchArchive,classifiedPasswordMatches} from './hotlineArchive';
import {caseEvidence,DOWNLOAD_MS,INSTALL_MS} from './hotlineEvidence';
import type {SetupCommand} from './hotlineEvidence';
import {freshDesktop,prepareNextDay,parseSave,restoreDesktop} from './hotlineSave';
import {IncidentArchive} from './HotlineArchiveApp';
import {RecycleBin} from './HotlineFiles';
import {getIncident} from './hotlineContent';
import {CLOSING_CALL_ID} from './hotlineDay';
const tick=(s:StoryState,now:number)=>storyReducer(s,{type:'tick',now});
const setup=(s:StoryState,command:SetupCommand,now=10000)=>storyReducer(s,{type:'archiveSetup',command,now});
function start(){
 const old={...freshDesktop(),story:{...initialStory(),day:3 as const,clearance:2 as const,orientationDone:true,supervisorMail:true,mysteryMail:true,shiftEnded:true,setup:{stage:'installed' as const,dueAt:null}}};
 return prepareNextDay(old);
}
function briefing(){
 let s=storyReducer(start().story,{type:'login',password:HOTLINE_PASSWORD,now:1000});
 const at=s.briefingAt!;expect(at).toBe(1000+AUTH_LOAD_MS+FIRST_CALL_DELAY);
 s=tick(s,at);s=storyReducer(s,{type:'accept',id:SHIFT_FOUR_BRIEFING_ID,now:at});
 for(let i=0;i<shiftFourBriefing.length;i++)s=storyReducer(s,{type:'advance',now:at+i});
 return s;
}
function installed(){
 let s=briefing();s=setup(s,'download',10000);s=tick(s,10000+DOWNLOAD_MS);s=setup(s,'run');s=setup(s,'next');s=setup(s,'acceptLicense');s=setup(s,'install',20000);s=tick(s,20000+INSTALL_MS);s=setup(s,'finish',20000+INSTALL_MS+1);return s;
}
describe('Shift four',()=>{
 it('migrates completed shift three with a single silent recycle-bin clue and keeps Evidence Analysis',()=>{
 const d=start();expect(d.story.day).toBe(4);expect(d.story.setup.stage).toBe('installed');expect(d.pictures.filter(f=>f.id===CLUE_ID&&f.trashed)).toHaveLength(1);
 expect(prepareNextDay(d).pictures).toHaveLength(1);
 const noop=()=>{};expect(renderToStaticMarkup(<RecycleBin language="en" files={d.pictures} onRestore={noop} onDelete={noop} onEmpty={noop}/>)).toContain('Call 909');
 });
 it('requires briefing and installation, only then exposes caller entries and customer calls',()=>{
 const b=briefing();expect(b.four.archive.stage).toBe('available');expect(b.nextCaseAt).toBeNull();expect(availableIncident(b,'C-001')).toBe(false);expect(storyMail(b).some(m=>m.id===ARCHIVE_MAIL_ID)).toBe(true);
 expect(setup(b,'finish')).toBe(b);
 const s=installed();expect(s.four.archive.stage).toBe('installed');expect(s.nextCaseAt).not.toBeNull();expect(availableIncident(s,'C-001')).toBe(true);
 });
 it('handles the optional scripted call without adding customer records, and retains the normal briefing queue',()=>{
 let s=storyReducer(start().story,{type:'login',password:HOTLINE_PASSWORD,now:1000});
 s=storyReducer(s,{type:'dial',number:SECRET_NUMBER,now:2000});expect(s.call?.status).toBe('dialing');
 const briefingAt=s.briefingAt!;
 s=tick(s,2000+SECRET_CONNECT_MS);expect(s.call?.status).toBe('connected');
 expect(s.incoming).toHaveLength(0);expect(nextStoryDeadline(s)).toBe(briefingAt);
 s=tick(s,briefingAt-1);expect(s.incoming).toHaveLength(0);
 s=tick(s,briefingAt);expect(s.incoming.map(c=>c.id)).toEqual([SHIFT_FOUR_BRIEFING_ID]);expect(s.call?.status).toBe('connected');
 for(let i=0;i<secretScript.length;i++)s=storyReducer(s,{type:'secretAnswer',choice:i%2,now:8000+i});
 const due=s.four.secretEndAt!;expect(due).toBe(8000+secretScript.length-1+SECRET_END_MS);expect(tick(s,due-1).call).not.toBeNull();
 s=tick(s,due);expect(s.call).toBeNull();expect(s.four.secretDone).toBe(true);expect(s.records).toHaveLength(0);expect(s.incoming).toHaveLength(1);
 });
 it('runs all ten cases, traces, asks, checks evidence and persists case investigations',()=>{
 let s=installed();expect(shiftFourCases).toHaveLength(10);expect(shiftFourCases.filter(c=>getIncident(c.answer)?.category==='natural')).toHaveLength(6);
 for(const c of shiftFourCases){
 const at=s.nextCaseAt!;s=tick(s,at);expect(s.incoming.map(x=>x.id)).toEqual([c.id]);s=storyReducer(s,{type:'accept',id:c.id,now:at});
 const check=callerChecks[c.id];expect(check).toBeDefined();
 if(check.address!==c.address)expect(storyReducer(s,{type:'ask',id:'location'})).toBe(s);
 s=storyReducer(s,{type:'trace',now:at});expect(s.four.investigation?.traceAt).toBe(at+TRACE_MS);expect(tick(s,at+TRACE_MS-1).four.investigation?.traced).toBe(false);
 s=tick(s,at+TRACE_MS);expect(s.four.investigation?.traced).toBe(true);
 if(check.address!==c.address){s=storyReducer(s,{type:'ask',id:'location'});expect(s.four.investigation?.asked).toContain('location');}
 for(const q of check.questions)s=storyReducer(s,{type:'ask',id:q.id});
 for(let i=1;i<customerLines(s).length;i++)s=storyReducer(s,{type:'advance',now:at+TRACE_MS+i});
 for(const e of caseEvidence(c.id))s=storyReducer(s,{type:'reviewEvidence',id:e.id});
 expect(canSelectDiagnosis(s)).toBe(true);s=storyReducer(s,{type:'openCatalogue'});s=storyReducer(s,{type:'diagnose',id:c.answer,caseId:c.id,now:at+TRACE_MS+1000});expect(s.pendingDiagnosis?.id).toBe(c.answer);
 s=tick(s,at+TRACE_MS+1000+THANK_YOU_DELAY+GOODBYE_DELAY);expect(s.records.at(-1)?.investigation?.address).toBe(check.address);expect(s.call).toBeNull();
 }
 expect(shiftFourScore(s.records)).toBe(10);const end=s.closingAt!;s=tick(s,end);s=storyReducer(s,{type:'accept',id:CLOSING_CALL_ID,now:end});for(let i=0;i<shiftFourClosing(10).length;i++)s=storyReducer(s,{type:'advance',now:end+i});expect(s.shiftEnded).toBe(true);expect(storyReducer(s,{type:'nextDay'})).toBe(s);
 });
 it('preserves timer deadlines and migrates older saves',()=>{
 const d=start(),s=setup(briefing(),'download',10000),save=parseSave(JSON.stringify({version:1,savedAt:11000,desktop:{...d,story:s}}))!;
 expect(save).not.toBeNull();const resumed=restoreDesktop(save,111000).story;expect(resumed.four.archive.dueAt).toBe(10000+DOWNLOAD_MS+100000);expect(nextStoryDeadline(resumed)).toBe(resumed.four.archive.dueAt);
 const {four,...old}=initialStory();expect(parseSave(JSON.stringify({version:1,savedAt:0,desktop:{...freshDesktop(),story:old}}))?.desktop.story.four.archive.stage).toBe('locked');
 });
 it('searches ordinary and anomalous historical records and keeps exactly two classified records sealed',()=>{
 expect(archiveRecords.length).toBe(44);expect(new Set(archiveRecords.map(r=>r.id)).size).toBe(44);expect(archiveRecords.filter(r=>r.status==='Classified')).toHaveLength(2);
 expect(searchArchive('Richard Bennett','en')[0].status).toBe('Deceased');expect(searchArchive('18 Hollow Lane','de')[0].status).toBe('Disconnected');
 expect(searchArchive('Classified','en')).toHaveLength(2);for(const r of archiveRecords.filter(r=>r.status==='Classified'))expect(classifiedPasswordMatches(r.id,HOTLINE_PASSWORD)).toBe(false);
 expect(renderToStaticMarkup(<IncidentArchive language="en"/>)).toContain('PASSWORD REQUIRED');
 });
});
