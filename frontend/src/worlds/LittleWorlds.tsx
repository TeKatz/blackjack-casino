import {emptyEcology} from './ecosystem';
import {Observatory} from './Observatory';
import type {Selection} from './Observatory';
import {Research} from './Research';
import {initial,price,unlocked,goals,landscapes} from './discovery';
import {History,stamp} from './History';
import {labels} from './chronicle';
import type {Frame} from './chronicle';
import {powers} from './forces';
import type {Power} from './forces';
import {biomes} from './life';
import type {Weather} from './atmosphere';
import {useEffect,useRef,useState} from 'react';
import {studio} from './studio';
import type {Status} from './studio';
import type {Tool} from './terrain';
import './worlds.css';

const tools:[Tool,string,string,string][]=[
 ['orbit','Orbit','Orbit','M12 3a9 9 0 1 0 .01 0M3 9C-5 24 29 9 21 5M8 4l3 3-2 4 5 1 1 5'],
 ['raise','Anheben','Raise','M2 19h20M12 15V3m-5 5 5-5 5 5M3 16l4-4m10 0 4 4'],
 ['lower','Absenken','Lower','M2 5h4m12 0h4M12 4v15m-5-5 5 5 5-5M2 9l4 4m12 0 4-4'],
 ['range','Gebirge','Mountains','M2 19 10 4l8 15H2Zm12-7 3-4 6 11h-5M7 10l3 2 3-2'],
 ['smooth','Glätten','Smooth','M2 9q5-6 10 0t10 0M2 14q5-3 10 0t10 0M2 19h20'],
 ['level','Plateau','Plateau','M2 19l5-10h10l5 10M5 5h14M3 19h18'],
 ['crater','Krater','Crater','M2 14l4-4q6 9 12 0l4 4M2 14q10 10 20 0M12 9V3M7 6l1 2m9-2-1 2']
];
function Icon({path}:{path:string}){
 return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={path}/></svg>;
}

