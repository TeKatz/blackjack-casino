import {describe,it,expect} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {getCase,getIncident} from './hotlineContent';
import {shiftThreeCases} from './hotlineShiftThree';
import {shiftThreeBriefing,SHIFT_THREE_BRIEFING_ID,shiftThreeClosingLines,shiftThreeScore,CLOSING_DELAY,CLOSING_CALL_ID} from './hotlineDay';
import {caseEvidence,evidenceFiles,DOWNLOAD_MS,INSTALL_MS,INSTALLER_MAIL_ID} from './hotlineEvidence';
import type {SetupCommand} from './hotlineEvidence';
import {initialStory,storyReducer,storyMail,HOTLINE_PASSWORD,AUTH_LOAD_MS,FIRST_CALL_DELAY,NEXT_CALL_DELAY,THANK_YOU_DELAY,GOODBYE_DELAY,canSelectDiagnosis,conversationClosing,nextStoryDeadline} from './hotlineStory';
import type {StoryState} from './hotlineStory';
import {freshDesktop,parseSave,restoreDesktop} from './hotlineSave';
import {EvidenceSetup,EvidenceAnalysis,EvidenceImage,makeKnockSamples,waveform,evidenceWheelZoom} from './HotlineEvidenceApp';
import {HotlineDesktop} from './HotlineDesktop';
function begin():StoryState{
 const s={...initialStory(),day:2 as const,clearance:2 as const,shiftEnded:true,mysteryMail:true,orientationDone:true,supervisorMail:true,nextCaseIndex:8};
 return storyReducer(s,{type:'nextDay'});
}
function tick(s:StoryState,now:number){return storyReducer(s,{type:'tick',now});}
function setup(s:StoryState,command:SetupCommand,now=10000){return storyReducer(s,{type:'setup',command,now});}
function afterBriefing():StoryState{
 let s=storyReducer(begin(),{type:'login',password:HOTLINE_PASSWORD,now:1000});
 const at=s.briefingAt!;
 expect(at).toBe(1000+AUTH_LOAD_MS+FIRST_CALL_DELAY);
 s=tick(s,at);expect(s.incoming.map(c=>c.id)).toEqual([SHIFT_THREE_BRIEFING_ID]);
 s=storyReducer(s,{type:'accept',id:SHIFT_THREE_BRIEFING_ID,now:at});
 expect(storyReducer(s,{type:'hangup'})).toBe(s);
 for(let i=0;i<shiftThreeBriefing.length;i++){
  expect(storyMail(s).some(m=>m.id===INSTALLER_MAIL_ID)).toBe(false);
  s=storyReducer(s,{type:'advance',now:at+i});
 }
 return s;
}
function install(s=afterBriefing(),at=20000){
 s=setup(s,'download',at);expect(s.setup.stage).toBe('downloading');
 expect(tick(s,at+DOWNLOAD_MS-1).setup.stage).toBe('downloading');
 s=tick(s,at+DOWNLOAD_MS);expect(s.setup.stage).toBe('downloaded');
 s=setup(s,'run');s=setup(s,'next');expect(s.setup.stage).toBe('license');
 expect(setup(s,'next')).toBe(s);s=setup(s,'acceptLicense');expect(s.setup.stage).toBe('directory');
 const start=at+DOWNLOAD_MS+500;
 s=setup(s,'install',start);expect(s.setup.stage).toBe('installing');
 expect(tick(s,start+INSTALL_MS-1).setup.stage).toBe('installing');
 s=tick(s,start+INSTALL_MS);expect(s.setup.stage).toBe('complete');
 expect(s.nextCaseAt).toBeNull();
 s=setup(s,'finish',start+INSTALL_MS+1);
 expect(s.setup.stage).toBe('installed');expect(s.nextCaseAt).toBe(start+INSTALL_MS+1+FIRST_CALL_DELAY);
 return s;
}
describe('Third shift and evidence analysis',()=>{
 it('starts on manual sign out, preserves the unknown mail and queues the supervisor after login',()=>{
 const s=begin();expect(s.day).toBe(3);expect(s.clearance).toBe(2);expect(s.loginAt).toBeNull();expect(s.setup.stage).toBe('locked');expect(storyMail(s).some(m=>m.id==='internal-unknown-02')).toBe(true);
 expect(setup(s,'download')).toBe(s);expect(setup(s,'finish')).toBe(s);
 const b=afterBriefing();expect(b.setup.stage).toBe('available');expect(b.call).toBeNull();expect(b.nextCaseAt).toBeNull();expect(storyMail(b).filter(m=>m.id===INSTALLER_MAIL_ID)).toHaveLength(1);
 expect(tick(b,100000).incoming).toHaveLength(0);
 });
 it('requires every installer stage and allows cancellation and resumption',()=>{
 const s=afterBriefing(),down=setup(s,'download',20000);
 expect(setup(down,'run')).toBe(down);expect(setup(down,'finish')).toBe(down);
 expect(setup(down,'cancel').setup.stage).toBe('available');
 const downloaded=tick(down,20000+DOWNLOAD_MS);
 const wizard=setup(downloaded,'run');
 expect(setup(wizard,'install')).toBe(wizard);expect(setup(wizard,'cancel').setup.stage).toBe('downloaded');
 const ready=install(s);expect(ready.incoming).toHaveLength(0);
 expect(setup(ready,'finish')).toBe(ready);
 });
 it('runs eight independent cases, with real evidence access and review guards',()=>{
 expect(shiftThreeCases).toHaveLength(8);
 expect(shiftThreeCases.filter(c=>getIncident(c.answer)?.category==='natural')).toHaveLength(5);
 expect(evidenceFiles.filter(e=>e.source!=='investigation-scan')).toHaveLength(21);
 expect(new Set(evidenceFiles.map(e=>e.id)).size).toBe(evidenceFiles.length);
 for(const e of evidenceFiles.filter(e=>e.source!=='investigation-scan'))expect(getCase(e.caseId)).toBeDefined();
 let s=install();
 expect(storyReducer(s,{type:'reviewEvidence',id:'023-p'})).toBe(s);
 for(const c of shiftThreeCases){
  const at=s.nextCaseAt!;s=tick(s,at);expect(s.incoming.map(x=>x.id)).toEqual([c.id]);
  s=storyReducer(s,{type:'accept',id:c.id,now:at});
  for(let i=1;i<c.lines.length;i++)s=storyReducer(s,{type:'advance',now:at+i});
  const evidence=caseEvidence(c.id);
  if(evidence.length){expect(s.receivedEvidence).toContain(c.id);expect(canSelectDiagnosis(s)).toBe(false);expect(storyReducer(s,{type:'openCatalogue'})).toBe(s);for(const file of evidence)s=storyReducer(s,{type:'reviewEvidence',id:file.id});}
  expect(canSelectDiagnosis(s)).toBe(true);s=storyReducer(s,{type:'openCatalogue'});s=storyReducer(s,{type:'diagnose',id:c.answer,caseId:c.id,now:at+1000});expect(s.pendingDiagnosis?.id).toBe(c.answer);
  s=tick(s,at+1000+THANK_YOU_DELAY+GOODBYE_DELAY);expect(s.records.at(-1)?.id).toBe(c.id);expect(s.call).toBeNull();
  if(c!==shiftThreeCases.at(-1))expect(s.nextCaseAt).toBe(at+1000+THANK_YOU_DELAY+GOODBYE_DELAY+NEXT_CALL_DELAY);
 }
 expect(s.records).toHaveLength(8);expect(s.reviewedEvidence).toHaveLength(9);expect(shiftThreeScore(s.records)).toBe(8);expect(s.nextCaseAt).toBeNull();
 const close=s.closingAt!;expect(close).toBe(s.records.at(-1)!.closedAt+CLOSING_DELAY);
 s=tick(s,close);s=storyReducer(s,{type:'accept',id:CLOSING_CALL_ID,now:close});expect(conversationClosing(s)).toEqual(shiftThreeClosingLines(8));
 for(let i=0;i<shiftThreeClosingLines(8).length;i++)s=storyReducer(s,{type:'advance',now:close+i});
 expect(s.shiftEnded).toBe(true);expect(s.day).toBe(3);expect(s.clearance).toBe(2);expect(storyReducer(s,{type:'nextDay'}).day).toBe(4);expect(s.mysteryMail).toBe(true);
 });
 it('persists a paused download, old saves, and incoming supervisor call',()=>{
 const d=freshDesktop(),s=setup(afterBriefing(),'download',10000);
 const save=parseSave(JSON.stringify({version:1,savedAt:11000,desktop:{...d,story:s}}))!;
 expect(save.desktop.story.setup.stage).toBe('downloading');
 const resumed=restoreDesktop(save,111000).story;expect(resumed.setup.dueAt).toBe(114800);expect(nextStoryDeadline(resumed)).toBe(114800);
 expect(tick(resumed,114799).setup.stage).toBe('downloading');expect(tick(resumed,114800).setup.stage).toBe('downloaded');
 const {setup:oldSetup,briefingAt,receivedEvidence,reviewedEvidence,...old}=initialStory();
 const migrated=parseSave(JSON.stringify({version:1,savedAt:0,desktop:{...d,story:old}}))!;
 expect(migrated.desktop.story.setup.stage).toBe('locked');expect(migrated.desktop.story.receivedEvidence).toEqual([]);
 const b=storyReducer(begin(),{type:'login',password:HOTLINE_PASSWORD,now:1000});
 const q=tick(b,b.briefingAt!);
 expect(parseSave(JSON.stringify({version:1,savedAt:10000,desktop:{...d,story:q}}))?.desktop.story.incoming[0].id).toBe(SHIFT_THREE_BRIEFING_ID);
 });
 it('renders the installer in both languages and keeps unavailable apps off the desktop',()=>{
 const s=afterBriefing(),noop=()=>{};
 expect(renderToStaticMarkup(<EvidenceSetup language="en" story={s} dispatch={noop} onFinish={noop}/>)).toContain('File Download');
 expect(renderToStaticMarkup(<EvidenceSetup language="de" story={s} dispatch={noop} onFinish={noop}/>)).toContain('Dateidownload');
 expect(renderToStaticMarkup(<HotlineDesktop language="en" initial={{...freshDesktop(),story:s}} onBack={noop}/>)).not.toContain('ASTER_Evidence_1_0.exe');
 const installed=install(s);
 expect(renderToStaticMarkup(<HotlineDesktop language="en" initial={{...freshDesktop(),story:installed}} onBack={noop}/>)).toContain('Evidence Analysis');
 expect(renderToStaticMarkup(<EvidenceAnalysis language="en" story={installed} dispatch={noop}/>)).toContain('No evidence has been submitted yet');
 const data={...installed,receivedEvidence:['020']};
 expect(renderToStaticMarkup(<EvidenceAnalysis language="en" story={data} dispatch={noop}/>)).toContain('IMG_020_A.jpg');
 });
 it('produces distinct real sample sequences and min/max waveform bins',()=>{
 const rate=22050,a=makeKnockSamples(false,rate),b=makeKnockSamples(true,rate);
 expect(a.length).toBe(9*rate);expect(b.length).toBe(a.length);
 expect(waveform(new Float32Array([-.5,.2,-.1,.7]),2)).toEqual([[-.5,expect.closeTo(.2,5)],[expect.closeTo(-.1,5),expect.closeTo(.7,5)]]);
 const peak=(x:Float32Array,at:number)=>Math.max(...x.slice(Math.floor(at*rate),Math.floor((at+.1)*rate)).map(Math.abs));
 expect(peak(a,1.1)).toBeGreaterThan(.1);expect(peak(a,3.3)).toBeLessThan(.05);expect(peak(b,3.3)).toBeGreaterThan(.1);
 });
});

