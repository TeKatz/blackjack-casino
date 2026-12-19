import {lazy,Suspense,useEffect,useRef,useState} from 'react';
import type {CSSProperties,ReactNode} from 'react';
import {Modal} from './Modal';
import {listenCoop} from './coopInput';
import type {Action,Seat} from './coopInput';
import './localGames.css';

const Pinball=lazy(async()=>{
 await import('../lounge/pinball.css');
 return {default:(await import('../lounge/pinball')).PinballTable};
});
const catalog=[
 ['♠','Blackjack','blackjack','Two seats · One dealer','Zwei Plätze · Ein Dealer','blackjack-team','Shared hand','Gemeinsame Hand'],
 ['◎','Roulette','roulette','Team target','Teamziel','roulette-vs','Duel','Duell'],
 ['♦','Texas Hold’em','texas-holdem','Tag team · Sit & Go','Team · Sit & Go'],
 ['⚄','Fivefold Dice','dice','Shared sheet','Gemeinsamer Bogen','dice-vs','Duel','Duell','dice-team','Team vs AI','Team gegen KI'],
 ['✤','Memory','memory','Relay','Staffel','memory-vs','Duel','Duell'],
 ['♞','Midnight Chess','chess','Team vs AI','Team gegen KI','chess-vs','Duel','Duell'],
 ['▦','Sudoku','sudoku','Three lives','Drei Leben'],
 ['⚑','Midnight Sweep','minesweeper','Shared field','Gemeinsames Feld'],
 ['Aa','Word Search','words','Relay','Staffel','words-vs','Duel','Duell'],
 ['◉','Pinball Works','foundry','Foundry','Foundry','overdrive','Overdrive','Overdrive','orrery','Orrery','Orrery']
];
type Look={name:string;color:string;input:string};
type Props={category?:string;players:[Look,Look];de:boolean;sound:boolean;motion:boolean};
type Board={
 grid:string;owners:number[];lives:number;mistake:number;
 size:number;theme:string;missed:boolean;words:{word:string;owner:number;cells:number[]}[];
 width:number;flagged:number;mines:number;safeRevealed:number;phase:string;scansUsed:number;
 cells:{flagged:boolean;mine:boolean;adjacent:number;revealed:boolean;scanned:boolean;scanCount:number}[];
 cards:{matched:boolean;face:string}[];moves:number;waiting:boolean;pairsFound:number;
 scores:number[];dice:number[];held:boolean[];rollsUsed:number;canRoll:boolean;
 boxes:{first:number|null;second:number|null;preview:number|null}[];
 squares:string;legal:string[];last:string[];check:boolean;claim:boolean;
 maximum:number;minimum:number;fields:string[];red:number[];history:number[];slips:Record<string,number>[];net:number[]|null;
 dealerSeat:number;hand:number;bigBlind:number;placement:number;pot:number;call:number;raises:number[];community:string[];
 seats:{stack:number;streetBet:number;folded:boolean;award:number;action:string;cards:string[]}[];
 chips:number[];bets:number[];stakes:number[];dealer:string[]|null;settled:boolean;actions:string[];
 hands:{seat:number;cards:string[];total:number;active:boolean;bet:number;net:number|null}[]|null
};
type State={id:string;revision:number;turn:number;result:string;board:Board};
const square=(i:number)=>'abcdefgh'[i%8]+(8-Math.floor(i/8));
const glyph=(p:string)=>'♔♕♖♗♘♙♚♛♜♝♞♟'['KQRBNPkqrbnp'.indexOf(p)]??'';
const noSave=()=>{};
export function LocalGames(props:Props){
 const {de,players,sound,motion}=props;
 const [mode,setMode]=useState(''),[run,setRun]=useState(0);
 const leave=()=>setMode('');
 const entry=catalog.find(row=>row.includes(mode));
 const pin=mode==='foundry'||mode==='overdrive'||mode==='orrery'?mode:null;
 return <>
  <p>{de?'Lokale Tischrunden ohne Karriereeinsatz. Beim Verlassen endet die Partie.':'Local tables use no career funds. Leaving ends the match.'}</p>
  <div className="pair-catalog">{catalog.filter(row=>!props.category||row[2]===props.category||
   (props.category==='chill-lounge'&&['memory','chess','foundry','sudoku','minesweeper','words'].includes(row[2]))).map(([icon,name,...modes])=><article key={name}>
   <i aria-hidden="true">{icon}</i><h3>{de&&name==='Word Search'?'Wortsuche':name}</h3>
   <div>{modes.map((id,i)=>i%3===0?<button key={id} onClick={()=>setMode(id)}>{modes[i+(de?2:1)]}</button>:null)}</div>
  </article>)}</div>
  {entry&&<Modal className="pair-stage" onClose={leave} label={entry[1]}>
   <div className="pair-room">
    <header><button onClick={leave}>‹ {de?'Tisch verlassen':'Leave table'}</button>
     <b>{de&&entry[1]==='Word Search'?'Wortsuche':entry[1]} · {entry[entry.indexOf(mode)+(de?2:1)]}</b>
     <span>{de?'Freies Spiel':'Free play'}</span></header>
    {pin?<><div className="pair-pin">{players.map((p,i)=><b key={i} style={{color:p.color}}>{p.name} · {i===0?(de?'Links':'Left'):(de?'Rechts':'Right')} · {p.input.startsWith('pad')?p.input+' A':i===0?'A / ⇧ L':'D / ⇧ R'}</b>)}
    <span>{de?'Abschuss':'Launch'} · Space / B</span></div>
    <Suspense fallback={<p>Pinball Works …</p>}><Pinball language={de?'de':'en'} animations={motion} soundEnabled={sound}
      tableId={pin} best={0} profileKey="" masteryPoints={0} onBest={noSave} onHit={noSave} onFlush={noSave}
      teamInputs={[players[0].input,players[1].input]} onExit={leave}/></Suspense></>:
     <Table key={run} {...props} mode={mode} replay={()=>setRun(r=>r+1)}/>}
   </div>
  </Modal>}
 </>;
}

