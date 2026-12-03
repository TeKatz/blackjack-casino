import {describe,expect,it} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {LedgerPanel,type Ledger} from '../src/lobby/LedgerPanel';

const heroes=['Warden','Rogue','Arcanist','Alchemist'].map((name,id)=>({name,id,nameDe:['Wächter','Schurke','Arkanist','Alchemist'][id]}));
const empty:Ledger={page:'',line:null,ending:-1,career:{starts:0,opened:0,recorded:0,retries:0,activeSeconds:0,bestVictories:[0,0,0,0]}};
const noop=()=>{};
function panel(language:'de'|'en',view:'menu'|'setup'|'play',ledger:Ledger,phase='route'){
 return renderToStaticMarkup(<LedgerPanel language={language} view={view} ledger={ledger} heroes={heroes}
   hero={2} run={{hero:2,act:2,room:1,phase}} busy={false}
   setHero={noop} send={noop} start={noop} resume={noop} menu={noop}/>);
}
describe('The Last Hand Ledger',()=>{
 for(const language of ['de','en'] as const){
  it('exposes all classes and the separate saved story in '+language,()=>{
   const setup=panel(language,'setup',empty);
   heroes.forEach(hero=>expect(setup).toContain(language==='de'?hero.nameDe:hero.name));
   expect(setup).toContain('aria-pressed="true"');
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
