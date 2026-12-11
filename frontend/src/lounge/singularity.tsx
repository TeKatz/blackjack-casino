import {useEffect,useRef,useState} from 'react';
import {activatePulse,advance,absorbedMass,absorptionRate,affectedObjects,blackHoleMass,buy,captureRate,completed,diskMass,fieldRadius,fresh,normalize,objectsRemaining,overallFraction,PARTICLE_COUNT,processingCapacity,regions,regionFraction,remainingMass,research,researchCost,researchUnlocked} from './singularityModel';
import {createGalaxyRenderer} from './singularityGalaxy';
import type {State} from './singularityModel';
import {devFundResearch,devGrantEnergy,devMassPreset,devMaxResearch,devResearchLevel,frameStats} from './singularityDev';
import type {FrameStats} from './singularityDev';
import {abilities,evolutionIndex,evolutions,goalCount,massGoals,objectGoals} from './singularityContent';
import {activateAbility,potentialCaptureRate} from './singularityModel';
import {AnimatedNumber,AbilityPanel,Atlas,Mission,Goals,formatNumber} from './singularityProgress';
import type {NumberFormat} from './singularityProgress';

type Props={profileKey:string;language:'de'|'en';animations:boolean};
const percent=(n:number,lang:'de'|'en')=>n===0?'0%':n===1?'100%':n*100<.01?(n*100).toExponential(2)+'%':Math.min(99.99,n*100).toLocaleString(lang,{maximumFractionDigits:2})+'%';
function read(key:string){const now=Date.now();try{return normalize(JSON.parse(localStorage.getItem(key)??'null'),now);}catch{return fresh(now);}}
export function SingularityScreen({profileKey,language,animations}:Props){
 const key='midnight.singularity.v3.'+profileKey,de=language==='de',tr=(en:string,ger:string)=>de?ger:en;
 const [format,setFormat]=useState<NumberFormat>('scientific'),[tab,setTab]=useState<'research'|'goals'|'atlas'>('research');
 const fmt=(n:number,_language:'de'|'en'=language)=>formatNumber(n,language,format);
 const [offlineVisible,setOfflineVisible]=useState(true);
 const [initial]=useState(()=>{const s=read(key),next=advance(s,Date.now());return {state:next,offline:Math.max(0,absorbedMass(next)-absorbedMass(s))};});
 const state=useRef(initial.state),[view,setView]=useState(initial.state);
 const [storageError,setStorageError]=useState(false),[renderMode,setRenderMode]=useState<'gpu'|'fallback'|'error'|'loading'>('loading'),[zoom,setZoom]=useState(false);
 const [devOpen,setDevOpen]=useState(false),[showFps,setShowFps]=useState(false),[fpsLimit,setFpsLimit]=useState(30),[stats,setStats]=useState<FrameStats|null>(null);
 const [sandbox,setSandbox]=useState(false),[speed,setSpeed]=useState(1),[researchIndex,setResearchIndex]=useState(0);
 const backup=useRef<State|null>(null),clock=useRef({now:0,real:0,speed:1}),limit=useRef(30),monitor=useRef(false);
 limit.current=fpsLimit;monitor.current=devOpen||showFps;
 const [feedback,setFeedback]=useState<{index:number;before:number;after:number;affectedBefore:number;affectedAfter:number}|null>(null);
 const host=useRef<HTMLDivElement>(null),starCanvas=useRef<HTMLCanvasElement>(null),overlay=useRef<HTMLCanvasElement>(null),motion=useRef(animations),zoomRef=useRef(zoom),flash=useRef(0);motion.current=animations;zoomRef.current=zoom;
 function persist(){if(backup.current)return;try{localStorage.setItem(key,JSON.stringify(state.current));setStorageError(false);}catch{setStorageError(true);}}
 function update(next:State,save=false){state.current=next;setView(next);if(save)persist();}
 function simNow(){
  const real=Date.now();if(!backup.current)return real;
  const c=clock.current;c.now+=Math.max(0,Math.min(1000,real-c.real))*c.speed;c.real=real;return c.now;
 }
 function triggerAbility(i:number,region:number){const now=simNow(),before=advance(state.current,now),after=activateAbility(before,i,now,region);if(after!==before)flash.current=performance.now();update(after,true);}
 function pulse(){const now=simNow(),s=advance(state.current,now),next=activatePulse(s,now);if(next!==s)flash.current=performance.now();update(next,true);}
 function enterSandbox(){
  if(backup.current)return;
  const now=Date.now(),original=advance(state.current,now);update(original,true);
  backup.current=original;clock.current={now,real:now,speed:1};setSpeed(1);setSandbox(true);setFeedback(null);
 }
 function leaveSandbox(){
  const original=backup.current;if(!original)return;
  backup.current=null;clock.current.speed=1;setSpeed(1);setSandbox(false);setFeedback(null);
  update(advance(original,Date.now()),true);
 }
 function devChange(change:(s:State,now:number)=>State){
  if(!backup.current)return;const now=simNow();update(change(advance(state.current,now),now));setFeedback(null);flash.current=performance.now();
 }
 function changeSpeed(value:number){if(!backup.current)return;const now=simNow();update(advance(state.current,now));clock.current.speed=value;setSpeed(value);}
 function jump(seconds:number){if(!backup.current)return;const now=simNow()+seconds*1000;clock.current.now=now;update(advance(state.current,now));}
 function toggleDev(){setDevOpen(v=>!v);}
 useEffect(()=>{const keydown=(e:KeyboardEvent)=>{if(e.code==='F9'&&!e.repeat){e.preventDefault();setDevOpen(v=>!v);}};window.addEventListener('keydown',keydown);return()=>window.removeEventListener('keydown',keydown);},[]);
 function metric(s:State,i:number){switch(i){case 0:return fieldRadius(s);case 1:return potentialCaptureRate(s);case 2:return processingCapacity(s);case 3:return 1+.08*s.levels[3];case 4:return potentialCaptureRate(s);default:return s.levels[5];}}
 function purchase(i:number){
  const before=advance(state.current,simNow()),after=buy(before,i);
  if(after!==before){setFeedback({index:i,before:metric(before,i),after:metric(after,i),affectedBefore:affectedObjects(before),affectedAfter:affectedObjects(after)});setCelebration({id:++celebrationId.current,text:research[i].name[de?1:0]+' · Lv '+after.levels[i],detail:i===0?fmt(affectedObjects(before))+' → '+fmt(affectedObjects(after))+' '+tr('objects in reach','Objekte im Einzugsfeld'):fmt(metric(before,i))+' → '+fmt(metric(after,i))+(i===1||i===2||i===4?'/s':i===3?'×':'')});flash.current=performance.now();}
  update(after,true);
 }
 useEffect(()=>{
  let lastSave=Date.now();
  const tick=()=>{const now=Date.now();const next=advance(state.current,simNow());if(next!==state.current){state.current=next;setView(next);}if(now-lastSave>=5000){lastSave=now;persist();}};
  const checkpoint=()=>{if(backup.current)return;state.current=advance(state.current,Date.now());try{localStorage.setItem(key,JSON.stringify(state.current));}catch{/* surfaced by periodic save */}};
  const timer=window.setInterval(tick,200);
  window.addEventListener('pagehide',checkpoint);document.addEventListener('visibilitychange',checkpoint);persist();
  return()=>{window.clearInterval(timer);window.removeEventListener('pagehide',checkpoint);document.removeEventListener('visibilitychange',checkpoint);checkpoint();};
 },[key]);
 useEffect(()=>{
  const target=host.current,stars=starCanvas.current,front=overlay.current;if(!target||!stars||!front)return;
  let renderer:ReturnType<typeof createGalaxyRenderer>;
  try{renderer=createGalaxyRenderer(stars,front,setRenderMode);}catch{setRenderMode('error');return;}
  const resize=()=>renderer.resize(target.clientWidth,target.clientHeight,window.devicePixelRatio||1);
  const observer=new ResizeObserver(resize);observer.observe(target);resize();
  let elapsed=0,scale=1,last=performance.now(),frame=0,nextDraw=0,sampleStart=last,draws=0,callbacks=0,drawMs=0,previousCap=-1;
  const tick=(now:number)=>{
   const dt=Math.min(.1,(now-last)/1000);last=now;
   if(motion.current)elapsed+=dt;
   const s=state.current,goal=zoomRef.current?Math.max(1,270/Math.max(55,fieldRadius(s)+20)):1;
   scale=motion.current?scale+(goal-scale)*Math.min(1,dt*4):goal;
   const cap=motion.current?limit.current:8,interval=cap>0?1000/cap:0;
   if(previousCap!==cap){previousCap=cap;nextDraw=now;}
   callbacks++;
   if(!interval||now+.25>=nextDraw){
    const start=performance.now();
    renderer.draw(s,elapsed,scale,motion.current,flash.current?Math.max(0,1-(now-flash.current)/1100):0);
    draws++;drawMs+=performance.now()-start;
    // Keep cadence without accumulating backlog or missing every second v-sync.
    nextDraw=interval?Math.max(nextDraw+interval,now+interval-(interval*.5)):now;
   }
   if(now-sampleStart>=1000){if(monitor.current)setStats(frameStats(now-sampleStart,draws,callbacks,drawMs));sampleStart=now;draws=0;callbacks=0;drawMs=0;}
   frame=requestAnimationFrame(tick);
  };
  frame=requestAnimationFrame(tick);
  return()=>{cancelAnimationFrame(frame);observer.disconnect();renderer.dispose();};
 },[]);
 const done=completed(view),remaining=remainingMass(view),cooldown=Math.max(0,Math.ceil((view.cooldownUntil-view.savedAt)/1000)),active=view.pulseUntil>view.savedAt;
 const count=objectsRemaining(view),affected=affectedObjects(view),cleared=1-count/PARTICLE_COUNT;
 const mass=blackHoleMass(view),milestones=goalCount(mass,massGoals)+goalCount(PARTICLE_COUNT-count,objectGoals),evolution=evolutionIndex(mass),unlocked=abilities.filter(a=>mass>=a.mass).length;
 const [celebration,setCelebration]=useState<{id:number;text:string;detail:string}|null>(null),prev=useRef({milestones,evolution,unlocked,sandbox,count}),celebrationId=useRef(0);
 useEffect(()=>{const old=prev.current;prev.current={milestones,evolution,unlocked,sandbox,count};if(old.sandbox!==sandbox||count>old.count||milestones<old.milestones){setCelebration(null);return;}if(evolution>old.evolution||unlocked>old.unlocked||milestones>old.milestones){const text=evolution>old.evolution?evolutions[evolution].name[de?1:0]:unlocked>old.unlocked?abilities[unlocked-1].name[de?1:0]:tr('Milestone achieved','Meilenstein erreicht');const detail=unlocked>old.unlocked?tr('New ability unlocked','Neue Fähigkeit freigeschaltet'):milestones>old.milestones?('+'+(milestones-old.milestones)+' '+tr('permanent milestone rewards','dauerhafte Meilensteinboni')):tr('Evolution complete','Evolution abgeschlossen');setCelebration({id:++celebrationId.current,text,detail});flash.current=performance.now();}},[milestones,evolution,unlocked,sandbox,count,language]);
 useEffect(()=>{if(!celebration)return;const timer=window.setTimeout(()=>setCelebration(null),4500);return()=>window.clearTimeout(timer);},[celebration]);
 useEffect(()=>{if(!initial.offline)return;const timer=window.setTimeout(()=>setOfflineVisible(false),6500);return()=>window.clearTimeout(timer);},[initial.offline]);
 const availableResearch=research.map((r,i)=>({r,i,cost:researchCost(view,i)})).filter(({r,i})=>researchUnlocked(view,i)&&view.levels[i]<r.max);
 const affordable=availableResearch.filter(r=>view.energy>=r.cost).length,nextResearch=availableResearch.reduce<(typeof availableResearch)[number]|undefined>((best,r)=>!best||r.cost<best.cost?r:best,undefined);
 return <section className="singularity-screen" data-sg-absorbed={view.absorbed} data-sg-renderer={renderMode} data-sg-objects={count} data-sg-sandbox={sandbox}>
  <div className="singularity-top"><div><p className="sg-kicker">DEVELOPMENT · 04.1 / FOCUS</p><h1>Midnight Singularity</h1></div><div className="sg-metrics"><div><small>{tr('Black hole mass','Schwarzlochmasse')}</small><strong data-sg-mass><AnimatedNumber value={mass} language={language} format={format} animate={animations}/></strong></div><div><small>{tr('Absorption / s','Absorption / s')}</small><strong><AnimatedNumber value={absorptionRate(view)} language={language} format={format} animate={animations} prefix="+"/></strong></div><div><small>{tr('Accretion energy','Akkretionsenergie')}</small><strong><AnimatedNumber value={view.energy} language={language} format={format} animate={animations}/></strong></div></div></div>
  {storageError&&<p role="alert" className="sg-notice">{tr('Local save unavailable. Progress may be lost.','Lokaler Spielstand nicht verfügbar. Fortschritt kann verloren gehen.')}</p>}
  <div className="sg-layout" data-sg-layout="focus">
   <Mission view={view} language={language} fmt={fmt} onGoals={()=>setTab('goals')}/>
   <div className="sg-center">
   <div className="sg-observatory">
    <div className="sg-space" ref={host} aria-label={tr('Finite galaxy simulation','Endliche Galaxiesimulation')}><canvas ref={starCanvas}/><canvas ref={overlay} className="sg-overlay"/></div>
    <div className="sg-space-label"><span>◉ {done?tr('Galaxy consumed','Galaxie absorbiert'):tr('Entire galaxy · live observation','Gesamte Galaxie · Live-Beobachtung')}</span><div className="sg-tools"><button className="sg-zoom" type="button" aria-pressed={zoom} onClick={()=>setZoom(!zoom)}>{zoom?tr('Galaxy view','Galaxieansicht'):tr('Focus on core','Kernansicht')}</button><button className="sg-zoom sg-dev-toggle" type="button" data-sg-dev-toggle aria-expanded={devOpen} onClick={toggleDev}>DEV · F9</button></div></div>
    <div className="sg-field-readout"><small>{tr('Remaining matter parcels','Verbleibende Materieobjekte')}</small><strong>{count.toLocaleString(language)} <span>/ {PARTICLE_COUNT.toLocaleString(language)}</span></strong><small>{affected.toLocaleString(language)} {tr('within gravitational reach','im gravitativen Einzugsfeld')}</small></div>
    {offlineVisible&&initial.offline>0&&<button type="button" className="sg-offline-toast" onClick={()=>setOfflineVisible(false)}>{tr('While away','In Abwesenheit')}: +{fmt(initial.offline)} <span>×</span></button>}
    {celebration&&<div key={celebration.id} className="sg-celebration" role="status" data-motion={animations}><span>✦</span><div><strong>{celebration.text}</strong><small>{celebration.detail}</small></div></div>}
    {absorptionRate(view)>0&&animations&&(!sandbox||speed>0)&&<div className="sg-accretion-gain" key={view.savedAt}>+{fmt(absorptionRate(view))} {tr('mass','Masse')}</div>}
    {showFps&&<div className="sg-fps-overlay" data-sg-fps={stats?Math.round(stats.fps):0}><strong>{stats?Math.round(stats.fps):'—'} FPS</strong><small>{stats?stats.frameMs.toFixed(1)+' ms/frame':'—'} · {renderMode==='gpu'?'WebGL2':renderMode}</small></div>}
    {sandbox&&<div className="sg-sandbox-banner">{tr('TEST MODE · save protected','TESTMODUS · Spielstand geschützt')} · ×{speed}</div>}
    {devOpen&&<section className="sg-dev-panel" aria-label="Singularity developer tools">
     <header><div><small>DEVELOPER TOOLS</small><h3>{tr('Diagnostics & sandbox','Diagnose & Testmodus')}</h3></div><button type="button" onClick={()=>setDevOpen(false)} aria-label={tr('Close tools','Tools schließen')}>×</button></header>
     <div className="sg-dev-metrics"><div><small>{tr('Rendered FPS','Gerenderte FPS')}</small><strong data-sg-dev-fps>{stats?Math.round(stats.fps):'—'}</strong></div><div><small>Browser rAF/s</small><strong>{stats?Math.round(stats.raf):'—'}</strong></div><div><small>{tr('CPU draw time','CPU-Zeichenzeit')}</small><strong>{stats?stats.cpuMs.toFixed(2)+' ms':'—'}</strong></div><div><small>{tr('Frame interval','Frame-Intervall')}</small><strong>{stats?stats.frameMs.toFixed(1)+' ms':'—'}</strong></div></div>
     <div className="sg-dev-line"><label><input type="checkbox" checked={showFps} onChange={e=>setShowFps(e.target.checked)}/> FPS overlay</label><label>FPS limit <select value={fpsLimit} onChange={e=>setFpsLimit(Number(e.target.value))}><option value={30}>30</option><option value={60}>60</option><option value={0}>{tr('Uncapped','Unbegrenzt')}</option></select></label></div>
     <p className="sg-dev-hint">{renderMode==='gpu'?'WebGL2 · '+PARTICLE_COUNT.toLocaleString(language)+' '+tr('submitted vertices','übergebene Vertices'):renderMode==='fallback'?'Canvas2D · '+Math.ceil(PARTICLE_COUNT/10).toLocaleString(language)+' '+tr('sampled vertices','Stützpunkte'):renderMode} · {tr('CPU time excludes GPU completion.','CPU-Zeit ohne GPU-Abschluss.')} {!animations&&tr('Reduced motion: 8 FPS limit.','Animationen aus: 8-FPS-Limit.')}</p>
     <div className="sg-dev-divider"/>
     {!sandbox?<><p>{tr('Test changes are temporary. Your real save stays intact.','Teständerungen sind temporär. Dein echter Spielstand bleibt erhalten.')}</p><button className="sg-dev-primary" data-sg-sandbox-start type="button" onClick={enterSandbox}>{tr('Start test mode','Testmodus starten')}</button></>:<>
      <div className="sg-dev-line"><strong>{tr('Isolated test session','Isolierte Testsitzung')}</strong><button className="sg-dev-danger" data-sg-sandbox-end type="button" onClick={leaveSandbox}>{tr('Restore real save','Echten Spielstand laden')}</button></div>
      <h4>{tr('Simulation speed','Simulationsgeschwindigkeit')}</h4><div className="sg-dev-buttons">{[0,1,10,60,300].map(v=><button type="button" key={v} data-sg-speed={v} aria-pressed={speed===v} onClick={()=>changeSpeed(v)}>{v===0?tr('Pause','Pause'):'×'+v}</button>)}</div>
      <div className="sg-dev-buttons">{[60,600,3600].map((v,i)=><button type="button" key={v} onClick={()=>jump(v)}>+{['1 min','10 min','1 h'][i]}</button>)}<button type="button" onClick={()=>devChange((_s,now)=>fresh(now))}>{tr('Fresh galaxy','Neue Galaxie')}</button></div>
      <h4>{tr('Black hole mass presets','Schwarzlochmasse testen')}</h4><div className="sg-dev-buttons">{[3,6,15,30,45,59,60].map(exp=><button type="button" key={exp} data-sg-mass-preset={exp} onClick={()=>devChange((s,now)=>devMassPreset(s,exp,now))}>{exp===60?tr('Finish','Ende'):<>10<sup>{exp}</sup></>}</button>)}</div>
      <h4>{tr('Energy & research','Energie & Forschung')}</h4><div className="sg-dev-buttons"><button type="button" data-sg-grant-energy onClick={()=>devChange(s=>devGrantEnergy(s,1e6))}>+1M</button><button type="button" onClick={()=>devChange(s=>devGrantEnergy(s,1e60))}>+1e60</button><button type="button" onClick={()=>devChange(devFundResearch)}>{tr('Fund upgrades','Upgrades finanzieren')}</button><button type="button" onClick={()=>devChange(devMaxResearch)}>{tr('Max research','Max. Forschung')}</button></div>
      <div className="sg-dev-line"><select aria-label={tr('Research selection','Forschung auswählen')} value={researchIndex} onChange={e=>setResearchIndex(Number(e.target.value))}>{research.map((r,i)=><option key={r.id} value={i}>{r.name[de?1:0]}</option>)}</select><button type="button" onClick={()=>devChange(s=>devResearchLevel(s,researchIndex,s.levels[researchIndex]-1))}>−</button><strong>Lv {view.levels[researchIndex]}</strong><button type="button" onClick={()=>devChange(s=>devResearchLevel(s,researchIndex,s.levels[researchIndex]+1))}>+</button></div>
      <div className="sg-dev-buttons"><button type="button" onClick={()=>devChange(s=>({...s,cooldownUntil:0,pulseUntil:0,abilityCooldown:abilities.map(()=>0),abilityUntil:abilities.map(()=>0)}))}>{tr('Reset pulse cooldown','Impuls sofort bereit')}</button></div>
     </>}
    </section>}
    {renderMode==='fallback'&&<small className="sg-render-mode">{tr('Reduced rendering density','Reduzierte Darstellungsdichte')}</small>}
    {renderMode==='error'&&<p className="sg-render-error">{tr('Rendering unavailable. Accretion continues.','Rendering nicht verfügbar. Akkretion läuft weiter.')}</p>}
   </div>
   <AbilityPanel view={view} language={language} fmt={fmt} onActivate={triggerAbility}>
    <div className="sg-pulse sg-command" data-ready={!done&&cooldown===0} data-active={active}><button type="button" title={tr('12s wider attraction · 45s cooldown','12s erweitertes Einzugsfeld · 45s Abklingzeit')} onClick={pulse} disabled={done||cooldown>0}><span className="sg-command-icon" aria-hidden="true">◈</span><span className="sg-command-text"><strong>{tr('Gravity pulse','Gravitationsimpuls')}</strong><small>{active?tr('Active','Aktiv'):cooldown?tr('Recharge','Aufladen'):tr('READY','BEREIT')}</small></span><b>{active?Math.ceil((view.pulseUntil-view.savedAt)/1000)+'s':cooldown?cooldown+'s':'×1.8'}</b></button><progress aria-label={tr('Pulse cooldown','Impulsabklingzeit')} max={45} value={Math.max(0,45-cooldown)}/></div>
   </AbilityPanel>
   </div>
   <aside className="sg-panel" data-sg-panel={tab}>
    <nav className="sg-content-tabs" aria-label={tr('Progression panels','Fortschrittsmenüs')}>
     <button type="button" data-sg-tab="research" aria-pressed={tab==='research'} onClick={()=>setTab('research')}>{tr('Research','Forschung')}{affordable>0&&!done&&<b>{affordable}</b>}</button>
     <button type="button" data-sg-tab="goals" aria-pressed={tab==='goals'} onClick={()=>setTab('goals')}>{tr('Milestones','Ziele')}</button>
     <button type="button" data-sg-tab="atlas" aria-pressed={tab==='atlas'} onClick={()=>setTab('atlas')}>{tr('Galaxy','Galaxie')}</button>
    </nav>
    <div className="sg-panel-body">
    {tab==='atlas'&&<>
    <div className="sg-panel-title"><h2>{tr('The galaxy','Die Galaxie')}</h2><select aria-label={tr('Number format','Zahlenformat')} value={format} onChange={e=>setFormat(e.target.value as NumberFormat)}><option value="scientific">1.00e+9</option><option value="suffix">1B</option></select></div>
    <div className="sg-galaxy-stats"><div><small>{tr('Initial available mass','Ursprüngliche Materie')}</small><strong>1.00e+60</strong></div><div><small>{tr('Uncaptured matter','Ungebundene Materie')}</small><strong>{fmt(remaining,language)}</strong></div><div><small>{tr('Accretion disk','Akkretionsscheibe')}</small><strong>{fmt(diskMass(view),language)}</strong></div><div><small>{tr('Mass absorbed','Masse absorbiert')}</small><strong>{percent(overallFraction(view),language)}</strong></div></div>
    <div className="sg-progress"><div><span>{tr('Visible galaxy cleared','Sichtbare Galaxie geleert')}</span><b>{percent(cleared,language)}</b></div><progress max={1} value={cleared}/><small>{tr('Capture','Einfang')}: {fmt(captureRate(view),language)}/s · {tr('Disk capacity','Scheibenkapazität')}: {fmt(processingCapacity(view),language)}/s</small></div>
    <details className="sg-region-details" open><summary>{tr('Galactic regions','Galaktische Regionen')}</summary><div className="sg-regions">{regions.map((r,j)=><div key={r.end} data-active={regionFraction(view,j)>0&&regionFraction(view,j)<1}><span style={{color:'#'+r.color.toString(16)}}>●</span><span>{r.name[de?1:0]}</span><progress max={1} value={regionFraction(view,j)}/><small>{percent(regionFraction(view,j),language)}</small></div>)}</div></details>
    {mass>=1500&&<Atlas view={view} language={language} fmt={fmt}/>}</>}
    {tab==='goals'&&<Goals view={view} language={language} fmt={fmt} full/>}
    {tab==='research'&&<><div className="sg-research-heading"><h2>{tr('Make gravity stronger','Verstärke die Gravitation')}</h2><small>{done?tr('Galaxy complete','Galaxie abgeschlossen'):affordable>0?affordable+' '+tr('upgrades available','Upgrades verfügbar'):tr('Gather energy for your next upgrade','Sammle Energie für dein nächstes Upgrade')}</small>{!done&&!affordable&&nextResearch&&<div className="sg-next-research"><span>{nextResearch.r.name[de?1:0]}</span><b>{fmt(view.energy)} / {fmt(nextResearch.cost)}</b><progress aria-label={tr('Energy for next upgrade','Energie für nächstes Upgrade')} max={1} value={Math.min(1,view.energy/nextResearch.cost)}/></div>}</div>
    <div className="sg-feedback" role="status">{feedback?<><strong>{research[feedback.index].name[de?1:0]}</strong><span>{feedback.index===0?feedback.affectedBefore.toLocaleString(language)+' → '+feedback.affectedAfter.toLocaleString(language)+' '+tr('objects in reach','Objekte im Einzugsfeld'):fmt(feedback.before,language)+' → '+fmt(feedback.after,language)}</span></>:<span>{tr('Select an upgrade to strengthen your singularity.','Wähle ein Upgrade für deine Singularität.')}</span>}</div>
    {([{name:tr('Gravity','Gravitation'),indices:[0,1,4]},{name:tr('Accretion','Akkretion'),indices:[2,3]},{name:tr('Automation','Automatisierung'),indices:[5]}]).map(group=>{const visible=group.indices.filter(j=>researchUnlocked(view,j)||j<=3);return visible.length>0&&<div className="sg-research-branch" key={group.name}><small>{group.name}</small>{visible.map(j=>{const r=research[j],locked=!researchUnlocked(view,j),price=researchCost(view,j),maxed=view.levels[j]>=r.max;
 const preview={...view,levels:view.levels.map((v,i)=>i===j?Math.min(r.max,v+1):v)};
 const from=j===0?affectedObjects(view):metric(view,j),to=j===0?affectedObjects(preview):metric(preview,j),unit=j===0?tr(' objects',' Objekte'):j===1||j===2||j===4?'/s':j===3?'×':'';
 return <button key={r.id} className="sg-upgrade" data-ready={!done&&!locked&&!maxed&&view.energy>=price} data-sg-research={r.id} disabled={done||locked||maxed||view.energy<price} onClick={()=>purchase(j)}><span className="sg-dot research"/><span><strong>{r.name[de?1:0]} <em>Lv {view.levels[j]}</em></strong><small>{locked?tr('Unlock at mass ','Freischaltung ab Masse ')+fmt(r.unlock,language):r.description[de?1:0]}</small>{!locked&&!maxed&&<small className="sg-upgrade-preview">{fmt(from)} → {fmt(to)}{unit}</small>}</span><b>{maxed?'MAX':fmt(price,language)}</b></button>})}</div>})}
    </>}
    </div>
   </aside>
  </div>
 </section>;
}
