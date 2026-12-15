import {useEffect,useRef,useState} from 'react';
import type {Application} from 'pixi.js';
import {createMachine,step,WIDTH,HEIGHT,RADIUS,STEP,WALLS,OBJECTS,IDLE,tip} from './pinballPhysics';
import type {Input,Machine,Hit} from './pinballPhysics';
import {PinballAudio} from './pinballAudio';

type Props={language:'de'|'en';soundEnabled:boolean;animations:boolean;onExit:()=>void};
type Readout={score:number;best:number;drains:number;hits:number;ready:boolean;charge:number;fps:number;speed:number;left:boolean;right:boolean};
const read=(m:Machine,input:Input,fps=0):Readout=>({score:m.score,best:m.best,drains:m.drains,hits:m.hits,ready:m.ready,charge:m.charge,fps,speed:Math.round(Math.hypot(m.ball.vx,m.ball.vy)),left:input.left,right:input.right});
const keyAction=(code:string):keyof Input|null=>['ShiftLeft','ArrowLeft','KeyA'].includes(code)?'left':['ShiftRight','ArrowRight','KeyD'].includes(code)?'right':code==='Space'?'launch':null;
export function PinballScreen({language,soundEnabled,animations,onExit}:Props){
 const de=language==='de',tr=(en:string,ger:string)=>de?ger:en;
 const hostRef=useRef<HTMLDivElement>(null),machine=useRef(createMachine()),input=useRef<Input>({...IDLE}),keys=useRef(new Set<string>()),touch=useRef<Input>({...IDLE}),audio=useRef<PinballAudio|null>(null),motion=useRef(animations);
 const [info,setInfo]=useState(()=>read(machine.current,input.current)),[status,setStatus]=useState<'loading'|'ready'|'error'>('loading'),[generation,setGeneration]=useState(0);
 const [paused,setPaused]=useState(false),pause=useRef(false);
 const reconcile=()=>{const next={...touch.current};for(const code of keys.current){const action=keyAction(code);if(action)next[action]=true;}input.current=next;};
 const clear=()=>{keys.current.clear();touch.current={...IDLE};input.current={...IDLE};machine.current.charge=0;};
 const reset=()=>{clear();machine.current=createMachine(machine.current.best);setInfo(read(machine.current,input.current,info.fps));};
 const togglePause=()=>{clear();pause.current=!pause.current;setPaused(pause.current);};
 useEffect(()=>{motion.current=animations;},[animations]);
 useEffect(()=>{const a=new PinballAudio();audio.current=a;a.setEnabled(soundEnabled);return()=>{a.dispose();audio.current=null;};},[]);
 useEffect(()=>{audio.current?.setEnabled(soundEnabled);},[soundEnabled]);
 useEffect(()=>{
  const down=(e:KeyboardEvent)=>{
   if(e.altKey||e.ctrlKey||e.metaKey)return;
   if(e.code==='Escape'){e.preventDefault();clear();onExit();return;}
   if(e.code==='KeyR'&&!e.repeat){e.preventDefault();reset();return;}
   if(e.code==='KeyP'&&!e.repeat){e.preventDefault();togglePause();return;}
   const action=keyAction(e.code);if(!action||pause.current||status!=='ready')return;
   e.preventDefault();if(!keys.current.has(e.code)){keys.current.add(e.code);reconcile();audio.current?.arm();if(action!=='launch')audio.current?.play('coil',350,action==='left'?181:419);}
  };
  const up=(e:KeyboardEvent)=>{if(keyAction(e.code)){e.preventDefault();keys.current.delete(e.code);reconcile();}};
  const blur=()=>{clear();if(!pause.current){pause.current=true;setPaused(true);}};
  const visibility=()=>{if(document.hidden)blur();};
  window.addEventListener('keydown',down,true);window.addEventListener('keyup',up,true);window.addEventListener('blur',blur);document.addEventListener('visibilitychange',visibility);
  return()=>{window.removeEventListener('keydown',down,true);window.removeEventListener('keyup',up,true);window.removeEventListener('blur',blur);document.removeEventListener('visibilitychange',visibility);};
 },[onExit,status]);
 useEffect(()=>{
  const host=hostRef.current;if(!host)return;
  let cancelled=false,app:Application|undefined,observer:ResizeObserver|undefined;
  const init=async()=>{
   try{
    const {Application,Container,Graphics}=await import('pixi.js');
    if(cancelled)return;
    const instance=new Application();
    await instance.init({backgroundAlpha:0,antialias:true,resolution:Math.min(window.devicePixelRatio||1,2),autoDensity:true,preference:'webgl'});
    if(cancelled){instance.destroy(true,{children:true});return;}
    app=instance;host.appendChild(instance.canvas);instance.canvas.setAttribute('aria-label','Midnight Pinball playfield');
    const root=new Container(),board=new Container();instance.stage.addChild(root);root.addChild(board);board.position.set(25,25);
    const art=new Graphics();board.addChild(art);
    art.roundRect(-24,-24,648,1048,26).fill(0x0b121e).stroke({color:0x9b8054,width:2});
    art.roundRect(-17,-17,634,1034,20).fill(0x252c39).stroke({color:0x556b82,width:2});
    art.roundRect(0,0,WIDTH,HEIGHT,12).fill(0x102039);
    for(let i=0;i<35;i++)art.roundRect(12+i*4,16+i*7,576-i*8,960-i*14,12).fill({color:0x385b83,alpha:.017});
    // Printed playfield artwork stays beneath the collision geometry.
    for(let i=0;i<8;i++){const y=150+i*98;art.moveTo(45,y).lineTo(505,y).stroke({color:0x81b3d4,width:1,alpha:.07});}
    for(let i=0;i<8;i++){art.moveTo(65+i*58,42).lineTo(65+i*58,790).stroke({color:0x81b3d4,width:1,alpha:.04});}
    for(const r of [62,82,110])art.circle(272,552,r).stroke({color:0x688da8,width:1.5,alpha:.22});
    art.moveTo(272,480).lineTo(316,552).lineTo(272,624).lineTo(228,552).closePath().fill({color:0xd9b574,alpha:.07}).stroke({color:0xd9b574,width:2,alpha:.3});
    art.roundRect(523,192,60,765,6).fill({color:0x071323,alpha:.62});
    for(let y=230;y<860;y+=64)art.moveTo(540,y+9).lineTo(552,y-3).lineTo(564,y+9).stroke({color:0x84b6d8,width:2,alpha:.22});
    art.roundRect(530,868,45,91,5).fill(0x182b3b).stroke({color:0x5b7790,width:1.2});
    art.roundRect(198,938,204,62,4).fill(0x060b13);
    for(const x of [30,500])art.roundRect(x,786,15,145,5).fill(0x192f44);
    // Powered rubber assemblies and static geometry match physics coordinates.
    for(const points of [[[92,660],[157,754],[88,735]],[[452,660],[387,754],[456,735]]]){
     art.moveTo(points[0][0],points[0][1]).lineTo(points[1][0],points[1][1]).lineTo(points[2][0],points[2][1]).closePath().fill(0x244562).stroke({color:0x6097bd,width:2});
    }
    for(const w of WALLS){
     art.moveTo(w.ax,w.ay+3).lineTo(w.bx,w.by+3).stroke({color:0x050c16,width:w.r*2+5,alpha:.85});
     art.moveTo(w.ax,w.ay).lineTo(w.bx,w.by).stroke({color:w.kind==='sling'?0xcba363:0x4b657e,width:w.r*2,cap:'round'});
     art.moveTo(w.ax,w.ay).lineTo(w.bx,w.by).stroke({color:w.kind==='sling'?0xffdda0:0xc2d7e2,width:1.6,alpha:.9});
    }
    for(const o of OBJECTS){
     if(o.kind==='bumper'){
      art.circle(o.x+2,o.y+5,o.r+8).fill({color:0x030916,alpha:.7});
      art.circle(o.x,o.y,o.r+7).fill(0x1b2d42).stroke({color:0x657e9a,width:2});
      art.circle(o.x,o.y,o.r).fill(0x9c7948).stroke({color:0xf2ce8b,width:2});
      art.circle(o.x,o.y,o.r-8).fill(0x263e57).stroke({color:0xd6ac6b,width:2});
      art.circle(o.x,o.y,o.r-15).fill(0xe4c58e);
      art.circle(o.x-4,o.y-5,6).fill({color:0xfff4d0,alpha:.75});
     }else if(o.kind==='target'){
      art.circle(o.x,o.y,o.r+4).fill(0x101926).stroke({color:0x54738a,width:1});
      art.circle(o.x,o.y,o.r).fill(0x9c7745).stroke({color:0xe9c07e,width:2});
      art.circle(o.x,o.y,o.r-5).fill(0xe4d7b1);
     }else{art.circle(o.x,o.y,o.r+2).fill(0x121c2c);art.circle(o.x,o.y,o.r).fill(0x8097aa).stroke({color:0xd7e3ed,width:1});art.circle(o.x-2,o.y-2,2).fill(0xeaf0f2);}
    }
    const glow=new Graphics(),arms=new Graphics(),plunger=new Graphics(),ballShadow=new Graphics(),ball=new Graphics();board.addChild(glow,arms,plunger,ballShadow,ball);
    ballShadow.ellipse(4,5,RADIUS*1.1,RADIUS*.82).fill({color:0x02070d,alpha:.6});
    ball.circle(0,0,RADIUS).fill(0x607a8d).stroke({color:0xc9dce6,width:1});
    for(let i=0;i<9;i++)ball.circle(-2-i*.19,-2-i*.19,RADIUS-1-i*.95).fill({color:0xeaf3fa,alpha:.12});
    ball.ellipse(-3,-4,4.2,3).fill({color:0xffffff,alpha:.88});ball.ellipse(4,4,3.8,1.4).fill({color:0x172b3b,alpha:.5});
    const resize=()=>{const w=Math.max(1,host.clientWidth),h=Math.max(1,host.clientHeight);instance.renderer.resize(w,h);const scale=Math.min(w/650,h/1050);root.scale.set(scale);root.position.set((w-650*scale)/2,(h-1050*scale)/2);};
    observer=new ResizeObserver(resize);observer.observe(host);resize();
    let accumulator=0,readAt=0,frames=0,elapsed=0,fps=0;
    const impacts:Hit[]=[];
    const sink=(hit:Hit)=>{if(impacts.length<32)impacts.push(hit);};
    instance.ticker.maxFPS=144;
    instance.ticker.add(ticker=>{
     const seconds=Math.min(.05,Math.max(0,ticker.deltaMS/1000)),m=machine.current;
     frames++;elapsed+=Math.max(0,ticker.deltaMS/1000);
     if(!pause.current){accumulator+=seconds;impacts.length=0;while(accumulator>=STEP){step(m,input.current,STEP,sink);accumulator-=STEP;}
      impacts.sort((a,b)=>b.speed-a.speed);
      for(const hit of impacts.slice(0,6))audio.current?.play(hit.kind,hit.speed,hit.x);
     }else accumulator=0;
     const b=m.ball;ball.position.set(b.x,b.y);ballShadow.position.set(b.x,b.y);
     arms.clear();
     for(let i=0;i<2;i++){
      const f=m.flippers[i],p=tip(f);
      arms.moveTo(f.x,f.y+4).lineTo(p.x,p.y+4).stroke({color:0x030911,width:f.r*2+7,cap:'round',alpha:.85});
      arms.moveTo(f.x,f.y).lineTo(p.x,p.y).stroke({color:0x815b36,width:f.r*2,cap:'round'});
      arms.moveTo(f.x,f.y).lineTo(p.x,p.y).stroke({color:input.current[i===0?'left':'right']?0xffdda0:0xe3b56c,width:f.r*2-5,cap:'round'});
      arms.moveTo(f.x,f.y-3).lineTo(p.x,p.y-3).stroke({color:0xffedc1,width:1.4,alpha:.8,cap:'round'});
      arms.circle(f.x,f.y,6).fill(0xc5cbd0).stroke({color:0x4c5c6e,width:1.2});
     }
     plunger.clear();
     const pull=m.charge*23,base=944+pull;
     plunger.rect(547,923+RADIUS+pull,10,Math.max(4,base-923-RADIUS-pull)).fill(0x9baaba);
     plunger.roundRect(535,base,34,8,2).fill(0xc3a574).stroke({color:0xffe0aa,width:1});
     for(let j=0;j<5;j++)plunger.moveTo(543,base+9+j*2).lineTo(561,base+10+j*2).stroke({color:0x7291a5,width:1});
     if(m.ready)plunger.circle(b.x,b.y,RADIUS+5).stroke({color:0xe2c083,width:1.6,alpha:.65});
     glow.clear();
     for(const o of OBJECTS){
      const f=Math.max(0,(m.flash[o.id]??0)-m.time)/.16;
      if(f>0){const alpha=motion.current?Math.min(1,f):.6;glow.circle(o.x,o.y,o.r+7).stroke({color:0xffdda0,width:4,alpha});glow.circle(o.x,o.y,o.r-5).fill({color:0xffe6a8,alpha:alpha*.5});}
     }
     for(const w of WALLS)if(w.kind==='sling'&&(m.flash[w.id]??0)>m.time)glow.moveTo(w.ax,w.ay).lineTo(w.bx,w.by).stroke({color:0xffe6ac,width:8,alpha:.8});
     readAt+=seconds;
     if(elapsed>=.5){fps=Math.round(frames/elapsed);frames=0;elapsed=0;}
     if(readAt>=.10){readAt=0;setInfo(read(m,input.current,fps));}
    });
    setStatus('ready');
   }catch{if(!cancelled)setStatus('error');}
  };
  void init();
  return()=>{cancelled=true;observer?.disconnect();if(app)app.destroy(true,{children:true});};
 },[generation]);
 const press=(action:keyof Input)=>{if(pause.current||status!=='ready')return;touch.current[action]=true;reconcile();audio.current?.arm();if(action!=='launch')audio.current?.play('coil',350,action==='left'?181:419);};
 const release=(action:keyof Input)=>{touch.current[action]=false;reconcile();};
 const control=(action:keyof Input,label:string,hint:string,active:boolean)=><button type="button" className="pinball-control" data-active={active} disabled={paused||status!=='ready'} onPointerDown={e=>{e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);press(action);}} onPointerUp={e=>{release(action);if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);}} onPointerCancel={()=>release(action)} onLostPointerCapture={()=>release(action)}><strong>{label}</strong><small>{hint}</small></button>;
 return <section className="pinball-screen" data-motion={animations} data-pinball-render={status}>
  <header className="pinball-title"><div><small>THE MIDNIGHT CLUB · DEV BUILD 0.1</small><h1>Midnight Pinball</h1><p>{tr('The Foundry · mechanical physics prototype','The Foundry · Mechanischer Physikprototyp')}</p></div><div className="pinball-status"><i data-ready={info.ready}/>{paused?tr('Paused','Pausiert'):info.ready?tr('Ready to launch','Abschussbereit'):tr('Ball in play','Kugel im Spiel')}</div></header>
  <div className="pinball-layout">
   <aside className="pinball-side pinball-score"><small>THE FOUNDRY</small><div className="pinball-display"><span>SCORE</span><strong>{info.score.toLocaleString(language)}</strong></div><div className="pinball-stat"><span>{tr('Session best','Sitzungsrekord')}</span><b>{info.best.toLocaleString(language)}</b></div><div className="pinball-stat"><span>{tr('Balls lost','Verlorene Kugeln')}</span><b>{info.drains}</b></div><div className="pinball-stat"><span>{tr('Scoring hits','Punktetreffer')}</span><b>{info.hits}</b></div><div className="pinball-rule"><b>{tr('Free play','Freies Spiel')}</b><p>{tr('Unlimited balls. Test the mechanical feel without stakes or rewards.','Unbegrenzte Kugeln. Teste das mechanische Spielgefühl ohne Einsätze oder Belohnungen.')}</p></div></aside>
   <div className="pinball-table"><div ref={hostRef} className="pinball-canvas"/>{status!=='ready'&&<div className="pinball-overlay">{status==='loading'?tr('Preparing the machine…','Flipper wird vorbereitet…'):<><b>{tr('Renderer unavailable','Renderer nicht verfügbar')}</b><button onClick={()=>{setStatus('loading');setGeneration(g=>g+1);}}>{tr('Retry','Erneut versuchen')}</button></>}</div>}{paused&&status==='ready'&&<div className="pinball-overlay"><b>{tr('Paused','Pausiert')}</b><button onClick={togglePause}>{tr('Resume','Fortsetzen')}</button></div>}</div>
   <aside className="pinball-side pinball-controls"><small>{tr('MECHANICAL CONTROLS','MECHANISCHE STEUERUNG')}</small><div className="pinball-control-grid">{control('left',tr('Left flipper','Links'),'A / ⇧ L',info.left)}{control('right',tr('Right flipper','Rechts'),'D / ⇧ R',info.right)}</div>
    <div className="pinball-charge"><span>{tr('Plunger tension','Federkraft')} <b>{Math.round(info.charge*100)}%</b></span><progress max={1} value={info.charge}/></div>{control('launch',tr('Hold to charge','Halten zum Spannen'),tr('SPACE · release to launch','LEERTASTE · loslassen'),info.charge>0)}
    <p>{tr('The arrow keys also operate the flippers. Hold a flipper up to catch a slow ball.','Auch die Pfeiltasten steuern die Flipper. Halte einen Flipper oben, um eine langsame Kugel abzufangen.')}</p>
    <div className="pinball-actions"><button onClick={togglePause}>{paused?tr('Resume','Fortsetzen'):tr('Pause','Pause')} · P</button><button onClick={reset}>{tr('Reset','Neustart')} · R</button></div>
    <div className="pinball-debug"><small>PHYSICS LAB</small><div className="pinball-stat"><span>{tr('Fixed step','Feste Simulation')}</span><b>480 Hz</b></div><div className="pinball-stat"><span>Render FPS</span><b>{info.fps||'—'}</b></div><div className="pinball-stat"><span>{tr('Ball speed','Kugeltempo')}</span><b>{info.speed}</b></div><p>{tr('Planar dynamics · moving contact surfaces · powered impulses','Planare Dynamik · bewegte Kontaktflächen · aktive Impulse')}</p></div>
    <button onClick={onExit}>← Chill Lounge</button>
   </aside>
  </div>
 </section>;
}