function Table({players,de,mode,replay}:Props&{mode:string;replay:()=>void}){
 const t=(en:string,german:string)=>de?german:en;
 const [state,setState]=useState<State|null>(null),[source,setSource]=useState(''),[promotion,setPromotion]=useState('');
 const [cursor,setCursor]=useState(0),[error,setError]=useState(false);
 const request=useRef(''),pending=useRef(false),timer=useRef(0);
 const current=useRef<(seat:Seat,action:Action)=>void>(()=>{}),turn=useRef<Seat>('first');
 const hostMode=de&&mode.startsWith('words')?mode+'-de':mode;
 const host=window.chrome?.webview;
 function post(action:string,data:object={}){
  host?.postMessage({type:'coop.table',version:1,request:request.current,action,...data});
 }
 function wait(){
  window.clearTimeout(timer.current);
  timer.current=window.setTimeout(()=>setError(true),6000);
 }
 useEffect(()=>{
  request.current=crypto.randomUUID();
  function receive(event:MessageEvent){
   const msg=event.data,d=msg?.data;
   if(msg?.type!=='coop.table.state'||d?.version!==1||d.request!==request.current||!d.state)return;
   window.clearTimeout(timer.current);pending.current=false;setError(false);
   setState(d.state);setSource('');setPromotion('');
   if(!d.state.board.slips||d.state.board.settled||d.state.turn!==(turn.current==='first'?0:1))setCursor(0);
  }
  host?.addEventListener('message',receive);wait();post('start',{mode:hostMode});
  return ()=>{post('leave');host?.removeEventListener('message',receive);window.clearTimeout(timer.current);};
 },[hostMode]);
 useEffect(()=>listenCoop({first:players[0].input,second:players[1].input},()=>turn.current,
  (k,a)=>current.current(k,a),noSave,noSave),[players[0].input,players[1].input]);
 function play(choice:number){
  if(!state||pending.current||state.result)return;
  pending.current=true;wait();
  post('play',{id:state.id,revision:state.revision,seat:state.turn,choice});
 }
 useEffect(()=>{
  if(!state?.board.waiting)return;
  const handle=window.setTimeout(()=>play(-1),1100);
  return ()=>window.clearTimeout(handle);
 },[state]);
 if(error)return <button onClick={()=>{wait();post('start',{mode:hostMode});}}>{t('Reconnect','Erneut verbinden')}</button>;
 if(!state)return <p>{t('Setting up the table…','Tisch wird vorbereitet…')}</p>;
 const {result,board:b,turn:index}=state;
 turn.current=index===0?'first':'second';
 const options:(()=>void)[]=[];
 let columns=1,body:ReactNode,hint='';
 const enabled:boolean[]=[];
 function option(id:number,content:ReactNode,allowed=true,action=()=>play(id),cls='',title=''){
  enabled.push(allowed);
  options.push(action);
  const pos=options.length-1;
  return <button key={id} title={title} className={cls} data-cursor={cursor===pos} disabled={!allowed||!!result}
    onClick={action} onPointerEnter={()=>setCursor(pos)}>{content}</button>;
 }
 current.current=(seat,a)=>{
  if(pending.current||seat!==turn.current)return;
  if(result){if(a==='confirm')replay();return;}
  if(b.waiting)return;
  if(a==='cancel'){setSource('');setPromotion('');setCursor(0);return;}
  if(a==='confirm'){if(enabled[cursor])options[cursor]?.();return;}
  const delta=a==='up'?-columns:a==='down'?columns:a==='left'?-1:1;
  setCursor(i=>(i+delta+options.length)%options.length);
 };
 const money=(n:number)=>n.toLocaleString(de?'de-DE':'en-US');
 const cards=(list:string[])=>list.map((c,i)=><i key={i} className={/[♦♥]/.test(c)?'red':''}>{c}</i>);
 if(mode==='blackjack'||mode==='blackjack-team'){
  const shared=mode==='blackjack-team';
  hint=shared?t('2,000 team chips · Take turns betting and playing the hand','2.000 Teamchips · Wechselt euch bei Einsatz und Spielzügen ab'):t('1,000 table chips each · Insurance off · No career payouts','Je 1.000 Tischchips · Ohne Versicherung · Keine Karriereauszahlung');
  const labels:Record<string,string>={Hit:'Ziehen',Stand:'Halten',DoubleDown:'Verdoppeln',Split:'Teilen',Surrender:'Aufgeben'};
  body=<div className="pair-blackjack">
   <div className="pair-cards">Dealer {b.dealer&&cards(b.settled?b.dealer:[...b.dealer,'◆'])}</div>
   <div className="pair-hands">{players.slice(0,shared?1:2).map((p,k)=><section key={k}><strong>{shared?'Team':p.name} · {money(b.chips[k])} ◈</strong>
    {!b.hands&&<p>{b.bets[k]||'—'}</p>}
    {b.hands?.filter(h=>h.seat===k).map((h,i)=><div key={i} className="pair-cards" data-active={h.active}>
     {cards(h.cards)}<b>{h.total} · {h.bet} ◈ {h.net!==null&&' → '+(h.net>0?'+':'')+money(h.net)}</b></div>)}
   </section>)}</div>
   <div className="pair-options">{!b.hands?b.stakes.map((v,i)=>option(i,v+' ◈',v<=b.chips[shared?0:index])):
    b.settled?option(-1,t('Next hand','Nächste Runde')):b.actions.map((a,i)=>option(i,de?labels[a]:a))}</div>
  </div>;
 }else if(mode==='roulette'||mode==='roulette-vs'){
  columns=12;
  const team=mode==='roulette',total=b.chips[0]+b.chips[1];
  hint=(team?t('Team target','Teamziel')+' '+money(total)+' / '+money(3000):t('Highest stack wins','Der höhere Chipstand gewinnt'))+
   ' · '+t('Up to 10 spins · 100 per bet · Ends if either player runs out','Bis zu 10 Runden · 100 pro Einsatz · Ende bei leerem Chipkonto');
  const labels:Record<string,string>={red:t('Red','Rot'),black:t('Black','Schwarz'),even:t('Even','Gerade'),odd:t('Odd','Ungerade'),
   low:'1–18',high:'19–36',d1:'1–12',d2:'13–24',d3:'25–36',c1:'1,4…34',c2:'2,5…35',c3:'3,6…36'};
  const color=(n:number)=>n===0?'zero':b.red.includes(n)?'red':'black';
  function field(key:string){
   const n=Number(key.slice(1)),single=key.startsWith('n');
   return option(b.fields.indexOf(key),<><b>{single?n:labels[key]}</b>
    <small>{players.map((p,i)=><span key={i} style={{color:p.color}}>{b.slips[i][key]||'·'}</span>)}</small></>,
    !b.settled&&Math.min(b.maximum,b.chips[index])-b.stakes[index]>=b.minimum,undefined,single?color(n):key);
  }
  body=<div className="pair-wheel">
   <div className="pair-options">{players.map((p,i)=><strong key={i} style={{color:p.color}}>
    {p.name} · {money(b.chips[i]-(b.settled?0:b.stakes[i]))} ◈
    {b.net?' ('+(b.net[i]>0?'+':'')+money(b.net[i])+')':' · '+t('Bet ','Einsatz ')+money(b.stakes[i])+(b.chips[i]>b.maximum?' / '+money(b.maximum):'')}</strong>)}</div>
   <div className="pair-spins">{t('Spin','Runde')} {b.history.length+(b.settled?0:1)} / 10
    {b.history.map((n,i)=><b key={i} className={color(n)}>{n}</b>)}</div>
   <div className="pair-layout">{b.fields.slice(0,12).map(field)}
    {Array.from({length:36},(_,i)=>field('n'+(3*(i%12)+3-Math.floor(i/12))))}</div>
   <div className="pair-options">{field('n0')}
    {b.settled?option(-1,t('Next spin','Nächste Runde')):<>
     {option(-2,t('Clear bets','Einsätze löschen'),b.stakes[index]>0)}
     {option(-1,t('Lock bets','Einsätze bestätigen'),b.stakes[index]>0)}</>}</div>
  </div>;
 }else if(mode==='texas-holdem'){
  const hero=b.seats[0],ai=t('AI','KI');
  hint=t('One team against five opponents · Alternate decisions','Ein Team gegen fünf Gegner · Entscheidet abwechselnd')+
   ' · Hand '+b.hand+' · BB '+b.bigBlind;
  const verbs:Record<string,string>={'small-blind':'Small Blind','big-blind':'Big Blind',raise:'Erhöht',fold:'Gepasst',check:'Check',call:'Mitgegangen',bet:'Gesetzt'};
  body=<div className="pair-poker">
   <div className="pair-rivals">{b.seats.slice(1).map((s,i)=><section key={i} data-folded={s.folded}>
    <strong>{b.dealerSeat===i+1?'Ⓓ ':''}{ai} {i+1} · {money(s.stack)}</strong>
    <div className="pair-cards">{cards(s.cards.length?s.cards:s.folded||(!s.stack&&b.settled)?[]:['◆','◆'])}</div>
    {s.award?'+'+money(s.award):<>{de?verbs[s.action]??s.action:s.action} {s.streetBet||''}</>}
   </section>)}</div>
   <div className="pair-cards">Pot · {money(b.pot)} {cards([...b.community,...Array(5-b.community.length).fill('·')])}</div>
   <div className="pair-cards">{b.dealerSeat===0?'Ⓓ ':''}Team · {money(hero.stack)} ◈ {cards(hero.cards)}
    {b.settled?(b.placement?t('Place ','Platz ')+b.placement:hero.folded?t('Folded','Gepasst'):t('Payout ','Auszahlung ')+money(hero.award)):
     t('Bet ','Einsatz ')+money(hero.streetBet)}</div>
   <div className="pair-options">{b.settled?option(-1,t('Next hand','Nächste Hand')):<>
    {option(0,b.call?t('Call ','Mitgehen ')+money(b.call):'Check')}
    {option(1,t('Fold','Passen'))}
    {b.raises.map((v,i)=>option(i+2,(v===hero.stack+hero.streetBet?'All-in ':t('Raise to ','Erhöhen auf '))+money(v)))}</>}</div>
  </div>;
 }else if(mode==='sudoku'||mode==='minesweeper'||mode.startsWith('words')){
  const sudoku=mode==='sudoku',sweep=mode==='minesweeper',words=!sudoku&&!sweep;
  const size=sudoku?9:sweep?b.width:b.size;
  const selected=source===''?-1:Number(source),choosing=!words&&selected>=0;
  columns=choosing?(sudoku?3:1):size;
  const clear=()=>{setSource('');setCursor(Math.max(0,selected));};
  const pick=(i:number)=>{
   if(i===selected){clear();return;}
   if(words&&selected>=0){play(selected*size*size+i);return;}
   setSource(String(i));setCursor(words?i:0);
  };
  hint=sudoku?t('Choose an empty square, then a digit. You share three lives.','Wählt ein leeres Feld und dann eine Ziffer. Ihr teilt euch drei Leben.'):
   sweep?t('Choose a tile and a tool. Each action passes the turn.','Wählt ein Feld und ein Werkzeug. Nach jeder Aktion wechselt ihr euch ab.'):
   t('Select the first and last letter. ','Wählt den ersten und letzten Buchstaben. ')+(mode==='words-vs'?
    t('Each letter scores one point.','Jeder Buchstabe zählt einen Punkt.'):t('Find every word together.','Findet zusammen alle Wörter.'));
  const tile=b.cells?.[selected];
  const grid=Array.from({length:size*size},(_,i)=>{
   const cell=b.cells?.[i],value=b.grid?.[i];
   const owner=sudoku?b.owners[i]:words?b.words.find(w=>w.cells.includes(i))?.owner:0;
   const face=sweep?cell.mine?'✹':cell.flagged?'⚑':cell.revealed?cell.adjacent||'':cell.scanned?'◎'+cell.scanCount:'':value==='0'?'':value;
   const cls=[i===selected?'picked':'',owner?'p'+owner:'',cell?.revealed?'open':'',cell?.flagged?'flag':'',
    cell?.mine||b.mistake===i?'danger':'',sudoku&&i%3===2&&i%9!==8?'block-right':'',
    sudoku&&Math.floor(i/9)%3===2&&i<72?'block-bottom':''].join(' ');
   if(choosing)return <span key={i} className={cls}>{face}</span>;
   const aligned=selected<0||i%size===selected%size||Math.floor(i/size)===Math.floor(selected/size);
   return option(i,face,sudoku?value==='0':sweep?!cell.revealed:aligned,()=>pick(i),cls,
    String.fromCharCode(65+i%size)+(1+Math.floor(i/size)));
  });
  body=<div className="pair-puzzle" style={{'--size':size,'--p1':players[0].color,'--p2':players[1].color} as CSSProperties}>
   <div className="pair-grid">{grid}</div>
   <aside>
    {sudoku?<><b>{'♥ '.repeat(b.lives)}{'♡ '.repeat(3-b.lives)}</b>
     <p>{b.grid.replaceAll('0','').length} / 81</p>
     {b.mistake>=0&&<p>{t('Incorrect digit','Falsche Ziffer')}</p>}
     {choosing&&<div className="pair-digits">{Array.from({length:9},(_,i)=>option(i,i+1,true,()=>play(selected*9+i)))}</div>}</>:
     sweep?<><b>⚑ {b.flagged} / {b.mines}</b><p>{b.safeRevealed} / {b.cells.length-b.mines} {t('safe','sicher')}</p>
      <p>{t('Echo shows mines in the 3×3 area including the chosen tile.','Das Echo zählt Minen im 3×3-Bereich inklusive des gewählten Feldes.')}</p>
      {choosing&&<>{option(0,t('Reveal','Aufdecken'),!tile.flagged,()=>play(selected))}
       {option(1,tile.flagged?t('Remove flag','Fahne entfernen'):t('Flag','Markieren'),true,()=>play(b.cells.length+selected))}
       {option(2,'◎ Echo',b.phase==='active'&&!tile.flagged&&!b.scansUsed,()=>play(2*b.cells.length+selected))}</>}</>:
     <><b>{b.theme}</b>{b.words.map(w=><span key={w.word} className={'p'+w.owner}>{w.owner?'✓ ':''}{w.word}</span>)}
      {b.missed&&<p>{t('No new word','Kein neues Wort')}</p>}</>}
    {choosing&&option(-1,t('Back','Zurück'),true,clear)}
   </aside>
  </div>;
 }else if(mode.startsWith('memory')){
  columns=4;
  hint=mode==='memory'?t('Take turns flipping one card each. Find all eight pairs.','Deckt abwechselnd je eine Karte auf. Findet alle acht Paare.'):
   t('Flip two cards. A match earns another turn.','Decke zwei Karten auf. Bei einem Treffer bist du erneut dran.');
  body=<><p>{b.pairsFound} / 8 · {b.moves} {t('moves','Züge')}</p><div className="pair-memory">
   {b.cards.map((c,i)=>option(i,c.face||'✦',!c.face&&!b.waiting,undefined,c.matched?'matched':c.face?'shown':''))}
  </div></>;
 }else if(mode.startsWith('chess')){
  columns=promotion?1:8;
  hint=(mode==='chess'?t('Alternate white moves against the computer.','Spielt abwechselnd Weiß gegen den Computer.'):t('P1 white · P2 black','P1 Weiß · P2 Schwarz'))+'  '+b.last.join('  ');
  body=<><p>{b.check?t('Check','Schach'):t('Select a piece and its destination','Figur und Zielfeld wählen')}</p>
   {promotion?<div className="pair-options">{b.legal.map((m,i)=>m.startsWith(promotion)?option(i,glyph(m[4])):null)}
    {option(-2,t('Back','Zurück'),true,()=>{setPromotion('');setCursor(0);})}</div>:
   <div className="pair-chess">{[...b.squares].map((piece,i)=>{
    const sq=square(i),target=source+sq,moves=source?b.legal.filter(m=>m.startsWith(target)):[];
    const canSelect=b.legal.some(m=>m.startsWith(sq));
    return option(i,glyph(piece),canSelect||moves.length>0,()=>{
     if(moves.length>1){setPromotion(target);setCursor(0);}
     else if(moves.length)play(b.legal.indexOf(moves[0]));
     else setSource(source===sq?'':sq);
    },((i+Math.floor(i/8))%2?'dark ':'')+(source===sq?'picked':moves.length?'target':''),sq);
   })}</div>}
   {b.claim&&option(-1,t('Claim draw','Remis beanspruchen'))}</>;
 }else{
  const labels=de?['Einser','Zweier','Dreier','Vierer','Fünfer','Sechser','Dreierpasch','Viererpasch','Full House','Kleine Straße','Große Straße','Fivefold','Chance']:
   ['Ones','Twos','Threes','Fours','Fives','Sixes','Three of a kind','Four of a kind','Full house','Small straight','Large straight','Fivefold','Chance'];
  hint=mode==='dice'?t('Share one sheet. Alternate after each entry.','Gemeinsamer Bogen. Wechselt nach jedem Eintrag.'):
   mode==='dice-team'?'Team '+(b.scores[0]+b.scores[1])+' · '+t('AI','KI')+' '+(b.scores[2]+b.scores[3]):t('Separate sheets · P1 / P2','Getrennte Bögen · P1 / P2');
  body=<><div className="pair-options pair-dice">{option(0,t('Roll','Würfeln')+' · '+b.rollsUsed+'/3',b.canRoll)}
   {b.dice.map((die,i)=>option(i+1,die?'⚀⚁⚂⚃⚄⚅'[die-1]:'·',b.rollsUsed>0&&b.rollsUsed<3,undefined,b.held[i]?'held':''))}</div>
   <div className="pair-sheet">{b.boxes.map((box,i)=>option(6+i,<><span>{labels[i]}</span><b>{box.first??'–'}{mode!=='dice'&&' / '+(box.second??'–')}</b>
    <em>{box.preview===null?'':'+'+box.preview}</em></>,box.preview!==null))}</div></>;
 }
 const resultLabel:Record<string,string>={first:players[0].name+' '+t('wins','gewinnt'),second:players[1].name+' '+t('wins','gewinnt'),
  draw:t('Draw','Unentschieden'),won:t('Team victory','Team gewonnen'),lost:t('Team defeated','Team verloren'),complete:t('Game complete','Partie beendet')};
 return <div className="pair-table" style={{'--turn':players[index].color} as CSSProperties}>
  <div className="pair-status">{players.map((p,i)=><strong key={i} data-active={!result&&i===index}>{p.name}
    {b.scores?.length>1&&' · '+b.scores[i]}</strong>)}
   <span role="status">{result?resultLabel[result]:players[index].name+' · '+t('Your turn','Am Zug')}{mode==='dice'&&' · '+b.scores[0]}</span></div>
  <p>{hint}</p>{body}
  {result?<button className="pair-again" onClick={replay}>{t('Play again','Noch einmal')}</button>:
   <footer>{t('Click or navigate','Klicken oder navigieren')} · P1 WASD / F · P2 ↑↓←→ / Enter · Controller ✚ / A</footer>}
 </div>;
}
