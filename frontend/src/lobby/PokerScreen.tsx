import {useEffect,useRef,useState} from 'react';
import {isPokerSnapshot,pokerCommand} from './pokerBridge';
import type {PokerSnapshot,PokerIntent,PokerTable,PokerSeat} from './pokerBridge';
import {finishModeBoot} from '../boot/finishModeBoot';
import './poker.css';
import './pokerRoom.css';
const ranks=['2','3','4','5','6','7','8','9','10','J','Q','K','A'],suits=['♣','♦','♥','♠'];
const players=['The Shark','The Rock','The Gambler','The Professor','The Phantom','The Rookie','The Baron','The Fox'];
const avatars=['♜','♞','♦','♚','☾','♣','♛','♠'],stages=['Preflop','Flop','Turn','River'];
const actions:Record<string,[string,string]>={'small-blind':['Small blind','Small Blind'],'big-blind':['Big blind','Big Blind'],call:['Call','Mitgehen'],check:['Check','Check'],raise:['Raise','Erhöht'],'all-in':['All-in','All-in'],fold:['Fold','Ausgestiegen']};
const handNames=[['High card','High Card'],['One pair','Ein Paar'],['Two pair','Zwei Paare'],['Three of a kind','Drilling'],['Straight','Straße'],['Flush','Flush'],['Full house','Full House'],['Four of a kind','Vierling'],['Straight flush','Straight Flush']];
function Card({value,empty=false}:{value?:number;empty?:boolean}){
 if(empty)return <span className="poker-card empty" aria-hidden="true">♠</span>;
 const suit=value===undefined?0:Math.floor(value/13),rank=value===undefined?'':ranks[value%13];
 return <span className={'poker-card '+(value===undefined?'back':suit===1||suit===2?'red':'')} aria-label={value===undefined?'Hidden card':rank+' '+suits[suit]}>
 {value===undefined?'♠':<><span className="poker-card-corner">{rank}<small>{suits[suit]}</small></span><span className="poker-card-pip">{suits[suit]}</span><span className="poker-card-corner lower">{rank}<small>{suits[suit]}</small></span></>}</span>;
}
function Chips(){return <span className="poker-chips" aria-hidden="true"><i/><i/><i/></span>;}
function Seat({seat,index,t,de,fmt}:{seat:PokerSeat;index:number;t:PokerTable;de:boolean;fmt:(v:number)=>string}){
 const hero=index===0,angle=Math.PI/2+index*2*Math.PI/t.seats.length;
 const x=50+41*Math.cos(angle),y=50+34*Math.sin(angle);
 const status=seat.award>0?(de?'Auszahlung':'Payout')+' +'+fmt(seat.award):seat.action?actions[seat.action]?.[de?1:0]??seat.action:!seat.hasCards?(de?'Ausgeschieden':'Out'):(de?'Im Spiel':'In hand');
 return <section className={'holdem-seat'+(hero?' hero':'')+(seat.folded?' folded':'')+(seat.award>0?' paid':'')+(hero&&!t.complete?' acting':'')} data-seat={index} style={{left:x+'%',top:y+'%'}}>
  <div className="holdem-seat-head"><span className="holdem-avatar" aria-hidden="true">{hero?'✦':avatars[index-1]}</span><div><strong>{hero?(de?'Du':'You'):players[index-1]}</strong><span>{fmt(seat.stack)} <small>CHIPS</small></span></div>{t.dealer===index&&<b className="holdem-dealer" title="Dealer">D</b>}</div>
  <div className="holdem-hole">{seat.hasCards?(seat.cards.length?seat.cards.map((c,i)=><Card key={i} value={c}/>):[<Card key="a"/>,<Card key="b"/>]):<span>—</span>}</div>
  <div className="holdem-seat-status"><span>{status}</span>{seat.streetBet>0&&<b><Chips/>{fmt(seat.streetBet)}</b>}</div>
  {seat.rankCategory!==undefined&&seat.rankCategory>=0&&<small className="holdem-rank">{handNames[seat.rankCategory]?.[de?1:0]}</small>}
 </section>;
}
export function PokerScreen(){
 const [state,setState]=useState<PokerSnapshot|null>(null),[pending,setPending]=useState(false),[mode,setMode]=useState<PokerTable['mode']>('cash'),[seats,setSeats]=useState(6),[buyIn,setBuyIn]=useState(100),[difficulty,setDifficulty]=useState(1),[raise,setRaise]=useState(0),[tutorial,setTutorial]=useState(false);
 const [history,setHistory]=useState<string[]>([]);
 const locked=useRef(false),signalled=useRef(false),prior=useRef<PokerSnapshot|null>(null),submitted=useRef('');
 const language=state?.language??'en',de=language==='de',fmt=(v:number)=>v.toLocaleString(language,{maximumFractionDigits:2});
 useEffect(()=>{
  const host=window.chrome?.webview;
  const receive=(e:MessageEvent)=>{
   const m=e.data;if(m?.type!=='poker.snapshot'||!isPokerSnapshot(m.data))return;
   const next=m.data,old=prior.current;
   if(old&&next.revision>old.revision){
    const t=next.table,log:string[]=[];
    if(submitted.current&&(!t?.events?.length||!old.table||old.table.id!==t.id))log.push(submitted.current);
    if(t&&(!old.table||old.table.id!==t.id||old.table.hand!==t.hand))log.push((next.language==='de'?'Neue Hand ':'New hand ')+t.hand);
    if(t?.events?.length){
     for(const event of t.events){
      const name=event.seat===0?(next.language==='de'?'Du':'You'):event.seat>0?players[event.seat-1]:'';
      const action=event.action==='street'?stages[event.street]:event.action==='showdown'?'Showdown':event.action==='finish'?(next.language==='de'?'Hand beendet':'Hand complete'):event.action==='payout'?(next.language==='de'?'Auszahlung':'Payout'):actions[event.action]?.[next.language==='de'?1:0]??event.action;
      log.push([name,action,event.amount?event.amount.toLocaleString(next.language):''].filter(Boolean).join(' · '));
     }
    }else if(t&&old.table&&old.table.hand===t.hand&&old.table.board.length<t.board.length)log.push(stages[t.street]);
    if(t?.complete)log.push((next.language==='de'?'Hand beendet · Auszahlung ':'Hand complete · Payout ')+t.seats[0].award.toLocaleString(next.language));
    if(log.length)setHistory(h=>[...log.reverse(),...h].slice(0,8));
   }
   submitted.current='';prior.current=next;setState(next);locked.current=false;setPending(false);
  };
  host?.addEventListener('message',receive);host?.postMessage({type:'poker.ready'});
  if(!host)finishModeBoot();
  return()=>host?.removeEventListener('message',receive);
 },[]);
 useEffect(()=>{if(!state||signalled.current)return;signalled.current=true;document.documentElement.lang=state.language??'en';finishModeBoot();window.chrome?.webview?.postMessage({type:'poker.ui-ready'});},[state]);
 useEffect(()=>{if(!pending)return;const id=window.setTimeout(()=>{locked.current=false;setPending(false);submitted.current='';window.chrome?.webview?.postMessage({type:'poker.ready'});},8000);return()=>window.clearTimeout(id);},[pending]);
 const t=state?.table;
 useEffect(()=>{if(t)setRaise(Math.min(t.maxRaise,t.minRaise));},[state?.revision,t?.minRaise,t?.maxRaise]);
 const send=(intent:PokerIntent,label:string)=>{if(!state?.valid||locked.current)return;locked.current=true;submitted.current=label;setPending(true);pokerCommand(state.revision,intent);};
 const close=()=>{if(locked.current)return;if(window.chrome?.webview)window.chrome.webview.postMessage({type:'poker.close'});else window.location.href='./lobby.html';};
 const min=t?Math.min(t.maxRaise,t.minRaise):0,hero=t?.seats[0];
 return <main className="holdem-room" data-motion={state?.motion!==false}>
  <header className="holdem-mast"><div className="holdem-brand"><span>♠</span><div><small>THE MIDNIGHT CLUB · NO LIMIT</small><h1>Texas Hold’em</h1></div></div><div className="holdem-mast-right"><div><small>{de?'CASINO-GUTHABEN':'CASINO BALANCE'}</small><strong>{state?fmt(state.bankroll):'—'}</strong></div><button onClick={()=>setTutorial(true)}>{de?'Spielregeln':'How to play'}</button><button disabled={pending} onClick={close}>← {de?'Casino-Lobby':'Casino lobby'}</button></div></header>
  {!state?<div className="holdem-loading" role="status">{de?'Tisch wird geladen…':'Preparing your table…'}</div>:!state.valid?<div className="holdem-loading" role="alert">{de?'Der Poker-Spielstand benötigt eine Wiederherstellung.':'Poker save requires recovery.'}</div>:<>
   {state.message&&<div className="holdem-error" role="alert">{state.message}</div>}
   {!t?<div className="holdem-lounge"><section className="holdem-intro"><small>THE PRIVATE CARD ROOM</small><h2>{de?'Dein Platz am Tisch.':'Your seat at the table.'}</h2><p>{de?'Cash Game, Sit & Go oder Turbo-Turnier. Spiele gegen KI-Gegner mit virtuellem Spielgeld.':'Cash games, sit & go or turbo tournaments. Play against AI opponents with virtual chips.'}</p><div className="holdem-hero-cards"><Card value={51}/><Card value={25}/><Chips/></div></section>
   <section className="holdem-setup"><h2>{de?'Tisch auswählen':'Choose your table'}</h2><div className="holdem-modes">{(['cash','sitgo','tournament'] as const).map((id,i)=><button key={id} aria-pressed={mode===id} onClick={()=>setMode(id)}><span>{['♠','♜','✦'][i]}</span><strong>{['Cash Game','Sit & Go',de?'Turbo-Turnier':'Turbo tournament'][i]}</strong><small>{(de?['Flexible Auszahlung','Steigende Blinds','Schnelle Blindstufen']:['Flexible cashout','Rising blinds','Fast blind levels'])[i]}</small></button>)}</div>
    <div className="holdem-settings"><fieldset><legend>{de?'Tischgröße':'Table size'}</legend>{[2,6,9].map(n=><button key={n} data-poker-seats={n} aria-pressed={seats===n} onClick={()=>setSeats(n)}>{n} {de?'Spieler':'players'}</button>)}</fieldset><fieldset><legend>Buy-in</legend>{[100,500,1000,5000].map(n=><button key={n} disabled={n>state.bankroll} aria-pressed={buyIn===n} onClick={()=>setBuyIn(n)}>{fmt(n)}</button>)}</fieldset><label>{de?'KI-Schwierigkeit':'AI difficulty'}<select value={difficulty} onChange={e=>setDifficulty(Number(e.target.value))}>{(de?['Einsteiger','Standard','Fortgeschritten','Experte']:['Beginner','Standard','Advanced','Expert']).map((v,i)=><option key={i} value={i}>{v}</option>)}</select></label></div>
    <p>{mode==='cash'?(de?'Der Buy-in wird auf den Tisch übertragen. Nach jeder abgeschlossenen Hand kannst du auszahlen.':'Your buy-in is transferred to the table. Cash out after any completed hand.'):(de?'Alle starten mit 1.000 Turnierchips. Auszahlungen richten sich nach der Platzierung.':'Everyone starts with 1,000 tournament chips. Payouts depend on final placement.')}</p>
    <button className="holdem-gold" data-poker-start disabled={pending||buyIn>state.bankroll} onClick={()=>send({action:'start',mode,seats,buyIn,difficulty},de?'Platz genommen':'Seat taken')}>{de?'Platz nehmen':'Take a seat'} →</button></section>
    <section className="holdem-career"><h2>{de?'Deine Pokerkarriere':'Your poker career'}</h2><div>{[[de?'Hände':'Hands',state.hands],[de?'Gewinne':'Wins',state.wins],[de?'Turniere':'Tournaments',state.tournaments],[de?'Turniersiege':'Tournament wins',state.tournamentWins],[de?'Netto (inkl. Buy-ins)':'Net (incl. buy-ins)',state.net],[de?'Beste Auszahlung':'Best payout',state.bestPot]].map(([label,v])=><article key={label}><small>{label}</small><strong>{fmt(Number(v))}</strong></article>)}</div></section>
   </div>:<div className="holdem-play">
    <aside className="holdem-info"><div className="holdem-panel"><small>{de?'AKTUELLER TISCH':'CURRENT TABLE'}</small><h2>{t.mode==='cash'?'Cash Game':t.mode==='sitgo'?'Sit & Go':'Turbo'}</h2><p>{t.seats.length} {de?'Spieler':'players'} · {de?'Hand':'Hand'} {t.hand}</p><div className="holdem-stages">{stages.map((name,i)=><span key={name} className={i===t.street?'active':i<t.street?'passed':''}>{name}</span>)}</div><dl><div><dt>Blinds</dt><dd>{Math.floor(t.bigBlind/2)} / {t.bigBlind}</dd></div><div><dt>Buy-in</dt><dd>{fmt(t.buyIn)}</dd></div><div><dt>{de?'Aktiv':'Active'}</dt><dd>{t.seats.filter(s=>s.hasCards&&!s.folded).length}/{t.seats.length}</dd></div></dl></div>
    <div className="holdem-panel holdem-log"><small>{de?'TISCHVERLAUF':'TABLE FEED'}</small>{history.length?history.map((line,i)=><p key={i}>{line}</p>):<p>{de?'Der Tisch ist bereit.':'The table is ready.'}</p>}</div><div className="holdem-panel"><small>{de?'KARRIERE':'CAREER'}</small><dl><div><dt>{de?'Hände':'Hands'}</dt><dd>{fmt(state.hands)}</dd></div><div><dt>{de?'Gewinne':'Wins'}</dt><dd>{fmt(state.wins)}</dd></div><div><dt>{de?'Turniersiege':'Tournament wins'}</dt><dd>{fmt(state.tournamentWins)}</dd></div></dl></div></aside>
    <div className="holdem-table-column"><div className="holdem-table" data-seats={t.seats.length}>
      <div className="holdem-oval" aria-hidden="true"><div className="holdem-felt-line"/><span>THE MIDNIGHT CLUB</span></div>
      <div className="holdem-community"><div className="holdem-pot"><Chips/><div><small>POT</small><strong>{fmt(t.pot)}</strong></div></div><div className="holdem-board">{Array.from({length:5},(_,i)=><Card key={t.hand+'-'+i+'-'+(t.board[i]??'empty')} value={t.board[i]} empty={i>=t.board.length}/>)}</div><div className="holdem-turn" role="status">{pending?(de?'Tisch wird aktualisiert…':'Updating table…'):t.complete?(t.showdown?'SHOWDOWN':de?'HAND BEENDET':'HAND COMPLETE'):(de?'DU BIST DRAN':'YOUR TURN')}{!t.complete&&hero?.rankCategory!==undefined&&hero.rankCategory>=0&&<span>{handNames[hero.rankCategory]?.[de?1:0]}</span>}</div></div>
      {t.seats.map((seat,index)=><Seat key={index} seat={seat} index={index} t={t} de={de} fmt={fmt}/>)}
    </div>
    <section className="holdem-actionbar" aria-busy={pending}>
      {t.complete?<><div className="holdem-result"><small>{t.placement?(de?'TURNIER BEENDET':'TOURNAMENT COMPLETE'):de?'HAND BEENDET':'HAND COMPLETE'}</small><strong>{t.placement?(de?'Platz ':'Place ')+t.placement:hero&&hero.award>0?(de?'Auszahlung +':'Payout +')+fmt(hero.award):de?'Keine Auszahlung':'No payout'}</strong><span>{history[0]}</span></div><div className="holdem-buttons">{t.canNext&&<button className="holdem-gold" disabled={pending} onClick={()=>send({action:'next'},de?'Nächste Hand':'Next hand')}>{de?'Nächste Hand':'Next hand'} →</button>}{t.canCashout&&<button disabled={pending} data-poker-cashout onClick={()=>send({action:'cashout'},de?'Ausgezahlt':'Cashed out')}>{de?'Auszahlen':'Cash out'} · {fmt(t.cashout)}</button>}</div></>:
      <><div className="holdem-action-info"><small>{de?'DEINE ENTSCHEIDUNG':'YOUR DECISION'}</small><strong>{t.toCall>0?(de?'Mitgehen ':'Call ')+fmt(t.toCall):de?'Check möglich':'Check available'}</strong><span>{pending?(de?'Bitte warten…':'Updating…'):history[0]}</span></div><div className="holdem-buttons"><button className="holdem-fold" disabled={pending} data-poker-fold onClick={()=>send({action:'fold'},'Fold')}>Fold</button><button className="holdem-call" disabled={pending} onClick={()=>send({action:'call'},t.toCall?'Call '+fmt(t.toCall):'Check')}>{t.toCall>0?'Call · '+fmt(t.toCall):'Check'}</button></div>{t.canRaise&&<div className="holdem-raise"><label>{de?'Erhöhen auf':'Raise to'}<input type="number" step={1} min={min} max={t.maxRaise} value={raise} onChange={e=>setRaise(Number(e.target.value))}/></label><input aria-label={de?'Einsatzhöhe':'Raise amount'} type="range" min={min} max={t.maxRaise} step={1} value={raise} onChange={e=>setRaise(Number(e.target.value))}/><div className="holdem-presets">{[min,Math.min(t.maxRaise,Math.max(min,t.pot)),t.maxRaise].map((v,i)=><button key={i} onClick={()=>setRaise(v)}>{['MIN','POT','MAX'][i]}</button>)}</div><button className="holdem-gold" disabled={pending||!Number.isInteger(raise)||raise<min||raise>t.maxRaise} onClick={()=>send({action:'raise',amount:raise},'Raise '+fmt(raise))}>{raise===t.maxRaise?'All-in':'Raise'}</button></div>}</>}
    </section><footer className="holdem-footer"><span>{de?'Nur Spielgeld · Lokal & offline':'Play money only · Local & offline'}</span><span>{de?'Tisch wird automatisch gespeichert':'Table saved automatically'}</span></footer></div>
   </div>}
  </>}
  {tutorial&&<div className="holdem-modal" onClick={()=>setTutorial(false)}><section role="dialog" aria-modal="true" aria-label={de?'Spielregeln':'Rules'} onClick={e=>e.stopPropagation()}><h2>{de?'Texas Hold’em – Spielregeln':'Texas Hold’em – rules'}</h2><p>{de?'Bilde aus zwei eigenen Karten und fünf Gemeinschaftskarten die beste Fünf-Karten-Hand. Die Blinds setzen den Mindesteinsatz. Du kannst checken, mitgehen, erhöhen oder aussteigen. Ein All-in kann Nebenpots erzeugen.':'Build the best five-card hand from two hole cards and five community cards. Blinds set the opening stake. Check, call, raise or fold. All-ins can create side pots.'}</p><ol>{handNames.slice().reverse().map(names=><li key={names[0]}>{names[de?1:0]}</li>)}</ol><button onClick={()=>setTutorial(false)}>{de?'Schließen':'Close'}</button></section></div>}
 </main>;
}
