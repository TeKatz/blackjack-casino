import {memo,useEffect,useMemo,useRef,useState} from 'react';
import type {CSSProperties} from 'react';
import type {StudioState,StudioIntent,StudioPaintMark} from './puzzleStudioBridge';
import {applyPaintPreview,lineMatches,previewMark,paintAcknowledged} from './nonogramPresentation';
import './nonogramCabinet.css';

type Props={state:StudioState;language:'de'|'en';pending:boolean;acknowledged?:number;error:string;command:(intent:StudioIntent)=>boolean|void};
const levelName=(level:number)=>String(level+1).padStart(2,'0');
// Cells have stable primitive props. Hover never enters React state, and
// unchanged cells do not render again when a mark is acknowledged.
const Cell=memo(function Cell({index,n,mark,de,finished}:{index:number;n:number;mark:number;de:boolean;finished:boolean}){
 const r=Math.floor(index/n),c=index%n;
 return <button type="button" data-nonogram-cell={index} className={'nonogram-square mark-'+mark+((c+1)%5===0?' group-right':'')+((r+1)%5===0?' group-bottom':'')}
  style={{gridColumn:c+2,gridRow:r+2}} disabled={finished}
  aria-label={(de?'Zeile ':'Row ')+(r+1)+', '+(de?'Spalte ':'column ')+(c+1)+', '+(mark===1?(de?'gefüllt':'filled'):mark===2?(de?'markiert':'crossed'):(de?'leer':'empty'))}>{mark===2?'×':null}</button>;
});
function cellIndex(target:EventTarget|null):number|null{
 if(!(target instanceof Element))return null;
 const cell=target.closest('[data-nonogram-cell]');
 return cell?Number(cell.getAttribute('data-nonogram-cell')):null;
}
export function NonogramScreen({state,language,pending,acknowledged=0,error,command}:Props){
 const de=language==='de',n=state.size;
 const [tool,setTool]=useState(1),[confirm,setConfirm]=useState(false);
 const [optimistic,setOptimistic]=useState<StudioPaintMark[]>([]);
 const queue=useRef<StudioPaintMark[]>([]),sent=useRef<StudioPaintMark[]>([]),sentAck=useRef(0);
 const gridRef=useRef<HTMLDivElement>(null),rowOverlay=useRef<HTMLDivElement>(null),colOverlay=useRef<HTMLDivElement>(null);
 const hovered=useRef<number|null>(null);
 const dense=n>=20;
 const highlight=(index:number|null)=>{
  if(hovered.current===index)return;
  hovered.current=index;
  const row=rowOverlay.current,col=colOverlay.current;
  if(!row||!col)return;
  row.hidden=col.hidden=index===null;
  if(index!==null){
   row.style.transform='translateY(calc(var(--cell) * '+Math.floor(index/n)+'))';
   col.style.transform='translateX(calc(var(--cell) * '+index%n+'))';
  }
 };
 const publish=()=>setOptimistic([...sent.current,...queue.current]);
 const flush=()=>{
  if(pending||sent.current.length||!queue.current.length||state.finished)return;
  const batch=queue.current.slice(0,128);
  // A busy bridge can reject dispatch synchronously. Do not remove any
  // queued marks until a request has actually been accepted.
  if(command({action:'studio.paint',marks:batch})===false)return;
  sentAck.current=acknowledged;
  sent.current=queue.current.splice(0,batch.length);
 };
 useEffect(()=>{
  queue.current=[];sent.current=[];setOptimistic([]);setConfirm(false);setTool(1);hovered.current=null;
 },[state.level,state.screen]);
 useEffect(()=>{
  // The host posts the authoritative snapshot before the matching reply.
  // Never resend an acknowledged batch, or carry speculative edits across
  // a rejected command / solved board / different puzzle.
  if(pending)return;
  if(error||state.finished){queue.current=[];sent.current=[];setOptimistic([]);return;}
  if(sent.current.length){
   // A render with pending=false is not an acknowledgement: React may
   // coalesce the busy transition or render an unrelated snapshot first.
   if(!paintAcknowledged(sentAck.current,acknowledged))return;
   sent.current=[];publish();
  }
  if(queue.current.length)flush();
 },[pending,acknowledged,state.marks,error,state.finished]);
 const busy=pending||optimistic.length>0;
 const select=(level:number)=>{if(!busy)command({action:'studio.select',level});};
 const rowSlots=Math.max(1,...state.rows.map(c=>c.length)),colSlots=Math.max(1,...state.columns.map(c=>c.length));
 const marks=useMemo(()=>state.finished?state.marks:applyPaintPreview(state.marks,optimistic),[state.marks,optimistic,state.finished]);
 const rowOk=state.rows.map((clue,r)=>lineMatches(marks.slice(r*n,(r+1)*n),clue));
 const colOk=state.columns.map((clue,c)=>lineMatches(Array.from({length:n},(_,r)=>marks[r*n+c]),clue));
 const matched=rowOk.filter(Boolean).length+colOk.filter(Boolean).length;
 const filled=marks.filter(m=>m===1).length;
 const names=de?['Erste Skizzen','Kleine Mosaike','Nachtmotive','Feine Muster','Meisterbilder']:['First sketches','Small mosaics','Night motifs','Fine patterns','Masterpieces'];
 const move=(index:number,value:number)=>{
  if(state.finished||(pending&&!sent.current.length)||index<0||index>=state.marks.length||queue.current.length+sent.current.length>=625)return;
  // Absolute target values make queued previews safe even when the previous
  // authoritative snapshot arrives before its acknowledgement.
  let previous=state.marks[index];
  for(const entry of [...sent.current,...queue.current])if(entry.index===index)previous=entry.mark;
  const next=previewMark(previous,value);
  if(next===previous)return;
  queue.current.push({index,mark:next});publish();flush();
 };
 const tools=<div className="nonogram-tools" role="group" aria-label={de?'Werkzeuge':'Tools'}>
     {([1,2,0] as const).map((value,i)=><button type="button" key={value} aria-pressed={tool===value} onClick={()=>setTool(value)}><span className={'nonogram-tool-icon tool-'+value}>{value===1?'■':value===2?'×':'◇'}</span>{value===1?(de?'Füllen':'Fill'):value===2?(de?'Markieren':'Cross'):(de?'Radieren':'Erase')}<kbd>{i+1}</kbd></button>)}
    </div>;
 const header=<header className="studio-head nonogram-head"><div><small>THE MIDNIGHT CLUB · PIXEL ATELIER</small><h1>Midnight Nonograms</h1>
   <p>{de?'Ein Bild entsteht aus Logik. Entschlüssele die Zahlen an den Rändern.':'A picture built from logic. Decode the numbers along the edges.'}</p></div>
   <div className="studio-tally"><strong>{state.completed.length}/{state.total}</strong><span>{de?'Gelöst':'Solved'}</span></div></header>;
 if(state.screen==='menu')return <section className="nonogram-cabinet nonogram-library" data-studio-mode="nonograms" data-studio-screen="menu" aria-busy={pending}>
  {header}
  <div className="nonogram-resume"><div><small>{de?'DEIN ATELIER':'YOUR ATELIER'}</small><h2>{names[Math.floor(state.level/5)]} · {levelName(state.level)}</h2><p>{de?'25 Rätsel in fünf Größen. Jeder Spielstand wird einzeln gespeichert.':'25 puzzles in five sizes. Each board is saved separately.'}</p></div>
  <button type="button" disabled={pending} onClick={()=>select(state.level)}>{de?'Letztes Rätsel öffnen':'Open last puzzle'} →</button></div>
  {error&&<p role="status" className="studio-error">{error}</p>}
  <div className="nonogram-collections">{names.map((name,g)=><section className="nonogram-collection" key={g}>
   <header><small>{de?'SAMMLUNG':'COLLECTION'} {g+1}</small><h2>{name}</h2><span>{(g+1)*5} × {(g+1)*5} · {state.completed.filter(i=>Math.floor(i/5)===g).length}/5</span></header>
   <div className="nonogram-level-list">{Array.from({length:5},(_,i)=>g*5+i).map(level=>{
    const done=state.completed.includes(level),started=state.nonogramLevels?.[level]?.started;
    return <button type="button" data-nonogram-select={level} key={level} disabled={pending} className={done?'solved':''} onClick={()=>select(level)}>
     <span className="nonogram-level-icon" aria-hidden="true">{done?'✓':started?'◐':'▦'}</span><span><strong>{de?'Level':'Level'} {levelName(level)}</strong><small>{done?(de?'Gelöst':'Solved'):started?(de?'Begonnen':'In progress'):(de?'Nicht begonnen':'New puzzle')}</small></span><b aria-hidden="true">›</b>
    </button>;
   })}</div></section>)}</div>
  <p className="nonogram-library-note">{de?'Alle Rätsel sind frei wählbar. Kein Zeitlimit – nimm dir Zeit für die Logik.':'All puzzles are unlocked. No timer — take your time with the logic.'}</p>
 </section>;
 return <section className="nonogram-cabinet nonogram-game" data-studio-mode="nonograms" data-studio-screen="game" data-nonogram-level={state.level} data-dense={dense} data-nonogram-moves={state.moves} data-nonogram-ack={acknowledged} aria-busy={busy}
   onKeyDown={e=>{if(e.key==='1'||e.key==='2'||e.key==='3'){setTool(e.key==='1'?1:e.key==='2'?2:0);e.preventDefault();}}}>
  {header}
  <div className="nonogram-layout">
   <aside className="nonogram-side">
    {dense&&<div className="nonogram-dense-brand"><small>THE MIDNIGHT CLUB · PIXEL ATELIER</small><h1>Midnight Nonograms</h1><span>{state.completed.length}/{state.total} {de?'Gelöst':'Solved'}</span></div>}
    <div className="nonogram-identity"><small>{de?'SAMMLUNG':'COLLECTION'} {Math.floor(state.level/5)+1} / 5</small><h2>{names[Math.floor(state.level/5)]}</h2><span>{de?'Level':'Level'} {levelName(state.level)} · {n} × {n}</span></div>
    <div className="nonogram-line-progress"><div><span>{de?'Passende Linien':'Matching lines'}</span><b>{matched}/{n*2}</b></div><div className="nonogram-progress-track" role="progressbar" aria-label={de?'Passende Linien':'Matching lines'} aria-valuemin={0} aria-valuemax={n*2} aria-valuenow={matched}><span style={{width:100*matched/(n*2)+'%'}}/></div></div>
    <div className="nonogram-metrics"><div><small>{de?'Züge':'Moves'}</small><strong>{state.moves}</strong></div><div><small>{de?'Hinweise':'Hints'}</small><strong>{state.hints}</strong></div><div><small>{de?'Gefüllt':'Filled'}</small><strong>{filled}</strong></div><div><small>{de?'Felder':'Cells'}</small><strong>{n*n}</strong></div></div>
    {dense&&tools}
    <button type="button" aria-disabled={busy} onClick={()=>{if(!busy)command({action:'studio.menu'});}}>{de?'← Levelauswahl':'← Level selection'}</button>
    <button type="button" disabled={state.finished} aria-disabled={busy||state.finished} onClick={()=>{if(!busy)command({action:'studio.hint'});}}>✧ {de?'Hinweis':'Hint'}</button>
    {confirm?<div className="nonogram-confirm"><p>{de?'Dieses Rätsel zurücksetzen?':'Reset this puzzle?'}</p><button disabled={busy} onClick={()=>{setConfirm(false);command({action:'studio.reset'});}}>{de?'Zurücksetzen':'Reset'}</button><button onClick={()=>setConfirm(false)}>{de?'Abbrechen':'Cancel'}</button></div>:<button type="button" onClick={()=>setConfirm(true)}>{de?'Neu starten':'Restart'}</button>}
    <div className="nonogram-guide"><strong>{de?'So funktioniert’s':'How to play'}</strong><p>{de?'Jede Zahl beschreibt eine zusammenhängende Gruppe gefüllter Felder. Zwischen zwei Gruppen liegt mindestens ein leeres Feld.':'Each number describes a contiguous run of filled cells. Leave at least one empty cell between runs.'}</p><p>{de?'Rechtsklick setzt ein Kreuz. Mit 1, 2 und 3 wechselst du das Werkzeug.':'Right-click to cross a cell. Press 1, 2 or 3 to switch tools.'}</p></div>
   </aside>
   <div className="nonogram-worktable">
    {!dense&&tools}
    {error&&<p role="status" className="studio-error">{error}</p>}
    <div className="nonogram-fit"><div className="nonogram-frame"><div className="nonogram-grid" style={{'--n':n,'--row-slots':rowSlots,'--col-slots':colSlots,'--grid-w':n+rowSlots,'--grid-h':n+colSlots} as CSSProperties} ref={gridRef} onPointerOver={e=>highlight(cellIndex(e.target))} onPointerLeave={()=>highlight(null)}
     onFocus={e=>highlight(cellIndex(e.target))} onBlur={e=>{if(!gridRef.current?.contains(e.relatedTarget))highlight(null);}}
     onClick={e=>{const index=cellIndex(e.target);if(index!==null)move(index,tool);}}
     onContextMenu={e=>{const index=cellIndex(e.target);if(index!==null){e.preventDefault();move(index,2);}}}>
     <div className="nonogram-grid-corner"><span>{n}×{n}</span></div>
     {state.columns.map((clue,c)=><div key={'c'+c} className={'nonogram-clue column'+(colOk[c]?' matching':'') } style={{gridColumn:c+2,gridRow:1}}>{clue.map((v,i)=><span key={i}>{v}</span>)}</div>)}
     {state.rows.map((clue,r)=><div key={'r'+r} className={'nonogram-clue row'+(rowOk[r]?' matching':'') } style={{gridRow:r+2,gridColumn:1}}>{clue.map((v,i)=><span key={i}>{v}</span>)}</div>)}
     {marks.map((m,index)=><Cell key={index} index={index} n={n} mark={m} de={de} finished={state.finished}/>)}
     <div ref={rowOverlay} className="nonogram-axis nonogram-axis-row" hidden aria-hidden="true"/>
     <div ref={colOverlay} className="nonogram-axis nonogram-axis-col" hidden aria-hidden="true"/>
    </div></div></div>
    <footer className="nonogram-table-foot"><span>◇ {de?'Keine Zeitbegrenzung':'No time limit'}</span><span>{de?'Automatisch gespeichert':'Automatically saved'}</span></footer>
    {state.finished&&<div className="nonogram-finish"><section role="dialog" aria-modal="true" aria-labelledby="nonogram-finish-title">
     <small>{de?'BILD ENTHÜLLT':'PICTURE REVEALED'} · {levelName(state.level)}</small>
     <div className="nonogram-picture" style={{gridTemplateColumns:'repeat('+n+',1fr)'}} aria-label={de?'Gelöstes Bild':'Completed picture'}>{state.marks.map((m,i)=><span key={i} className={m===1?'ink':''}/>)}</div>
     <h2 id="nonogram-finish-title">{de?'Ein neues Meisterstück.':'A new masterpiece.'}</h2><p>{n} × {n} · {state.completed.length}/{state.total} {de?'Rätsel gelöst':'puzzles solved'}</p>
     <div className="nonogram-finish-stats"><span>{de?'Züge':'Moves'} <b>{state.moves}</b></span><span>{de?'Hinweise':'Hints'} <b>{state.hints}</b></span></div>
     {state.hints===0&&<p className="nonogram-distinction">✧ {state.moves===state.marks.filter(m=>m!==0).length?(de?'Ohne Korrekturen':'No corrections'):(de?'Ohne Hinweise':'No hints')}</p>}
     <div className="nonogram-finish-actions">{state.level+1<state.total&&<button disabled={pending} onClick={()=>select(state.level+1)}>{de?'Nächstes Level':'Next level'} →</button>}<button disabled={pending} onClick={()=>command({action:'studio.menu'})}>{de?'Levelauswahl':'Level selection'}</button><button disabled={pending} onClick={()=>command({action:'studio.reset'})}>{de?'Erneut spielen':'Play again'}</button></div>
    </section></div>}
   </div>
  </div>
 </section>;
}
