import {useEffect,useRef,useState} from 'react';
import type {LobbyMode} from '../lobbyBridge';
import {asset,at,BUILDINGS,DISTRICT_MODE_ID,editCity,groundCell,GRID} from './districtModel';
import type {Cell,City,Kind} from './districtModel';
import {boardScale,DistrictRenderer} from './districtRenderer';
import './district.css';
export function districtLobbyMode(language:'de'|'en'):LobbyMode{return {id:DISTRICT_MODE_ID,title:'Midnight District',category:language==='de'?'Entspannt':'Relaxed games',description:language==='de'?'Baue deine eigene kleine Stadt. Ganz ohne Zeitdruck.':'Build your own little city, one block at a time.',enabled:true,secondary:false};}
export function DistrictTileArt(){return <div className="district-tile" aria-hidden="true">{[0,1,2,3].map(i=><img key={i} src={asset(BUILDINGS[i],true)} alt="" draggable={false}/>)}</div>;}
type Props={language:'de'|'en';onBack:()=>void};
export function DistrictScreen({language,onBack}:Props){
 const de=language==='de',t=(en:string,ger:string)=>de?ger:en;
 const [playing,setPlaying]=useState(false),[city,setCity]=useState<City>([]),[started,setStarted]=useState(false);
 const [kind,setKind]=useState<Kind|'erase'>('house-a'),[rotation,setRotation]=useState(0),[turn,setTurn]=useState(0),[zoom,setZoom]=useState(1),[hover,setHover]=useState<Cell|null>(null);
 const [status,setStatus]=useState<'loading'|'ready'|'error'>('loading');
 const canvas=useRef<HTMLCanvasElement>(null),renderer=useRef<DistrictRenderer|null>(null);
 const drawState=useRef({city,hover,turn,zoom,kind});drawState.current={city,hover,turn,zoom,kind};
 const redraw=()=>{const s=drawState.current;renderer.current?.render(s.city,s.hover,s.turn,s.zoom,s.kind==='erase');};
 useEffect(()=>{
  if(!playing||!canvas.current)return;
  const abort=new AbortController();let r:DistrictRenderer|null=null;let observer:ResizeObserver|null=null;
  setStatus('loading');
  try{r=new DistrictRenderer(canvas.current);renderer.current=r;observer=new ResizeObserver(redraw);observer.observe(canvas.current);r.load(abort.signal).then(()=>{if(!abort.signal.aborted){setStatus('ready');redraw();}}).catch(()=>{if(!abort.signal.aborted)setStatus('error');});redraw();}
  catch{setStatus('error');}
  const el=canvas.current;const lost=(event:Event)=>{event.preventDefault();setStatus('error');};el.addEventListener('webglcontextlost',lost);
  return()=>{abort.abort();observer?.disconnect();el.removeEventListener('webglcontextlost',lost);r?.dispose();renderer.current=null;};
 },[playing]);
 useEffect(redraw,[city,hover,turn,zoom,kind,status]);
 const changeZoom=(d:number)=>setZoom(v=>Math.max(.7,Math.min(1.7,Math.round((v+d)*10)/10)));
 const rotate=()=>setRotation(v=>(v+1)%4);
 const begin=()=>{setCity([]);setStarted(true);setKind('house-a');setRotation(0);setTurn(0);setZoom(1);setHover(null);setPlaying(true);};
 const cellAt=(e:{clientX:number;clientY:number})=>{const r=canvas.current?.getBoundingClientRect();return r?groundCell(e.clientX-r.left,e.clientY-r.top,r.width,r.height,turn,boardScale(r.width,r.height,zoom)):null;};
 const place=(cell:Cell|null)=>{if(status==='ready'&&cell)setCity(old=>editCity(old,cell,kind,rotation));};
 const occupied=hover&&at(city,hover);
 return <section className="district-screen" aria-label="Midnight District">
  <header className="district-header"><button type="button" onClick={()=>playing?(setHover(null),setPlaying(false)):onBack()}>← {playing?t('Main menu','Hauptmenü'):t('Casino lobby','Casino-Lobby')}</button><strong>MIDNIGHT DISTRICT</strong><span className="district-muted">PROTOTYPE · 0.1</span></header>
  {!playing?<main className="district-menu"><div><small className="district-muted">{t('YOUR CITY. YOUR PACE.','DEINE STADT. DEIN TEMPO.')}</small><h1>Midnight<br/>District</h1><p>{t('A small city, a quiet evening. Place your first homes, roads and trees on an open building plot. No timers, no casino bankroll.','Eine kleine Stadt, ein ruhiger Abend. Platziere erste Häuser, Straßen und Bäume auf einer freien Baufläche. Ohne Zeitdruck und ohne Casino-Bankroll.')}</p><div className="district-menu-actions"><button type="button" className="district-primary" onClick={()=>{if(started)setPlaying(true);else begin();}}>{started?t('Continue city','Stadt fortsetzen'):t('Build a city','Stadt bauen')}</button>{started&&<button type="button" onClick={()=>{if(city.length===0||window.confirm(t('Start a new city? Your current city will be cleared.','Neue Stadt beginnen? Die aktuelle Stadt wird verworfen.')))begin();}}>{t('New city','Neue Stadt')}</button>}<button type="button" onClick={onBack}>{t('Back to lobby','Zurück zur Lobby')}</button></div><p className="district-muted">{t('Prototype: cities are kept only during this visit.','Prototyp: Städte bleiben nur während dieses Besuchs erhalten.')}</p></div><div className="district-menu-art"><DistrictTileArt/></div></main>:
  <main className="district-workspace"><div className="district-board"><canvas ref={canvas} tabIndex={0} aria-label={t('City building grid','Stadt-Bauraster')} onPointerMove={e=>setHover(cellAt(e))} onPointerLeave={()=>setHover(null)} onPointerDown={e=>{if(e.button===0){const cell=cellAt(e);setHover(cell);place(cell);}}} onWheel={e=>changeZoom(e.deltaY<0?.1:-.1)} onKeyDown={e=>{if(e.key.toLowerCase()==='r'){e.preventDefault();rotate();}if(e.key==='Enter'||e.key===' '){e.preventDefault();place(hover);}const moves:Record<string,Cell>={ArrowLeft:{x:-1,z:0},ArrowRight:{x:1,z:0},ArrowUp:{x:0,z:-1},ArrowDown:{x:0,z:1}};const move=moves[e.key];if(move){e.preventDefault();setHover(old=>({x:Math.min(GRID-1,Math.max(0,(old?.x??5)+move.x)),z:Math.min(GRID-1,Math.max(0,(old?.z??5)+move.z))}));}}}/>
  <div className="district-board-note">{GRID} × {GRID} · {city.length}/{GRID*GRID} {t('lots used','Felder belegt')}<br/><span className="district-muted">{hover?String(hover.x+1)+' / '+String(hover.z+1)+(occupied?' · '+t('Occupied','Belegt'):''):t('Select a plot','Feld auswählen')}</span></div>
  {status!=='ready'&&<div className="district-board-status" role="status">{status==='loading'?t('Loading Kenney models…','Kenney-Modelle werden geladen…'):t('Unable to load 3D graphics. Return to the main menu to retry.','3D-Grafik konnte nicht geladen werden. Kehre zum Hauptmenü zurück und versuche es erneut.')}</div>}</div>
  <aside className="district-tools"><div><h2>{t('Build catalog','Baukatalog')}</h2><span className="district-muted">{t('Free building · Sandbox','Freies Bauen · Sandbox')}</span></div><div className="district-catalog">{BUILDINGS.map(b=><button type="button" key={b.id} aria-pressed={kind===b.id} onClick={()=>setKind(b.id)}><img src={asset(b,true)} alt=""/><span>{b[language]}</span></button>)}<button type="button" aria-pressed={kind==='erase'} onClick={()=>setKind('erase')}><span style={{fontSize:'2em'}}>×</span>{t('Remove','Abreißen')}</button></div><button type="button" disabled={kind==='erase'} onClick={rotate}>{t('Rotate building','Gebäude drehen')} · {rotation*90}°</button><h2>{t('Camera','Kamera')}</h2><div className="district-camera"><button type="button" onClick={()=>setTurn(v=>(v+3)%4)}>↶ 90°</button><button type="button" onClick={()=>setTurn(v=>(v+1)%4)}>↷ 90°</button><button type="button" onClick={()=>changeZoom(-.1)}>− Zoom</button><button type="button" onClick={()=>changeZoom(.1)}>+ Zoom</button></div><p className="district-muted">{t('Choose a model and click an empty lot. R rotates the next building. Scroll to zoom.','Modell auswählen und auf ein freies Feld klicken. R dreht das nächste Gebäude. Mausrad zum Zoomen.')}</p></aside></main>}
  <footer className="district-footer"><span>{t('Creative sandbox · No costs','Kreative Sandbox · Keine Kosten')}</span><span className="district-muted">3D assets: Kenney · CC0</span></footer>
 </section>;
}
