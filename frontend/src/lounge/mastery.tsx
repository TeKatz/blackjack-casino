import {useEffect,useRef,useState} from 'react';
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
    pendingRef.current=requestId;setPending(requestId);setMessage('');
    window.chrome.webview.postMessage({type:'lounge.mastery.exchange',version:1,session,requestId,expectedSpent:data.spent,points:amount});
  }
  return <section className="mastery-page" aria-label="Lounge Mastery">
    <div className="mastery-heading"><div><p className="chill-kicker">{de?'DEINE LOUNGE-KARRIERE':'YOUR LOUNGE CAREER'}</p><h1>Lounge Mastery</h1>
      <p>{de?'Jeder Erfolg zählt. Deine Karriere bleibt auch nach dem Umtausch erhalten.':'Every achievement counts. Your career stays with you, even after an exchange.'}</p></div><span aria-hidden="true">✦</span></div>
    <div className="mastery-meters">
      <article><span>Lifetime Mastery</span><strong>{fmt(data.total)} <small>MP</small></strong><p>{de?'Dauerhafter Karrierefortschritt':'Permanent career progress'}</p></article>
      <article><span>{de?'Verfügbare Mastery':'Available Mastery'}</span><strong>{fmt(data.available)} <small>MP</small></strong><p>{money(data.available*data.exchangeRate)} {de?'Umtauschwert':'exchange value'}</p></article>
      <article><span>{de?'Bisher ausgezahlt':'Lifetime redeemed'}</span><strong>{money(data.lifetimePayout)}</strong><p>{fmt(data.spent)} MP {de?'eingelöst':'redeemed'}</p></article>
    </div>
    <div className="mastery-body">
      <div className="mastery-career"><h2>{de?'Deine Spielkarrieren':'Your game careers'}</h2><div className="mastery-games">
        {data.games.map(g=><article key={g.id}><div className="mastery-game-top"><div><h3>{de?g.german:g.english}</h3><span>{masteryRank(g.level,de)} · {fmt(g.points)} MP</span></div><b>LV {g.level}</b></div>
          <progress aria-label={de?'Fortschritt zum nächsten Level':'Progress to next level'} max={g.nextLevel-g.levelStart} value={Math.min(g.nextLevel-g.levelStart,g.points-g.levelStart)}/>
          <p>{fmt(Math.max(0,g.nextLevel-g.points))} MP {de?'bis zum nächsten Level':'to next level'}</p></article>)}
      </div></div>
      <aside className="mastery-exchange"><p className="chill-kicker">{de?'VERDIENT, NICHT GEWONNEN':'EARNED, NOT WON'}</p><h2>Lounge Exchange</h2><p>{de?'Tausche Mastery in virtuelles Casinoguthaben. Shop-Punkte und Karriere bleiben unverändert.':'Exchange Mastery for virtual casino bankroll. Shop coins and career progress are unchanged.'}</p>
        <div className="mastery-rate">1 MP = {money(data.exchangeRate)}</div>
        <div className="mastery-options" role="group" aria-label={de?'Umtauschmenge':'Exchange amount'}>
          {[100,500,1000,2500].map(v=><button type="button" key={v} disabled={!!pending||v>data.available} aria-pressed={!all&&chosen===v} onClick={()=>{setAll(false);setChosen(v)}}>{fmt(v)} MP</button>)}
          <button type="button" disabled={!!pending||data.available===0} aria-pressed={all} onClick={()=>setAll(true)}>{de?'Alles einlösen':'Redeem all'}</button>
        </div>
        <div className="mastery-payout"><span>{de?'Auszahlung':'Bankroll payout'}</span><strong>{money(amount<=data.available?amount*data.exchangeRate:0)}</strong></div>
        <button type="button" className="mastery-claim" disabled={!!pending||amount<=0||amount>data.available} onClick={exchange}>{pending?(de?'Wird gespeichert…':'Saving…'):(de?'Mastery umtauschen':'Exchange Mastery')}</button>
        <p role="status" className={success?'mastery-success':'mastery-message'}>{message|| (de?'Kein Zufall. Kein Einsatz.':'No chance involved. No wager.')}</p>
        <small>{de?'Balancing-Version':'Balance version'} {data.balanceVersion}</small>
      </aside>
    </div>
  </section>;
}
