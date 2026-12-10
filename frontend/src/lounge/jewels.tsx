import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import type {CSSProperties,PointerEvent} from 'react';
import {adjacent,jewelReply,jewelLevelCount} from './jewelsBridge';
import {PowerMark,ObstacleMark,TerrainLayers,JewelEffects,ShapePreview,powerNames,terrainNames,shapeNames} from './jewelMechanics';
import type {JewelObstacle} from './jewelMechanics';
import type {JewelAction,JewelState,JewelFrame,Board,JewelTerrain,JewelSpecial,JewelEffect,JewelLevel} from './jewelsBridge';
import {gemArt,gemColors,gemNames} from './royalJewelsArt';
import {RoyalJewelSound} from './royalJewelsSound';
import type {JewelSoundCue} from './royalJewelsSound';
import './jewels.css';
type Language='en'|'de';
type Fields={level?:number;from?:number;to?:number};
const colors=gemColors,names=gemNames;
const integer=(n:number)=>Math.max(0,Math.round(n)).toLocaleString();
export function JewelGem({color,glint=false}:{color:number;glint?:boolean}){
 return <span aria-hidden="true" className={'jewel-sprite'+(glint?' jewel-glint':'')} style={{'--gem-image':`url("${gemArt[color]}")`,'--gem-color':colors[color]} as CSSProperties}><img src={gemArt[color]} alt="" draggable={false}/></span>;
}
export function useJewelCommands(state:JewelState|null,language:Language,animations:boolean,sound:boolean){
 const latest=useRef(state);latest.current=state;
 const request=useRef<string|null>(null),timer=useRef<number|null>(null),timeout=useRef<number|null>(null),generation=useRef(0);
 const [pending,setPending]=useState(false),[frame,setFrame]=useState<JewelFrame|null>(null),[error,setError]=useState(''),[invalid,setInvalid]=useState<{from:number;to:number;key:number}|null>(null);
 const [score,setScore]=useState<number|null>(null);
 const soundRef=useRef<RoyalJewelSound|null>(null);
 const motion=useRef(animations);motion.current=animations;
 const soundEnabled=useRef(sound);soundEnabled.current=sound;
 function playSound(cue:JewelSoundCue,chain=1){
  if(!soundEnabled.current)return;
  try{const engine=soundRef.current??(soundRef.current=new RoyalJewelSound());engine.play(cue,chain);}catch{/* audio must never interrupt the game */}
 }
 function unlockSound(){if(soundEnabled.current)try{(soundRef.current??(soundRef.current=new RoyalJewelSound())).unlock();}catch{/* optional audio */}}
 useEffect(()=>{if(!sound){soundRef.current?.dispose();soundRef.current=null;}},[sound]);
 useEffect(()=>()=>{soundRef.current?.dispose();soundRef.current=null;},[state?.session]);
 const fields=useRef<Fields>({});
 const de=language==='de';
 function stop(){generation.current++;if(timer.current!==null)window.clearTimeout(timer.current);if(timeout.current!==null)window.clearTimeout(timeout.current);timer.current=timeout.current=null;request.current=null;setFrame(null);setScore(null);setPending(false);}
 useEffect(()=>{stop();setError('');setInvalid(null);return()=>{generation.current++;if(timer.current!==null)clearTimeout(timer.current);if(timeout.current!==null)clearTimeout(timeout.current);};},[state?.session]);
 useEffect(()=>{
  const webview=window.chrome?.webview;
  function handler(event:MessageEvent){
   const reply=jewelReply(event.data);if(!reply||reply.requestId!==request.current)return;
   if(timeout.current!==null)clearTimeout(timeout.current);timeout.current=null;
   if(!reply.success){
    if(reply.message==='no-match'&&fields.current.from!==undefined&&fields.current.to!==undefined){setInvalid({from:fields.current.from,to:fields.current.to,key:Date.now()});playSound('invalid');}
    setError(reply.message==='no-match'?(de?'Kein Match – kein Zug verbraucht.':'No match – no move spent.'):(de?'Aktion nicht verfügbar.':'Action unavailable.'));
    stop();return;
   }
   const frames=reply.frames;
   if(!motion.current||window.matchMedia('(prefers-reduced-motion: reduce)').matches||!frames.length){if(frames.some(f=>f.kind==='clear'))playSound('match',Math.max(1,...frames.map(f=>f.chain)));stop();return;}
   const token=++generation.current;
   function advance(i:number){
    if(token!==generation.current)return;
    if(i>=frames.length){stop();return;}
    const f=frames[i];setFrame(f);setScore(f.score);
    if(f.kind==='swap')playSound('swap');
    if(f.kind==='clear')playSound('match',Math.min(6,f.chain+(f.effects.some(e=>!e.kind.startsWith('create-'))?2:0)));
    timer.current=window.setTimeout(()=>advance(i+1),f.kind==='swap'?240:f.kind==='clear'?(f.effects.length?440:240):f.kind==='fall'?300:400);
   }
   advance(0);
  }
  webview?.addEventListener('message',handler);return()=>webview?.removeEventListener('message',handler);
 },[de]);
 function send(action:JewelAction,data:Fields={}){
  const s=latest.current;if(!s||request.current||!window.chrome?.webview)return false;
  unlockSound();
  if(action!=='jewels.swap')playSound('select');
  const id=crypto.randomUUID();request.current=id;fields.current=data;setPending(true);setError('');setInvalid(null);
  // Keep the pre-move frame visible until the receipt animation begins, even if the native final snapshot arrives first.
  if(action==='jewels.swap'&&s.run)setFrame({board:s.run.board,removed:[],score:s.run.score,collected:s.run.collected,chain:0,kind:'swap',terrain:s.run.terrain,delivered:s.run.delivered,effects:[]});
  window.chrome.webview.postMessage({type:'lounge.jewels.command',version:1,session:s.session,expectedRevision:s.revision,requestId:id,action,...data});
  timeout.current=window.setTimeout(()=>{stop();setError(de?'Spielstand wird neu geladen.':'Refreshing saved game.');window.chrome?.webview?.postMessage({type:'lounge.ready',version:1});},10000);
  return true;
 }
 return {send,pending,frame,error,invalid,score,playSound,unlockSound};
}
type Commands=ReturnType<typeof useJewelCommands>;
function BoardView({board,terrain,mask,effects,treasure,removed,selected,invalid,animations,locked,onSelect,onSwap,language}:{board:Board;terrain:JewelTerrain;mask:boolean[];effects:JewelEffect[];treasure:boolean;removed:number[];selected:number|null;invalid:Commands['invalid'];animations:boolean;locked:boolean;onSelect:(i:number)=>void;onSwap:(a:number,b:number)=>void;language:Language}){
 const [hover,setHover]=useState<number|null>(null);
 const ref=useRef<HTMLDivElement>(null),positions=useRef(new Map<number,number>()),drag=useRef<{index:number;x:number;y:number}|null>(null),ignoreClick=useRef(false);
 useLayoutEffect(()=>{
  const previous=positions.current,next=new Map<number,number>();
  for(let i=0;i<64;i++){const gem=board[i];if(!gem)continue;next.set(gem.id,i);const el=ref.current?.querySelector<HTMLElement>('[data-gem="'+gem.id+'"]');if(!el)continue;
   const old=previous.get(gem.id);
   el.getAnimations().forEach(a=>a.cancel());
   if(animations&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches&&previous.size&&old!==i){const dx=old===undefined?0:(old%8-i%8)*100,dy=old===undefined?-110*(1+Math.floor(i/8)):(Math.floor(old/8)-Math.floor(i/8))*100;
    el.animate([{transform:'translate('+dx+'%,'+dy+'%)',opacity:old===undefined?0:1},{transform:'translate(0,0)',opacity:1}],{duration:old===undefined?270:220,easing:'cubic-bezier(.15,.7,.25,1)'});
   }
  }
  positions.current=next;
 },[board,animations]);
 useLayoutEffect(()=>{
  if(!invalid||!animations||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  for(const [a,b] of [[invalid.from,invalid.to],[invalid.to,invalid.from]]){
   const el=ref.current?.querySelector<HTMLElement>('[data-index="'+a+'"]');
   const dx=(b%8-a%8)*100,dy=(Math.floor(b/8)-Math.floor(a/8))*100;
   el?.animate([{transform:'translate(0,0)'},{transform:'translate('+dx+'%,'+dy+'%)',offset:.45},{transform:'translate(0,0)'}],{duration:280,easing:'ease-in-out'});
  }
 },[invalid,animations]);
 function movable(i:number){return !!board[i]&&board[i]?.special!=='treasure'&&terrain.chains[i]===0&&terrain.marble[i]===0&&mask[i];}
 function down(e:PointerEvent<HTMLButtonElement>,i:number){if(locked||!movable(i)||e.button!==0)return;drag.current={index:i,x:e.clientX,y:e.clientY};ignoreClick.current=false;e.currentTarget.setPointerCapture(e.pointerId);}
 function up(e:PointerEvent<HTMLButtonElement>){const d=drag.current;drag.current=null;if(!d||locked)return;const x=e.clientX-d.x,y=e.clientY-d.y;if(Math.max(Math.abs(x),Math.abs(y))<12)return;ignoreClick.current=true;const j=Math.abs(x)>Math.abs(y)?d.index+(x>0?1:-1):d.index+(y>0?8:-8);if(adjacent(d.index,j)&&movable(j))onSwap(d.index,j);}
 return <div ref={ref} className="jewel-board" data-testid="jewel-board" aria-label={language==='de'?'Edelstein-Spielfeld':'Gemstone board'} data-locked={locked}>
  <div className="jewel-cells">{board.map((g,i)=><button type="button" key={i} data-cell={i} data-open={mask[i]} data-blocked={!movable(i)} data-color={g?.color} onPointerEnter={()=>{if(movable(i))setHover(i);}} onPointerLeave={()=>setHover(null)} aria-label={(language==='de'?'Feld ':'Cell ')+(i+1)+(g?' '+(g.special?powerNames[g.special][language==='de'?1:0]:names[g.color][language==='de'?1:0]):'')+(terrain.chains[i]?(language==='de'?' · Kette':' · Chain'):'')} aria-pressed={selected===i} aria-disabled={locked||!movable(i)} tabIndex={movable(i)?0:-1} data-selected={selected===i} data-invalid={invalid&&(invalid.from===i||invalid.to===i)?invalid.key:undefined} onPointerDown={e=>down(e,i)} onPointerUp={up} onPointerCancel={()=>{drag.current=null;}} onClick={()=>{if(ignoreClick.current){ignoreClick.current=false;return;}if(!locked&&movable(i))onSelect(i);}}/>)}</div>
  <TerrainLayers terrain={terrain} mask={mask} treasure={treasure}/>
  <div className="jewel-pieces" aria-hidden="true">{board.map((g,i)=>g&&<div key={g.id} data-gem={g.id} data-index={i} data-special={g.special||undefined} className="jewel-piece" style={{left:i%8*12.5+'%',top:Math.floor(i/8)*12.5+'%'} as CSSProperties}><div className={'jewel-piece-inner'+(removed.includes(i)?' jewel-shatter':'')+(selected===i?' jewel-picked':'')+(hover===i&&!locked?' jewel-hover':'')} style={{'--gem-color':colors[g.color]} as CSSProperties}>
  {g.special!=='treasure'&&g.special!=='crown'&&<JewelGem color={g.color} glint={selected===i||(hover===i&&!locked)}/>}
  {g.special&&<PowerMark kind={g.special}/>}
  {removed.includes(i)&&<div className="jewel-sparks">{Array.from({length:8},(_,p)=><i key={p} style={{'--angle':p*45+'deg'} as CSSProperties}/>)}</div>}</div></div>)}</div>
  {animations&&effects.length>0&&<JewelEffects effects={effects}/>}

 </div>;
}
export function JewelsScreen({state:s,commands:c,language,animations}:{state:JewelState;commands:Commands;language:Language;animations:boolean}){
 const de=language==='de',l=(en:string,ger:string)=>de?ger:en;
 const [selected,setSelected]=useState<number|null>(null),[confirm,setConfirm]=useState<number|null>(null),[assetReady,setAssetReady]=useState(false),[assetError,setAssetError]=useState(false);
 const [displayScore,setDisplayScore]=useState(0),displayScoreRef=useRef(0);
 const [chapter,setChapter]=useState(Math.floor((s.unlocked-1)/10)+1);
 useEffect(()=>{setChapter(Math.floor((s.unlocked-1)/10)+1);},[s.unlocked]);
 useEffect(()=>{
  let active=true;const images=gemArt.map(src=>{const img=new Image();img.src=src;return img;});
  void Promise.all(images.map(img=>img.decode())).then(()=>{if(active)setAssetReady(true);},()=>{if(active)setAssetError(true);});
  return()=>{active=false;};
 },[]);
 const run=s.run;
 useEffect(()=>{setSelected(null);setConfirm(null);},[s.screen,run?.level,s.session]);
 const shownScore=c.frame?.score??run?.score??0;
 useEffect(()=>{if(!animations||window.matchMedia('(prefers-reduced-motion: reduce)').matches){displayScoreRef.current=shownScore;setDisplayScore(shownScore);return;}let raf=0;const start=performance.now(),from=displayScoreRef.current;function step(now:number){const t=Math.min(1,(now-start)/230);const next=Math.round(from+(shownScore-from)*(1-(1-t)**3));displayScoreRef.current=next;setDisplayScore(next);if(t<1)raf=requestAnimationFrame(step);}raf=requestAnimationFrame(step);return()=>cancelAnimationFrame(raf);},[shownScore,animations]);
 const level=run?s.levels[run.level-1]:null,finished=!!run&&run.result!=='playing'&&!c.pending;
 const locked=c.pending||finished||!assetReady;
 const resultSound=useRef('');
 useEffect(()=>{
  if(!finished){resultSound.current='';return;}
  const key=s.session+':'+s.revision;
  if(resultSound.current!==key){resultSound.current=key;c.playSound(run?.result==='win'?'victory':'defeat');}
 },[finished,s.session,s.revision,run?.result]);
 const shownBoard=c.frame?.board??run?.board??[],collected=c.frame?.collected??run?.collected??[0,0,0,0,0,0];
 const terrain=c.frame?.terrain??run?.terrain,delivered=c.frame?.delivered??run?.delivered??0;
 const objectives:{kind:JewelObstacle;goal:number;done:number}[]=level&&terrain?[
  {kind:'frost',goal:level.frostGoal,done:level.frostGoal-terrain.frost.reduce((a,b)=>a+b,0)},
  {kind:'chains',goal:level.chainGoal,done:level.chainGoal-terrain.chains.reduce((a,b)=>a+b,0)},
  {kind:'marble',goal:level.marbleGoal,done:level.marbleGoal-terrain.marble.reduce((a,b)=>a+b,0)},
  {kind:'seals',goal:level.sealGoal,done:level.sealGoal-terrain.seals.reduce((a,b)=>a+b,0)},
  {kind:'treasure',goal:level.treasureGoal,done:delivered}
 ]:[];
 function canSelect(i:number){return !!shownBoard[i]&&shownBoard[i]?.special!=='treasure'&&!!terrain&&terrain.chains[i]===0&&terrain.marble[i]===0&&!!level?.mask[i];}
 function swap(a:number,b:number){if(!locked&&canSelect(a)&&canSelect(b)&&adjacent(a,b)&&c.send('jewels.swap',{from:a,to:b}))setSelected(null);}
 function select(i:number){if(locked||!canSelect(i))return;if(selected===null){c.unlockSound();c.playSound('select');setSelected(i);return;}if(selected===i){setSelected(null);return;}if(adjacent(selected,i))swap(selected,i);else {c.playSound('select');setSelected(i);}}
 function start(n:number){if(s.hasSaved)setConfirm(n);else c.send('jewels.start',{level:n});}
 return <section className="jewel-room" data-screen={s.screen} data-motion={animations}>
 <header className="jewel-heading"><div><small>THE MIDNIGHT CLUB · MATCH & SHINE</small><h1>Midnight Jewels</h1><p>{l('A quiet collection of brilliant moments.','Eine funkelnde Auszeit.')}</p></div><div className="jewel-heading-emblem"><JewelGem color={1}/></div><span className="jewel-prototype">ROYAL COLLECTION · 50 LEVELS</span></header>
 {assetError&&<div role="alert" className="jewel-error">{l('The Royal Jewels artwork is missing. Please use a complete build.','Die Royal-Jewels-Grafiken fehlen. Bitte einen vollständigen Build verwenden.')}</div>}
 {s.screen==='menu'?<div className="jewel-menu">
 <div className="jewel-hero"><div className="jewel-orbits" aria-hidden="true"><div className="jewel-display-ring"/><div className="jewel-display-ring jewel-display-inner"/>{[0,1,2,3,4,5].map((n,i)=><div key={n} className={'jewel-orbit orbit-'+i}><JewelGem color={n}/></div>)}<span className="jewel-display-seal">✦</span></div><div><small>THE JEWEL COLLECTION</small><h2>{l('Every match shines.','Jedes Match funkelt.')}</h2><p>{l('Swap adjacent gems. Match three or more, create cascades and collect your stars. No lives. No waiting.','Tausche benachbarte Steine. Bilde Reihen aus mindestens drei, löse Kaskaden aus und sammle Sterne. Keine Leben. Keine Wartezeit.')}</p></div></div>
 <div className="jewel-menu-panel"><div className="jewel-menu-top"><h2>{l('Choose a room','Wähle einen Raum')}</h2><span className="jewel-collection-progress" aria-label={l('Stars collected','Gesammelte Sterne')}>{s.stars.reduce((a,b)=>a+b,0)} / {jewelLevelCount*3} <i aria-hidden="true">★</i></span></div><button className="jewel-primary" disabled={!s.hasSaved||c.pending||!assetReady} onClick={()=>c.send('jewels.resume')}>{l('Continue game','Spiel fortsetzen')} →</button>
 <div className="jewel-chapters" aria-label={l('Campaign rooms','Kampagnenräume')}>{[1,2,3,4,5].map(room=><button key={room} data-chapter={room} data-active={chapter===room} aria-pressed={chapter===room} onClick={()=>setChapter(room)} title={s.levels[(room-1)*10].roomName}><JewelGem color={[1,2,3,4,5][room-1]}/><span>{String(room).padStart(2,'0')}</span><small>{s.stars.slice((room-1)*10,room*10).reduce((a,b)=>a+b,0)}/30 ★</small></button>)}</div>
 <div className="jewel-chapter-heading"><h3>{s.levels[(chapter-1)*10].roomName}</h3><span>{l('Levels','Level')} {(chapter-1)*10+1}–{chapter*10}</span></div>
 <div className="jewel-level-grid">{s.levels.filter(v=>v.room===chapter).map(v=><button className="jewel-level" key={v.number} data-level={v.number} data-room={v.room} data-completed={s.stars[v.number-1]>0} disabled={v.number>s.unlocked||c.pending||!assetReady} onClick={()=>start(v.number)} title={v.name}><div className="jewel-level-no">{String(v.number).padStart(2,'0')}</div><div className="jewel-level-info"><strong>{v.name}</strong><span>{v.moves} {l('moves','Züge')} · {shapeNames[v.shape][de?1:0]}</span><span className="jewel-stars">{'★'.repeat(s.stars[v.number-1])+'☆'.repeat(3-s.stars[v.number-1])}</span></div><ShapePreview mask={v.mask}/></button>)}</div>
 <p className="jewel-note">{l('Use click-to-swap or drag. Invalid swaps never consume a move.','Klicke oder ziehe zum Tauschen. Ungültige Züge kosten keinen Zug.')}</p></div></div>
 :run&&level&&terrain?<div className="jewel-play" data-chapter={level.room}>
 <aside className="jewel-panel jewel-goals"><small>{level.roomName}</small><h2>{String(level.number).padStart(2,'0')} · {level.name}</h2><div className="jewel-moves"><div className="jewel-moves-track" aria-hidden="true"><span style={{width:(run.moves/level.moves*100)+'%'}}/></div><small>{l('MOVES LEFT','VERBLEIBENDE ZÜGE')}</small><strong data-low={run.moves<=5}>{run.moves}</strong></div><h3>{l('Objectives','Levelziele')}</h3><div className="jewel-objectives">
 {level.score>0&&<div className="jewel-objective"><span>{l('Score','Punkte')}</span><strong>{integer(shownScore)} / {integer(level.score)}</strong><progress value={Math.min(shownScore,level.score)} max={level.score}/></div>}
 {[{color:1,goal:level.emeralds},{color:2,goal:level.rubies},{color:3,goal:level.sapphires}].filter(g=>g.goal>0).map(g=><div key={g.color} className="jewel-objective"><span className="jewel-objective-gem"><JewelGem color={g.color}/>{names[g.color][de?1:0]}</span><strong>{Math.min(collected[g.color],g.goal)} / {g.goal}</strong><progress value={Math.min(collected[g.color],g.goal)} max={g.goal}/></div>)}
 {objectives.filter(o=>o.goal>0).map(o=><div key={o.kind} className="jewel-objective" data-done={o.done>=o.goal}><span className="jewel-objective-gem"><ObstacleMark kind={o.kind}/>{terrainNames[o.kind][de?1:0]}</span><strong>{Math.min(o.done,o.goal)} / {o.goal}</strong><progress value={Math.min(o.done,o.goal)} max={o.goal}/></div>)}
 </div><button disabled={c.pending} onClick={()=>setConfirm(run.level)}>{l('Restart level','Level neu starten')}</button><p className="jewel-note">{l('Progress is saved after every accepted move.','Fortschritt wird nach jedem gültigen Zug gespeichert.')}</p></aside>
 <div className="jewel-table"><div className="jewel-table-cap"><span>✦</span><small>{l('THE ROYAL JEWEL TABLE','DIE KÖNIGLICHE JUWELENTAFEL')}</small><span>✦</span></div><div className="jewel-board-slot">{shownBoard.length===64&&<BoardView board={shownBoard} terrain={terrain} mask={level.mask} effects={c.frame?.effects??[]} treasure={level.treasureGoal>0} removed={c.frame?.removed??[]} selected={selected} invalid={c.invalid} animations={animations} locked={locked} onSelect={select} onSwap={swap} language={language}/>}</div><div className="jewel-table-foot"><span>{l('Match 3 or more','Mindestens 3 kombinieren')}</span><span>{shapeNames[level.shape][de?1:0]} · 8 × 8</span></div></div>
 <aside className="jewel-panel jewel-score"><small>{l('YOUR SCORE','DEINE PUNKTE')}</small><strong className="jewel-score-value" data-active={!!c.frame?.chain}>{integer(displayScore)}</strong><div className="jewel-combo" data-active={!!c.frame?.chain} key={c.frame?.kind==='clear'?c.frame.chain:'stable'}><small>{l('CASCADE','KASKADE')}</small><strong>{c.frame?.chain?('×'+c.frame.chain):'—'}</strong><span>{c.frame?.kind==='shuffle'?l('New combinations','Neue Kombinationen'):c.frame?.chain&&c.frame.chain>1?l('Brilliant!','Brillant!'):l('Build a chain','Starte eine Kette')}</span></div><div className="jewel-record"><small>{l('Best chain','Beste Kaskade')}</small><strong>×{run.bestChain}</strong></div><div className="jewel-record"><small>{l('Personal best','Persönlicher Rekord')}</small><strong>{integer(s.bestScores[run.level-1])}</strong></div>{level.number>=4&&<div className="jewel-mechanics-guide"><h3>{l('Royal powers','Königliche Kräfte')}</h3>{([{kind:'beam-h',en:'4 in a line · row/column',de:'4 in Reihe · Zeile/Spalte'},{kind:'nova',en:'T or L · blast',de:'T oder L · Explosion'},{kind:'crown',en:'5 in a line · color clear',de:'5 in Reihe · Farbe räumen'},{kind:'seal',en:'2 × 2 · seek a goal',de:'2 × 2 · Zieltreffer'}] as {kind:JewelSpecial;en:string;de:string}[]).map(p=><div key={p.kind}><PowerMark kind={p.kind}/><span><b>{powerNames[p.kind][de?1:0]}</b><small>{de?p.de:p.en}</small></span></div>)}<p>{l('Swap two powers to combine their effects.','Tausche zwei Spezialsteine für kombinierte Effekte.')}</p></div>}<p role="status" className="jewel-feedback">{c.error|| (c.pending?l('Resolving matches…','Kombinationen werden aufgelöst…'):l('Choose two adjacent gems.','Wähle zwei benachbarte Steine.'))}</p></aside>
 </div>:null}
 {confirm!==null&&<div className="jewel-overlay"><div className="jewel-dialog" role="dialog" aria-modal="true" aria-label={l('Restart level','Level neu starten')}><h2>{l('Start a new attempt?','Neuen Versuch beginnen?')}</h2><p>{l('The current attempt will be replaced. Completed rooms and stars stay saved.','Der aktuelle Versuch wird ersetzt. Abgeschlossene Räume und Sterne bleiben gespeichert.')}</p><button className="jewel-primary" onClick={()=>{c.send('jewels.start',{level:confirm});setConfirm(null);}}>{l('Start','Starten')} →</button><button onClick={()=>setConfirm(null)}>{l('Cancel','Abbrechen')}</button></div></div>}
 {finished&&run&&<div className="jewel-overlay"><div className="jewel-dialog jewel-result" data-result={run.result} role="dialog" aria-modal="true" aria-label={l('Level result','Levelergebnis')}><div className="jewel-result-emblem"><JewelGem color={run.result==='win'?0:2}/></div><small>{run.result==='win'?l('LEVEL COMPLETE','LEVEL ABGESCHLOSSEN'):(run.moves===0?l('NO MOVES LEFT','KEINE ZÜGE ÜBRIG'):l('NO MOVES AVAILABLE','KEINE KOMBINATION MÖGLICH'))}</small><h2>{run.result==='win'?l('Brilliant work!','Brillante Arbeit!'):l('Try again.','Versuche es erneut.')}</h2><strong className="jewel-result-stars">{run.result==='win'?'★'.repeat(run.moves>=level!.moves/3?3:run.moves>=3?2:1):'◇'}</strong><p className="jewel-result-room">{level?.name}</p><div className="jewel-result-metrics"><div><small>{l('Score','Punkte')}</small><strong>{integer(run.score)}</strong></div><div><small>{l('Best cascade','Beste Kaskade')}</small><strong>×{run.bestChain}</strong></div><div><small>{l('Moves left','Restzüge')}</small><strong>{run.moves}</strong></div></div>{run.result==='win'&&run.level<jewelLevelCount&&<button className="jewel-primary" onClick={()=>c.send('jewels.start',{level:run.level+1})}>{l('Next level','Nächstes Level')} →</button>}<button onClick={()=>c.send('jewels.start',{level:run.level})}>{l('Play again','Erneut spielen')}</button><button onClick={()=>c.send('jewels.menu')}>{l('Room selection','Raumauswahl')}</button></div></div>}
 </section>;
}
