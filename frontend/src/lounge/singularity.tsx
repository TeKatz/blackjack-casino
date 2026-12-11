import {useEffect,useRef,useState} from 'react';
import {Application,Graphics} from 'pixi.js';
import {activatePulse,advance,absorbedMass,bandFraction,bandIndex,bands,blackHoleMass,buy,captureRate,completed,diskMass,fieldRadius,fresh,horizonRadius,normalize,overallFraction,processingCapacity,regions,regionFraction,remainingMass,research,researchCost,researchUnlocked} from './singularityModel';
import type {State} from './singularityModel';

type Props={profileKey:string;language:'de'|'en';animations:boolean};
const fmt=(n:number,lang:'de'|'en')=>n>=1e6||(n>0&&n<.01)?n.toExponential(2):n.toLocaleString(lang,{maximumFractionDigits:n<100?2:0});
const percent=(n:number,lang:'de'|'en')=>n===0?'0%':n===1?'100%':n*100<.01?(n*100).toExponential(2)+'%':Math.min(99.99,n*100).toLocaleString(lang,{maximumFractionDigits:2})+'%';
const random=(i:number)=>{const x=Math.sin(i*12.9898+78.233)*43758.5453;return x-Math.floor(x);};
const MARKERS=18;
const stars=bands.flatMap((b,i)=>Array.from({length:MARKERS},(_,j)=>{
 const seed=i*MARKERS+j+1,r=22+i*4.65+random(seed*11)*4.5;
 const arm=j%3,a=arm*2*Math.PI/3+r*.027+(random(seed*7)-.5)*(.35+(.5*i/58));
 return {band:i,rank:j,r,a,size:.65+random(seed*3)*1.55,bright:random(seed*5),color:regions[b.region].color};
}));
function read(key:string){const now=Date.now();try{return normalize(JSON.parse(localStorage.getItem(key)??'null'),now);}catch{return fresh(now);}}
export function SingularityScreen({profileKey,language,animations}:Props){
 const key='midnight.singularity.v2.'+profileKey,de=language==='de',tr=(en:string,ger:string)=>de?ger:en;
 const [initial]=useState(()=>{const s=read(key),next=advance(s,Date.now());return {state:next,offline:Math.max(0,absorbedMass(next)-absorbedMass(s))};});
 const state=useRef(initial.state),[view,setView]=useState(initial.state);
 const [storageError,setStorageError]=useState(false),[renderError,setRenderError]=useState(false),[zoom,setZoom]=useState(false);
 const host=useRef<HTMLDivElement>(null),motion=useRef(animations),zoomRef=useRef(zoom);motion.current=animations;zoomRef.current=zoom;
 function persist(){try{localStorage.setItem(key,JSON.stringify(state.current));setStorageError(false);}catch{setStorageError(true);}}
 function update(next:State,save=false){state.current=next;setView(next);if(save)persist();}
 function pulse(){const now=Date.now();update(activatePulse(advance(state.current,now),now),true);}
 useEffect(()=>{
  let lastSave=Date.now();
  const tick=()=>{const now=Date.now();state.current=advance(state.current,now);setView(state.current);if(now-lastSave>=5000){lastSave=now;persist();}};
  const checkpoint=()=>{state.current=advance(state.current,Date.now());try{localStorage.setItem(key,JSON.stringify(state.current));}catch{/* surfaced by periodic save */}};
  const timer=window.setInterval(tick,200);
  window.addEventListener('pagehide',checkpoint);document.addEventListener('visibilitychange',checkpoint);persist();
  return()=>{window.clearInterval(timer);window.removeEventListener('pagehide',checkpoint);document.removeEventListener('visibilitychange',checkpoint);checkpoint();};
 },[key]);
 useEffect(()=>{
  const target=host.current;if(!target)return;
  let disposed=false,initialized=false,app:Application|undefined,observer:ResizeObserver|undefined;
  let elapsed=0,displayScale=1;
  async function start(){
   try{
    app=new Application();
    await app.init({width:Math.max(1,target!.clientWidth),height:Math.max(1,target!.clientHeight),backgroundAlpha:0,antialias:true,autoDensity:true,resolution:Math.min(2,window.devicePixelRatio||1),preference:'webgl'});
    initialized=true;
    if(disposed){app.destroy(true,{children:true});return;}
    target!.appendChild(app.canvas);
    const background=new Graphics(),scene=new Graphics();app.stage.addChild(background,scene);
    function resize(){if(!app||disposed)return;app.renderer.resize(Math.max(1,target!.clientWidth),Math.max(1,target!.clientHeight));background.clear();for(let i=0;i<180;i++)background.circle(random(i*7+1)*app.screen.width,random(i*13+2)*app.screen.height,i%17===0?1.15:.5).fill({color:0xb6c9ff,alpha:i%17===0?.34:.12});}
    observer=new ResizeObserver(resize);observer.observe(target!);resize();
    app.ticker.maxFPS=30;
    app.ticker.add(ticker=>{
     if(!app||disposed)return;
     const s=state.current,i=bandIndex(s),horizon=horizonRadius(s),field=fieldRadius(s),active=s.savedAt<s.pulseUntil;
     const dt=Math.min(.1,ticker.deltaMS/1000);if(motion.current)elapsed+=dt;
     const goal=zoomRef.current?Math.max(1,270/Math.max(60,field+25)):1;
     displayScale=motion.current?displayScale+(goal-displayScale)*Math.min(1,dt*4):goal;
     const scale=Math.min(app.screen.width/620,app.screen.height/570)*displayScale;
     scene.clear();scene.position.set(app.screen.width/2,app.screen.height/2);scene.scale.set(scale);
     const fractions=bands.map((_,j)=>bandFraction(s,j)),captured=bands.map((_,j)=>bandFraction(s,j,true));
     // Seeded, stable galaxy markers. Each marker represents a finite share of
     // one mass band. No marker is replenished. Partial capture traces inspiral.
     for(const p of stars){
      const swallowed=fractions[p.band]*MARKERS-p.rank,drawn=captured[p.band]*MARKERS-p.rank;
      if(swallowed>=1)continue;
      const inward=Math.max(0,Math.min(1,drawn));
      const r=p.r*(1-inward)+(horizon+4)*inward;
      const a=p.a+elapsed*.13*Math.pow(50/Math.max(20,p.r),1.25)+inward*(2.7+Math.min(1.8,s.levels[1]*.04));
      const x=Math.cos(a)*r,y=Math.sin(a)*r*.82;
      const alpha=(.45+p.bright*.5)*(1-Math.max(0,swallowed)*.7);
      if(inward>0&&p.band===i){scene.moveTo(x,y).lineTo(Math.cos(a-.10)*(r+5),Math.sin(a-.10)*(r+5)*.82).stroke({color:p.color,width:.9,alpha:.4});}
      // Tidal research depicts an incoming mass parcel breaking into a stream;
      // fragments are a rendering of its existing ledger share, not new mass.
      if(inward>0&&inward<1&&s.levels[4]>0&&bands[p.band].exponent>=7){for(let k=1;k<=Math.min(5,1+Math.floor(s.levels[4]/8));k++){const f=inward*k*.035;scene.circle(Math.cos(a-f)*(r+k*1.6),Math.sin(a-f)*(r+k*1.6)*.82,Math.max(.5,p.size*.42)).fill({color:p.color,alpha:.5/(1+k*.12)});}}
      if(p.bright>.86)scene.circle(x,y,p.size*2.5).fill({color:p.color,alpha:.055});
      scene.circle(x,y,p.size).fill({color:p.color,alpha});
     }
     if(i>=0){scene.circle(0,0,field).stroke({color:active?0xffd49b:0x9c9bdf,width:active?1.7:.6,alpha:active?.58:.19});}
     if(active&&motion.current){const f=field*(.72+.28*Math.sin(elapsed*3)**2);scene.circle(0,0,f).stroke({color:0xd9c0ff,width:1,alpha:.27});}
     const glow=Math.min(1,Math.log10(1+diskMass(s))/Math.max(1,Math.log10(blackHoleMass(s))));
     for(let j=0;j<7;j++)scene.ellipse(0,0,horizon+4+j*2.8,(horizon+4+j*2.8)*.83).stroke({color:j<3?0xffc087:0x9a6cff,width:1.6,alpha:(.10+glow*.23)*(1-j*.1)});
     scene.circle(0,0,horizon+1.5).stroke({color:0xffc48a,width:1.3,alpha:.8});scene.circle(0,0,horizon).fill(0x020208);
    });
   }catch{if(!disposed)setRenderError(true);if(initialized&&app){app.destroy(true,{children:true});app=undefined;}}
  }
  void start();
  return()=>{disposed=true;observer?.disconnect();if(initialized&&app)app.destroy(true,{children:true});};
 },[]);
 const i=bandIndex(view),done=completed(view),band=i<0?bands[bands.length-1]:bands[i],fraction=done?1:bandFraction(view,i);
 const remaining=remainingMass(view),cooldown=Math.max(0,Math.ceil((view.cooldownUntil-view.savedAt)/1000)),active=view.pulseUntil>view.savedAt;
 return <section className="singularity-screen" data-sg-absorbed={view.absorbed}>
  <div className="singularity-top"><div><p className="sg-kicker">DEVELOPMENT PROTOTYPE · 02 / GALACTIC COLLAPSE</p><h1>Midnight Singularity</h1><p>{tr('One galaxy. Finite matter. An inevitable collapse.','Eine Galaxie. Endliche Materie. Ein unaufhaltsamer Kollaps.')}</p></div><div className="sg-metrics"><div><small>{tr('Black hole mass','Schwarzlochmasse')}</small><strong data-sg-mass>{fmt(blackHoleMass(view),language)}</strong></div><div><small>{tr('Capture / s','Einfangrate / s')}</small><strong>+{fmt(captureRate(view),language)}</strong></div><div><small>{tr('Accretion energy','Akkretionsenergie')}</small><strong>{fmt(view.energy,language)}</strong></div></div></div>
  {initial.offline>0&&<p className="sg-notice">{tr('Absorbed while away','In Abwesenheit absorbiert')}: +{fmt(initial.offline,language)}</p>}
  {storageError&&<p role="alert" className="sg-notice">{tr('Local save unavailable. Progress may be lost.','Lokaler Spielstand nicht verfügbar. Fortschritt kann verloren gehen.')}</p>}
  <div className="sg-layout">
   <div className="sg-observatory">
    <div className="sg-space" ref={host} aria-label={tr('Finite galaxy simulation','Endliche Galaxiesimulation')}/>
    <div className="sg-space-label"><span>◉ {done?tr('Galaxy consumed','Galaxie absorbiert'):regions[band.region].name[de?1:0]}</span><button className="sg-zoom" type="button" aria-pressed={zoom} onClick={()=>setZoom(!zoom)}>{zoom?tr('Galaxy view','Galaxieansicht'):tr('Focus on core','Kernansicht')}</button></div>
    {renderError&&<p className="sg-render-error">{tr('Rendering unavailable. Accretion continues.','Rendering nicht verfügbar. Akkretion läuft weiter.')}</p>}
    <div className="sg-pulse"><button onClick={pulse} disabled={done||cooldown>0}>{active?tr('Gravity pulse active','Gravitationsimpuls aktiv'):cooldown?tr('Recharge','Aufladen')+' · '+cooldown+'s':tr('Gravity pulse','Gravitationsimpuls')} <b>×2.25</b></button><small>{tr('12 seconds of stronger attraction · 45 second cooldown','12 Sekunden stärkere Anziehung · 45 Sekunden Abklingzeit')}</small></div>
   </div>
   <aside className="sg-panel">
    <h2>{tr('The galaxy','Die Galaxie')}</h2>
    <div className="sg-galaxy-stats"><div><small>{tr('Initial available mass','Ursprüngliche Materie')}</small><strong>1.00e+60</strong></div><div><small>{tr('Uncaptured matter','Ungebundene Materie')}</small><strong>{fmt(remaining,language)}</strong></div><div><small>{tr('Accretion disk','Akkretionsscheibe')}</small><strong>{fmt(diskMass(view),language)}</strong></div><div><small>{tr('Absorbed','Absorbiert')}</small><strong>{percent(overallFraction(view),language)}</strong></div></div>
    <div className="sg-progress"><div><span>{tr('Mass band','Massenstufe')} {done?58:i+1}/58 · 10<sup>{band.exponent}</sup></span><b>{percent(fraction,language)}</b></div><progress max={1} value={fraction}/><small>{done?tr('All matter absorbed.','Gesamte Materie absorbiert.'):tr('Disk processing capacity: ','Scheibenverarbeitung: ')+fmt(processingCapacity(view),language)+'/s'}</small></div>
    <div className="sg-regions">{regions.map((r,j)=><div key={r.end} data-active={!done&&j===band.region}><span style={{color:'#'+r.color.toString(16)}}>●</span><span>{r.name[de?1:0]}</span><progress max={1} value={regionFraction(view,j)}/><small>{percent(regionFraction(view,j),language)}</small></div>)}</div>
    <h2>{tr('Gravitational evolution','Gravitative Evolution')}</h2>
    {research.map((r,j)=>{const locked=!researchUnlocked(view,j),price=researchCost(view,j),maxed=view.levels[j]>=r.max;return <button key={r.id} className="sg-upgrade" disabled={done||locked||maxed||view.energy<price} onClick={()=>update(buy(advance(state.current,Date.now()),j),true)}><span className="sg-dot research"/><span><strong>{r.name[de?1:0]} <em>Lv {view.levels[j]}</em></strong><small>{locked?tr('Unlock at mass ','Freischaltung ab Masse ')+fmt(r.unlock,language):r.description[de?1:0]}</small></span><b>{maxed?'MAX':fmt(price,language)}</b></button>})}
    <p className="sg-foot">{tr('Finite matter · no stakes · up to 8 hours offline per visit','Endliche Materie · keine Einsätze · bis zu 8 Stunden offline je Besuch')}</p>
   </aside>
  </div>
 </section>;
}
