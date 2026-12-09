import {useEffect,useRef,useState} from 'react';
import {isPokerSnapshot,pokerCommand} from './pokerBridge';
import type {PokerSnapshot,PokerIntent,PokerTable,PokerSeat,PokerEvent} from './pokerBridge';
import {finishModeBoot} from '../boot/finishModeBoot';
import './poker.css';
import './pokerRoom.css';
import {handNet,openingBet,replayEvent,replayStart} from './pokerPresentation';
import {Card,Chips} from './PokerCards';
import {PokerRules} from './PokerRules';
import './pokerPremium.css';
const players=['The Shark','The Rock','The Gambler','The Professor','The Phantom','The Rookie','The Baron','The Fox'];
const avatars=['♜','♞','♦','♚','☾','♣','♛','♠'],stages=['Preflop','Flop','Turn','River'];
const actions:Record<string,[string,string]>={'small-blind':['Small blind','Small Blind'],'big-blind':['Big blind','Big Blind'],call:['Call','Mitgehen'],check:['Check','Check'],bet:['Bet','Gesetzt'],raise:['Raise','Erhöht'],'all-in':['All-in','All-in'],fold:['Fold','Ausgestiegen']};
const handNames=[['High card','High Card'],['One pair','Ein Paar'],['Two pair','Zwei Paare'],['Three of a kind','Drilling'],['Straight','Straße'],['Flush','Flush'],['Full house','Full House'],['Four of a kind','Vierling'],['Straight flush','Straight Flush']];
const seatPositions:Record<number,number[][]>={
 2:[[50,83],[50,16]],
 6:[[50,83],[13,68],[13,32],[50,16],[87,32],[87,68]],
 9:[[50,83],[24,83],[10,50],[22,16],[40,16],[60,16],[78,16],[90,50],[76,83]]
};
function Seat({seat,index,t,de,fmt,active,replaying}:{seat:PokerSeat;index:number;t:PokerTable;de:boolean;fmt:(v:number)=>string;active:boolean;replaying:boolean}){
 const hero=index===0,[x,y]=seatPositions[t.seats.length][index];
 const status=seat.award>0?(de?'Auszahlung':'Payout')+' +'+fmt(seat.award):seat.action?actions[seat.action]?.[de?1:0]??seat.action:!seat.hasCards?(de?'Ausgeschieden':'Out'):(de?'Im Spiel':'In hand');
 return <section className={'holdem-seat'+(hero?' hero':'')+(seat.folded?' folded':'')+(seat.award>0?' paid':'')+(active||hero&&!t.complete&&!replaying?' acting':'')+(active&&replaying?' replay-acting':'')} data-seat={index} style={{left:x+'%',top:y+'%'}}>
  <div className="holdem-seat-head"><span className="holdem-avatar" aria-hidden="true">{hero?'✦':avatars[index-1]}</span><div><strong>{hero?(de?'Du':'You'):players[index-1]}</strong><span>{fmt(seat.stack)} <small>CHIPS</small></span></div>{t.dealer===index&&<b className="holdem-dealer" title="Dealer">D</b>}</div>
  <div className="holdem-hole">{seat.hasCards?(seat.cards.length?seat.cards.map((c,i)=><Card key={i} value={c}/>):[<Card key="a"/>,<Card key="b"/>]):<span>—</span>}</div>
  <div className="holdem-seat-status"><span>{status}</span>{seat.streetBet>0&&<b><Chips/>{fmt(seat.streetBet)}</b>}</div>
  {seat.rankCategory!==undefined&&seat.rankCategory>=0&&<small className="holdem-rank">{handNames[seat.rankCategory]?.[de?1:0]}</small>}
 </section>;
}
export function PokerScreen(){
 const [state,setState]=useState<PokerSnapshot|null>(null),[pending,setPending]=useState(false),[mode,setMode]=useState<PokerTable['mode']>('cash'),[seats,setSeats]=useState(6),[buyIn,setBuyIn]=useState(100),[difficulty,setDifficulty]=useState(1),[raise,setRaise]=useState(0),[tutorial,setTutorial]=useState(false);
 const [history,setHistory]=useState<string[]>([]);
 const [replay,setReplay]=useState<{table:PokerTable|null;event:PokerEvent;lines:string[]}|null>(null),[review,setReview]=useState(false);
 const replayTimer=useRef<number|undefined>(undefined);
 const locked=useRef(false),signalled=useRef(false),prior=useRef<PokerSnapshot|null>(null),submitted=useRef('');
 const language=state?.language??'en',de=language==='de',fmt=(v:number)=>v.toLocaleString(language,{maximumFractionDigits:2});
 useEffect(()=>{
  const host=window.chrome?.webview;
  const receive=(e:MessageEvent)=>{
   const m=e.data;if(m?.type!=='poker.snapshot'||!isPokerSnapshot(m.data))return;
   const next=m.data,old=prior.current;
   if(old&&next.revision<old.revision)return;
   if(replayTimer.current!==undefined){window.clearTimeout(replayTimer.current);replayTimer.current=undefined;}
   const t=next.table,changed=!!old&&next.revision>old.revision,events=changed?t?.events??[]:[];
   const sameHand=!!(t&&old?.table&&old.table.id===t.id&&old.table.hand===t.hand);
   const name=(seat:number)=>seat===0?(next.language==='de'?'Du':'You'):seat>0?players[seat-1]:'';
   const eventLine=(event:PokerEvent)=>{
    const action=event.action==='street'?stages[event.street]:event.action==='showdown'?'Showdown':event.action==='finish'?(next.language==='de'?'Hand beendet':'Hand complete'):event.action==='payout'?(next.language==='de'?'Auszahlung':'Payout'):actions[event.action]?.[next.language==='de'?1:0]??event.action;
    return [name(event.seat),action,event.amount?event.amount.toLocaleString(next.language):''].filter(Boolean).join(' · ');
   };
   const log:string[]=[];
   if(changed){
    if(submitted.current&&!events.length)log.push(submitted.current);
    if(t&&!sameHand)log.push((next.language==='de'?'Neue Hand ':'New hand ')+t.hand);
    log.push(...events.map(eventLine));
   }
   const finish=()=>{
    replayTimer.current=undefined;setReplay(null);if(!sameHand||changed&&t?.complete)setReview(false);
    if(log.length)setHistory(h=>[...log.slice().reverse(),...(!sameHand?[]:h)].slice(0,12));
    submitted.current='';prior.current=next;setState(next);locked.current=false;setPending(false);
   };
   const animate=changed&&!!t&&events.length>0&&next.motion!==false&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches;
   if(!animate||!t){finish();return;}
   // Pacing is local to presentation; native results have already been saved.
   // Cap total playback even for long all-in / multiway action sequences.
   locked.current=true;setPending(true);
   const sequence=events.slice(-12),delay=Math.min(300,Math.floor(2800/sequence.length));
   let frame=sameHand&&old?.table&&!old.table.complete?old.table:replayStart(t);
   if(events.length>sequence.length)frame=null;
   let index=0;
   const step=()=>{
    if(index>=sequence.length){finish();return;}
    const event=sequence[index++];
    if(frame)frame=replayEvent(frame,event,t);
    setReplay({table:frame,event,lines:sequence.slice(0,index).map(eventLine).reverse()});
    replayTimer.current=window.setTimeout(step,delay);
   };
   step();
  };
  host?.addEventListener('message',receive);host?.postMessage({type:'poker.ready'});
  if(!host)finishModeBoot();
  return()=>{host?.removeEventListener('message',receive);if(replayTimer.current!==undefined)window.clearTimeout(replayTimer.current);};
 },[]);
 useEffect(()=>{if(!state||signalled.current)return;signalled.current=true;document.documentElement.lang=state.language??'en';finishModeBoot();window.chrome?.webview?.postMessage({type:'poker.ui-ready'});},[state]);
 useEffect(()=>{if(!pending)return;const id=window.setTimeout(()=>{if(replayTimer.current!==undefined)return;locked.current=false;setPending(false);submitted.current='';window.chrome?.webview?.postMessage({type:'poker.ready'});},8000);return()=>window.clearTimeout(id);},[pending]);
 const t=replay?.table??state?.table;
 useEffect(()=>{if(t)setRaise(Math.min(t.maxRaise,t.minRaise));},[state?.revision,t?.minRaise,t?.maxRaise]);
 const send=(intent:PokerIntent,label:string)=>{if(!state?.valid||locked.current)return;locked.current=true;submitted.current=label;setPending(true);pokerCommand(state.revision,intent);};
 const close=()=>{if(locked.current)return;if(window.chrome?.webview)window.chrome.webview.postMessage({type:'poker.close'});else window.location.href='./lobby.html';};
 const min=t?Math.min(t.maxRaise,t.minRaise):0,hero=t?.seats[0];
 const net=t?handNet(t):null,bet=t?openingBet(t):false;
 const resultTitle=t?.placement?(de?'Turnier beendet':'Tournament complete'):net===null?(de?'Hand beendet':'Hand complete'):hero?.folded?(de?'Ausgestiegen':'Folded'):t?.heroWonPot?(de?'Pot gewonnen!':'Pot won!'):net>0?(de?'Hand gewonnen!':'Hand won!'):net<0?(de?'Hand verloren':'Hand lost'):(de?'Ausgeglichen':'Break even');
 const signed=(v:number)=>(v>0?'+':'')+fmt(v);
 const resultButtons=t?.complete?<div className="holdem-buttons">{t.canNext&&<button className="holdem-gold" disabled={pending} onClick={()=>send({action:'next'},de?'Nächste Hand':'Next hand')}>{de?'Nächste Hand':'Next hand'} →</button>}{t.canCashout&&<button disabled={pending} data-poker-cashout onClick={()=>send({action:'cashout'},de?'Ausgezahlt':'Cashed out')}>{de?'Auszahlen':'Cash out'} · {fmt(t.cashout)}</button>}</div>:null;
 return <main className="holdem-room" data-motion={state?.motion!==false} data-poker-menu={!!state?.valid&&!t}>
  <header className="holdem-mast"><div className="holdem-brand"><span>♠</span><div><small>THE MIDNIGHT CLUB · NO LIMIT</small><h1>Texas Hold’em</h1></div></div><div className="holdem-mast-right"><div><small>{de?'CASINO-GUTHABEN':'CASINO BALANCE'}</small><strong>{state?fmt(state.bankroll):'—'}</strong></div><button data-poker-rules onClick={()=>setTutorial(true)}>{de?'Spielregeln':'How to play'}</button><button disabled={pending} onClick={close}>← {de?'Casino-Lobby':'Casino lobby'}</button></div></header>
  {!state?<div className="holdem-loading" role="status">{de?'Tisch wird geladen…':'Preparing your table…'}</div>:!state.valid?<div className="holdem-loading" role="alert">{de?'Der Poker-Spielstand benötigt eine Wiederherstellung.':'Poker save requires recovery.'}</div>:<>
   {state.message&&<div className="holdem-error" role="alert">{state.message}</div>}
   {!t?<div className="holdem-lounge">
    <section className="holdem-intro">
     <div className="poker-intro-top"><span className="poker-eyebrow">THE MIDNIGHT CLUB · PRIVATE CARD ROOM</span><span className="poker-offline"><i/>{de?'LOKAL & OFFLINE':'LOCAL & OFFLINE'}</span></div>
     <div className="poker-intro-copy"><small>{de?'EIN KLASSIKER DER NACHT':'A CLASSIC AFTER DARK'}</small><h2>{de?'Dein Platz am Tisch.':'Your seat at the table.'}</h2><p>{de?'Zwei Karten. Ein Tisch. Unzählige Entscheidungen. Erlebe No-Limit Texas Hold’em gegen KI-Gegner – ausschließlich mit Spielgeld.':'Two cards. One table. Countless decisions. Experience no-limit Texas Hold’em against AI opponents, using play money only.'}</p></div>
     <div className="poker-showcase" aria-hidden="true">
      <div className="poker-showcase-felt"><div className="poker-showcase-mark">♠<small>THE MIDNIGHT CLUB</small></div></div>
      <div className="holdem-hero-cards"><Card value={51}/><Card value={25}/></div>
      <div className="poker-showcase-chips left"><Chips/><Chips/></div><div className="poker-showcase-chips right"><Chips/><Chips/><Chips/></div>
      <div className="poker-showcase-dealer">D</div>
     </div>
     <div className="poker-intro-bottom"><div><strong>NO LIMIT</strong><span>{de?'Deine Entscheidungen':'Your decisions'}</span></div><div><strong>2 / 6 / 9</strong><span>{de?'Spieler am Tisch':'Players at the table'}</span></div><button onClick={()=>setTutorial(true)}><b>♧</b><span>{de?'Poker lernen':'Learn poker'}<small>{de?'Regeln & Kartenhände':'Rules & hand ranks'}</small></span><i aria-hidden="true">→</i></button></div>
    </section>
    <section className="holdem-setup">
     <div className="poker-setup-title"><div><small className="poker-eyebrow">{de?'DEIN SPIEL · DEINE WAHL':'YOUR GAME · YOUR CHOICE'}</small><h2>{de?'Tisch auswählen':'Choose your table'}</h2></div><span className="poker-step-label">01 / 03</span></div>
     <div className="holdem-modes">{(['cash','sitgo','tournament'] as const).map((id,i)=><button key={id} disabled={pending} aria-pressed={mode===id} onClick={()=>setMode(id)}><span className="poker-mode-emblem" aria-hidden="true">{['♠','♜','✦'][i]}</span><strong>{['Cash Game','Sit & Go',de?'Turbo-Turnier':'Turbo tournament'][i]}</strong><small>{(de?['Flexible Auszahlung','Steigende Blinds','Schnelle Blindstufen']:['Flexible cashout','Rising blinds','Fast blind levels'])[i]}</small><span className="poker-mode-check" aria-hidden="true">{mode===id?'✓':'○'}</span></button>)}</div>
     <div className="holdem-settings">
      <fieldset><legend><span>02</span> {de?'Tischgröße':'Table size'}</legend>{[2,6,9].map(n=><button key={n} data-poker-seats={n} disabled={pending} aria-pressed={seats===n} onClick={()=>setSeats(n)}><strong>{n}</strong><small>{n===2?'Heads-up':n===6?'6-max':(de?'Voller Tisch':'Full ring')}</small></button>)}</fieldset>
      <fieldset><legend><span>03</span> Buy-in</legend>{[100,500,1000,5000].map(n=><button key={n} disabled={pending||n>state.bankroll} aria-pressed={buyIn===n} onClick={()=>setBuyIn(n)}><span className="poker-buy-chip" aria-hidden="true">◉</span><strong>{fmt(n)}</strong></button>)}</fieldset>
      <fieldset className="poker-difficulty"><legend>{de?'KI-Schwierigkeit':'AI difficulty'}</legend>{(de?['Einsteiger','Standard','Fortgeschritten','Experte']:['Beginner','Standard','Advanced','Expert']).map((name,i)=><button key={i} disabled={pending} aria-pressed={difficulty===i} onClick={()=>setDifficulty(i)}><span className="poker-difficulty-meter" aria-hidden="true">{Array.from({length:4},(_,j)=><i key={j} className={j<=i?'lit':''}/>)}</span>{name}</button>)}</fieldset>
     </div>
     <div className="poker-booking"><div className="poker-booking-top"><div><small>{de?'DEIN TISCH':'YOUR TABLE'}</small><strong>{mode==='cash'?'Cash Game':mode==='sitgo'?'Sit & Go':'Turbo'} · {seats} {de?'Spieler':'players'}</strong></div><div><small>BUY-IN</small><strong>{fmt(buyIn)}</strong></div></div>
      <p>{mode==='cash'?(de?'Dein Buy-in wird zu Tischchips. Nach jeder abgeschlossenen Hand kannst du auszahlen.':'Your buy-in becomes table chips. Cash out after any completed hand.'):(de?'Alle starten mit 1.000 Turnierchips. Auszahlungen richten sich nach der Platzierung.':'Everyone starts with 1,000 tournament chips. Payouts depend on final placement.')}</p>
      {replay&&<p role="status" className="holdem-setup-replay">{replay.lines[0]}</p>}
      <button className="holdem-gold poker-enter" data-poker-start disabled={pending||buyIn>state.bankroll} onClick={()=>send({action:'start',mode,seats,buyIn,difficulty},de?'Platz genommen':'Seat taken')}><span>♠</span><strong>{pending?(de?'Tisch wird vorbereitet…':'Preparing table…'):(de?'Platz nehmen':'Take a seat')}</strong><span>→</span></button>
     </div>
    </section>
    <section className="holdem-career"><div className="poker-career-heading"><div><small className="poker-eyebrow">{de?'DEINE BILANZ':'YOUR RECORD'}</small><h2>{de?'Deine Pokerkarriere':'Your poker career'}</h2></div><span>{de?'Lebenszeitstatistik':'Lifetime statistics'}</span></div><div className="poker-career-grid">{[[de?'Hände':'Hands',state.hands,'♠'],[de?'Gewinne':'Wins',state.wins,'✦'],[de?'Turniere':'Tournaments',state.tournaments,'♜'],[de?'Turniersiege':'Tournament wins',state.tournamentWins,'♛'],[de?'Netto (inkl. Buy-ins)':'Net (incl. buy-ins)',state.net,'±'],[de?'Beste Auszahlung':'Best payout',state.bestPot,'◉']].map(([label,v,icon],i)=><article key={label} data-stat={i} data-negative={i===4&&Number(v)<0}><span className="poker-stat-icon" aria-hidden="true">{icon}</span><div><small>{label}</small><strong>{fmt(Number(v))}</strong></div></article>)}</div></section>
   </div>:<div className="holdem-play">
    <aside className="holdem-info"><div className="holdem-panel"><small>{de?'AKTUELLER TISCH':'CURRENT TABLE'}</small><h2>{t.mode==='cash'?'Cash Game':t.mode==='sitgo'?'Sit & Go':'Turbo'}</h2><p>{t.seats.length} {de?'Spieler':'players'} · {de?'Hand':'Hand'} {t.hand}</p><div className="holdem-stages">{stages.map((name,i)=><span key={name} className={i===t.street?'active':i<t.street?'passed':''}>{name}</span>)}</div><dl><div><dt>Blinds</dt><dd>{Math.floor(t.bigBlind/2)} / {t.bigBlind}</dd></div><div><dt>Buy-in</dt><dd>{fmt(t.buyIn)}</dd></div><div><dt>{de?'Aktiv':'Active'}</dt><dd>{t.seats.filter(s=>s.hasCards&&!s.folded).length}/{t.seats.length}</dd></div></dl></div>
    <div className="holdem-panel holdem-log"><small>{de?'TISCHVERLAUF':'TABLE FEED'}</small>{(replay?.lines.length||history.length)?[...(replay?.lines??[]),...history].slice(0,12).map((line,i)=><p key={i}>{line}</p>):<p>{de?'Der Tisch ist bereit.':'The table is ready.'}</p>}</div><div className="holdem-panel"><small>{de?'KARRIERE':'CAREER'}</small><dl><div><dt>{de?'Hände':'Hands'}</dt><dd>{fmt(state.hands)}</dd></div><div><dt>{de?'Gewinne':'Wins'}</dt><dd>{fmt(state.wins)}</dd></div><div><dt>{de?'Turniersiege':'Tournament wins'}</dt><dd>{fmt(state.tournamentWins)}</dd></div></dl></div></aside>
    <div className="holdem-table-column"><div className="holdem-table" data-seats={t.seats.length}>
      <div className="holdem-oval" aria-hidden="true"><div className="holdem-felt-line"/><span>THE MIDNIGHT CLUB</span></div>
      <div className="holdem-community"><div className="holdem-pot"><Chips/><div><small>POT</small><strong>{fmt(t.pot)}</strong></div></div><div className="holdem-board">{Array.from({length:5},(_,i)=><Card key={t.hand+'-'+i+'-'+(t.board[i]??'empty')} value={t.board[i]} empty={i>=t.board.length}/>)}</div><div className="holdem-turn" role="status">{replay?replay.lines[0]:pending?(de?'Tisch wird aktualisiert…':'Updating table…'):t.complete?(t.showdown?'SHOWDOWN':de?'HAND BEENDET':'HAND COMPLETE'):(de?'DU BIST DRAN':'YOUR TURN')}{!t.complete&&hero?.rankCategory!==undefined&&hero.rankCategory>=0&&<span>{handNames[hero.rankCategory]?.[de?1:0]}</span>}</div></div>
      {t.seats.map((seat,index)=><Seat key={index} seat={seat} index={index} t={t} de={de} fmt={fmt} active={replay?.event.seat===index} replaying={!!replay}/>)}
      {t.complete&&!pending&&!review&&hero&&<div className="holdem-finish-overlay"><section className="holdem-finish-card" role="dialog" aria-modal="true" aria-labelledby="holdem-finish-title" data-result={net===null?'unknown':net>0?'win':net<0?'loss':'even'}>
       <div className="holdem-finish-medal" aria-hidden="true">{net!==null&&net>0?<Chips/>:'♠'}</div>
       <small>{de?'HAND':'HAND'} {t.hand} · {hero.folded?(de?'Ausgestiegen':'Folded'):t.showdown?'Showdown':(de?'Alle Gegner ausgestiegen':'Opponents folded')}</small>
       <h2 id="holdem-finish-title">{resultTitle}</h2>
       {net!==null?<div className="holdem-net"><strong data-poker-net={net}>{signed(net)}</strong><span>{de?'Netto aus dieser Hand':'Net from this hand'} · CHIPS</span></div>:<p>{de?'Für diese ältere Hand wurde der Einsatz noch nicht gespeichert.':'The stake was not recorded for this older hand.'}</p>}
       <div className="holdem-finish-stats"><div><small>{de?'Gesetzt':'Invested'}</small><strong>{t.heroContributionAtFinish==null?'—':fmt(t.heroContributionAtFinish)}</strong></div><div><small>{de?'Auszahlung':'Payout'}</small><strong>{fmt(hero.award)}</strong></div><div><small>{de?'Tischchips':'Table stack'}</small><strong>{fmt(hero.stack)}</strong></div></div>
       {t.placement>0&&<p>{de?'Platz':'Place'} {t.placement}/{t.seats.length} · {de?'Turnierauszahlung':'Tournament payout'} {fmt(t.cashout)} · {de?'Netto Turnier':'Tournament net'} {signed(t.cashout-t.buyIn)}</p>}
       {hero.rankCategory!==undefined&&hero.rankCategory>=0&&<p>{de?'Deine Hand':'Your hand'}: {handNames[hero.rankCategory]?.[de?1:0]}</p>}
       <div className="holdem-finish-cards">{hero.cards.map((c,i)=><Card key={'h'+i} value={c}/>)}<span aria-hidden="true">·</span>{t.board.map((c,i)=><Card key={'b'+i} value={c}/>)}</div>
       {t.showdown&&<div className="holdem-payout-list">{t.seats.map((seat,i)=>seat.award>0?<div key={i}><span>{i===0?(de?'Du':'You'):players[i-1]}</span><b>+{fmt(seat.award)}</b></div>:null)}</div>}
       {resultButtons}<button className="holdem-review" onClick={()=>setReview(true)}>{de?'Tisch ansehen':'Review table'}</button>
      </section></div>}
    </div>
    <section className="holdem-actionbar" aria-busy={pending}>
      {t.complete?<><div className="holdem-result"><small>{de?'HAND BEENDET':'HAND COMPLETE'}</small><strong>{resultTitle}{net!==null?' · '+signed(net):''}</strong><span>{history[0]}</span></div>{(review||pending)&&resultButtons}{review&&!pending&&<button onClick={()=>setReview(false)}>{de?'Ergebnis':'View result'}</button>}</>:
      <><div className="holdem-action-info"><small>{de?'DEINE ENTSCHEIDUNG':'YOUR DECISION'}</small><strong>{pending?(de?'Tisch in Bewegung':'Table in action'):t.toCall>0?(de?'Mitgehen ':'Call ')+fmt(t.toCall):de?'Check möglich':'Check available'}</strong><span>{replay?replay.lines[0]:pending?(de?'Bitte warten…':'Updating…'):history[0]}</span></div><div className="holdem-buttons"><button className="holdem-fold" disabled={pending} data-poker-fold onClick={()=>send({action:'fold'},'Fold')}>Fold</button><button className="holdem-call" disabled={pending} onClick={()=>send({action:'call'},t.toCall?'Call '+fmt(t.toCall):'Check')}>{t.toCall>0?'Call · '+fmt(t.toCall):'Check'}</button></div>{t.canRaise&&<div className="holdem-raise"><label>{bet?(de?'Setzen':'Bet'):(de?'Erhöhen auf':'Raise to')}<input type="number" step={1} min={min} max={t.maxRaise} value={raise} onChange={e=>setRaise(Number(e.target.value))}/></label><input aria-label={de?'Einsatzhöhe':'Raise amount'} type="range" min={min} max={t.maxRaise} step={1} value={raise} onChange={e=>setRaise(Number(e.target.value))}/><div className="holdem-presets">{[min,Math.min(t.maxRaise,Math.max(min,t.pot)),t.maxRaise].map((v,i)=><button key={i} onClick={()=>setRaise(v)}>{['MIN','POT','MAX'][i]}</button>)}</div><button className="holdem-gold" disabled={pending||!Number.isInteger(raise)||raise<min||raise>t.maxRaise} onClick={()=>send({action:'raise',amount:raise},(bet?'Bet ':'Raise ')+fmt(raise))}>{raise===t.maxRaise?'All-in':bet?'Bet':'Raise'}</button></div>}</>}
    </section><footer className="holdem-footer"><span>{de?'Nur Spielgeld · Lokal & offline':'Play money only · Local & offline'}</span><span>{de?'Tisch wird automatisch gespeichert':'Table saved automatically'}</span></footer></div>
   </div>}
  </>}
  {tutorial&&<PokerRules de={de} onClose={()=>setTutorial(false)}/>} 
 </main>;
}
