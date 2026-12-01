import {useEffect,useRef,useState} from 'react';
import {isPokerSnapshot,pokerCommand} from './pokerBridge';
import type {PokerSnapshot,PokerIntent,PokerTable} from './pokerBridge';
import './poker.css';

const ranks=['2','3','4','5','6','7','8','9','10','J','Q','K','A'],suits=['♣','♦','♥','♠'];
function Card({value}:{value?:number}){return <span className={'poker-card '+(value===undefined?'back':Math.floor(value/13)===1||Math.floor(value/13)===2?'red':'')} aria-label={value===undefined?'Hidden card':ranks[value%13]+' '+suits[Math.floor(value/13)]}>{value===undefined?'♠':<><b>{ranks[value%13]}</b><span>{suits[Math.floor(value/13)]}</span></>}</span>;}
const players=['The Shark','The Rock','The Gambler','The Professor','The Phantom','The Rookie','The Baron','The Fox'];
const actionNames:Record<string,string>={'small-blind':'Small Blind','big-blind':'Big Blind','call':'Call','check':'Check','raise':'Raise','all-in':'All-in','fold':'Fold'};
export function PokerScreen({language,onBack}:{language:'de'|'en';onBack:()=>void}){
 const de=language==='de',fmt=(v:number)=>v.toLocaleString(language,{maximumFractionDigits:2});
 const [state,setState]=useState<PokerSnapshot|null>(null),[pending,setPending]=useState(false),[mode,setMode]=useState<PokerTable['mode']>('cash'),[seats,setSeats]=useState(6),[buyIn,setBuyIn]=useState(100),[difficulty,setDifficulty]=useState(1),[raise,setRaise]=useState(0),[tutorial,setTutorial]=useState(false);
 const locked=useRef(false);
 useEffect(()=>{
  const host=window.chrome?.webview;
  const receive=(e:MessageEvent)=>{const m=e.data;if(m?.type==='lobby.poker.snapshot'&&isPokerSnapshot(m.data)){setState(m.data);locked.current=false;setPending(false);}};
  host?.addEventListener('message',receive);host?.postMessage({type:'lobby.poker.ready'});
  return()=>host?.removeEventListener('message',receive);
 },[]);
 useEffect(()=>{if(!pending)return;const id=window.setTimeout(()=>{locked.current=false;setPending(false);window.chrome?.webview?.postMessage({type:'lobby.poker.ready'});},8000);return()=>window.clearTimeout(id);},[pending]);
 const t=state?.table;
 useEffect(()=>{if(t)setRaise(Math.min(t.maxRaise,t.minRaise));},[state?.revision,t?.minRaise,t?.maxRaise]);
 const send=(intent:PokerIntent)=>{if(!state?.valid||locked.current)return;locked.current=true;setPending(true);pokerCommand(state.revision,intent);};
 const stages=['Preflop','Flop','Turn','River'];
 return <main className="poker-page record-page"><div className="record-page-scroll">
  <header className="poker-head"><div><button type="button" className="shop-back" onClick={onBack}>‹ {de?'Lobby':'Lobby'}</button><small>THE MIDNIGHT CLUB · NO LIMIT</small><h1>Texas Hold’em</h1><p>{de?'Dein Tisch. Deine Entscheidungen. Nur Spielgeld.':'Your table. Your decisions. Play money only.'}</p></div><div className="poker-balance"><span>{de?'Casino-Guthaben':'Casino balance'}</span><b>{state?fmt(state.bankroll):'—'}</b><button type="button" onClick={()=>setTutorial(x=>!x)}>{de?'Spielregeln':'How to play'}</button></div></header>
  {tutorial&&<section className="poker-tutorial"><h2>{de?'So spielst du':'How to play'}</h2><p>{de?'Zwei eigene Karten und fünf Gemeinschaftskarten bilden die beste Fünf-Karten-Hand. Die Blinds setzen den Mindesteinsatz. Du kannst checken, mitgehen, erhöhen oder aussteigen. Ein All-in kann Nebenpots erzeugen; nur beteiligte Spieler können diese gewinnen.':'Combine two hole cards and five community cards into the best five-card hand. Blinds set the opening stake. Check, call, raise or fold; all-ins may create side pots that only eligible players can win.'}</p><p>{de?'Reihenfolge: High Card, Paar, zwei Paare, Drilling, Straße, Flush, Full House, Vierling, Straight Flush. Cash Game: Auszahlen nach einer Hand. Turniere: Ausscheiden oder als letzter Spieler übrig bleiben.':'Ranking: high card, pair, two pair, three of a kind, straight, flush, full house, four of a kind, straight flush. Cash out after a cash hand; finish tournaments by elimination or winning the table.'}</p></section>}
  {!state?<p role="status">{de?'Tisch wird geladen…':'Loading table…'}</p>:!state.valid?<p role="alert">{de?'Der Poker-Spielstand benötigt eine Wiederherstellung.':'Poker save requires recovery.'}</p>:<>
   {state.message&&<p className="poker-notice" role="status">{state.message}</p>}
   <div className="poker-career">{[[de?'Hände':'Hands',state.hands],[de?'Gewinne':'Wins',state.wins],[de?'Turniere':'Tournaments',state.tournaments],[de?'Turniersiege':'Tournament wins',state.tournamentWins],[de?'Netto (inkl. Buy-ins)':'Net (incl. buy-ins)',state.net],[de?'Größte Auszahlung':'Best payout',state.bestPot]].map(([label,value])=><div key={label}><small>{label}</small><b>{fmt(Number(value))}</b></div>)}</div>
   {!t?<section className="poker-setup"><h2>{de?'Wähle deinen Tisch':'Choose your table'}</h2><div className="poker-settings">
     <label>{de?'Spielmodus':'Mode'}<select value={mode} onChange={e=>setMode(e.currentTarget.value as PokerTable['mode'])}><option value="cash">Cash Game</option><option value="sitgo">Sit & Go</option><option value="tournament">{de?'Turbo-Turnier':'Turbo tournament'}</option></select></label>
     <label>{de?'Spieler':'Players'}<select value={seats} onChange={e=>setSeats(Number(e.currentTarget.value))}>{[2,6,9].map(n=><option key={n}>{n}</option>)}</select></label>
     <label>Buy-in<select value={buyIn} onChange={e=>setBuyIn(Number(e.currentTarget.value))}>{[100,500,1000,5000].map(n=><option key={n} value={n} disabled={n>state.bankroll}>{fmt(n)}</option>)}</select></label>
     <label>{de?'Schwierigkeit':'Difficulty'}<select value={difficulty} onChange={e=>setDifficulty(Number(e.currentTarget.value))}>{(de?['Einsteiger','Standard','Fortgeschritten','Experte']:['Beginner','Standard','Advanced','Expert']).map((n,i)=><option value={i} key={i}>{n}</option>)}</select></label>
    </div><p>{mode==='cash'?(de?'Der Buy-in wird vom Casino-Guthaben auf deinen Tisch übertragen. Nach jeder Hand kannst du auszahlen.':'Your buy-in is transferred from your casino balance to the table. Cash out after any completed hand.'):(de?'Alle starten mit 1.000 Turnierchips. Blinds steigen; die besten Plätze teilen den virtuellen Preispool.':'Everyone starts with 1,000 tournament chips. Blinds rise; top finishers share the virtual prize pool.')}</p>
    <button className="lobby-gold-button" disabled={pending||buyIn>state.bankroll} onClick={()=>send({action:'start',mode,seats,buyIn,difficulty})}>{de?'Platz nehmen':'Take a seat'}</button></section>:
    <section className="poker-table-area"><div className="poker-table-meta"><b>{t.mode==='cash'?'CASH GAME':t.mode==='sitgo'?'SIT & GO':'TURBO'}</b><span>{de?'Hand':'Hand'} {t.hand} · {stages[t.street]} · {de?'Blinds':'Blinds'} {Math.floor(t.bigBlind/2)}/{t.bigBlind}</span></div>
     <div className="poker-felt"><div className="poker-opponents" style={{gridTemplateColumns:'repeat('+Math.min(4,t.seats.length-1)+',minmax(0,1fr))'}}>{t.seats.slice(1).map((s,i)=><div key={i} className={'poker-seat '+(s.folded?'folded':'')}><div><b>{players[i]}</b>{t.dealer===i+1&&<em>D</em>}</div><span>{fmt(s.stack)}</span><div className="poker-hole">{s.hasCards&&(s.cards.length?s.cards.map(c=><Card key={c} value={c}/>):[<Card key="a"/>,<Card key="b"/>])}</div><small>{actionNames[s.action]??s.action} {s.streetBet>0?fmt(s.streetBet):''}{s.award>0?' · +'+fmt(s.award):''}</small></div>)}</div>
      <div className="poker-community"><span>{de?'POT':'POT'} · {fmt(t.pot)}</span><div>{Array.from({length:5},(_,i)=>i<t.board.length?<Card key={i} value={t.board[i]}/>:<span key={i} className="poker-card empty"/>)}</div></div>
      <div className={'poker-seat player '+(t.seats[0].folded?'folded':'')}><div><b>{de?'Du':'You'}</b>{t.dealer===0&&<em>D</em>}</div><span>{fmt(t.seats[0].stack)} {de?'Chips':'chips'}</span><div className="poker-hole">{t.seats[0].cards.map(c=><Card key={c} value={c}/>)}</div><small>{t.seats[0].award>0?'+'+fmt(t.seats[0].award):actionNames[t.seats[0].action]??''}</small></div>
     </div>
     {t.complete?<div className="poker-controls"><strong>{t.placement?((de?'Platz ':'Place ')+t.placement+' · '+fmt(t.cashout)):de?'Hand beendet':'Hand complete'}</strong>
       {t.canNext&&<button disabled={pending} onClick={()=>send({action:'next'})}>{de?'Nächste Hand':'Next hand'}</button>}
       {t.canCashout&&<button className="lobby-gold-button" disabled={pending} onClick={()=>send({action:'cashout'})}>{de?'Auszahlen':'Cash out'} · {fmt(t.cashout)}</button>}</div>:
      <div className="poker-controls"><button disabled={pending} onClick={()=>send({action:'fold'})}>Fold</button><button disabled={pending} onClick={()=>send({action:'call'})}>{t.toCall>0?'Call · '+fmt(t.toCall):'Check'}</button>
       {t.canRaise&&<><label>{de?'Erhöhen auf':'Raise to'}<input type="number" step={1} min={Math.min(t.minRaise,t.maxRaise)} max={t.maxRaise} value={raise} onChange={e=>setRaise(Number(e.currentTarget.value))}/></label>
       <button disabled={pending||!Number.isInteger(raise)||raise<Math.min(t.minRaise,t.maxRaise)||raise>t.maxRaise} onClick={()=>send({action:'raise',amount:raise})}>Raise</button><button disabled={pending} onClick={()=>send({action:'raise',amount:t.maxRaise})}>All-in</button></>}</div>}
     <p className="poker-saved">{de?'Der Tisch bleibt gespeichert, wenn du zur Lobby zurückkehrst.':'Your table stays saved when you return to the lobby.'}</p>
    </section>}
  </>}
 </div></main>;
}
