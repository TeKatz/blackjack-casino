import {describe,it,expect} from 'vitest';
import {initialStory,storyReducer,HOTLINE_PASSWORD,AUTH_LOAD_MS,FIRST_CALL_DELAY} from './hotlineStory';
import {initialInvestigation,connectInvestigator,submitInvestigation,changeBoard,validInvestigation} from './hotlineInvestigation';
import {freshDesktop,parseSave,prepareNextDay,restoreDesktop} from './hotlineSave';
describe('Shift five investigation foundation',()=>{
 it('migrates into clearance three and preserves existing installed apps',()=>{
 const d=freshDesktop();d.story={...initialStory(),day:4,clearance:2,shiftEnded:true,setup:{stage:'installed',dueAt:null},four:{...d.story.four,archive:{stage:'installed',dueAt:null}}};
 const next=prepareNextDay(d);expect(next.story.day).toBe(5);expect(next.story.clearance).toBe(3);expect(next.story.four.archive.stage).toBe('installed');expect(next.story.setup.stage).toBe('installed');
 let s=storyReducer(next.story,{type:'login',password:HOTLINE_PASSWORD,now:1000});const at=1000+AUTH_LOAD_MS+FIRST_CALL_DELAY;s=storyReducer(s,{type:'tick',now:at});expect(s.incoming.map(c=>c.id)).toEqual(['investigator-cross']);s=storyReducer(s,{type:'accept',id:'investigator-cross',now:at});expect(s.investigation.connected).toBe(true);expect(storyReducer(s,{type:'hangup'})).toBe(s);
 const saved=parseSave(JSON.stringify({version:1,savedAt:at,desktop:{...next,story:s}}));expect(saved).not.toBeNull();const resumed=restoreDesktop(saved!,at+100).story.investigation;expect(resumed).toEqual({...s.investigation,mailClock:{...s.investigation.mailClock!,origin:at+100}});expect(saved?.desktop.story.receivedEvidence).toContain('investigation-intake');
 });
 it('combines clues without duplicate rewards and rejects locked clues',()=>{
 let s=initialInvestigation();expect(submitInvestigation(s,['profile'],1)).toBe(s);s=connectInvestigator(s);expect(submitInvestigation(s,['identity'],2)).toBe(s);s=changeBoard(s,'reference',true);s=submitInvestigation(s,['profile'],3);expect(s.stage).toBe('intake');s=submitInvestigation(s,['reference'],4);expect(s.stage).toBe('intake');s=submitInvestigation(s,['person:P-1028:record'],4);expect(s.stage).toBe('identity');expect(s.trust).toBe(58);s=submitInvestigation(s,['profile','reference'],5);expect(s.flags).toEqual(['identity-confirmed']);expect(s.trust).toBe(58);expect(validInvestigation(s)).toBe(true);
 });
 it('migrates saves lacking the investigation state',()=>{const d=freshDesktop();const {investigation,...old}=d.story;expect(investigation.connected).toBe(false);expect(parseSave(JSON.stringify({version:1,savedAt:10,desktop:{...d,story:old}}))?.desktop.story.investigation).toEqual(initialInvestigation());});
});
