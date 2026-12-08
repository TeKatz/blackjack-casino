import {describe,expect,it} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {LedgerPanel,ledgerScene,type Ledger} from '../src/lobby/LedgerPanel';
import {GambitStoryCatalog,storyCampaigns,storyCampaignStatus} from '../src/lobby/GambitStoryCatalog';
import {ledgerSceneArt,ledgerFrame,ledgerPartner,ledgerNpcArt} from '../src/lobby/gambitLedgerArt';

const heroes=['Warden','Rogue','Arcanist','Alchemist'].map((name,id)=>({name,id,nameDe:['Wächter','Schurke','Arkanist','Alchemist'][id]}));
const empty:Ledger={page:'',line:null,ending:-1,career:{starts:0,opened:0,recorded:0,retries:0,activeSeconds:0,bestVictories:[0,0,0,0]}};
const noop=()=>{};
function panel(language:'de'|'en',view:'menu'|'setup'|'play',ledger:Ledger,phase='route'){
 return renderToStaticMarkup(<LedgerPanel language={language} view={view} ledger={ledger} heroes={heroes}
   hero={0} run={{hero:2,act:2,room:1,phase}} busy={false}
   setHero={noop} send={noop} start={noop} resume={noop} menu={noop}/>);
}
describe('The Last Hand Ledger',()=>{
 for(const language of ['de','en'] as const){
  it('exposes all classes and the separate saved story in '+language,()=>{
   const setup=panel(language,'setup',empty);
   heroes.forEach(hero=>expect(setup).toContain(language==='de'?hero.nameDe:hero.name));
   expect(setup).toContain('aria-pressed="true"');expect(setup).toContain('data-ledger-hero="0"');
   expect(panel(language,'menu',empty)).toContain('data-ledger-resume');
   expect(panel(language,'menu',{...empty,page:'complete'})).toContain('data-ledger-new');
  });
  it('keeps required choices and retry available in '+language,()=>{
   const decision=panel(language,'play',{...empty,page:'S00.choice',line:{de:'Antwort',en:'Reply',speaker:'you',options:[
    {de:'Name',en:'Name'},{de:'Schuldschein',en:'IOU'}]}});
   expect(decision).toContain(language==='de'?'Schuldschein':'IOU');
   expect(decision).not.toContain('data-ledger-skip');
   expect(panel(language,'play',empty,'lost')).toContain(language==='de'?'Kampf erneut versuchen':'Retry battle');
   expect(panel(language,'play',{...empty,page:'complete',ending:0},'won')).toContain(language==='de'?'Namen zurückgebracht':'Names restored');
  });
 }
});

describe('Cinematic story presentation',()=>{
 it('uses the saved hero instead of the current selection on player dialogue',()=>{
  const html=panel('en','play',{...empty,page:'S00.choice',line:{de:'Antwort',en:'Reply',speaker:'you',options:[{de:'Weiter',en:'Continue'}]}});
  expect(html).toContain('data-ledger-hero="2"');expect(html).toContain('data-ledger-unit="f2_mage4winds"');expect(html).toContain('data-speaking="true"');expect(html).toContain('class="ledger-dialogue"');expect(html).toContain('data-ledger-line');
 });
 it('keeps the player in the scene and highlights the actual NPC speaker',()=>{
  const html=panel('de','play',{...empty,page:'S03.offer',line:{de:'Vertrag',en:'Contract',speaker:'dealer',options:[{de:'Weiter',en:'Continue'}]}});
  expect(html).toContain('data-ledger-unit="f2_mage4winds" data-speaking="false"');expect(html).toContain('data-ledger-unit="boss_chaosknight" data-speaking="true"');expect(html).toContain('Der erste Dealer');
 });
 it('uses the bundled pixel scenery and hides speakers during chapter cards',()=>{
  expect(ledgerScene('S00.note',1)).toBe('/gambit/story-art/club-room.png');
  expect(ledgerScene('S04.chapter',2)).toBe('/gambit/story-art/archive.png');
  expect(ledgerScene('S07.choice',3)).toBe('/gambit/story-art/court.png');
  const html=panel('en','play',{...empty,page:'S04.chapter',line:{de:'Kapitel II',en:'Chapter II',speaker:'chapter',options:[{de:'Weiter',en:'Continue'}]}});
  expect(html).toContain('ledger-chapter-title');expect(html).not.toContain('data-ledger-actor=');
 });
});