describe('Photo evidence replacements',()=>{
 it('uses two real local photographic sources for the four image records and a separately drawn plan',()=>{
  const storage=caseEvidence('020'),corridor=caseEvidence('023');
  const render=(f:typeof evidenceFiles[number])=>renderToStaticMarkup(<EvidenceImage file={f} language="en"/>);
  expect(render(storage[0])).toContain('data-photo-source="storage-room"');
  expect(render(storage[1])).toContain('data-photo-detail="true"');
  expect(render(corridor[0])).toContain('data-photo-source="abandoned-corridor"');
  expect(render(corridor[1])).toContain('viewBox="48 8 225 408"');
  for(const f of [...storage,...corridor.filter(f=>f.kind==='image')])expect(render(f)).toContain('<image');
  expect(render(corridor[2])).toContain('NO OPENING');
  expect(storage[0].capture).toBe(storage[1].capture);
  expect(corridor[0].capture).toBe(corridor[1].capture);
  expect(getCase('020')?.answer).toBe('N-007');
  expect(getCase('023')?.answer).toBe('S-001');
 });
});

describe('Evidence wheel zoom',()=>{it('zooms in/out in tenths, stays in the slider range and ignores zero delta',()=>{expect(evidenceWheelZoom(1,-100)).toBe(1.1);expect(evidenceWheelZoom(1.1,100)).toBe(1);expect(evidenceWheelZoom(3,-100)).toBe(3);expect(evidenceWheelZoom(1,100)).toBe(1);expect(evidenceWheelZoom(2,0)).toBe(2);});});
