import {describe,it,expect} from 'vitest';
import {isDialogue,isDialogueActor,nearestActor,portraitSlot, type DialogueView,type DialogueActor} from '../src/lobby/valleyDialogue';
const view:DialogueView={scene:'hello',node:'start',speaker:{id:'mara',name:{en:'Mara',de:'Mara'},portrait:'prop-portrait-mara'},text:{en:'Hello.',de:'Hallo.'},emotion:'happy',choices:[],canContinue:true,ends:false};
describe('Valley dialogue snapshot contract',()=>{
 it('requires both localizations and consistent continuation',()=>{
  expect(isDialogue(view)).toBe(true);
  expect(isDialogue({...view,text:{en:'Hello.',de:''}})).toBe(false);
  expect(isDialogue({...view,choices:[{id:'choice',text:{en:'Yes',de:'Ja'}}]})).toBe(false);
  expect(isDialogue({...view,emotion:'unknown'})).toBe(false);
  expect(portraitSlot(view)).toBe('prop-portrait-mara-happy');
 });
 it('rejects duplicate choices and excessive text',()=>{
  const c={id:'yes',text:{en:'Yes',de:'Ja'}};
  expect(isDialogue({...view,canContinue:false,choices:[c,c]})).toBe(false);
  expect(isDialogue({...view,text:{en:'x'.repeat(501),de:'Hallo'}})).toBe(false);
 });
 it('selects only reachable actors from a validated area',()=>{
  const actor:DialogueActor={id:'mara',name:{en:'Mara',de:'Mara'},area:'farm',x:7,z:7,sprite:'prop-npc-mara'};
  expect(isDialogueActor(actor)).toBe(true);expect(isDialogueActor({...actor,x:99})).toBe(false);
  expect(nearestActor([actor],6.5,8.5)).toEqual(actor);expect(nearestActor([actor],14,14)).toBeUndefined();
 });
});

import {advanceNpcClock,sampleNpc,interactionActors,npcSignature,resumeNpcClock} from '../src/lobby/valleyNpcMotion';
describe('Scheduled NPC movement',()=>{
 const actor:DialogueActor={id:'mara',name:{en:'Mara',de:'Mara'},area:'farm',x:7,z:7,sprite:'prop-npc-mara',questAvailable:true,route:Array.from({length:11},(_,i)=>({x:7+Math.min(i,3),z:7,facing:'right' as const}))};
 it('interpolates cardinal steps and carries quest marker and interaction position',()=>{
  expect(isDialogueActor(actor)).toBe(true);
  const a=sampleNpc(actor,.75)!;expect(a.x).toBe(7.75);expect(a.moving).toBe(true);expect(a.facing).toBe('right');expect(a.questAvailable).toBe(true);
  expect(interactionActors([a])[0].x).toBe(8);expect(npcSignature([a])).toContain('mara:farm:8:7:true');
  expect(sampleNpc(actor,8)?.moving).toBe(false);expect(sampleNpc(actor,10)?.x).toBe(10);
 });
 it('only appears in its actual area during portal transitions',()=>{
  const moving={...actor,route:[null,null,...actor.route!.slice(0,7),null,null]};
  expect(isDialogueActor(moving)).toBe(true);expect(sampleNpc(moving,1)).toBeNull();expect(sampleNpc(moving,2)?.x).toBe(7);expect(sampleNpc(moving,9)).toBeNull();
  expect(isDialogueActor({...actor,route:[...actor.route!.slice(0,10),{x:16,z:16,facing:'down'}]})).toBe(false);
  expect(isDialogueActor({...actor,route:actor.route!.slice(1)})).toBe(false);
 });
 it('resumes a saved conversation at the actor tile instead of restarting the movement interval',()=>{
  const pose={...actor,x:9,z:7,route:null};
  expect(resumeNpcClock({day:1,minute:630,offset:0},[actor],[pose]).offset).toBe(2);
  expect(resumeNpcClock({day:1,minute:630,offset:9},[actor],[pose]).offset).toBe(2);
 });
 it('pauses interpolation and resets on the authoritative clock or day change',()=>{
  const clock={day:1,minute:480,offset:2};
  expect(advanceNpcClock(clock,1,480,3,false)).toEqual(clock);
  expect(advanceNpcClock(clock,1,480,20,true).offset).toBe(10);
  expect(advanceNpcClock(clock,1,490,1,true)).toEqual({day:1,minute:490,offset:0});
  expect(advanceNpcClock(clock,2,480,1,true)).toEqual({day:2,minute:480,offset:0});
 });
});
