import {useEffect,useState} from 'react';
import type {CSSProperties} from 'react';
import type {StudioState,StudioIntent,StudioTile} from './puzzleStudioBridge';
import './puzzleStudio.css';

function Face({tile}:{tile:StudioTile}){
 const n=tile.face;
 const group=Math.floor(n/9),value=n%9+1;
 const symbols=['●','│','萬','✦'];
 const honors=['東','南','西','北','中','發','白','梅','蘭'];
 return <span className={'studio-face face-'+group}>{group===3?<b>{honors[n%9]}</b>:<><b>{value}</b><span>{symbols[group]}</span></>}</span>;
}
export function PuzzleStudioScreen({state,language,pending,error,command}:{state:StudioState;language:'de'|'en';pending:boolean;error:string;command:(intent:StudioIntent)=>void}){
 const de=language==='de',nonogram=state.mode==='nonograms';
 const [mark,setMark]=useState(1),[selected,setSelected]=useState<number|null>(null),[confirm,setConfirm]=useState(false);
 const remaining=state.tiles.filter(t=>!t.removed).length;
 const freeCount=state.tiles.filter(t=>!t.removed&&t.free).length;
 const cleared=state.tiles.length-remaining;
 const percent=state.tiles.length?Math.round(cleared/state.tiles.length*100):0;
 useEffect(()=>{setSelected(null);setConfirm(false);},[state.mode,state.level,state.screen]);
 const choose=(i:number)=>{
  if(pending||state.finished||state.tiles[i].removed||!state.tiles[i].free)return;
  if(selected===null){setSelected(i);return;}
  if(selected===i){setSelected(null);return;}
  if(state.tiles[selected].face!==state.tiles[i].face){setSelected(i);return;}
  command({action:'studio.match',first:selected,second:i});setSelected(null);
 };
 const rows=Math.max(1,...state.rows.map(x=>x.length)),cols=Math.max(1,...state.columns.map(x=>x.length));
 const maxX=Math.max(1,...state.tiles.map(t=>t.x+1+t.z*.17)),maxY=Math.max(1,...state.tiles.map(t=>t.y+1+t.z*.17));
 const title=nonogram?'Midnight Nonograms':'Midnight Mahjong';
 const tiers=de?['Einführung','Gartenpfade','Terrassen','Mondpalast','Meistergarten']:['First steps','Garden paths','Terraces','Moon palace','Master garden'];
 const select=(level:number)=>command({action:'studio.select',level});
 if(!nonogram&&state.screen==='menu')return <section className="studio-page mahjong-library" data-studio-mode="mahjong" data-studio-screen="menu">
  <header className="studio-head"><div><small>THE MIDNIGHT CLUB · TILE GARDEN</small><h1>Midnight Mahjong</h1>
   <p>{de?'30 Bretter in fünf Kapiteln. Finde freie Paare, plane voraus und räume den Garten Stein für Stein.':'30 boards across five chapters. Find free pairs, plan ahead and clear the garden tile by tile.'}</p></div>
   <div className="studio-tally"><strong>{state.completed.length}/{state.total}</strong><span>{de?'Gelöst':'Solved'}</span></div></header>
  <div className="mahjong-resume"><div><small>{de?'DEIN SPIELSTAND':'YOUR PROGRESS'}</small><h2>{de?'Level':'Level'} {String(state.level+1).padStart(2,'0')} · {tiers[Math.floor(state.level/6)]}</h2><p>{de?'Jeder Spielstand wird separat gespeichert. Alle Level sind frei wählbar.':'Each board is saved separately. All levels are available.'}</p></div>
   <button disabled={pending} onClick={()=>select(state.level)}>{state.completed.includes(state.level)?(de?'Brett ansehen':'View board'):(de?'Weiterspielen':'Continue')} →</button></div>
  {error&&<p role="status" className="studio-error">{error}</p>}
  <div className="mahjong-chapters">{tiers.map((tier,chapter)=><section className="mahjong-chapter" key={tier}><header><div><small>{de?'KAPITEL':'CHAPTER'} {chapter+1}</small><h2>{tier}</h2></div><b>{state.completed.filter(i=>Math.floor(i/6)===chapter).length}/6</b></header>
   <div className="mahjong-level-grid">{(state.levels??[]).slice(chapter*6,chapter*6+6).map(l=><button key={l.level} data-mahjong-select={l.level} disabled={pending} className={state.completed.includes(l.level)?'completed':''} onClick={()=>select(l.level)}>
    <span className="mahjong-level-number">{String(l.level+1).padStart(2,'0')} <span>{state.completed.includes(l.level)?'✓':l.started?'◐':'◇'}</span></span>
    <strong>{l.tiles} {de?'Steine':'tiles'}</strong><small>{l.layers} {de?'Ebenen':'layers'}{l.legacy?(de?' · Alt':' · Legacy'):''}</small>
   </button>)}</div></section>)}</div>
  <p className="mahjong-library-note">{de?'Ein Stein ist frei, wenn kein anderer darüberliegt und mindestens eine Längsseite offen ist. Nicht jede mögliche Paarung führt zum Ziel.':'A tile is free when uncovered and open on at least one long side. Not every available match leads to a clear.'}</p>
 </section>;
 return <section className="studio-page" data-studio-mode={state.mode} data-studio-screen="game" data-mahjong-level={nonogram?undefined:state.level} aria-busy={pending}>
  <header className="studio-head"><div><small>THE MIDNIGHT CLUB · PUZZLE STUDIO</small><h1>{title}</h1>
   <p>{nonogram?(de?'Fülle genau die Felder, die zu den Zahlen am Rand passen.':'Fill the cells indicated by the row and column clues.'):(de?'Entferne zwei gleiche, freie Steine. Kein Stein darf darüber liegen; mindestens eine Seite muss frei sein.':'Match two identical free tiles. Nothing may cover them and at least one side must be open.')}</p></div>
   <div className="studio-tally"><strong>{state.completed.length}/{state.total}</strong><span>{de?'Gelöst':'Solved'}</span></div></header>
  <div className="studio-layout"><aside className="studio-side"><h2>{nonogram?(de?'Rätselbibliothek':'Puzzle library'):(de?'Level ':'Level ')+String(state.level+1).padStart(2,'0')}</h2>
   {!nonogram&&<><div className="mahjong-level-identity"><small>{de?'KAPITEL':'CHAPTER'} {Math.floor(state.level/6)+1} / 5</small><strong>{tiers[Math.floor(state.level/6)]}</strong><span>{de?'Brett':'Board'} {String(state.level+1).padStart(2,'0')}</span></div>
    <div className="mahjong-clear-progress"><div><span>{de?'Abgeräumt':'Cleared'}</span><b>{percent}%</b></div><div className="mahjong-progress-track" role="progressbar" aria-label={de?'Abgeräumte Steine':'Cleared tiles'} aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}><span style={{width:percent+'%'}}/></div></div>
    <div className="mahjong-board-stats"><div><small>{de?'Verbleibend':'Remaining'}</small><strong>{remaining}<span>/{state.tiles.length}</span></strong></div><div><small>{de?'Freie Steine':'Free tiles'}</small><strong>{freeCount}</strong></div></div>
    <button aria-disabled={pending} onClick={()=>{if(!pending)command({action:'studio.menu'});}}>{de?'← Levelauswahl':'← Level selection'}</button></>}
   {nonogram&&<div className="studio-levels">{Array.from({length:state.total},(_,i)=><button key={i} type="button" disabled={pending} aria-pressed={i===state.level}
    onClick={()=>command({action:'studio.select',level:i})}>{state.completed.includes(i)?'✓ ':''}{nonogram?(5*(Math.floor(i/5)+1))+'×'+(5*(Math.floor(i/5)+1))+' · '+(i%5+1):String(i+1).padStart(2,'0')}</button>)}</div>}
   <div className="studio-metrics"><span>{de?'Züge':'Moves'} <b>{state.moves}</b></span><span>{de?'Hinweise':'Hints'} <b>{state.hints}</b></span></div>
   <button type="button" disabled={state.finished||(!nonogram&&!state.hasPair)||(nonogram&&pending)} aria-disabled={pending} onClick={()=>{if(!pending)command({action:'studio.hint'});}}>{de?'Hinweis':'Hint'}</button>
   {!nonogram&&<button type="button" disabled={!state.canUndo} aria-disabled={pending||!state.canUndo} onClick={()=>{if(!pending){setSelected(null);command({action:'studio.undo'});}}}>{de?'Paar zurücknehmen':'Undo pair'}</button>}
   {confirm?<div className="studio-confirm"><span>{de?'Dieses Rätsel zurücksetzen?':'Reset this puzzle?'}</span><button disabled={pending} onClick={()=>{setConfirm(false);setSelected(null);command({action:'studio.reset'});}}>{de?'Zurücksetzen':'Reset'}</button><button onClick={()=>setConfirm(false)}>{de?'Abbrechen':'Cancel'}</button></div>:<button type="button" onClick={()=>setConfirm(true)}>{de?'Neu starten':'Restart'}</button>}
   {!nonogram&&<div className="mahjong-guide"><span aria-hidden="true">✦</span><strong>{de?'Der stille Garten':'The quiet garden'}</strong><p>{de?'Wähle zwei gleiche freie Steine. Plane mehrere Züge voraus, um verdeckte Steine freizulegen.':'Choose two identical free tiles. Plan ahead to uncover buried tiles.'}</p><div><i className="mahjong-key-free"/>{de?'Frei':'Free'} <i className="mahjong-key-blocked"/>{de?'Blockiert':'Blocked'}</div></div>}
  </aside><div className="studio-board-panel">
   {nonogram&&state.finished&&<div className="studio-result" role="status">✦ {de?'Rätsel gelöst!':'Puzzle complete!'} <button disabled={pending||state.level+1>=state.total} onClick={()=>command({action:'studio.select',level:state.level+1})}>{de?'Nächstes Rätsel':'Next puzzle'}</button>{!nonogram&&<button disabled={pending} onClick={()=>command({action:'studio.menu'})}>{de?'Levelauswahl':'Level selection'}</button>}</div>}
   {!nonogram&&!state.finished&&!state.hasPair&&<p className="studio-result" role="status">{de?'Kein freies Paar – nimm einen Zug zurück oder starte neu.':'No free pair – undo a move or restart.'}</p>}
   {error&&<p role="status" className="studio-error">{de?'Zug nicht verfügbar. Der aktuelle Stand wurde geladen.':error}</p>}
   {nonogram?<><div className="studio-toolbar">{([1,2,0] as const).map(m=><button type="button" key={m} aria-pressed={mark===m} onClick={()=>setMark(m)}>{m===1?(de?'■ Füllen':'■ Fill'):m===2?(de?'× Markieren':'× Cross'):(de?'Radieren':'Erase')}</button>)}</div>
    <div className="nonogram-scroll"><div className="nonogram-board" style={{'--n':state.size,'--row-clues':rows,'--col-clues':cols} as CSSProperties}>
    <div className="nonogram-corner"/>{state.columns.map((clue,i)=><div className="nonogram-col-clue" key={'c'+i}>{clue.map((n,j)=><span key={j}>{n}</span>)}</div>)}
    {state.rows.map((clue,r)=><div className="nonogram-row" key={r}><div className="nonogram-row-clue">{clue.map((n,j)=><span key={j}>{n}</span>)}</div>{Array.from({length:state.size},(_,c)=>{
     const index=r*state.size+c,m=state.marks[index];return <button type="button" key={c} className={'nonogram-cell mark-'+m+((c+1)%5===0?' group-right':'')+((r+1)%5===0?' group-bottom':'')}
      disabled={pending||state.finished} aria-label={(de?'Zeile ':'Row ')+(r+1)+', '+(de?'Spalte ':'column ')+(c+1)+', '+(m===1?(de?'gefüllt':'filled'):m===2?(de?'markiert':'crossed'):(de?'leer':'empty'))}
      onClick={()=>command({action:'studio.mark',index,mark})} onContextMenu={e=>{e.preventDefault();if(!pending&&!state.finished)command({action:'studio.mark',index,mark:2});}}>{m===2?'×':''}</button>;
    })}</div>)}</div></div></>:
    <><div className="mahjong-table-heading"><div><small>{de?'MIDNIGHT MAHJONG · SPIELTISCH':'MIDNIGHT MAHJONG · TABLE'}</small><strong>{tiers[Math.floor(state.level/6)]}</strong></div><span>{state.levels?.[state.level]?.layers??1} {de?'Ebenen':'layers'} · {state.tiles.length/2} {de?'Paare':'pairs'}</span></div>
    <div className="mahjong-scroll"><div className="mahjong-board" style={{'--board-w':maxX,'--board-h':maxY,'--board-ratio':maxX/maxY*.76} as CSSProperties}>
     {state.tiles.map((tile,i)=>tile.removed?null:<button type="button" key={i} disabled={!tile.free||state.finished} aria-disabled={pending||!tile.free||state.finished} aria-pressed={selected===i} data-free={tile.free}
      aria-label={(de?'Stein ':'Tile ')+(tile.face+1)+', '+(de?'Ebene ':'layer ')+(tile.z+1)+(tile.free?'':de?', blockiert':', blocked')}
      className={'mahjong-tile'+(selected===i?' selected':'')+(state.hint.includes(i)?' hinted':'')} style={{'--x':tile.x+tile.z*.17,'--y':tile.y+tile.z*.17,zIndex:tile.z+1} as CSSProperties}
      onClick={()=>choose(i)}><Face tile={tile}/></button>)}</div></div>
    <div className="mahjong-table-footer"><span>◇ {de?'Keine Zeitbegrenzung':'No time limit'}</span><span>{de?'Spielstand automatisch gespeichert':'Progress saved automatically'}</span></div>
    {state.finished&&<div className="mahjong-finish-overlay"><section className="mahjong-finish-card" role="dialog" aria-modal="true" aria-labelledby="mahjong-finish-title">
      <span className="mahjong-finish-emblem" aria-hidden="true">✦</span><small>{de?'LEVEL ABGESCHLOSSEN':'LEVEL COMPLETE'} · {String(state.level+1).padStart(2,'0')}</small>
      <h2 id="mahjong-finish-title">{de?'Der Garten ist geräumt.':'The garden is clear.'}</h2><p>{tiers[Math.floor(state.level/6)]} · {state.completed.length}/{state.total} {de?'Level gelöst':'boards solved'}</p>
      <div className="mahjong-finish-stats"><div><strong>{state.tiles.length/2}</strong><span>{de?'Paare':'Pairs'}</span></div><div><strong>{state.moves}</strong><span>{de?'Züge':'Moves'}</span></div><div><strong>{state.hints}</strong><span>{de?'Hinweise':'Hints'}</span></div></div>
      {state.hints===0&&<p className="mahjong-finish-distinction">✧ {state.moves===state.tiles.length/2?(de?'Makelloser Abschluss':'Flawless clear'):(de?'Ohne Hinweise gelöst':'Solved without hints')}</p>}
      <div className="mahjong-finish-actions">{state.level+1<state.total&&<button disabled={pending} onClick={()=>select(state.level+1)}>{de?'Nächstes Level':'Next level'} →</button>}<button disabled={pending} onClick={()=>command({action:'studio.menu'})}>{de?'Levelauswahl':'Level selection'}</button><button disabled={pending} onClick={()=>command({action:'studio.reset'})}>{de?'Erneut spielen':'Play again'}</button></div>
    </section></div>}</>}
  </div></div>
 </section>;
}