type Props={language:'en'|'de';profileKey?:string;motionEnabled:boolean;onBack:()=>void};
export default function LittleWorlds(props:Props){
 const [selected,enter]=useState<Selection|null>(null);
 return selected?<Planet {...props} start={selected} onBack={()=>enter(null)}/>:
  <Observatory de={props.language==='de'} profile={props.profileKey} enter={enter} back={props.onBack}/>;
}
function Planet({language,start,motionEnabled,onBack}:Props & {start:Selection}){
 const de=language==='de',t=(a:string,b:string)=>de?a:b;
 const canvas=useRef<HTMLCanvasElement>(null),engine=useRef<ReturnType<typeof studio>|null>(null);
 const [status,setStatus]=useState<Status>({discovery:initial(start),automatic:false,life:{ecology:emptyEcology,nodes:[],hunters:0,births:0,deaths:0,hunts:0,sample:null,trees:0,groups:0,cover:0,count:0,eating:0},minute:960,seed:273,land:42,sea:0,zoom:1,saved:false,undo:false,redo:false,spinning:false,failed:false});
 const [tool,choose]=useState<Tool>('orbit'),[radius,size]=useState(.145),[power,strength]=useState(.58);
 const [hidden,hide]=useState(false),[seed,setSeed]=useState('');
 const dialog=useRef<HTMLDialogElement>(null);
 const valid=/^[1-9]\d{0,5}$/.test(seed);
 const [weather,setWeather]=useState<Weather>('auto'),[speed,setSpeed]=useState(1);
 const [panel,setPanel]=useState('world'),[layer,setLayer]=useState(0);
 const tree=useRef<HTMLDialogElement>(null);
 const [notice,message]=useState('');
 const life=status.life;
 function add(hunter:boolean){
  const ok=engine.current?.introduce(hunter);
  message(ok?t('Gruppe angesiedelt.','Group introduced.'):t('Kein geeigneter Platz oder Bestandsgrenze erreicht.','No suitable habitat or population limit reached.'));
 }
 function descendants(id:number,depth=0):{node:typeof life.nodes[number];depth:number}[]{
  return life.nodes.filter(n=>n.parent===id).flatMap(node=>[{node,depth},...descendants(node.id,depth+1)]);
 }
 const pad=(v:number)=>String(v).padStart(2,'0');
 const [powerTool,arm]=useState<Power>(),[forces,showForces]=useState(false);
 const [frames,preview]=useState<Frame[]|null>(null);
 const [lab,openLab]=useState(false);
 const p=status.discovery;
 const limit=unlocked(p,'lens') ? .5 : .35;
 const [sea,tide]=useState(0);
 const next=goals.find((_,i)=>!p.done.includes(i));
 const [newName,setNewName]=useState(start.name),[newMode,setNewMode]=useState(start.creative);
 const [toast,notify]=useState('');
 const prior=useRef<number|null>(null);
 useEffect(()=>{
  if(prior.current!==null&&p.done.length>prior.current){
   const last=goals[p.done[p.done.length-1]];
   notify('✦ '+last[de?2:3]+(p.creative?'':'   +4 ✧   +1 ✦'));
  }
  prior.current=p.done.length;
 },[p.done.length,de]);
 useEffect(()=>{
  if(!toast)return;
  const timer=setTimeout(()=>notify(''),3400);
  return ()=>clearTimeout(timer);
 },[toast]);
 const rateLimit=unlocked(p,'time');
 const config={powerTool:hidden?undefined:powerTool,inspect:panel==='life'&&!hidden,layer,weather,speed:frames||lab?0:!rateLimit&&(speed===24||speed===.5)?1:speed,tool: hidden?'orbit' as const:tool,radius:Math.min(limit,radius),power,motion:motionEnabled};
 useEffect(()=>{
  try{
   engine.current=studio(canvas.current!,start.key,config,setStatus,start);
  }catch(error){console.error('Little Worlds',error);setStatus(s=>({...s,failed:true}));}
  return ()=>{engine.current?.dispose();engine.current=null;};
 },[start]);
 useEffect(()=>{engine.current?.configure(config);},[tool,radius,power,motionEnabled,hidden,start,weather,speed,layer,panel,powerTool,frames,lab,limit,rateLimit]);
 useEffect(()=>{
  function key(e:KeyboardEvent){
   if(lab||frames||tree.current?.open||dialog.current?.open||e.altKey)return;
   if(e.key==='Escape'){
    if(hidden)hide(false);else if(powerTool)arm(undefined);else {engine.current?.save();onBack();}
   }else if(e.ctrlKey||e.metaKey){
    const k=e.key.toLowerCase();
    if(k!=='z'&&k!=='y')return;
    engine.current?.history(k==='y'||e.shiftKey);
   }else if(e.key.toLowerCase()==='h')hide(v=>!v);
   else if(e.target instanceof HTMLInputElement||hidden)return;
   else if(tools[Number(e.key)-1]){arm(undefined);showForces(false);choose(tools[Number(e.key)-1][0]);}
   else if(e.key==='+'||e.key==='-')engine.current?.zoom(e.key==='+'?1.2:1/1.2);
   else return;
   e.preventDefault();e.stopPropagation();
  }
  window.addEventListener('keydown',key,true);
  return ()=>window.removeEventListener('keydown',key,true);
 },[hidden,onBack,powerTool,frames,lab]);
 const randomSeed=()=>setSeed(String(1+Math.floor(Math.random()*999999)));
 const finish=()=>engine.current?.finish();
 return <main className="lw" aria-label="Little Worlds">
  <canvas tabIndex={0} ref={canvas} aria-label={t('Planet bearbeiten','Edit planet')} data-paint={!hidden&&(!!powerTool||tool!=='orbit')}/>
  {status.failed?<div className="lw-panel lw-error" role="alert">
   <h2>Little Worlds</h2><p>{t('Der Planet benötigt eine aktive WebGL-2-Verbindung.','The planet requires an active WebGL 2 context.')}</p>
   <button onClick={onBack}>‹ {t("Menü","Menu")}</button></div>:hidden?
   <button className="lw-show" onClick={()=>hide(false)}>{t('Menü','Menu')} · H</button>:<>
   {toast&&<div className="lw-milestone" role="status">{toast}</div>}
   <header>
    <button onClick={()=>{engine.current?.save();onBack();}}><Icon path="M20 12H4m7-7-7 7 7 7"/> {t("Menü","Menu")}</button>
    <div><small>{p.creative?t('KREATIV','CREATIVE'):t('ENTDECKUNG','DISCOVERY')}　/　2.0</small><h1>Little Worlds</h1></div>
    <div className="lw-history">
     <button disabled={!status.undo} onClick={()=>engine.current?.history()} title="Ctrl + Z"><Icon path="M9 5 3 11l6 6M4 11h10q7 0 7 8"/>{t('Zurück','Undo')}</button>
     <button disabled={!status.redo} onClick={()=>engine.current?.history(true)} title="Ctrl + Y"><Icon path="m15 5 6 6-6 6m5-6H10q-7 0-7 8"/>{t('Vor','Redo')}</button>
    </div>
    <button className="lw-lab-button" onClick={()=>openLab(true)}>{t('Forschung','Research')} · {p.done.length}/{goals.length}</button>
    <button onClick={()=>{const rows=engine.current?.timeline();if(rows?.length)preview(rows);}}>{t('Chronik','History')}</button>
    <button onClick={()=>hide(true)} title="H"><Icon path="M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6"/>{t('Freie Sicht','Hide UI')}</button>
   </header>
   <aside className="lw-panel lw-tools">
    {!p.creative&&<div className="lw-wallet" title={t('Essenz · Wissen · Sternenstaub','Essence · Knowledge · Stardust')}>
     <b>◈ {Math.floor(p.essence)}</b> <b>✧ {p.knowledge}</b> <b>✦ {p.dust}</b>
    </div>}
    <div className="lw-tabs">
     <button aria-pressed={!forces} onClick={()=>{showForces(false);arm(undefined);}}>{t('Gelände','Terrain')}</button>
     <button aria-pressed={forces} onClick={()=>{showForces(true);choose('orbit');}}>{t('Kräfte','Powers')}</button>
    </div>
    {forces?<><div className="lw-powers">
     {powers.map(([kind,german,english,color])=><button key={kind} disabled={price(p,kind)>p.essence} aria-pressed={powerTool===kind}
      onClick={()=>{arm(powerTool===kind?undefined:kind);setLayer(0);}}><i style={{background:color}}/>{t(german,english)}
       {!p.creative&&<span>{Number.isFinite(price(p,kind))?price(p,kind):'◇'}</span>}</button>)}
    </div>
    {!p.creative&&<small>{t('◇ Forschung nötig','◇ Research required')}</small>}
    <label className="lw-auto"><input type="checkbox" checked={status.automatic} onChange={()=>engine.current?.toggleEvents()}/>
     {t('Zufallsereignisse inkl. Katastrophen','Random events including disasters')}</label></>:<>
    <small>Terraforming</small>
    {tools.map(([id,german,english,path],i)=><button key={id} aria-pressed={tool===id} onClick={()=>choose(id)}>
     <Icon path={path}/>{t(german,english)}<kbd>{i+1}</kbd>
    </button>)}
    </>}
    <hr/>
    <label>{t('Pinselgröße','Brush size')} <b>{Math.round(config.radius*1000)}</b>
     <input type="range" min="35" max={limit*1000} step="5" value={Math.round(config.radius*1000)} onChange={e=>size(+e.target.value/1000)}/>
    </label>
    <label>{t('Stärke','Strength')} <b>{Math.round(power*100)}%</b>
     <input type="range" min="5" max="100" value={Math.round(power*100)} onChange={e=>strength(+e.target.value/100)}/>
    </label>
   </aside>
   <aside className="lw-panel lw-data">
    <div className="lw-tabs">
     <button aria-pressed={panel==='world'} onClick={()=>{setPanel('world');setLayer(0);}}>{t('Welt','World')}</button>
     <button aria-pressed={panel==='sky'} onClick={()=>{setPanel('sky');setLayer(0);}}>{t('Himmel','Sky')}</button>
     <button aria-pressed={panel==='life'} onClick={()=>setPanel('life')}>{t('Leben','Life')}</button>
    </div>
    {panel==='life'?<div className="lw-life">
     <small>{t('Biosphäre','Biosphere')}</small>
     <dl>
      <dt>{t('Grünflächen','Green cover')}</dt><dd>{life.cover}%</dd>
      <dt>{t('Bäume','Trees')}</dt><dd>{life.trees}</dd>
      <dt>{t('Herden','Herds')}</dt><dd>{life.groups}</dd>
      <dt>{t('Weidetiere','Grazers')}</dt><dd>{life.count-life.hunters}</dd>
      <dt>{t('Räuber','Predators')}</dt><dd>{life.hunters}</dd>
      <dt>{t('Ausgestorbene Arten','Extinct species')}</dt><dd>{life.nodes.filter(n=>!n.count).length}</dd>
      <dt>{t('Beim Fressen','Grazing')}</dt><dd>{life.eating}</dd>
     </dl>
     <button className="lw-primary" onClick={()=>{message('');tree.current?.showModal();}}>{t('Stammbaum','Family tree')} · {life.nodes.length}</button>
     <button disabled={!life.groups} onClick={()=>{arm(undefined);choose('orbit');setLayer(0);engine.current?.visit();}}>
      {t('Zur nächsten Herde','Next herd')}</button>
     {!life.groups&&<p>{t('Weidetiere brauchen zusammenhängendes, fruchtbares Land.','Grazers need connected fertile land.')}</p>}
     {(!speed||!motionEnabled)&&<button onClick={()=>engine.current?.advance()}>{t('Einzelschritt','Step simulation')}</button>}
     <hr/><small>{t('Ökosystem','Ecosystem')}</small>
     <dl>{[[t('Bodenfruchtbarkeit','Soil fertility'),life.ecology.soil+'%'],[t('Gräser','Grasses'),life.ecology.grass+'%'],[t('Gehölze','Woody plants'),life.ecology.forest+'%'],['Plankton',life.ecology.plankton],[t('Fische','Fish'),life.ecology.fish],[t('Meeresräuber','Marine predators'),life.ecology.marinePredators],[t('Pflanzenkrankheiten','Plant disease'),life.ecology.disease+'%'],[t('Erdzeitalter','Geological era'),life.ecology.era+1],[t('Fossilindex','Fossil index'),life.ecology.fossils],[t('Massenaussterben','Mass extinctions'),life.ecology.extinctions]].map(([label,value])=><div key={label} style={{display:'contents'}}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
     <small>{t('Populationsgeschichte','Population history')}</small>
     <svg viewBox="0 0 240 65" width="100%" aria-label={t('Marine Population','Marine population')}><polyline fill="none" stroke="#65c9e8" strokeWidth="2" points={life.ecology.history.map((h,i)=>i*240/Math.max(1,life.ecology.history.length-1)+','+(65-60*h.marine/Math.max(1,...life.ecology.history.map(v=>v.marine)))).join(' ')}/></svg>
     <hr/><small>{t('Karten','Maps')}</small>
     <div className="lw-tabs lw-weather">
      {(de?['Natur','Wärme','Feuchte','Pflanzen']:['Natural','Heat','Moisture','Plants']).map((name,i)=>
       <button key={i} aria-pressed={layer===i} onClick={()=>setLayer(i)}>{name}</button>)}
     </div>
     {layer>0&&<div className="lw-key" data-layer={layer}><span>{layer===1?'−12 °C':'0%'}</span><span>{layer===1?'32 °C':'100%'}</span></div>}
     <div className="lw-reading">
      {life.sample?<><strong>{biomes[life.sample.zone][de?0:1]} · {life.sample.temp} °C</strong>
       {life.sample.zone>0&&<div>{t('Feuchte','Moisture')} {life.sample.wet}% · {t('Grün','Growth')} {life.sample.plants}%</div>}</>:
       t('Zeige auf die Oberfläche, um das Biom zu prüfen.','Point at the surface to inspect a biome.')}
     </div>

    </div>:panel==='sky'?<div className="lw-sky">
     <small>{t('Weltzeit','World time')} · { (de?['Frühling','Sommer','Herbst','Winter']:['Spring','Summer','Autumn','Winter'])[life.ecology.season]}</small>
     <h2>{pad(Math.floor(status.minute/60))}:{pad(status.minute%60)}</h2>
     <input type="range" min="0" max="1439" value={status.minute} aria-label={t('Uhrzeit','Time of day')}
      onChange={e=>{setSpeed(0);engine.current?.setMinute(+e.target.value);}}/>
     <div className="lw-tabs">
      {(rateLimit?[0,.5,1,4,12,24]:[0,1,4,12]).map(rate=><button key={rate} aria-pressed={(motionEnabled?speed:0)===rate}
       disabled={!motionEnabled} onClick={()=>setSpeed(rate)}>{rate?rate+'×':'Ⅱ'}</button>)}
     </div>
     <p>{motionEnabled?t('1× · 4 Minuten pro Tag','1× · 4 minutes per day'):t('Reduzierte Bewegung','Reduced motion')}</p>
     <hr/><small>{t('Wetter','Weather')}</small>
     <div className="lw-tabs lw-weather">
      {(['auto','clear','clouds','storm'] as const).map((id,i)=>
       <button key={id} aria-pressed={weather===id} onClick={()=>setWeather(id)}>
        {(de?['Auto','Klar','Wolkig','Gewitter']:['Auto','Clear','Cloudy','Storm'])[i]}
       </button>)}
     </div>
    </div>:<>
    <small>{t('Deine Welt','Your world')}</small>
    <h2>{p.name} <span>· {status.seed}</span></h2>
    <div className="lw-fractions"><span>Land <b>{status.land}%</b></span><span>{t('Meer','Sea')} <b>{100-status.land}%</b></span></div>
    <div className="lw-bar"><div style={{width:status.land+'%'}}/></div>
    <label>{t('Meeresspiegel','Sea level')} <b>{Math.round(status.sea*1000)}</b>
     <input type="range" min="-100" max="100" value={Math.round(status.sea*1000)}
      onChange={e=>engine.current?.sea(+e.target.value/1000)}
      onPointerUp={finish} onPointerCancel={finish} onKeyUp={finish} onBlur={finish}/>
    </label>
    <button onClick={()=>{setNewName(p.name);setNewMode(p.creative);randomSeed();dialog.current?.showModal();}}>
     <Icon path="M4 9a9 9 0 0 1 16-2l1 2m0-6v6h-6m5 6a9 9 0 0 1-16 2l-1-2m0 6v-6h6"/>{t('Neue Welt','New world')}
    </button>
    {!p.creative&&<button className="lw-next" onClick={()=>openLab(true)}>
     <small>{t('Nächstes Ziel','Next objective')}</small>
     {next?<><strong>{next[de?2:3]}</strong>
      <progress max={next[1]} value={Math.min(next[1],p.best[next[0]])}/>
      {p.best[next[0]]} / {next[1]}
      {next[0]==='biomes'&&<span>{t('Leben öffnen und auf Biome zeigen','Open Life and point at biomes')}</span>}
     </>:t('Alle Ziele erreicht','All objectives complete')}
    </button>}
    <p>{status.saved?t('Lokal gespeichert','Saved locally'):t('Nur in dieser Sitzung','Session only')}</p>
    </>}
   </aside>
   <footer>
    {status.latest&&<p className="lw-last">{stamp(status.latest.time)}　·　{labels[status.latest.kind][de?0:1]} {status.latest.detail}</p>}
    <p>{powerTool?t('Linksklick zum Auslösen · Esc zum Abwählen','Click to cast · Esc to disarm'):tool==='orbit'?t('Ziehen zum Drehen','Drag to orbit'):
     t('Links malen · Rechts drehen','Left drag to sculpt · Right drag to orbit')}　·　{t('Mausrad zum Zoomen','Scroll to zoom')}
     {tool==='level'&&t(' · Höhe vom Startpunkt',' · Uses starting height')}</p>
    <div className="lw-panel">
     <button aria-label={t('Verkleinern','Zoom out')} onClick={()=>engine.current?.zoom(.8)}>−</button>
     <button onClick={()=>engine.current?.resetCamera()} title={t('Kamera zurücksetzen','Reset view')}>{status.zoom.toFixed(2)}×</button>
     <button aria-label={t('Vergrößern','Zoom in')} onClick={()=>engine.current?.zoom(1.25)}>+</button>
     <button aria-pressed={status.spinning} onClick={()=>engine.current?.spin()}><Icon path={tools[0][3]}/>{t('Rotation','Rotate')}</button>
    </div>
   </footer>
   {lab&&<Research p={p} de={de} buy={id=>engine.current?.buy(id)} close={()=>openLab(false)}/>}
   {frames&&<History frames={frames} de={de} close={()=>preview(null)} visit={pin=>{arm(undefined);choose('orbit');engine.current?.locateEvent(pin);}}/>}
   <dialog className="lw-panel lw-tree"  ref={tree}>
    <button className="lw-close" onClick={()=>tree.current?.close()}>{t('Schließen','Close')}</button>
    <small>EVOLUTION</small><h2>{t('Stammbaum','Family tree')}</h2>
    <p>{life.births} {t('Geburten','births')} · {life.deaths} {t('Todesfälle','deaths')} · {life.hunts} {t('Jagderfolge','kills')}</p>
    <div className="lw-tabs">
     <button onClick={()=>add(false)}>+ {t('Weidetiere','Grazers')}</button>
     <button onClick={()=>add(true)}>+ {t('Räuber','Predators')}</button>
    </div>
    <p role="status">{notice}</p>
    <div className="lw-branches">{descendants(-1).map(({node,depth})=>{
     const parent=life.nodes[node.parent];
     return <article key={node.id} style={{marginLeft:Math.min(depth,6)*1.3+"em"}} data-hunter={node.hunter}>
      <small>{node.hunter?t('Räuber','Predator'):t('Weidetier','Grazer')} · #{node.id+1} · {Math.floor(node.born/60)} min {Math.floor(node.born%60)} s</small>
      {parent&&<p>↳ {parent.name} / #{parent.id+1}</p>}
      <form onSubmit={e=>{e.preventDefault();const field=e.currentTarget.elements.namedItem('species') as HTMLInputElement;
       engine.current?.rename(node.id,field.value);}}>
       <input key={node.name} name="species" maxLength={28} required defaultValue={node.name} aria-label={t('Artname','Species name')}/>
       <button>{t('Benennen','Rename')}</button>
      </form>
      <p>{t('Größe','Size')} {Math.round(node.size*100)} · Tempo {Math.round(node.speed*100)} · {t('Fell','Coat')} {Math.round(node.warmth*100)}</p>
      <p>{t('Fruchtbarkeit','Fertility')} {Math.round((node.fertility??.5)*100)} · {t('Resistenz','Resistance')} {Math.round((node.resistance??.5)*100)} · {t('Ernährung','Diet')} {Math.round((node.diet??(node.hunter?.8:.2))*100)}</p>
      <button disabled={!node.count} onClick={()=>{tree.current?.close();arm(undefined);choose('orbit');setLayer(0);engine.current?.visit(node.id);}}>
       {node.count?node.count+' · Gen '+node.generation+'　'+t('Besuchen','Visit'):t('Kein Bestand','No population')}
      </button>
     </article>;
    })}</div>
   </dialog>
   <dialog className="lw-panel" ref={dialog}>
    <form onSubmit={e=>{e.preventDefault();if(valid&&newName.trim()){engine.current?.generate(Number(seed),newName.trim(),newMode,sea);setSpeed(1);size(.145);dialog.current?.close();arm(undefined);choose('orbit');}}}>
     <small>GENESIS</small><h2>{t('Neue Welt','New world')}</h2>
     <p>{t('Die neue Welt ersetzt diesen Planeten samt Forschung. Mit demselben Seed erhältst du wieder dieselbe Ausgangslandschaft.','This replaces this planet and its research. The same seed recreates the original landscape.')}</p>
     <div className="lw-tabs">{[false,true].map(c=><button type="button" key={String(c)} aria-pressed={newMode===c} onClick={()=>setNewMode(c)}>
      {c?t('Kreativ','Creative'):t('Entdeckung','Discovery')}</button>)}</div>
     <div className="lw-tabs">{landscapes.map(([g,e,v])=><button type="button" key={v} aria-pressed={sea===v} onClick={()=>tide(v)}>{t(g,e)}</button>)}</div>
     <label>{t('Name','Name')}<input maxLength={24} required value={newName} onChange={e=>setNewName(e.target.value)}/></label>
     <label>Seed · 1 – 999999<input value={seed} inputMode="numeric" maxLength={6} onChange={e=>setSeed(e.target.value)}/></label>
     <div><button type="button" onClick={()=>dialog.current?.close()}>{t('Abbrechen','Cancel')}</button>
      <button type="button" onClick={randomSeed}>{t('Zufall','Random')}</button>
      <button className="lw-primary" disabled={!valid||!newName.trim()}>{t('Erschaffen','Create')}</button></div>
    </form>
   </dialog>
  </>}
 </main>;
}
