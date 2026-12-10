import {useEffect,useRef,useState} from 'react';
import type {CSSProperties} from 'react';
import {chessDifficulties,chessReply,index,square} from './chessBridge';
import type {ChessAction,ChessDifficulty,ChessState} from './chessBridge';
import {LoungePreview} from './LoungePreview';
import './chess.css';
type Language='en'|'de';
type Fields={uci?:string;difficulty?:ChessDifficulty};
export function useChessCommands(state:ChessState|null,language:Language){
 const latest=useRef(state);latest.current=state;
 const request=useRef<string|null>(null);
 const [pending,setPending]=useState(false),[error,setError]=useState('');
 const de=language==='de';
 useEffect(()=>{
  const webview=window.chrome?.webview;
  function handler(event:MessageEvent){
   const reply=chessReply(event.data);if(!reply||reply.requestId!==request.current)return;
   request.current=null;setPending(false);
   setError(reply.success?'':reply.message==='stale'?(de?'Spielstand aktualisiert.':'Position refreshed.'):(de?'Dieser Zug ist nicht möglich.':'This action is not available.'));
  }
  webview?.addEventListener('message',handler);return()=>webview?.removeEventListener('message',handler);
 },[de]);
 useEffect(()=>{if(!pending)return;
  const timer=window.setTimeout(()=>{request.current=null;setPending(false);setError(de?'Spielstand wird neu geladen.':'Refreshing match.');window.chrome?.webview?.postMessage({type:'lounge.ready',version:1});},15000);
  return()=>window.clearTimeout(timer);
 },[pending,de]);
 function send(action:ChessAction,fields:Fields={}){
  const s=latest.current;if(!s||request.current||!window.chrome?.webview)return false;
  const requestId=crypto.randomUUID();request.current=requestId;setPending(true);setError('');
  window.chrome.webview.postMessage({type:'lounge.chess.command',version:1,session:s.session,expectedRevision:s.revision,requestId,action,...fields});
  return true;
 }
 const ai=state?.screen==='game'&&state.result==='playing'&&!state.white;
 useEffect(()=>{if(!ai||pending)return;const timer=window.setTimeout(()=>send('chess.ai'),420);return()=>window.clearTimeout(timer);},[ai,pending,state?.revision,state?.session]);
 return {send,pending,error};
}
type Commands=ReturnType<typeof useChessCommands>;
const names={easy:['Easy','Leicht'],normal:['Normal','Normal'],hard:['Hard','Schwer'],expert:['Expert','Experte']};
const detail={easy:['A relaxed introduction','Ein entspannter Einstieg'],normal:['A balanced opponent','Ein ausgewogener Gegner'],hard:['Tactical calculation','Taktische Berechnung'],expert:['Deepest local search','Tiefste lokale Suche']};
const labels:Record<string,[string,string]>={p:['pawn','Bauer'],r:['rook','Turm'],n:['knight','Springer'],b:['bishop','Läufer'],q:['queen','Dame'],k:['king','König']};
const silhouettes:Record<string,string>={
 p:'M19 48H45L42 42Q37 39 36 31H28Q27 39 22 42Z M32 12a9 9 0 1 0 0 18 9 9 0 1 0 0-18Z',
 r:'M19 48H45L42 41 39 25 45 21V10H39V16H35V10H29V16H25V10H19V21L25 25 22 41Z',
 n:'M19 48H45L43 40Q49 21 32 12L27 6 23 16 13 27 17 34 27 29Q22 34 22 41Z',
 b:'M18 48H46L42 41Q35 36 36 30Q46 22 32 8Q18 22 28 30Q29 36 22 41Z M32 4a3 3 0 1 0 0 6 3 3 0 1 0 0-6Z',
 q:'M18 48H46L42 41 39 28 48 11 38 18 32 7 26 18 16 11 25 28 22 41Z M15 5a4 4 0 1 0 0 8 4 4 0 1 0 0-8Z M49 5a4 4 0 1 0 0 8 4 4 0 1 0 0-8Z M32 2a4 4 0 1 0 0 8 4 4 0 1 0 0-8Z',
 k:'M18 48H46L42 41 37 28Q51 11 35 17V12H43V7H35V1H29V7H21V12H29V17Q13 11 27 28L22 41Z',
};
export function ChessPiece({piece}:{piece:string}){
 const k=piece.toLowerCase(),white=piece===piece.toUpperCase();
 return <svg className={'chess-piece '+(white?'ivory':'onyx')} viewBox="0 0 64 64" aria-hidden="true">
  <ellipse cx="32" cy="56" rx="22" ry="5" fill="#061611" opacity=".3"/>
  <g fill={white?'#f4e5c4':'#233e38'} stroke={white?'#886f45':'#b49a65'} strokeWidth="1.5" strokeLinejoin="round">
   <path d="M16 48H48L51 53V57H13V53Z"/><path d={silhouettes[k]??''}/>
   <path d="M19 47H45M17 53H47" fill="none" stroke={white?'#c3a576':'#c4a46a'}/>
   {k==='n'&&<><circle cx="23" cy="23" r="2" fill={white?'#493822':'#f3d9a1'}/><path d="M32 17Q45 26 36 41" fill="none"/></>}
   {k==='b'&&<path d="M34 14L27 24" fill="none" strokeWidth="2.5"/>}
  </g>
 </svg>;
}
const reasons:Record<string,[string,string]>={checkmate:['Checkmate','Schachmatt'],stalemate:['Stalemate','Patt'],material:['Insufficient mating material','Unzureichendes Mattmaterial'],'75-move':['75-move rule','75-Züge-Regel'],'50-move':['50-move rule','50-Züge-Regel'],fivefold:['Fivefold repetition','Fünffache Stellungswiederholung'],threefold:['Threefold repetition','Dreifache Stellungswiederholung'],resigned:['Resignation','Aufgabe']};
export function ChessScreen({state:s,language,commands:c,animations}:{state:ChessState;language:Language;commands:Commands;animations:boolean}){
 const de=language==='de',l=(en:string,ger:string)=>de?ger:en;
 const [difficulty,setDifficulty]=useState<ChessDifficulty>(s.difficulty);
 const [selected,setSelected]=useState(''),[promotion,setPromotion]=useState<string[]>([]),[claimNext,setClaimNext]=useState(false),[confirm,setConfirm]=useState<'new'|'resign'|null>(null);
 const moveList=useRef<HTMLDivElement>(null);
 useEffect(()=>{setSelected('');setPromotion([]);setClaimNext(false);setConfirm(null);},[s.revision,s.screen]);
 useEffect(()=>{if(moveList.current)moveList.current.scrollTop=moveList.current.scrollHeight;},[s.moves.length,s.screen]);
 const last=s.moves.at(-1),finished=s.result!=='playing',locked=c.pending||!s.white||finished;
 const legal=claimNext?s.claimMoves:s.legal;
 const choose=(uci:string)=>{if(c.send(claimNext?'chess.claim':'chess.move',{uci})){setSelected('');setPromotion([]);setClaimNext(false);}};
 function click(sq:string){
  if(locked||promotion.length)return;
  const matches=legal.filter(m=>m.slice(0,2)===selected&&m.slice(2,4)===sq);
  if(matches.length>1){setPromotion(matches);return;}if(matches.length===1){choose(matches[0]);return;}
  const piece=s.board[index(sq)];
  setSelected(piece&&piece!=='.'&&piece===piece.toUpperCase()&&legal.some(m=>m.startsWith(sq))?(selected===sq?'':sq):'');
 }
 const title=s.result==='win'?l('Victory','Sieg'):s.result==='loss'?l('Defeat','Niederlage'):l('Draw','Remis');
 const reason=reasons[s.reason]?.[de?1:0]??'';
 const start=()=>{if(s.hasSaved)setConfirm('new');else c.send('chess.new',{difficulty});};
 const metrics=<div className="chess-metrics"><span><small>{l('Played','Partien')}</small><b>{s.games}</b></span><span><small>{l('Wins','Siege')}</small><b>{s.wins}</b></span><span><small>{l('Draws','Remis')}</small><b>{s.draws}</b></span><span><small>Mastery</small><b>{s.mastery} MP</b></span></div>;
 return <section className="chess-room" data-screen={s.screen} data-testid="midnight-chess" data-motion={animations}>
  <header className="chess-heading"><div><small>THE MIDNIGHT CLUB · STRATEGY</small><h1>Midnight Chess</h1><p>{l('Every move is a decision.','Jeder Zug ist eine Entscheidung.')}</p></div><div className="chess-seal"><ChessPiece piece="N"/></div></header>
  {s.screen==='menu'?<div className="chess-menu-layout">
   <div className="chess-menu-art"><LoungePreview id="chess" format="featured"/><div><small>THE STRATEGY CHAMBER</small><h2>{l('Think ahead.','Denke voraus.')}</h2><p>{l('Classic chess. Offline. No stakes.','Klassisches Schach. Offline. Ohne Einsatz.')}</p></div></div>
   <div className="chess-panel chess-menu-actions">{metrics}
    <button className="chess-primary" disabled={!s.hasSaved||c.pending} onClick={()=>c.send('chess.resume')}>{l('Continue game','Spiel fortsetzen')} <span>→</span></button>
    <h2>{l('New game','Neues Spiel')}</h2><p>{l('Choose your opponent. You play White.','Wähle deinen Gegner. Du spielst Weiß.')}</p>
    <div className="chess-difficulties">{chessDifficulties.map((d,i)=><button key={d} disabled={c.pending} aria-pressed={difficulty===d} onClick={()=>setDifficulty(d)}><small>{String(i+1).padStart(2,'0')}</small><strong>{names[d][de?1:0]}</strong><span>{detail[d][de?1:0]}</span></button>)}</div>
    <button className="chess-primary" disabled={c.pending} onClick={start}>{l('Start match','Partie starten')} <span>→</span></button>
    <p role="status" className="chess-error">{c.error}</p>
   </div>
  </div>:<div className="chess-play-layout">
   <div className="chess-panel chess-side"><div className="chess-player"><ChessPiece piece="k"/><div><small>BLACK · AI</small><h2>{l('The Club','Der Club')}</h2><p>{names[s.difficulty][de?1:0]}</p></div></div>
    <div className="chess-captured">{s.moves.filter((m,i)=>i%2===1&&m.captured!=='.').map((m,i)=><ChessPiece key={i} piece={m.captured}/>)}</div>
    <div className="chess-turn" data-check={s.check} data-result={s.result} role="status"><small>{finished?l('MATCH COMPLETE','PARTIE BEENDET'):l('CURRENT TURN','AM ZUG')}</small><strong>{finished?title:s.check?(s.white?l('Check!','Schach!'):l('AI in check','KI im Schach')):s.white?l('Your move','Dein Zug'):l('AI thinking…','KI denkt…')}</strong><span>{finished?reason:s.white?l('White to move','Weiß am Zug'):l('Black to move','Schwarz am Zug')}</span></div>
    <div className="chess-player"><ChessPiece piece="K"/><div><small>WHITE · YOU</small><h2>{l('You','Du')}</h2><p>{l('Your side','Deine Seite')}</p></div></div>
    <div className="chess-captured">{s.moves.filter((m,i)=>i%2===0&&m.captured!=='.').map((m,i)=><ChessPiece key={i} piece={m.captured}/>)}</div>
    {!finished&&<><button disabled={c.pending} onClick={()=>setConfirm('resign')}>{l('Resign','Aufgeben')}</button>{s.claim&&<button disabled={locked} onClick={()=>c.send('chess.claim')}>{l('Claim draw','Remis beanspruchen')}</button>}{!s.claim&&s.claimMoves.length>0&&<button disabled={locked} aria-pressed={claimNext} onClick={()=>{setClaimNext(v=>!v);setSelected('');}}>{claimNext?l('Cancel draw claim','Remisanspruch abbrechen'):l('Claim with next move','Remis mit nächstem Zug')}</button>}</>}
   </div>
   <div className="chess-table"><div className="chess-board" role="group" aria-label={l('Chess board','Schachbrett')}>
    {Array.from({length:64},(_,i)=>{const sq=square(i),piece=s.board[i],target=legal.some(m=>m.startsWith(selected)&&selected.length===2&&m.slice(2,4)===sq),moving=last?.uci.slice(2,4)===sq&&animations;
      const from=moving&&last?index(last.uci.slice(0,2)):i;
      return <button key={sq} type="button" className={'chess-square '+((Math.floor(i/8)+i%8)%2?'dark':'light')} data-square={sq} data-selected={selected===sq} data-target={target} data-last={last?.uci.slice(0,2)===sq||last?.uci.slice(2,4)===sq} data-check={s.check&&s.king===sq} aria-label={sq+(piece&&piece!=='.'?' '+labels[piece.toLowerCase()]?.[de?1:0]:'')} aria-disabled={locked} onClick={()=>click(sq)}>
       {i%8===0&&<small className="chess-rank">{8-Math.floor(i/8)}</small>}{i>=56&&<small className="chess-file">{sq[0]}</small>}
       {piece&&piece!=='.'&&<span key={moving?s.moves.length+'-'+piece:piece} className={'chess-piece-wrap'+(moving?' chess-slide':'')} style={{'--mx':((from%8)-(i%8))*100+'%','--my':(Math.floor(from/8)-Math.floor(i/8))*100+'%'} as CSSProperties}><ChessPiece piece={piece}/></span>}
       {target&&<span className={'chess-target'+(piece!=='.'?' occupied':'')}/>}
      </button>})}
   </div><div className="chess-table-foot"><span>{l('Saved after every move','Nach jedem Zug gespeichert')}</span><span>✦ THE MIDNIGHT CLUB</span></div></div>
   <div className="chess-panel chess-history"><small>{l('THE MATCH','DIE PARTIE')}</small><h2>{l('Move history','Zugverlauf')}</h2><div className="chess-history-head"><span>#</span><span>{l('White','Weiß')}</span><span>{l('Black','Schwarz')}</span></div>
    <div className="chess-moves" ref={moveList}>{Array.from({length:Math.ceil(s.moves.length/2)},(_,i)=><div key={i}><span>{i+1}.</span><b>{s.moves[i*2]?.san}</b><b>{s.moves[i*2+1]?.san??'—'}</b></div>)}</div>
    {last&&<p>{l('Last move','Letzter Zug')}: <b>{last.san}</b></p>}<p role="status" className="chess-error">{c.error}</p>
    {finished&&<button className="chess-primary" disabled={c.pending} onClick={()=>c.send('chess.menu')}>{l('Back to menu','Zurück zum Menü')}</button>}
   </div>
  </div>}
  {promotion.length>0&&<div className="chess-overlay"><div className="chess-modal" role="dialog" aria-modal="true" aria-label={l('Promotion','Bauernumwandlung')}><h2>{l('Promote your pawn','Wandle deinen Bauern um')}</h2><div className="chess-promotion">{promotion.map(m=><button key={m} onClick={()=>choose(m)}><ChessPiece piece={m[4].toUpperCase()}/><span>{labels[m[4]][de?1:0]}</span></button>)}</div><button onClick={()=>setPromotion([])}>{l('Cancel','Abbrechen')}</button></div></div>}
  {confirm&&<div className="chess-overlay"><div className="chess-modal" role="dialog" aria-modal="true" aria-label={l('Confirm','Bestätigen')}><h2>{confirm==='new'?l('Replace saved game?','Gespeicherte Partie ersetzen?'):l('Resign this match?','Diese Partie aufgeben?')}</h2><p>{l('The current game will count as a loss.','Die laufende Partie wird als Niederlage gewertet.')}</p><button className="chess-primary" onClick={()=>{c.send(confirm==='new'?'chess.new':'chess.resign',confirm==='new'?{difficulty}:{});setConfirm(null);}}>{l('Confirm','Bestätigen')}</button><button onClick={()=>setConfirm(null)}>{l('Cancel','Abbrechen')}</button></div></div>}
  {s.screen==='game'&&finished&&<div className="chess-result" data-result={s.result} role="status"><span>✦</span><div><small>{reason}</small><h2>{title}</h2><p>{l('Your result has been recorded.','Dein Ergebnis wurde gespeichert.')}</p></div><div><small>{l('Moves','Züge')}</small><b>{Math.ceil(s.moves.length/2)}</b></div><div><small>Mastery</small><b>{s.mastery} MP</b></div><button className="chess-primary" disabled={c.pending} onClick={()=>c.send('chess.menu')}>{l('Continue','Weiter')} →</button></div>}
 </section>;
}