describe('Licensed story artwork',()=>{
 it('uses the dedicated NPC sprites and keeps the selected champion in the dialogue',()=>{
  const html=panel('en','play',{...empty,page:'S00.mara',line:{de:'Hallo',en:'Hello',speaker:'mara',options:[{de:'Weiter',en:'Continue'}]}});
  expect(html).toContain('data-ledger-unit="story-mara" data-speaking="true"');expect(html).toContain('data-ledger-unit="f2_mage4winds" data-speaking="false"');
  expect(html).toContain('data-ledger-npc="mara"');
  const reply=panel('en','play',{...empty,page:'S00.choice',line:{de:'Antwort',en:'Reply',speaker:'you',options:[{de:'Weiter',en:'Continue'}]}});
  expect(reply).toContain('data-ledger-unit="story-mara" data-speaking="false"');
  expect(ledgerPartner('S03.signed','you')).toBe('dealer');expect(ledgerPartner('S05.since','you')).toBe('clock');expect(ledgerPartner('S08.nils','nils')).toBe('nils');
 });
 it('keeps sprite cell geometry fixed and uses the merchant speech row only while speaking',()=>{
  expect(ledgerFrame('merchant',false,7)).toEqual({x:36,y:0,width:36,height:44,count:6});
  expect(ledgerFrame('merchant',true,11)).toEqual({x:36,y:44,width:36,height:44,count:10});
  expect(ledgerFrame('mara',true,7).x).toBe(0);
  expect(ledgerNpcArt.nils.idle).toBe(4);
 });
 it('reuses the same club room and furniture at dawn and swaps actual locations',()=>{
  const night=ledgerSceneArt('S00.choice',1),dawn=ledgerSceneArt('S08.cups',3);
  expect(night.background).toBe(dawn.background);expect(night.foreground).toBe(dawn.foreground);expect(night.light).toBe('night');expect(dawn.light).toBe('dawn');
  expect(ledgerSceneArt('S02.shrine',1).ambient).toEqual(['cleric']);
  expect(ledgerSceneArt('S04.route',2).ambient).toEqual(['blacksmith']);
  expect(ledgerSceneArt('complete',3).foreground).toContain('town-mid.png');
 });
});

describe('Story campaign catalog',()=>{
 it('lists only the actual story, in both languages, without starting or replacing a save',()=>{
  for(const language of ['en','de'] as const){
   const html=renderToStaticMarkup(<GambitStoryCatalog language={language} ledger={empty} run={null} heroes={heroes} busy={false} onSelect={noop}/>);
   expect(html).toContain('data-gambit-story-campaign="last-hand-ledger"');
   expect(html).toContain(language==='en'?'The Last Hand Ledger':'Das Buch der letzten Hand');
   expect(html).toContain('data-campaign-status="new"');
   expect(html).not.toContain('data-ledger-start');
  }
  expect(storyCampaigns).toHaveLength(1);
 });
 it('shows the saved class and chapter and distinguishes completed campaigns',()=>{
  const run={hero:2,act:2,room:4,phase:'route'};
  expect(storyCampaignStatus({...empty,page:'S04.archive'},run)).toBe('active');
  expect(storyCampaignStatus({...empty,page:'complete'},run)).toBe('completed');
  const html=renderToStaticMarkup(<GambitStoryCatalog language="en" ledger={{...empty,page:'S04.archive'}} run={run} heroes={heroes} busy={false} onSelect={noop}/>);
  expect(html).toContain('Arcanist');expect(html).toContain('Chapter 2/3');expect(html).toContain('data-campaign-status="active"');
 });
});
