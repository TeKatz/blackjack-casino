import {useEffect,useMemo,useState} from 'react';
import type {CSSProperties} from 'react';
import type {StudioState,StudioIntent} from './puzzleStudioBridge';
import {lineMatches,previewMark} from './nonogramPresentation';
import './nonogramCabinet.css';

type Props={state:StudioState;language:'de'|'en';pending:boolean;error:string;command:(intent:StudioIntent)=>void};
const levelName=(level:number)=>String(level+1).padStart(2,'0');
export function NonogramScreen({state,language,pending,error,command}:Props){
 const de=language==='de',n=state.size;
 const [tool,setTool]=useState(1),[hover,setHover]=useState<number|null>(null),[confirm,setConfirm]=useState(false);
 const [preview,setPreview]=useState<{index:number;mark:number}|null>(null);
 useEffect(()=>{setHover(null);setConfirm(false);setPreview(null);setTool(1);},[state.level,state.screen]);
 useEffect(()=>{if(!pending)setPreview(null);},[pending,state.marks]);
 const select=(level:number)=>{if(!pending)command({action:'studio.select',level});};
 const rowSlots=Math.max(1,...state.rows.map(c=>c.length)),colSlots=Math.max(1,...state.columns.map(c=>c.length));
 const marks=useMemo(()=>state.marks.map((m,i)=>pending&&preview?.index===i?preview.mark:m),[state.marks,pending,preview]);
 const rowOk=state.rows.map((clue,r)=>lineMatches(marks.slice(r*n,(r+1)*n),clue));
 const colOk=state.columns.map((clue,c)=>lineMatches(Array.from({length:n},(_,r)=>marks[r*n+c]),clue));
 const matched=rowOk.filter(Boolean).length+colOk.filter(Boolean).length;
 const filled=marks.filter(m=>m===1).length;
 const names=de?['Erste Skizzen','Kleine Mosaike','Nachtmotive','Feine Muster','Meisterbilder']:['First sketches','Small mosaics','Night motifs','Fine patterns','Masterpieces'];
 const move=(index:number,value:number)=>{
  if(pending||state.finished||index<0||index>=state.marks.length)return;
  const next=previewMark(state.marks[index],value);
  if(next===state.marks[index])return;
  setPreview({index,mark:next});command({action:'studio.mark',index,mark:value});
 };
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
 return <section className="nonogram-cabinet nonogram-game" data-studio-mode="nonograms" data-studio-screen="game" data-nonogram-level={state.level} aria-busy={pending}
   onKeyDown={e=>{if(e.key==='1'||e.key==='2'||e.key==='3'){setTool(e.key==='1'?1:e.key==='2'?2:0);e.preventDefault();}}}>
  {header}
  <div className="nonogram-layout">
   <aside className="nonogram-side">
    <div className="nonogram-identity"><small>{de?'SAMMLUNG':'COLLECTION'} {Math.floor(state.level/5)+1} / 5</small><h2>{names[Math.floor(state.level/5)]}</h2><span>{de?'Level':'Level'} {levelName(state.level)} · {n} × {n}</span></div>
    <div className="nonogram-line-progress"><div><span>{de?'Passende Linien':'Matching lines'}</span><b>{matched}/{n*2}</b></div><div className="nonogram-progress-track" role="progressbar" aria-label={de?'Passende Linien':'Matching lines'} aria-valuemin={0} aria-valuemax={n*2} aria-valuenow={matched}><span style={{width:100*matched/(n*2)+'%'}}/></div></div>
    <div className="nonogram-metrics"><div><small>{de?'Züge':'Moves'}</small><strong>{state.moves}</strong></div><div><small>{de?'Hinweise':'Hints'}</small><strong>{state.hints}</strong></div><div><small>{de?'Gefüllt':'Filled'}</small><strong>{filled}</strong></div><div><small>{de?'Felder':'Cells'}</small><strong>{n*n}</strong></div></div>
    <button type="button" aria-disabled={pending} onClick={()=>{if(!pending)command({action:'studio.menu'});}}>{de?'← Levelauswahl':'← Level selection'}</button>
    <button type="button" disabled={state.finished} aria-disabled={pending||state.finished} onClick={()=>{if(!pending)command({action:'studio.hint'});}}>✧ {de?'Hinweis':'Hint'}</button>
    {confirm?<div className="nonogram-confirm"><p>{de?'Dieses Rätsel zurücksetzen?':'Reset this puzzle?'}</p><button disabled={pending} onClick={()=>{setConfirm(false);command({action:'studio.reset'});}}>{de?'Zurücksetzen':'Reset'}</button><button onClick={()=>setConfirm(false)}>{de?'Abbrechen':'Cancel'}</button></div>:<button type="button" onClick={()=>setConfirm(true)}>{de?'Neu starten':'Restart'}</button>}
    <div className="nonogram-guide"><strong>{de?'So funktioniert’s':'How to play'}</strong><p>{de?'Jede Zahl beschreibt eine zusammenhängende Gruppe gefüllter Felder. Zwischen zwei Gruppen liegt mindestens ein leeres Feld.':'Each number describes a contiguous run of filled cells. Leave at least one empty cell between runs.'}</p><p>{de?'Rechtsklick setzt ein Kreuz. Mit 1, 2 und 3 wechselst du das Werkzeug.':'Right-click to cross a cell. Press 1, 2 or 3 to switch tools.'}</p></div>
   </aside>
   <div className="nonogram-worktable">
    <div className="nonogram-tools" role="group" aria-label={de?'Werkzeuge':'Tools'}>
     {([1,2,0] as const).map((value,i)=><button type="button" key={value} aria-pressed={tool===value} onClick={()=>setTool(value)}><span className={'nonogram-tool-icon tool-'+value}>{value===1?'■':value===2?'×':'◇'}</span>{value===1?(de?'Füllen':'Fill'):value===2?(de?'Markieren':'Cross'):(de?'Radieren':'Erase')}<kbd>{i+1}</kbd></button>)}
    </div>
    {error&&<p role="status" className="studio-error">{error}</p>}
    <div className="nonogram-fit"><div className="nonogram-frame"><div className="nonogram-grid" style={{'--n':n,'--row-slots':rowSlots,'--col-slots':colSlots,'--grid-w':n+rowSlots,'--grid-h':n+colSlots} as CSSProperties} onPointerLeave={()=>setHover(null)}>
     <div className="nonogram-grid-corner"><span>{n}×{n}</span></div>
     {state.columns.map((clue,c)=><div key={'c'+c} className={'nonogram-clue column'+(colOk[c]?' matching':'')+(hover!==null&&hover%n===c?' active':'')} style={{gridColumn:c+2,gridRow:1}}>{clue.map((v,i)=><span key={i}>{v}</span>)}</div>)}
     {state.rows.map((clue,r)=><div key={'r'+r} className={'nonogram-clue row'+(rowOk[r]?' matching':'')+(hover!==null&&Math.floor(hover/n)===r?' active':'')} style={{gridRow:r+2,gridColumn:1}}>{clue.map((v,i)=><span key={i}>{v}</span>)}</div>)}
     {marks.map((m,index)=>{
      const r=Math.floor(index/n),c=index%n,active=hover!==null&&(Math.floor(hover/n)===r||hover%n===c);
      return <button key={index} type="button" data-nonogram-cell={index} className={'nonogram-square mark-'+m+(active?' axis-active':'')+((c+1)%5===0?' group-right':'')+((r+1)%5===0?' group-bottom':'')}
       style={{gridColumn:c+2,gridRow:r+2}} disabled={state.finished} aria-disabled={pending||state.finished}
       aria-label={(de?'Zeile ':'Row ')+(r+1)+', '+(de?'Spalte ':'column ')+(c+1)+', '+(m===1?(de?'gefüllt':'filled'):m===2?(de?'markiert':'crossed'):(de?'leer':'empty'))}
       onPointerEnter={()=>setHover(index)} onFocus={()=>setHover(index)} onBlur={()=>setHover(null)} onClick={()=>move(index,tool)}
       onContextMenu={e=>{e.preventDefault();move(index,2);}}>{m===2?'×':null}</button>;
     })}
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
