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
