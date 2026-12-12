import {useEffect,useMemo,useRef,useState} from 'react';
import type {LobbyMode} from '../lobbyBridge';
import {asset,at,BUILDINGS,DISTRICT_MODE_ID,groundCell,GRID,RANKS} from './districtModel';
import type {Category,Cell,Kind} from './districtModel';
import {building,build,canExpand,expand,expansionCost,initialWorld,loadWorld,metrics,placement,saveWorld,tick,unlocked} from './districtEconomy';
import type {Mode,World} from './districtEconomy';
import {boardScale,DistrictRenderer} from './districtRenderer';
import './district.css';
export function districtLobbyMode(language:'de'|'en'):LobbyMode{return {id:DISTRICT_MODE_ID,title:'Midnight District',category:language==='de'?'Entspannt':'Relaxed games',description:language==='de'?'Baue deine eigene kleine Stadt. Ganz ohne Zeitdruck.':'Build your own little city, one block at a time.',enabled:true,secondary:false};}
export function DistrictTileArt(){return <div className="district-tile" aria-hidden="true">{[0,1,2,3].map(i=><img key={i} src={asset(BUILDINGS[i],true)} alt="" draggable={false}/>)}</div>;}
type Props={language:'de'|'en';onBack:()=>void};
const categories=[{id:'residential',en:'Homes',de:'Wohnen'},{id:'commercial',en:'Business',de:'Gewerbe'},{id:'infrastructure',en:'Roads',de:'Straßen'},{id:'nature',en:'Nature',de:'Natur'}] as const;
type Pan={x:number;y:number};
const zero:Pan={x:0,y:0};
export function DistrictScreen({language,onBack}:Props){
 const t=(en:string,ger:string)=>language==='de'?ger:en;
 const [saves,setSaves]=useState(()=>({career:loadWorld('career'),sandbox:loadWorld('sandbox')}));
 const [world,setWorld]=useState<World>(()=>initialWorld('career'));
 const [playing,setPlaying]=useState(false),[paused,setPaused]=useState(false);
 const [category,setCategory]=useState<Category>('residential'),[kind,setKind]=useState<Kind|'erase'>('house-a'),[rotation,setRotation]=useState(0),[turn,setTurn]=useState(0),[zoom,setZoom]=useState(1),[pan,setPan]=useState<Pan>(zero),[hover,setHover]=useState<Cell|null>(null);
 const [status,setStatus]=useState<'loading'|'ready'|'error'>('loading');
 const [saveError,setSaveError]=useState(false),[rankNotice,setRankNotice]=useState<number|null>(null);
 const canvas=useRef<HTMLCanvasElement>(null),renderer=useRef<DistrictRenderer|null>(null),drag=useRef<{id:number;x:number;y:number}|null>(null);
 const worldRef=useRef(world);worldRef.current=world;
 const previousRank=useRef(world.rank);
 const m=useMemo(()=>metrics(world),[world]);
 const permit=hover?placement(world,hover,kind):'outside';
 const drawState=useRef({world,hover,turn,zoom,pan,kind,rotation,permit});drawState.current={world,hover,turn,zoom,pan,kind,rotation,permit};
 const redraw=()=>{const s=drawState.current;renderer.current?.render(s.world.city,s.hover,s.turn,s.zoom,s.kind==='erase',s.world.size,s.pan.x,s.pan.y,s.kind,s.rotation,s.permit==='ok');};
 useEffect(()=>{
  if(!playing||!canvas.current)return;
  const abort=new AbortController();let r:DistrictRenderer|null=null;let observer:ResizeObserver|null=null;
  setStatus('loading');
  try{r=new DistrictRenderer(canvas.current);renderer.current=r;observer=new ResizeObserver(redraw);observer.observe(canvas.current);r.load(abort.signal).then(()=>{if(!abort.signal.aborted){setStatus('ready');redraw();}}).catch(()=>{if(!abort.signal.aborted)setStatus('error');});redraw();}
  catch{setStatus('error');}
  const el=canvas.current;const lost=(event:Event)=>{event.preventDefault();setStatus('error');};el.addEventListener('webglcontextlost',lost);
  return()=>{abort.abort();observer?.disconnect();el.removeEventListener('webglcontextlost',lost);r?.dispose();renderer.current=null;drag.current=null;};
 },[playing]);
 useEffect(redraw,[world.city,world.size,hover,turn,zoom,pan,kind,rotation,permit,status]);
 useEffect(()=>{
  if(!playing||paused||status!=='ready')return;
  let last=performance.now();
  const id=window.setInterval(()=>{const now=performance.now(),seconds=(now-last)/1000;last=now;setWorld(w=>tick(w,seconds));},1000);
  return()=>window.clearInterval(id);
 },[playing,paused,status]);
 useEffect(()=>{
  if(!playing)return;
  setSaveError(!saveWorld(world));
  if(world.rank>previousRank.current&&world.mode==='career')setRankNotice(world.rank);
  previousRank.current=world.rank;
 },[world,playing]);
 useEffect(()=>{if(rankNotice===null)return;const id=window.setTimeout(()=>setRankNotice(null),5000);return()=>window.clearTimeout(id);},[rankNotice]);
 const changeZoom=(d:number)=>setZoom(v=>Math.max(.7,Math.min(3,Math.round((v+d)*10)/10)));
 const rotate=()=>setRotation(v=>(v+1)%4);
 const resetCamera=()=>{setTurn(0);setZoom(1);setPan(zero);setHover(null);};
 const begin=(mode:Mode, fresh=false)=>{
  if(fresh&&saves[mode]&&!window.confirm(t('Replace this city? This cannot be undone.','Diese Stadt ersetzen? Das kann nicht rückgängig gemacht werden.')))return;
  const next=(!fresh&&saves[mode])||initialWorld(mode);previousRank.current=next.rank;setWorld(next);setPaused(false);setRankNotice(null);setKind('house-a');setCategory('residential');setRotation(0);resetCamera();setPlaying(true);
 };
 const menu=()=>{const w=worldRef.current;setSaveError(!saveWorld(w));setSaves(old=>({...old,[w.mode]:w}));setPlaying(false);setHover(null);setRankNotice(null);};
 const cellAt=(e:{clientX:number;clientY:number})=>{const r=canvas.current?.getBoundingClientRect();return r?groundCell(e.clientX-r.left,e.clientY-r.top,r.width,r.height,turn,boardScale(r.width,r.height,zoom,world.size),world.size,pan.x,pan.y):null;};
 const updateHover=(cell:Cell|null)=>setHover(old=>old?.x===cell?.x&&old?.z===cell?.z?old:cell);
 const place=(cell:Cell|null)=>{if(status==='ready'&&cell)setWorld(old=>build(old,cell,kind,rotation));};
 const money=(n:number)=>'$'+Math.floor(n).toLocaleString(language==='de'?'de-DE':'en-US');
 const nextRank=RANKS[world.rank+1],currentRank=RANKS[world.rank];
 const selected=kind==='erase'?null:building(kind),occupied=hover&&at(world.city,hover);
 const labels={ok:t('Ready to build','Baubereit'),occupied:t('Occupied','Belegt'),outside:t('Select a plot','Feld auswählen'),empty:t('Empty plot','Leeres Feld'),locked:t('Rank locked','Rang erforderlich'),funds:t('Not enough funds','Zu wenig Kapital')};
 return <section className="district-screen" aria-label="Midnight District">
  <header className="district-header"><button type="button" onClick={()=>playing?menu():onBack()}>← {playing?t('Main menu','Hauptmenü'):t('Casino lobby','Casino-Lobby')}</button><strong>MIDNIGHT DISTRICT</strong><span className="district-muted">FOUNDATIONS · 0.2</span></header>
  {!playing?<main className="district-menu"><div><small className="district-muted">{t('YOUR CITY. YOUR PACE.','DEINE STADT. DEIN TEMPO.')}</small><h1>Midnight<br/>District</h1><p>{t('Build a quiet neighborhood and watch it grow into a city. Play with a treasury and milestones or create freely in the sandbox.','Baue ein ruhiges Viertel und sieh zu, wie daraus eine Stadt wird. Spiele mit Stadtkasse und Meilensteinen oder gestalte frei im Sandbox-Modus.')}</p><div className="district-menu-actions">{(['career','sandbox'] as const).map(mode=><div className="district-mode-choice" key={mode}><button type="button" className={mode==='career'?'district-primary':''} onClick={()=>begin(mode)}><strong>{mode==='career'?t('Career','Karriere'):t('Sandbox','Sandbox')}</strong><span>{saves[mode]?t('Continue city','Stadt fortsetzen'):t('Build a city','Stadt bauen')}</span></button>{saves[mode]&&<button type="button" onClick={()=>begin(mode,true)}>{t('New','Neu')}</button>}</div>)}<button type="button" onClick={onBack}>{t('Back to lobby','Zurück zur Lobby')}</button></div><p className="district-muted">{t('Separate autosaves for career and sandbox. The simulation pauses when you leave.','Getrennte automatische Spielstände für Karriere und Sandbox. Die Simulation pausiert beim Verlassen.')}</p>{saveError&&<p role="alert">{t('Saving failed. Check local storage.','Speichern fehlgeschlagen. Prüfe den lokalen Speicher.')}</p>}</div><div className="district-menu-art"><DistrictTileArt/></div></main>:
  <><div className="district-hud" aria-label={t('City statistics','Stadtstatistik')}><div><small>{t('Treasury','Stadtkasse')}</small><strong className="district-cash">{world.mode==='sandbox'?'∞':money(world.cash)}</strong><span>+{money(m.income)} / min</span></div><div><small>{t('Population','Einwohner')}</small><strong>{Math.floor(world.population).toLocaleString()} <em>/ {m.capacity}</em></strong><span>+{m.growth.toFixed(1)} / min</span></div><div><small>{t('Happiness','Zufriedenheit')}</small><strong>{m.happiness}%</strong><progress max={100} value={m.happiness}/></div><div><small>{t('City rank','Stadtrang')}</small><strong>{world.mode==='sandbox'?'Sandbox':currentRank[language]}</strong>{nextRank&&world.mode==='career'?<><progress max={nextRank.population} value={Math.min(nextRank.population,world.population)}/><span>{nextRank[language]} · {nextRank.population}</span></>:<span>{t('Build at your pace','Baue in deinem Tempo')}</span>}</div><button type="button" aria-pressed={paused} onClick={()=>setPaused(v=>!v)}>{paused?'▶ '+t('Resume','Fortsetzen'):'Ⅱ '+t('Pause','Pause')}</button></div>
  <main className="district-workspace"><div className="district-board"><canvas ref={canvas} tabIndex={0} aria-label={t('City building grid','Stadt-Bauraster')} onContextMenu={e=>e.preventDefault()} onPointerMove={e=>{const d=drag.current;if(d?.id===e.pointerId){const dx=e.clientX-d.x,dy=e.clientY-d.y;d.x=e.clientX;d.y=e.clientY;setPan(p=>({x:p.x+dx,y:p.y+dy}));}else updateHover(cellAt(e));}} onPointerLeave={()=>updateHover(null)} onPointerDown={e=>{if(e.button===1||e.button===2){e.preventDefault();drag.current={id:e.pointerId,x:e.clientX,y:e.clientY};e.currentTarget.setPointerCapture(e.pointerId);updateHover(null);}else if(e.button===0){const cell=cellAt(e);updateHover(cell);place(cell);}}} onPointerUp={e=>{if(drag.current?.id===e.pointerId){drag.current=null;if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);}}} onPointerCancel={()=>{drag.current=null;}} onWheel={e=>changeZoom(e.deltaY<0?.1:-.1)} onKeyDown={e=>{if(e.key.toLowerCase()==='r'){e.preventDefault();rotate();}if(e.key==='Enter'||e.key===' '){e.preventDefault();place(hover);}const moves:Record<string,Cell>={ArrowLeft:{x:-1,z:0},ArrowRight:{x:1,z:0},ArrowUp:{x:0,z:-1},ArrowDown:{x:0,z:1}};const move=moves[e.key];if(move){e.preventDefault();setHover(old=>({x:Math.min(world.size-1,Math.max(0,(old?.x??5)+move.x)),z:Math.min(world.size-1,Math.max(0,(old?.z??5)+move.z))}));}}}/>
  <div className="district-board-note">{world.size} × {world.size} · {world.city.length}/{world.size*world.size} {t('lots used','Felder belegt')}<br/><span className="district-muted">{hover?String(hover.x+1)+' / '+String(hover.z+1)+' · '+(occupied?building(occupied.kind)[language]:labels[permit]):labels.outside}</span></div>
  {rankNotice!==null&&<div className="district-rank-toast" role="status"><small>{t('CITY RANK UP','NEUER STADTRANG')}</small><strong>{RANKS[rankNotice][language]}</strong><span>{t('New building options are available.','Neue Baumöglichkeiten sind verfügbar.')}</span></div>}
  {status!=='ready'&&<div className="district-board-status" role="status">{status==='loading'?t('Loading Kenney models…','Kenney-Modelle werden geladen…'):t('Unable to load 3D graphics. Return to the main menu to retry.','3D-Grafik konnte nicht geladen werden. Kehre zum Hauptmenü zurück und versuche es erneut.')}</div>}</div>
  <aside className="district-tools"><div><h2>{t('Build catalog','Baukatalog')}</h2><span className="district-muted">{t('Roads speed up growth; greenery boosts capacity.','Straßen fördern Zuzug; Grünflächen erhöhen Wohnraum.')}</span></div><div className="district-tabs">{categories.map(c=><button type="button" key={c.id} aria-pressed={category===c.id} onClick={()=>{setCategory(c.id);const b=BUILDINGS.find(b=>b.category===c.id&&unlocked(world,b.id));if(b)setKind(b.id);}}>{c[language]}</button>)}</div>
  <div className="district-catalog">{BUILDINGS.filter(b=>b.category===category).map(b=>{const locked=!unlocked(world,b.id);return <button type="button" key={b.id} aria-pressed={kind===b.id} disabled={locked} onClick={()=>setKind(b.id)}><img src={asset(b,true)} alt=""/><span>{b[language]}</span><small>{locked?RANKS[b.rank][language]:world.mode==='sandbox'?t('Free','Gratis'):money(b.cost)}</small></button>})}<button type="button" aria-pressed={kind==='erase'} onClick={()=>setKind('erase')}><span style={{fontSize:'2em'}}>×</span>{t('Remove','Abreißen')}</button></div>
  <div className="district-selection"><strong>{selected?selected[language]:t('Demolition','Abriss')}</strong><span>{selected?(selected.capacity?selected.capacity+' '+t('housing capacity','Wohnplätze'):selected.category==='commercial'?t('Income from nearby residents','Einnahmen durch Einwohner in der Nähe'):selected.category==='nature'?t('Boosts nearby housing and happiness','Verbessert Wohnraum und Zufriedenheit'):t('Connects neighboring roads automatically','Verbindet benachbarte Straßen automatisch')):t('75% construction cost refunded in career','75 % der Baukosten werden erstattet')}</span><span>{labels[permit]}</span></div>
  <button type="button" disabled={kind==='erase'} onClick={rotate}>{t('Rotate building','Gebäude drehen')} · {rotation*90}°</button><button type="button" disabled={!canExpand(world)} onClick={()=>{setWorld(w=>expand(w));resetCamera();}}>{world.size>=24?t('Maximum land area','Maximale Fläche'):t('Expand land','Gebiet erweitern')+' · '+(world.mode==='sandbox'?t('Free','Gratis'):money(expansionCost(world)))}</button>{world.size<24&&world.mode==='career'&&<small className="district-muted">{t('Required rank: ','Benötigter Rang: ')}{RANKS[world.size===GRID?2:3][language]}</small>}
  <h2>{t('Camera','Kamera')}</h2><div className="district-camera"><button type="button" onClick={()=>setTurn(v=>(v+3)%4)}>↶ 90°</button><button type="button" onClick={()=>setTurn(v=>(v+1)%4)}>↷ 90°</button><button type="button" onClick={()=>changeZoom(-.1)}>− Zoom</button><button type="button" onClick={()=>changeZoom(.1)}>+ Zoom</button></div><button type="button" onClick={resetCamera}>{t('Reset camera','Kamera zentrieren')}</button><p className="district-muted">{t('Left click to build. Right or middle drag to pan. R rotates; scroll zooms.','Linksklick baut. Rechts/Mitteltaste ziehen verschiebt die Kamera. R dreht, Mausrad zoomt.')}</p></aside></main></>}
  <footer className="district-footer"><span>{playing?(saveError?t('Autosave failed','Autospeichern fehlgeschlagen'):t('Autosaved locally','Lokal automatisch gespeichert')):t('Independent city economy','Eigenständige Stadtwirtschaft')}</span><span className="district-muted">3D assets: Kenney · CC0</span></footer>
 </section>;
}
