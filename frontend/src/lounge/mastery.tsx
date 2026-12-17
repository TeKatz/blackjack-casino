import {useEffect,useRef,useState} from 'react';
import type {CSSProperties} from 'react';
import {isRecord as record} from '../bridge/guards';
import './mastery.css';

type Game = {id:string;english:string;german:string;points:number;level:number;levelStart:number;nextLevel:number};
export type MasterySnapshot = {total:number;available:number;spent:number;lifetimePayout:number;exchangeRate:number;balanceVersion:number;games:Game[]};
const count=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0;
export function isMasterySnapshot(v:unknown):v is MasterySnapshot {
  if(!record(v)||!count(v.total)||!count(v.available)||!count(v.spent)||v.available!==Math.max(0,v.total-v.spent)
    ||typeof v.lifetimePayout!=='number'||!Number.isFinite(v.lifetimePayout)||v.lifetimePayout<0
    ||!count(v.exchangeRate)||v.exchangeRate===0||!count(v.balanceVersion)||!Array.isArray(v.games)||v.games.length>200)return false;
  const ids=new Set<string>(); let total=0;
  for(const g of v.games){
    if(!record(g)||typeof g.id!=='string'||g.id.length>120||ids.has(g.id)
      ||typeof g.english!=='string'||typeof g.german!=='string'||!count(g.points)||!count(g.level)||g.level<1
      ||!count(g.levelStart)||!count(g.nextLevel)||g.nextLevel<=g.levelStart||g.levelStart>g.points)return false;
    ids.add(g.id); total+=g.points;
  }
  return total===v.total;
}
export function masteryRank(level:number,de:boolean){
  return level>=50?'Legend':level>=30?'Grandmaster':level>=20?'Master':level>=15?'Expert':
    level>=10?'Specialist':level>=5?'Apprentice':de?'Neuling':'Novice';
}
// Fixed viewBox emblems: presentation only, with a generic crest for future providers.
function MasteryEmblem({id}:{id:string}){
  const art:Record<string,string> = {
    sudoku:'M5 5h22v22H5z M12 5v22 M20 5v22 M5 12h22 M5 20h22',
    solitaire:'M16 4C13 8 6 12 6 18a6 6 0 0 0 10 4 6 6 0 0 0 10-4c0-6-7-10-10-14Z M16 22v5 M12 28h8',
    'word-search':'M4 23 10 7l6 16M6 17h8 M19 8h9l-9 15h9',
    memory:'M5 8h14v19H5z M13 5h14v19h-4 M12 12l4 5-4 5-4-5z',
    jigsaw:'M5 5h8c-3 6 8 6 5 0h9v8c-6-3-6 8 0 5v9h-9c3-6-8-6-5 0H5v-9c6 3 6-8 0-5z',
    'tales-backroom':'M16 3 28 10v12l-12 7-12-7V10z M4 10l12 6 12-6 M16 16v13 M4 22l12-19 12 19z',
    'tower-defense':'M5 5h5v5h4V5h4v5h4V5h5v9l-3 3v10H8V17l-3-3z M13 27v-8h6v8',
    minesweeper:'M16 3v5 M16 24v5 M3 16h5 M24 16h5 M7 7l4 4 M21 21l4 4 M25 7l-4 4 M11 21l-4 4 M16 9a7 7 0 1 0 0 14 7 7 0 0 0 0-14z',
    nonograms:'M5 5h22v22H5z M12 5v22 M20 5v22 M5 12h22 M5 20h22 M7 7h3v3H7z M14 14h4v4h-4z M22 22h3v3h-3z',
    mahjong:'M5 4h16v24H5z M23 8h5v20h-5 M9 10h8 M9 16h8 M9 22h8 M13 8v16',
    chess:'M6 27h20v-4h-3l-2-5 4-6-7-8-2 5-7 6 3 3 5-2-4 7H6z',
    bounce:'M4 23L13 7L22 23L29 10 M6 25a2 2 0 1 1-4 0a2 2 0 1 1 4 0 M26 25a4 4 0 1 1-8 0a4 4 0 1 1 8 0',
    pinball:'M5 5h22v22H5z M10 8a3 3 0 1 0 0 6a3 3 0 1 0 0-6z M22 8a3 3 0 1 0 0 6a3 3 0 1 0 0-6z M8 20l6 4 M24 20l-6 4 M16 16v2',
    billiards:'M16 3a13 13 0 1 0 0 26a13 13 0 0 0 0-26z M16 9a4 4 0 1 0 0 8a4 4 0 1 0 0-8z M16 17a4 4 0 1 0 0 8a4 4 0 1 0 0-8z',
    jewels:'M4 12l6-8h12l6 8-12 16z M4 12h24 M10 4l6 8 6-8 M16 12v16 M10 12l6 16 6-16',
    exchange:'M5 10h21l-5-5 M27 22H6l5 5 M26 10l-5 5 M6 22l5-5',
    crest:'M16 3 27 8v10c0 5-6 9-11 11C11 27 5 23 5 18V8z M10 15l4 4 8-8'
  };
  return <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={art[id]??art.crest}/></svg>;
}
const rankTier=(level:number)=>level>=50?'legend':level>=30?'grandmaster':level>=20?'master':level>=15?'expert':level>=10?'specialist':level>=5?'apprentice':'novice';
const money=(v:number)=>'$'+v.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
export function MasteryPanel({data,language,session}:{data:MasterySnapshot;language:'en'|'de';session:string}){
  const de=language==='de',fmt=(v:number)=>v.toLocaleString(de?'de-DE':'en-US');
  const [chosen,setChosen]=useState(500);
  const [all,setAll]=useState(false);
  const [pending,setPending]=useState<string|null>(null);
  const pendingRef=useRef<string|null>(null);
  const [message,setMessage]=useState('');
  const [success,setSuccess]=useState(false);
  const amount=all?data.available:chosen;
  useEffect(()=>{
    const webview=window.chrome?.webview;
    function handler(event:MessageEvent){
      const m:unknown=event.data;
      if(!record(m)||m.type!=='lounge.mastery.result'||!record(m.data)||m.data.requestId!==pendingRef.current)return;
      if(typeof m.data.success!=='boolean'||typeof m.data.payout!=='number'||!Number.isFinite(m.data.payout))return;
      pendingRef.current=null;setPending(null);setSuccess(m.data.success);
      setMessage(m.data.success?(de?'Guthaben gutgeschrieben: ':'Bankroll credited: ')+money(m.data.payout):
        de?'Umtausch nicht möglich. Der Spielstand wurde aktualisiert.':'Exchange unavailable. Your balance has been refreshed.');
    }
    webview?.addEventListener('message',handler);
    return()=>webview?.removeEventListener('message',handler);
  },[language]);
  useEffect(()=>{
    if(!pending)return;
    const id=window.setTimeout(()=>{
      if(pendingRef.current!==pending)return;
      pendingRef.current=null;setPending(null);setSuccess(false);
      setMessage(de?'Bestätigung fehlt. Kontostand wird neu geladen.':'Confirmation missing. Refreshing balance.');
      window.chrome?.webview?.postMessage({type:'lounge.ready',version:1});
    },8000);
    return()=>window.clearTimeout(id);
  },[pending,language]);
  function exchange(){
    if(pendingRef.current||amount<=0||amount>data.available||!window.chrome?.webview)return;
    const requestId=crypto.randomUUID();
    pendingRef.current=requestId;setPending(requestId);setMessage('');setSuccess(false);
    window.chrome.webview.postMessage({type:'lounge.mastery.exchange',version:1,session,requestId,expectedSpent:data.spent,points:amount});
  }
  const payout=amount<=data.available?amount*data.exchangeRate:0;
  const activeGames=data.games.filter(g=>g.points>0).length;
  return <section className="mastery-page" aria-label="Lounge Mastery">
    <div className="mastery-heading">
      <div className="mastery-crest"><MasteryEmblem id="crest"/></div>
      <div className="mastery-heading-copy"><p className="mastery-eyebrow">{de?'THE MIDNIGHT CLUB · DEINE KARRIERE':'THE MIDNIGHT CLUB · YOUR CAREER'}</p><h1>Lounge Mastery</h1>
      <p>{de?'Deine Erfolge. Dein Vermächtnis. Dein verdienter Fortschritt.':'Your achievements. Your legacy. Progress you earned.'}</p></div>
      <div className="mastery-heading-insignia" aria-hidden="true"><span>◆</span><i/><span>◆</span></div>
    </div>
    <div className="mastery-meters">
      <article className="mastery-meter lifetime"><div className="mastery-meter-label"><span>Lifetime Mastery</span><MasteryEmblem id="crest"/></div><strong>{fmt(data.total)} <small>MP</small></strong><p>{de?'Permanenter Karrierefortschritt':'Permanent career progress'}</p></article>
      <article className="mastery-meter available"><div className="mastery-meter-label"><span>{de?'Verfügbare Mastery':'Available Mastery'}</span><MasteryEmblem id="exchange"/></div><strong>{fmt(data.available)} <small>MP</small></strong><p>{money(data.available*data.exchangeRate)} {de?'Umtauschwert':'exchange value'}</p></article>
      <article className="mastery-meter redeemed"><div className="mastery-meter-label"><span>{de?'Bisher ausgezahlt':'Lifetime redeemed'}</span><span className="mastery-meter-symbol" aria-hidden="true">$</span></div><strong>{money(data.lifetimePayout)}</strong><p>{fmt(data.spent)} MP {de?'eingelöst':'redeemed'}</p></article>
    </div>
    <div className="mastery-body">
      <section className="mastery-career" aria-label={de?'Spielkarrieren':'Game careers'}>
        <div className="mastery-section-heading"><h2>{de?'Deine Spielkarrieren':'Your game careers'}</h2><span>{activeGames} / {data.games.length} {de?'begonnen':'active'}</span></div>
        <div className="mastery-games" tabIndex={0} aria-label={de?'Karriereübersicht':'Career overview'}>
          {data.games.map(g=>{
            const goal=g.nextLevel-g.levelStart,done=Math.min(goal,g.points-g.levelStart);
            const percent=Math.round(done/goal*100);
            return <article className="mastery-game" key={g.id} data-mastery-game={g.id} data-rank={rankTier(g.level)} data-earned={g.points>0} style={{'--mastery-progress':percent+'%'} as CSSProperties}>
              <div className="mastery-game-top">
                <div className="mastery-game-emblem"><MasteryEmblem id={g.id}/></div>
                <div className="mastery-game-title"><h3>{de?g.german:g.english}</h3><span>{masteryRank(g.level,de)}</span></div>
                <div className="mastery-level"><small>LV</small><b>{g.level}</b></div>
              </div>
              <div className="mastery-game-progress"><strong>{fmt(g.points)} <small>MP</small></strong><span>{fmt(Math.max(0,g.nextLevel-g.points))} MP {de?'bis Level':'to level'} {g.level+1}</span></div>
              <progress aria-label={(de?g.german:g.english)+(de?' – Fortschritt':' – progress')} max={goal} value={done}/>
            </article>;
          })}
        </div>
      </section>
      <aside className="mastery-exchange" data-success={success}>
        <div className="mastery-exchange-heading"><div><p className="mastery-eyebrow">{de?'PRIVATE EXCHANGE · OHNE EINSATZ':'PRIVATE EXCHANGE · NO WAGER'}</p><h2>Lounge Exchange</h2></div><div className="mastery-exchange-emblem"><MasteryEmblem id="exchange"/></div></div>
        <p className="mastery-exchange-intro">{de?'Verwandle verdiente Mastery in virtuelles Casinoguthaben. Deine Karriere und Shop-Punkte bleiben erhalten.':'Turn earned Mastery into virtual casino bankroll. Your career and shop coins stay intact.'}</p>
        <div className="mastery-rate"><span>{de?'FESTER UMTAUSCHKURS':'FIXED EXCHANGE RATE'}</span><b>1 MP <i>↔</i> {money(data.exchangeRate)}</b></div>
        <div className="mastery-options-label">{de?'UMTAUSCHMENGE':'REDEMPTION AMOUNT'}</div>
        <div className="mastery-options" role="group" aria-label={de?'Umtauschmenge':'Exchange amount'}>
          {[100,500,1000,2500].map(v=><button type="button" key={v} disabled={!!pending||v>data.available} aria-pressed={!all&&chosen===v} onClick={()=>{setAll(false);setChosen(v);setSuccess(false);setMessage('')}}>{fmt(v)} <small>MP</small></button>)}
          <button type="button" disabled={!!pending||data.available===0} aria-pressed={all} onClick={()=>{setAll(true);setSuccess(false);setMessage('')}}>{de?'Alles einlösen':'Redeem all'} <small>{fmt(data.available)} MP</small></button>
        </div>
        <div className="mastery-payout"><span>{de?'AUSZAHLUNG':'BANKROLL PAYOUT'}</span><strong>{money(payout)}</strong><small>{fmt(amount<=data.available?amount:0)} MP <i>→</i> {de?'Casinoguthaben':'Casino bankroll'}</small></div>
        <button type="button" className="mastery-claim" disabled={!!pending||amount<=0||amount>data.available} onClick={exchange}><span>{pending?(de?'Wird gespeichert…':'Saving…'):(de?'Mastery umtauschen':'Exchange Mastery')}</span><span aria-hidden="true">→</span></button>
        <p role="status" className={success?'mastery-success':'mastery-message'}>{message|| (de?'Garantierter Kurs. Kein Zufall.':'Guaranteed rate. No chance involved.')}</p>
        <div className="mastery-exchange-footer"><span>◆ THE MIDNIGHT CLUB</span><small>{de?'Balance':'Balance'} v{data.balanceVersion}</small></div>
      </aside>
    </div>
  </section>;
}
