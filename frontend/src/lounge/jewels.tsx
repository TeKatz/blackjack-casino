import {memo,useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import type {CSSProperties,PointerEvent} from 'react';
import {adjacent,jewelReply,jewelColorGoals,defaultJewelCosmetics} from './jewelsBridge';
import {RoyalJourney} from './RoyalJourney';
import {JewelShop} from './JewelShop';
import {JewelMenuNavigation,RoyalPrestigePage} from './JewelMenu';
import type {JewelMenuPage} from './JewelMenu';
import {jewelVariantArt} from './jewelCosmeticArt';
import {PowerMark,ObstacleMark,TerrainLayers,JewelEffects,sparksPerGem,powerNames,terrainNames,shapeNames} from './jewelMechanics';
import type {JewelObstacle} from './jewelMechanics';
import type {JewelAction,JewelState,JewelFrame,Board,JewelTerrain,JewelSpecial,JewelEffect,JewelLevel,JewelCosmetics} from './jewelsBridge';
import {gemArt,gemColors,gemNames} from './royalJewelsArt';
import {RoyalJewelSound} from './royalJewelsSound';
import type {JewelSoundCue} from './royalJewelsSound';
import './jewels.css';
type Language='en'|'de';
type Fields={level?:number;from?:number;to?:number;cozy?:boolean;item?:string};
const colors=gemColors,names=gemNames;
const integer=(n:number)=>Math.max(0,Math.round(n)).toLocaleString();
export const JewelGem=memo(function JewelGem({color,glint=false,variant='classic'}:{color:number;glint?:boolean;variant?:string}){
 const src=jewelVariantArt(color,variant);
 return <span aria-hidden="true" className={'jewel-sprite'+(glint?' jewel-glint':'')} data-variant={variant} style={{'--gem-image':`url("${src}")`,'--gem-color':colors[color]} as CSSProperties}><img src={src} alt="" draggable={false}/></span>;
});
export function useJewelCommands(state:JewelState|null,language:Language,animations:boolean,sound:boolean){
 const latest=useRef(state);latest.current=state;
 const request=useRef<string|null>(null),timer=useRef<number|null>(null),timeout=useRef<number|null>(null),generation=useRef(0);
 const [pending,setPending]=useState(false),[frame,setFrame]=useState<JewelFrame|null>(null),[error,setError]=useState(''),[invalid,setInvalid]=useState<{from:number;to:number;key:number}|null>(null);
 const soundRef=useRef<RoyalJewelSound|null>(null);
 const motion=useRef(animations);motion.current=animations;
 const soundEnabled=useRef(sound);soundEnabled.current=sound;
 function playSound(cue:JewelSoundCue,chain=1){
  if(!soundEnabled.current)return;
  try{const engine=soundRef.current??(soundRef.current=new RoyalJewelSound());engine.play(cue,chain,latest.current?.cosmetics?.sound??'classic');}catch{/* audio must never interrupt the game */}
 }
 function previewSound(style:string){if(soundEnabled.current)try{(soundRef.current??(soundRef.current=new RoyalJewelSound())).preview(style);}catch{/* optional audio */}}
 function unlockSound(){if(soundEnabled.current)try{(soundRef.current??(soundRef.current=new RoyalJewelSound())).unlock();}catch{/* optional audio */}}
 useEffect(()=>{if(!sound){soundRef.current?.dispose();soundRef.current=null;}},[sound]);
 useEffect(()=>()=>{soundRef.current?.dispose();soundRef.current=null;},[state?.session]);
 const fields=useRef<Fields>({});
 const de=language==='de';
 function stop(){generation.current++;if(timer.current!==null)window.clearTimeout(timer.current);if(timeout.current!==null)window.clearTimeout(timeout.current);timer.current=timeout.current=null;request.current=null;setFrame(null);setPending(false);}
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
    const f=frames[i];setFrame(f);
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
 return {send,pending,frame,error,invalid,playSound,unlockSound,previewSound};
}
type Commands=ReturnType<typeof useJewelCommands>;
const BoardView=memo(function BoardView({board,terrain,mask,effects,treasure,removed,selected,invalid,animations,locked,onSelect,onSwap,language,cosmetics}:{board:Board;cosmetics:JewelCosmetics;terrain:JewelTerrain;mask:boolean[];effects:JewelEffect[];treasure:boolean;removed:number[];selected:number|null;invalid:Commands['invalid'];animations:boolean;locked:boolean;onSelect:(i:number)=>void;onSwap:(a:number,b:number)=>void;language:Language}){
 const removedSet=useMemo(()=>new Set(removed),[removed]);
 const particleCounts=useMemo(()=>new Map(removed.map((cell,index)=>[cell,sparksPerGem(removed.length,index)])),[removed]);
 const ref=useRef<HTMLDivElement>(null),positions=useRef(new Map<number,number>()),drag=useRef<{index:number;x:number;y:number}|null>(null),ignoreClick=useRef(false);
 useLayoutEffect(()=>{
  const previous=positions.current,next=new Map<number,number>();
  const animate=animations&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const elements=new Map<number,HTMLElement>();
  ref.current?.querySelectorAll<HTMLElement>('[data-gem]').forEach(el=>elements.set(Number(el.dataset.gem),el));
  for(let i=0;i<64;i++){
   const gem=board[i];if(!gem)continue;next.set(gem.id,i);
   const old=previous.get(gem.id),el=elements.get(gem.id);
   if(!el||old===i&&animate)continue;
   el.getAnimations().forEach(a=>a.cancel());
   if(animate&&previous.size&&old!==i){
    const dx=old===undefined?0:(old%8-i%8)*100,dy=old===undefined?-110*(1+Math.floor(i/8)):(Math.floor(old/8)-Math.floor(i/8))*100;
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
 return <div ref={ref} className="jewel-board" data-testid="jewel-board" aria-label={language==='de'?'Edelstein-Spielfeld':'Gemstone board'} data-locked={locked} data-frame={cosmetics.frame} data-effect={cosmetics.effect}>
  <div className="jewel-cells">{board.map((g,i)=><button type="button" key={i} data-cell={i} data-open={mask[i]} data-blocked={!movable(i)} data-color={g?.color} aria-label={(language==='de'?'Feld ':'Cell ')+(i+1)+(g?' '+(g.special?powerNames[g.special][language==='de'?1:0]:names[g.color][language==='de'?1:0]):'')+(terrain.chains[i]?(language==='de'?' · Kette':' · Chain'):'')} aria-pressed={selected===i} aria-disabled={locked||!movable(i)} tabIndex={movable(i)?0:-1} data-selected={selected===i} data-invalid={invalid&&(invalid.from===i||invalid.to===i)?invalid.key:undefined} onPointerDown={e=>down(e,i)} onPointerUp={up} onPointerCancel={()=>{drag.current=null;}} onClick={()=>{if(ignoreClick.current){ignoreClick.current=false;return;}if(!locked&&movable(i))onSelect(i);}}/>)}</div>
  <TerrainLayers terrain={terrain} mask={mask} treasure={treasure}/>
  <div className="jewel-pieces" aria-hidden="true">{board.map((g,i)=>g&&<div key={g.id} data-gem={g.id} data-index={i} data-special={g.special||undefined} className="jewel-piece" style={{left:i%8*12.5+'%',top:Math.floor(i/8)*12.5+'%'} as CSSProperties}><div className={'jewel-piece-inner'+(removedSet.has(i)?' jewel-shatter':'')+(selected===i?' jewel-picked':'')} style={{'--gem-color':colors[g.color]} as CSSProperties}>
  {g.special!=='treasure'&&g.special!=='crown'&&<JewelGem color={g.color} variant={cosmetics.gems[g.color]}/>}
  {g.special&&<PowerMark kind={g.special}/>}
  {animations&&(particleCounts.get(i)??0)>0&&<div className="jewel-sparks">{Array.from({length:particleCounts.get(i)??0},(_,p)=><i key={p} style={{'--angle':p*45+'deg'} as CSSProperties}/>)}</div>}</div></div>)}</div>
  {animations&&effects.length>0&&<JewelEffects effects={effects} styleName={cosmetics.effect}/>}

 </div>;
});
// Isolate frame-by-frame score updates from the board, terrain, and power effects.
const AnimatedJewelScore=memo(function AnimatedJewelScore({score,animations,active}:{score:number;animations:boolean;active:boolean}){
 const [display,setDisplay]=useState(score),current=useRef(score);
 useEffect(()=>{
  if(!animations||window.matchMedia('(prefers-reduced-motion: reduce)').matches){current.current=score;setDisplay(score);return;}
  let raf=0;const start=performance.now(),from=current.current;
  if(from===score)return;
  function step(now:number){const t=Math.min(1,(now-start)/230);const next=Math.round(from+(score-from)*(1-(1-t)**3));current.current=next;setDisplay(next);if(t<1)raf=requestAnimationFrame(step);}
  raf=requestAnimationFrame(step);return()=>cancelAnimationFrame(raf);
 },[score,animations]);
 return <strong className="jewel-score-value" data-active={active}>{integer(display)}</strong>;
});
export function JewelsScreen({state:s,commands:c,language,animations}:{state:JewelState;commands:Commands;language:Language;animations:boolean}){
 const de=language==='de',l=(en:string,ger:string)=>de?ger:en;
 const [selected,setSelected]=useState<number|null>(null),[confirm,setConfirm]=useState<{level:number;cozy:boolean}|null>(null),[assetReady,setAssetReady]=useState(false),[assetError,setAssetError]=useState(false);
 useEffect(()=>{
  let active=true;const images=gemArt.map(src=>{const img=new Image();img.src=src;return img;});
  // Decode the original art before gameplay; warm the cosmetic previews without blocking it.
  const variants=['silver','obsidian','celestial'].flatMap(style=>gemArt.map((_,color)=>{const img=new Image();img.src=jewelVariantArt(color,style);return img;}));
  void Promise.allSettled(variants.map(img=>img.decode()));
  void Promise.all(images.map(img=>img.decode())).then(()=>{if(active)setAssetReady(true);},()=>{if(active)setAssetError(true);});
  return()=>{active=false;};
 },[]);
 const [menuPage,setMenuPage]=useState<JewelMenuPage>('journey');
 const cosmetics=s.cosmetics??defaultJewelCosmetics;
 const run=s.run;
 useEffect(()=>{setSelected(null);setConfirm(null);if(s.screen==='game')setMenuPage('journey');},[s.screen,run?.level,s.session]);
 const shownScore=c.frame?.score??run?.score??0;

 const level=run?.definition??null,finished=!!run&&run.result!=='playing'&&!c.pending;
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
 function start(n:number,cozy=false){if(s.hasSaved)setConfirm({level:n,cozy});else c.send('jewels.start',{level:n,cozy});}
 return <section className="jewel-room" data-screen={s.screen} data-motion={animations}>
 <header className="jewel-heading"><div className="jewel-heading-brand"><div className="jewel-heading-emblem"><JewelGem color={1} variant={cosmetics.gems[1]}/></div><div><small>THE MIDNIGHT CLUB · MATCH & SHINE</small><h1>Midnight Jewels</h1><p>{l('A quiet collection of brilliant moments.','Eine funkelnde Auszeit.')}</p></div></div>{s.screen==='menu'?<JewelMenuNavigation page={menuPage} onChange={setMenuPage} language={language} busy={c.pending} state={s}/>:<span className="jewel-prototype">{run?.cozy?'COZY MODE · ∞':'ROYAL JOURNEY'} · {s.levels.length} LEVELS</span>}</header>
 {assetError&&<div role="alert" className="jewel-error">{l('The Royal Jewels artwork is missing. Please use a complete build.','Die Royal-Jewels-Grafiken fehlen. Bitte einen vollständigen Build verwenden.')}</div>}
 {s.screen==='menu'?<div className="jewel-menu-workspace" data-menu-page={menuPage}>
 <div className="jewel-menu-view" hidden={menuPage!=='journey'}><RoyalJourney state={s} language={language} busy={c.pending||!assetReady} onStart={start} onResume={()=>c.send('jewels.resume')}/></div>
 <div className="jewel-menu-view" hidden={menuPage!=='prestige'}><RoyalPrestigePage state={s} language={language} onShop={()=>setMenuPage('atelier')}/></div>
 <div className="jewel-menu-view" hidden={menuPage!=='atelier'}><JewelShop state={s} language={language} busy={c.pending} onEquip={item=>c.send('jewels.equip',{item})} onBack={()=>setMenuPage('journey')} onPreviewSound={c.previewSound} error={c.error}/></div>
 </div>
 :run&&level&&terrain?<div className="jewel-play" data-chapter={level.room} data-campaign-chapter={level.chapter}>
 <aside className="jewel-panel jewel-goals"><small>{level.roomName}</small><h2>{String(level.number).padStart(2,'0')} · {level.name}</h2><div className="jewel-moves"><div className="jewel-moves-track" aria-hidden="true"><span style={{width:run.cozy?'100%':(run.moves/level.moves*100)+'%'}}/></div><small>{run.cozy?'COZY MODE':l('MOVES LEFT','VERBLEIBENDE ZÜGE')}</small><strong data-low={!run.cozy&&run.moves<=5}>{run.cozy?'∞':run.moves}</strong>{run.cozy&&<span className="jewel-cozy-run-note">{l('No stars · no record','Keine Sterne · kein Rekord')}</span>}</div><h3>{l('Objectives','Levelziele')}</h3><div className="jewel-objectives">
 {level.score>0&&<div className="jewel-objective"><span>{l('Score','Punkte')}</span><strong>{integer(shownScore)} / {integer(level.score)}</strong><progress value={Math.min(shownScore,level.score)} max={level.score}/></div>}
 {jewelColorGoals(level).filter(g=>g.goal>0).map(g=><div key={g.color} className="jewel-objective"><span className="jewel-objective-gem"><JewelGem color={g.color} variant={cosmetics.gems[g.color]}/>{names[g.color][de?1:0]}</span><strong>{Math.min(collected[g.color],g.goal)} / {g.goal}</strong><progress value={Math.min(collected[g.color],g.goal)} max={g.goal}/></div>)}
 {objectives.filter(o=>o.goal>0).map(o=><div key={o.kind} className="jewel-objective" data-done={o.done>=o.goal}><span className="jewel-objective-gem"><ObstacleMark kind={o.kind}/>{terrainNames[o.kind][de?1:0]}</span><strong>{Math.min(o.done,o.goal)} / {o.goal}</strong><progress value={Math.min(o.done,o.goal)} max={o.goal}/></div>)}
 </div><button disabled={c.pending} onClick={()=>setConfirm({level:run.level,cozy:!!run.cozy})}>{l('Restart level','Level neu starten')}</button><p className="jewel-note">{l('Progress is saved after every accepted move.','Fortschritt wird nach jedem gültigen Zug gespeichert.')}</p></aside>
 <div className="jewel-table"><div className="jewel-table-cap"><span>✦</span><small>{l('THE ROYAL JEWEL TABLE','DIE KÖNIGLICHE JUWELENTAFEL')}</small><span>✦</span></div><div className="jewel-board-slot">{shownBoard.length===64&&<BoardView cosmetics={cosmetics} board={shownBoard} terrain={terrain} mask={level.mask} effects={c.frame?.effects??[]} treasure={level.treasureGoal>0} removed={c.frame?.removed??[]} selected={selected} invalid={c.invalid} animations={animations} locked={locked} onSelect={select} onSwap={swap} language={language}/>}</div><div className="jewel-table-foot"><span>{l('Match 3 or more','Mindestens 3 kombinieren')}</span><span>{level.layoutName||shapeNames[level.shape][de?1:0]} · {level.palette.length} {l('colors','Farben')}</span></div></div>
 <aside className="jewel-panel jewel-score"><small>{l('YOUR SCORE','DEINE PUNKTE')}</small><AnimatedJewelScore score={shownScore} animations={animations} active={!!c.frame?.chain}/><div className="jewel-combo" data-active={!!c.frame?.chain} key={c.frame?.kind==='clear'?c.frame.chain:'stable'}><small>{l('CASCADE','KASKADE')}</small><strong>{c.frame?.chain?('×'+c.frame.chain):'—'}</strong><span>{c.frame?.kind==='shuffle'?l('New combinations','Neue Kombinationen'):c.frame?.chain&&c.frame.chain>1?l('Brilliant!','Brillant!'):l('Build a chain','Starte eine Kette')}</span></div><div className="jewel-record"><small>{l('Best chain','Beste Kaskade')}</small><strong>×{run.bestChain}</strong></div><div className="jewel-record"><small>{l('Personal best','Persönlicher Rekord')}</small><strong>{integer(s.bestScores[run.level-1])}</strong></div>{level.number>=4&&<div className="jewel-mechanics-guide"><h3>{l('Royal powers','Königliche Kräfte')}</h3>{([{kind:'beam-h',en:'4 in a line · row/column',de:'4 in Reihe · Zeile/Spalte'},{kind:'nova',en:'T or L · blast',de:'T oder L · Explosion'},{kind:'crown',en:'5 in a line · color clear',de:'5 in Reihe · Farbe räumen'},{kind:'seal',en:'2 × 2 · seek a goal',de:'2 × 2 · Zieltreffer'}] as {kind:JewelSpecial;en:string;de:string}[]).map(p=><div key={p.kind}><PowerMark kind={p.kind}/><span><b>{powerNames[p.kind][de?1:0]}</b><small>{de?p.de:p.en}</small></span></div>)}<p>{l('Swap two powers to combine their effects.','Tausche zwei Spezialsteine für kombinierte Effekte.')}</p></div>}<p role="status" className="jewel-feedback">{c.error|| (c.pending?l('Resolving matches…','Kombinationen werden aufgelöst…'):l('Choose two adjacent gems.','Wähle zwei benachbarte Steine.'))}</p></aside>
 </div>:null}
 {confirm!==null&&<div className="jewel-overlay"><div className="jewel-dialog" role="dialog" aria-modal="true" aria-label={l('Restart level','Level neu starten')}><h2>{l('Start a new attempt?','Neuen Versuch beginnen?')}</h2><p>{l('The current attempt will be replaced. Completed rooms and stars stay saved.','Der aktuelle Versuch wird ersetzt. Abgeschlossene Räume und Sterne bleiben gespeichert.')}</p>{confirm.cozy&&<p className="jewel-cozy-run-note">{l('Cozy attempt · unlimited moves · no stars','Cozy-Versuch · unbegrenzte Züge · keine Sterne')}</p>}<button className="jewel-primary" onClick={()=>{c.send('jewels.start',confirm);setConfirm(null);}}>{l('Start','Starten')} →</button><button onClick={()=>setConfirm(null)}>{l('Cancel','Abbrechen')}</button></div></div>}
 {finished&&run&&<div className="jewel-overlay"><div className="jewel-dialog jewel-result" data-result={run.result} role="dialog" aria-modal="true" aria-label={l('Level result','Levelergebnis')}><div className="jewel-result-emblem"><JewelGem color={run.result==='win'?0:2}/></div><small>{run.result==='win'?l('LEVEL COMPLETE','LEVEL ABGESCHLOSSEN'):(run.moves===0?l('NO MOVES LEFT','KEINE ZÜGE ÜBRIG'):l('NO MOVES AVAILABLE','KEINE KOMBINATION MÖGLICH'))}</small><h2>{run.result==='win'?l('Brilliant work!','Brillante Arbeit!'):l('Try again.','Versuche es erneut.')}</h2><strong className="jewel-result-stars" data-cozy={!!run.cozy}>{run.result==='win'?(run.cozy?'✓ ∞':'★'.repeat(run.earnedStars??(run.moves>=Math.floor(level!.moves/3)?3:run.moves>=3?2:1))):'◇'}</strong>{run.cozy&&run.result==='win'&&<p className="jewel-cozy-run-note">{l('Cozy completion unlocks the next level. Stars and regular records stay unchanged.','Cozy-Abschluss schaltet das nächste Level frei. Sterne und reguläre Rekorde bleiben unverändert.')}</p>}<p className="jewel-result-room">{level?.name}</p><div className="jewel-result-metrics"><div><small>{l('Score','Punkte')}</small><strong>{integer(run.score)}</strong></div><div><small>{l('Best cascade','Beste Kaskade')}</small><strong>×{run.bestChain}</strong></div><div><small>{run.cozy?l('Moves used','Verwendete Züge'):l('Moves left','Restzüge')}</small><strong>{run.cozy?(run.movesUsed??0):run.moves}</strong></div></div>{run.result==='win'&&run.level<s.levels.length&&<button className="jewel-primary" onClick={()=>c.send('jewels.start',{level:run.level+1,cozy:!!run.cozy})}>{l('Next level','Nächstes Level')} →</button>}<button onClick={()=>c.send('jewels.start',{level:run.level,cozy:!!run.cozy})}>{l('Play again','Erneut spielen')}</button><button onClick={()=>c.send('jewels.menu')}>{l('Room selection','Raumauswahl')}</button></div></div>}
 </section>;
}
