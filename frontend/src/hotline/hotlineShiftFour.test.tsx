import {describe,it,expect} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {storyReducer,initialStory,HOTLINE_PASSWORD,AUTH_LOAD_MS,FIRST_CALL_DELAY,THANK_YOU_DELAY,GOODBYE_DELAY,storyMail,availableIncident,customerLines,canSelectDiagnosis,nextStoryDeadline} from './hotlineStory';
import type {StoryState} from './hotlineStory';
import {shiftFourCases,shiftFourLegacyCases,shiftFourLines,shiftFourBriefing,shiftFourClosing,shiftFourScore,SHIFT_FOUR_BRIEFING_ID,ARCHIVE_MAIL_ID,SECRET_NUMBER,SECRET_CONNECT_MS,SECRET_END_MS,TRACE_MS,secretScript,callerChecks,CLUE_ID} from './hotlineShiftFour';
import {archiveRecords,searchArchive,classifiedPasswordMatches} from './hotlineArchive';
import {caseEvidence,evidenceFiles,DOWNLOAD_MS,INSTALL_MS} from './hotlineEvidence';
import type {SetupCommand} from './hotlineEvidence';
import {freshDesktop,prepareNextDay,parseSave,restoreDesktop} from './hotlineSave';
import {EvidenceImage,makeRadioSamples} from './HotlineEvidenceApp';
import {IncidentArchive} from './HotlineArchiveApp';
import {RecycleBin} from './HotlineFiles';
import {getIncident,getCase} from './hotlineContent';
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
 expect(shiftFourScore(s.records)).toBe(10);const end=s.closingAt!;s=tick(s,end);s=storyReducer(s,{type:'accept',id:CLOSING_CALL_ID,now:end});for(let i=0;i<shiftFourClosing(10).length;i++)s=storyReducer(s,{type:'advance',now:end+i});expect(s.shiftEnded).toBe(true);expect(storyReducer(s,{type:'nextDay'}).day).toBe(5);
 });
 it('preserves timer deadlines and migrates older saves',()=>{
 const d=start(),s=setup(briefing(),'download',10000),save=parseSave(JSON.stringify({version:1,savedAt:11000,desktop:{...d,story:s}}))!;
 expect(save).not.toBeNull();const resumed=restoreDesktop(save,111000).story;expect(resumed.four.archive.dueAt).toBe(10000+DOWNLOAD_MS+100000);expect(nextStoryDeadline(resumed)).toBe(resumed.four.archive.dueAt);
 const {four,...old}=initialStory();expect(parseSave(JSON.stringify({version:1,savedAt:0,desktop:{...freshDesktop(),story:old}}))?.desktop.story.four.archive.stage).toBe('locked');
 });
 it('searches ordinary and anomalous historical records and keeps exactly two classified records sealed',()=>{
 expect(archiveRecords.length).toBe(45);expect(new Set(archiveRecords.map(r=>r.id)).size).toBe(45);expect(archiveRecords.filter(r=>r.status==='Classified')).toHaveLength(2);
 expect(searchArchive('Richard Bennett','en')[0].status).toBe('Deceased');expect(searchArchive('18 Hollow Lane','de')[0].status).toBe('Disconnected');
 expect(searchArchive('Classified','en')).toHaveLength(2);for(const r of archiveRecords.filter(r=>r.status==='Classified'))expect(classifiedPasswordMatches(r.id,HOTLINE_PASSWORD)).toBe(false);
 expect(renderToStaticMarkup(<IncidentArchive language="en"/>)).toContain('PASSWORD REQUIRED');
 });
});

describe('Revised shift four variety',()=>{
 it('schedules new investigations instead of resending old evidence or repeating past diagnoses for returning callers',()=>{
  expect(shiftFourCases.map(c=>c.id)).toEqual(['034','025','035','036','028','029','030','037','038','033']);
  const oldSources=new Set(evidenceFiles.filter(e=>Number(e.caseId)<24).map(e=>e.source));
  const freshEvidence=shiftFourCases.flatMap(c=>caseEvidence(c.id));
  expect(freshEvidence).toHaveLength(7);
  expect(freshEvidence.every(e=>!oldSources.has(e.source))).toBe(true);
  for(const c of shiftFourLegacyCases)expect(getCase(c.id)).toEqual(c);
  expect(shiftFourScore([{id:'024',diagnosis:'N-014'},{id:'034',diagnosis:'N-002'}])).toBe(1);
  const c=getCase('036')!;expect(c.answer).not.toBe(getCase('001')?.answer);
  expect(shiftFourLines(c,[{id:'001',diagnosis:'N-001'}])[1][1]).toContain('Your advice helped');
  expect(shiftFourLines(c,[{id:'001',diagnosis:'N-007'}])[1][1]).toContain('did not help');
  expect(searchArchive('24 Crown Road','en')[0].body[1]).toContain('1999');
 });
 it('keeps already completed and active legacy cases valid in saved games',()=>{
  const base=installed(),legacy=getCase('026')!,at=base.nextCaseAt!;
  const old={...base,nextCaseIndex:3,nextCaseAt:null,call:{id:legacy.id,number:legacy.number,caller:legacy.caller,direction:'incoming' as const,status:'connected' as const,startedAt:at},receivedEvidence:['026'],reviewedEvidence:['026-a'],four:{...base.four,investigation:{caseId:'026',traceAt:null,traced:true,asked:[]}}};
  const save=parseSave(JSON.stringify({version:1,savedAt:at,desktop:{...freshDesktop(),story:old}}));
  expect(save?.desktop.story.call?.id).toBe('026');expect(caseEvidence('026')).toHaveLength(2);
  expect(shiftFourCases[old.nextCaseIndex].id).toBe('036');
 });
});

describe('New evidence files',()=>{
 it('renders actual legible document clues rather than recycled room images',()=>{
  const doc=(id:string)=>renderToStaticMarkup(<EvidenceImage file={evidenceFiles.find(f=>f.id===id)!} language="en"/>);
  expect(doc('034-a')).toContain('13.2');
  expect(doc('035-a')).toContain('TH / W');
  expect(doc('035-b')).toContain('recording repeats every week');
  expect(doc('038-a')).toContain('18 March 1999');
  expect(doc('038-b')).toContain('17.03.1999');
  for(const id of ['034-a','035-a','035-b','038-a','038-b'])expect(doc(id)).not.toContain('data-photo-source');
 });
 it('creates distinct deterministic channel recordings with interference only on A',()=>{
  const a=makeRadioSamples(true,8000),b=makeRadioSamples(false,8000);
  expect(a.length).toBe(b.length);
  const peak=(x:Float32Array)=>x.reduce((p,v)=>Math.max(p,Math.abs(v)),0);
  expect(peak(a)).toBeGreaterThan(.1);expect(peak(b)).toBeLessThan(.03);
  expect(makeRadioSamples(true,8000)).toEqual(a);
 });
});
