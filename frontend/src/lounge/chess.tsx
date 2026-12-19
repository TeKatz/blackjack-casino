import {useEffect,useRef,useState} from 'react';
import type {CSSProperties} from 'react';
import {chessDifficulties,chessReply,index,square} from './chessBridge';
import type {ChessAction,ChessDifficulty,ChessState} from './chessBridge';
import {LoungePreview} from './LoungePreview';
import {ChessPiece,boardStyle} from '../lobby/BoutiqueCosmetics';
export {ChessPiece} from '../lobby/BoutiqueCosmetics';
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
 const ai=state?.screen==='game'&&!state.duel&&state.result==='playing'&&!state.white;
 useEffect(()=>{if(!ai||pending)return;const timer=window.setTimeout(()=>send('chess.ai'),420);return()=>window.clearTimeout(timer);},[ai,pending,state?.revision,state?.session]);
 return {send,pending,error};
}
type Commands=ReturnType<typeof useChessCommands>;
const names={easy:['Easy','Leicht'],normal:['Normal','Normal'],hard:['Hard','Schwer'],expert:['Expert','Experte']};
const detail={easy:['A relaxed introduction','Ein entspannter Einstieg'],normal:['A balanced opponent','Ein ausgewogener Gegner'],hard:['Tactical calculation','Taktische Berechnung'],expert:['Deepest local search','Tiefste lokale Suche']};
const labels:Record<string,[string,string]>={p:['pawn','Bauer'],r:['rook','Turm'],n:['knight','Springer'],b:['bishop','Läufer'],q:['queen','Dame'],k:['king','König']};
const reasons:Record<string,[string,string]>={checkmate:['Checkmate','Schachmatt'],stalemate:['Stalemate','Patt'],material:['Insufficient mating material','Unzureichendes Mattmaterial'],'75-move':['75-move rule','75-Züge-Regel'],'50-move':['50-move rule','50-Züge-Regel'],fivefold:['Fivefold repetition','Fünffache Stellungswiederholung'],threefold:['Threefold repetition','Dreifache Stellungswiederholung'],resigned:['Resignation','Aufgabe']};
export function ChessScreen({state:s,language,commands:c,animations}:{state:ChessState;language:Language;commands:Commands;animations:boolean}){
 const de=language==='de',l=(en:string,ger:string)=>de?ger:en;
 const [difficulty,setDifficulty]=useState<ChessDifficulty>(s.difficulty);
 const [selected,setSelected]=useState(''),[promotion,setPromotion]=useState<string[]>([]),[claimNext,setClaimNext]=useState(false),[confirm,setConfirm]=useState<'new'|'resign'|null>(null);
 const moveList=useRef<HTMLDivElement>(null);
 useEffect(()=>{setSelected('');setPromotion([]);setClaimNext(false);setConfirm(null);},[s.revision,s.screen]);
 useEffect(()=>{if(moveList.current)moveList.current.scrollTop=moveList.current.scrollHeight;},[s.moves.length,s.screen]);
 const last=s.moves.at(-1),finished=s.result!=='playing',locked=c.pending||(!s.duel&&!s.white)||finished;
 const legal=claimNext?s.claimMoves:s.legal;
 const choose=(uci:string)=>{if(c.send(claimNext?'chess.claim':'chess.move',{uci})){setSelected('');setPromotion([]);setClaimNext(false);}};
 function click(sq:string){
  if(locked||promotion.length)return;
  const matches=legal.filter(m=>m.slice(0,2)===selected&&m.slice(2,4)===sq);
  if(matches.length>1){setPromotion(matches);return;}if(matches.length===1){choose(matches[0]);return;}
  const piece=s.board[index(sq)];
  setSelected(piece&&piece!=='.'&&legal.some(m=>m.startsWith(sq))?(selected===sq?'':sq):'');
 }
 const title=s.duel&&s.result!=='draw'?(s.result==='win'?l('White wins','Weiß gewinnt'):l('Black wins','Schwarz gewinnt')):s.result==='win'?l('Victory','Sieg'):s.result==='loss'?l('Defeat','Niederlage'):l('Draw','Remis');
 const reason=reasons[s.reason]?.[de?1:0]??'';
 const start=()=>{if(s.hasSaved)setConfirm('new');else c.send('chess.new',{difficulty});};
 const metrics=<div className="chess-metrics"><span><small>{l('Played','Partien')}</small><b>{s.games}</b></span><span><small>{l('Wins','Siege')}</small><b>{s.wins}</b></span><span><small>{l('Draws','Remis')}</small><b>{s.draws}</b></span><span><small>Mastery</small><b>{s.mastery} MP</b></span></div>;
 return <section className="chess-room" data-screen={s.screen} data-testid="midnight-chess" data-motion={animations}>
  <header className="chess-heading"><div><small>THE MIDNIGHT CLUB · STRATEGY</small><h1>Chess</h1><p>{l('Every move is a decision.','Jeder Zug ist eine Entscheidung.')}</p></div><div className="chess-seal"><ChessPiece variant={s.pieceVariant} piece="N"/></div></header>
  {s.screen==='menu'?<div className="chess-menu-layout">
   <div className="chess-menu-art"><LoungePreview id="chess" format="featured"/><div><small>THE STRATEGY CHAMBER</small><h2>{l('Think ahead.','Denke voraus.')}</h2><p>{l('Classic chess. Offline. No stakes.','Klassisches Schach. Offline. Ohne Einsatz.')}</p></div></div>
   <div className="chess-panel chess-menu-actions">{metrics}
    <button className="chess-primary" disabled={!s.hasSaved||c.pending} onClick={()=>c.send('chess.resume')}>{l('Continue game','Spiel fortsetzen')} <span>→</span></button>
    <h2>{l('New game','Neues Spiel')}</h2><p>{s.duel?l('Player 1 is White. Player 2 is Black.','Spieler 1 spielt Weiß. Spieler 2 spielt Schwarz.'):l('Choose your opponent. You play White.','Wähle deinen Gegner. Du spielst Weiß.')}</p>
    {!s.duel&&<div className="chess-difficulties">{chessDifficulties.map((d,i)=><button key={d} disabled={c.pending} aria-pressed={difficulty===d} onClick={()=>setDifficulty(d)}><small>{String(i+1).padStart(2,'0')}</small><strong>{names[d][de?1:0]}</strong><span>{detail[d][de?1:0]}</span></button>)}</div>}
    <button className="chess-primary" disabled={c.pending} onClick={start}>{l('Start match','Partie starten')} <span>→</span></button>
    <p role="status" className="chess-error">{c.error}</p>
   </div>
  </div>:<div className="chess-play-layout">
   <div className="chess-panel chess-side"><div className="chess-player"><ChessPiece variant={s.pieceVariant} piece="k"/><div><small>{s.duel?'BLACK · P2':'BLACK · AI'}</small><h2>{s.duel?l('Player 2','Spieler 2'):l('The Club','Der Club')}</h2>{!s.duel&&<p>{names[s.difficulty][de?1:0]}</p>}</div></div>
    <div className="chess-captured">{s.moves.filter((m,i)=>i%2===1&&m.captured!=='.').map((m,i)=><ChessPiece variant={s.pieceVariant} key={i} piece={m.captured}/>)}</div>
    <div className="chess-turn" data-check={s.check} data-result={s.result} role="status"><small>{finished?l('MATCH COMPLETE','PARTIE BEENDET'):l('CURRENT TURN','AM ZUG')}</small><strong>{finished?title:s.duel?(s.check?l('Check!','Schach!'):l('Your move','Dein Zug')):s.check?(s.white?l('Check!','Schach!'):l('AI in check','KI im Schach')):s.white?l('Your move','Dein Zug'):l('AI thinking…','KI denkt…')}</strong><span>{finished?reason:s.white?l('White to move','Weiß am Zug'):l('Black to move','Schwarz am Zug')}</span></div>
    <div className="chess-player"><ChessPiece variant={s.pieceVariant} piece="K"/><div><small>{s.duel?'WHITE · P1':'WHITE · YOU'}</small><h2>{s.duel?l('Player 1','Spieler 1'):l('You','Du')}</h2><p>{l('Your side','Deine Seite')}</p></div></div>
    <div className="chess-captured">{s.moves.filter((m,i)=>i%2===0&&m.captured!=='.').map((m,i)=><ChessPiece variant={s.pieceVariant} key={i} piece={m.captured}/>)}</div>
    {!finished&&<><button disabled={c.pending} onClick={()=>setConfirm('resign')}>{l('Resign','Aufgeben')}</button>{s.claim&&<button disabled={locked} onClick={()=>c.send('chess.claim')}>{l('Claim draw','Remis beanspruchen')}</button>}{!s.claim&&s.claimMoves.length>0&&<button disabled={locked} aria-pressed={claimNext} onClick={()=>{setClaimNext(v=>!v);setSelected('');}}>{claimNext?l('Cancel draw claim','Remisanspruch abbrechen'):l('Claim with next move','Remis mit nächstem Zug')}</button>}</>}
   </div>
   <div className="chess-table"><div className="chess-board" data-board-skin={s.boardVariant??"chess-board-classic"} style={boardStyle(s.boardVariant)} role="group" aria-label={l('Chess board','Schachbrett')}>
    {Array.from({length:64},(_,i)=>{const sq=square(i),piece=s.board[i],target=legal.some(m=>m.startsWith(selected)&&selected.length===2&&m.slice(2,4)===sq),moving=last?.uci.slice(2,4)===sq&&animations;
      const from=moving&&last?index(last.uci.slice(0,2)):i;
      return <button key={sq} type="button" className={'chess-square '+((Math.floor(i/8)+i%8)%2?'dark':'light')} data-square={sq} data-selected={selected===sq} data-target={target} data-last={last?.uci.slice(0,2)===sq||last?.uci.slice(2,4)===sq} data-check={s.check&&s.king===sq} aria-label={sq+(piece&&piece!=='.'?' '+labels[piece.toLowerCase()]?.[de?1:0]:'')} aria-disabled={locked} onClick={()=>click(sq)}>
       {i%8===0&&<small className="chess-rank">{8-Math.floor(i/8)}</small>}{i>=56&&<small className="chess-file">{sq[0]}</small>}
       {piece&&piece!=='.'&&<span key={moving?s.moves.length+'-'+piece:piece} className={'chess-piece-wrap'+(moving?' chess-slide':'')} style={{'--mx':((from%8)-(i%8))*100+'%','--my':(Math.floor(from/8)-Math.floor(i/8))*100+'%'} as CSSProperties}><ChessPiece variant={s.pieceVariant} piece={piece}/></span>}
       {target&&<span className={'chess-target'+(piece!=='.'?' occupied':'')}/>}
      </button>})}
   </div><div className="chess-table-foot"><span>{l('Saved after every move','Nach jedem Zug gespeichert')}</span><span>✦ THE MIDNIGHT CLUB</span></div></div>
   <div className="chess-panel chess-history"><small>{l('THE MATCH','DIE PARTIE')}</small><h2>{l('Move history','Zugverlauf')}</h2><div className="chess-history-head"><span>#</span><span>{l('White','Weiß')}</span><span>{l('Black','Schwarz')}</span></div>
    <div className="chess-moves" ref={moveList}>{Array.from({length:Math.ceil(s.moves.length/2)},(_,i)=><div key={i}><span>{i+1}.</span><b>{s.moves[i*2]?.san}</b><b>{s.moves[i*2+1]?.san??'—'}</b></div>)}</div>
    {last&&<p>{l('Last move','Letzter Zug')}: <b>{last.san}</b></p>}<p role="status" className="chess-error">{c.error}</p>
    {finished&&<button className="chess-primary" disabled={c.pending} onClick={()=>c.send('chess.menu')}>{l('Back to menu','Zurück zum Menü')}</button>}
   </div>
  </div>}
  {promotion.length>0&&<div className="chess-overlay"><div className="chess-modal" role="dialog" aria-modal="true" aria-label={l('Promotion','Bauernumwandlung')}><h2>{l('Promote your pawn','Wandle deinen Bauern um')}</h2><div className="chess-promotion">{promotion.map(m=><button key={m} onClick={()=>choose(m)}><ChessPiece variant={s.pieceVariant} piece={m[4].toUpperCase()}/><span>{labels[m[4]][de?1:0]}</span></button>)}</div><button onClick={()=>setPromotion([])}>{l('Cancel','Abbrechen')}</button></div></div>}
  {confirm&&<div className="chess-overlay"><div className="chess-modal" role="dialog" aria-modal="true" aria-label={l('Confirm','Bestätigen')}><h2>{confirm==='new'?l('Replace saved game?','Gespeicherte Partie ersetzen?'):l('Resign this match?','Diese Partie aufgeben?')}</h2><p>{l('The current game will count as a loss.','Die laufende Partie wird als Niederlage gewertet.')}</p><button className="chess-primary" onClick={()=>{c.send(confirm==='new'?'chess.new':'chess.resign',confirm==='new'?{difficulty}:{});setConfirm(null);}}>{l('Confirm','Bestätigen')}</button><button onClick={()=>setConfirm(null)}>{l('Cancel','Abbrechen')}</button></div></div>}
  {s.screen==='game'&&finished&&<div className="chess-result" data-result={s.result} role="status"><span>✦</span><div><small>{reason}</small><h2>{title}</h2><p>{l('Your result has been recorded.','Dein Ergebnis wurde gespeichert.')}</p></div><div><small>{l('Moves','Züge')}</small><b>{Math.ceil(s.moves.length/2)}</b></div><div><small>Mastery</small><b>{s.mastery} MP</b></div><button className="chess-primary" disabled={c.pending} onClick={()=>c.send('chess.menu')}>{l('Continue','Weiter')} →</button></div>}
 </section>;
}
