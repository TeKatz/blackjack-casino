import {useEffect,useRef,useState} from 'react';
import {Application,Graphics} from 'pixi.js';
import {advance,buy,cost,fresh,makeDust,normalize,production,pulseValue,recover,stepDust,structures,upgrade,upgradeCost,earn,MAX_PENDING} from './singularityModel';
import type {State,Dust} from './singularityModel';

type Props={profileKey:string;language:'de'|'en';animations:boolean};
const palette=[0x88baff,0x9f99ff,0xffd297,0xffa6c8,0x80e5e0,0xd3c2ff];
const fmt=(n:number,lang:'de'|'en')=>n>=1e6?n.toExponential(2):n.toLocaleString(lang,{maximumFractionDigits:n<100?1:0});
function read(key:string){const now=Date.now();try{return normalize(JSON.parse(localStorage.getItem(key)??'null'),now);}catch{return fresh(now);}}
export function SingularityScreen({profileKey,language,animations}:Props){
 const key='midnight.singularity.v1.'+profileKey;
 const de=language==='de',tr=(en:string,ger:string)=>de?ger:en;
 const [initial]=useState(()=>{const s=read(key),next=recover(s,Date.now());return {state:next,offline:Math.max(0,next.total-s.total)};});
 const state=useRef(initial.state),[view,setView]=useState(initial.state);
 const [storageError,setStorageError]=useState(false),[renderError,setRenderError]=useState(false);
 const host=useRef<HTMLDivElement>(null),spawn=useRef<((value:number)=>boolean)|null>(null);
 const motion=useRef(animations);motion.current=animations;
 const pendingCount=useRef(0);
 function persist(){try{localStorage.setItem(key,JSON.stringify(state.current));setStorageError(false);}catch{setStorageError(true);}}
 function update(next:State,save=false){state.current=next;setView(next);if(save)persist();}
 function capture(value:number){pendingCount.current=Math.max(0,pendingCount.current-1);const s=state.current;state.current={...earn(s,value),pending:Math.max(0,s.pending-value)};}
 function pulse(){
  const s=advance(state.current,Date.now()),value=pulseValue(s);
  if(pendingCount.current>=MAX_PENDING)return;
  if(spawn.current?.(value)){pendingCount.current++;update({...s,pending:s.pending+value},true);}
  else update(earn(s,value),true);
 }
 useEffect(()=>{
  let lastSave=Date.now();
  const tick=()=>{const now=Date.now();state.current=advance(state.current,now);setView(state.current);if(now-lastSave>=5000){lastSave=now;persist();}};
  const checkpoint=()=>{state.current=advance(state.current,Date.now());try{localStorage.setItem(key,JSON.stringify(state.current));}catch{/* surfaced by periodic save */}};
  const timer=window.setInterval(tick,125);
  window.addEventListener('pagehide',checkpoint);
  document.addEventListener('visibilitychange',checkpoint);
  persist();
  return()=>{window.clearInterval(timer);window.removeEventListener('pagehide',checkpoint);document.removeEventListener('visibilitychange',checkpoint);checkpoint();};
 },[key]);
 useEffect(()=>{
  const target=host.current;if(!target)return;
  let disposed=false,initialized=false,app:Application|undefined,observer:ResizeObserver|undefined;
  const particles:Dust[]=[];
  let elapsed=0,acc=0,auto=0;
  // Fixed simulation space. Display resolution changes only projection.
  const background=Array.from({length:260},(_,i)=>({x:((Math.sin(i*12.9898+1)*43758.5453)%1+1)%1,y:((Math.sin(i*78.233+4)*12543.214)%1+1)%1,r:i%13===0?1.4:.65}));
  async function start(){
   try{
    app=new Application();
    await app.init({width:Math.max(1,target!.clientWidth),height:Math.max(1,target!.clientHeight),backgroundAlpha:0,antialias:true,autoDensity:true,resolution:Math.min(2,window.devicePixelRatio||1),preference:'webgl'});
    initialized=true;
    if(disposed){app.destroy(true,{children:true});return;}
    target!.appendChild(app.canvas);
    const scene=new Graphics(),stars=new Graphics();app.stage.addChild(stars,scene);
    function resize(){if(!app||disposed)return;app.renderer.resize(Math.max(1,target!.clientWidth),Math.max(1,target!.clientHeight));stars.clear();for(const p of background)stars.circle(p.x*app.screen.width,p.y*app.screen.height,p.r).fill({color:0xb6c9ff,alpha:p.r>1?.65:.27});}
    observer=new ResizeObserver(resize);observer.observe(target!);resize();
    spawn.current=(value)=>{if(!motion.current)return false;const a=Math.random()*Math.PI*2;particles.push(makeDust(a,125+Math.random()*65,value));return true;};
    app.ticker.maxFPS=60;
    app.ticker.add(ticker=>{
     if(!app||disposed)return;
     const s=state.current,rate=production(s),horizon=17+Math.min(13,Math.log10(1+s.total)*2);
     const dt=Math.min(.1,ticker.deltaMS/1000);acc+=dt;auto+=dt*Math.min(22,Math.log2(1+rate)*2);
     if(!motion.current){for(const p of particles)if(p.value>0)capture(p.value);particles.length=0;acc=0;auto=0;}
     else{
      while(auto>=1){auto--;if(particles.length<200)particles.push(makeDust(Math.random()*Math.PI*2,145+Math.random()*115));}
      while(acc>=1/60){acc-=1/60;elapsed+=1/60;for(let i=particles.length-1;i>=0;i--){const p=particles[i];const hit=stepDust(p,1/60,300000+Math.min(240000,s.gravity*12000),horizon);if(hit||p.age>22||Math.hypot(p.x,p.y)>500){if(p.value>0)capture(p.value);particles.splice(i,1);}}}
     }
     const scale=Math.min(app.screen.width/620,app.screen.height/620),cx=app.screen.width/2,cy=app.screen.height/2;
     scene.clear();scene.position.set(cx,cy);scene.scale.set(scale);
     for(let i=0;i<8;i++)scene.ellipse(0,0,horizon+7+i*3,(horizon+7+i*3)*.65).stroke({color:i<3?0xffba70:0x9a6cff,width:2,alpha:.23-i*.02});
     for(let tier=0;tier<structures.length;tier++){
      const count=s.levels[tier];if(!count)continue;
      const r=65+tier*35,c=palette[tier],n=Math.min(48,count*(tier===5?5:3));
      scene.ellipse(0,0,r,r*.79).stroke({color:c,width:.7,alpha:.14});
      for(let j=0;j<n;j++){
       const a=j/n*Math.PI*2+elapsed*(.25/(1+tier*.35)),spiral=tier===5?j/n*35:0;
       const x=Math.cos(a)*(r+spiral),y=Math.sin(a)*(r+spiral)*.79,sz=tier===0?1.3:tier===1?2:tier===2?3.5:tier===3?4.5:2.5;
       scene.circle(x,y,sz*2.7).fill({color:c,alpha:.09});scene.circle(x,y,sz).fill({color:c,alpha:.88});
      }
     }
     for(const p of particles){const c=p.value>0?0xffe6ad:0x8db6ff;scene.moveTo(p.x,p.y).lineTo(p.x-p.vx*.085,p.y-p.vy*.085).stroke({color:c,width:1,alpha:.35});scene.circle(p.x,p.y,p.value>0?2.3:1.25).fill({color:c,alpha:.9});}
     scene.circle(0,0,horizon+2).stroke({color:0xffc48a,width:2,alpha:.85});scene.circle(0,0,horizon).fill(0x020208);
    });
   }catch{if(!disposed){setRenderError(true);spawn.current=null;}if(initialized&&app){app.destroy(true,{children:true});app=undefined;}}
  }
  void start();
  return()=>{disposed=true;spawn.current=null;observer?.disconnect();if(initialized&&app)app.destroy(true,{children:true});};
 },[]);
 const rate=production(view),tier=structures.reduce((max,g,i)=>view.levels[i]>0?i:max,-1);
 return <section className="singularity-screen">
  <div className="singularity-top"><div><p className="sg-kicker">DEVELOPMENT PROTOTYPE · 01</p><h1>Midnight Singularity</h1><p>{tr('From a single black hole to a living galaxy.','Vom einzelnen Schwarzen Loch zur lebendigen Galaxie.')}</p></div><div className="sg-metrics"><div><small>{tr('Matter','Materie')}</small><strong>{fmt(view.matter,language)}</strong></div><div><small>{tr('Production / s','Produktion / s')}</small><strong>+{fmt(rate,language)}</strong></div><div><small>{tr('Lifetime matter','Materie gesamt')}</small><strong>{fmt(view.total,language)}</strong></div></div></div>
  {initial.offline>0&&<p className="sg-notice">{tr('Recovered matter while away','Materie seit dem letzten Besuch')}: +{fmt(initial.offline,language)}</p>}
  {storageError&&<p role="alert" className="sg-notice">{tr('Local save unavailable. Progress may be lost.','Lokaler Spielstand nicht verfügbar. Fortschritt kann verloren gehen.')}</p>}
  <div className="sg-layout">
   <div className="sg-observatory"><div className="sg-space" ref={host} aria-label={tr('Galaxy simulation','Galaxiesimulation')}/><div className="sg-space-label"><span>◉ {tr('Singularity','Singularität')}</span><span>{tier<0?tr('Empty space','Leerer Raum'):structures[tier].name[de?1:0]}</span></div>{renderError&&<p className="sg-render-error">{tr('Rendering unavailable. Economy remains playable.','Rendering nicht verfügbar. Die Progression bleibt spielbar.')}</p>}<div className="sg-pulse"><button onClick={pulse} disabled={pendingCount.current>=MAX_PENDING}>{tr('Attract matter','Materie anziehen')} <b>+{fmt(pulseValue(view),language)}</b></button><small>{tr('Dust yields matter when it reaches the event horizon.','Staub liefert Materie am Ereignishorizont.')} {view.pending>0?' · '+fmt(view.pending,language)+' '+tr('incoming','im Anflug'):''}</small></div></div>
   <aside className="sg-panel"><h2>{tr('Build your galaxy','Baue deine Galaxie')}</h2><p>{tr('Every 10 structures of a type doubles their output.','Je 10 Strukturen einer Art verdoppeln deren Produktion.')}</p>
   {structures.map((g,i)=>{const locked=view.total<g.unlock,price=cost(view,i);return <button key={g.id} className="sg-upgrade" disabled={locked||view.matter<price||view.levels[i]>=250} onClick={()=>update(buy(advance(state.current,Date.now()),i),true)}><span className="sg-dot" style={{background:'#'+palette[i].toString(16)}}/><span><strong>{g.name[de?1:0]} <em>×{view.levels[i]}</em></strong><small>{locked?tr('Unlock at ','Freischaltung bei ')+fmt(g.unlock,language):'+'+fmt(g.rate*2**Math.floor(view.levels[i]/10)*1.28**view.gravity,language)+'/s · '+tr('next milestone: ','nächster Meilenstein: ')+(10-view.levels[i]%10)}</small></span><b>{fmt(price,language)}</b></button>})}
   <h2>{tr('Research','Forschung')}</h2>
   {(['focus','gravity'] as const).map(kind=><button key={kind} className="sg-upgrade" disabled={view[kind]>=80||view.matter<upgradeCost(view,kind)||(kind==='gravity'&&!view.levels[0])} onClick={()=>update(upgrade(advance(state.current,Date.now()),kind),true)}><span className="sg-dot research"/><span><strong>{kind==='focus'?tr('Matter density','Materiedichte'):tr('Gravitational lens','Gravitationslinse')} <em>Lv {view[kind]}</em></strong><small>{kind==='focus'?tr('+70% matter per pulse','+70% Materie pro Impuls'):tr('+28% passive output','+28% passive Produktion')}</small></span><b>{fmt(upgradeCost(view,kind),language)}</b></button>)}
   <p className="sg-foot">{tr('No stakes · local prototype save · up to 8 hours offline progress','Keine Einsätze · lokaler Prototyp-Spielstand · bis zu 8 Stunden Offline-Fortschritt')}</p></aside>
  </div>
 </section>;
}
