import {useEffect,useRef,useState} from 'react';
import type {Application,Texture} from 'pixi.js';
import {createMachine,step,RADIUS,STEP,WALLS,OBJECTS,IDLE} from './pinballPhysics';
import type {Input,Machine,Hit} from './pinballPhysics';
import {PinballAudio} from './pinballAudio';
import {foundryPlayfield,foundryFlipper,foundryBall} from './pinballArtwork';
import {newFeedback,observeHit,advanceFeedback,signalTitle} from './pinballFeedback';
import type {Feedback,Signal} from './pinballFeedback';

type Props={language:'de'|'en';soundEnabled:boolean;animations:boolean;onExit:()=>void};
type Readout={score:number;best:number;drains:number;hits:number;ready:boolean;charge:number;fps:number;speed:number;left:boolean;right:boolean;signal:Signal;chain:number;gain:number;targetMask:number};
const read=(m:Machine,input:Input,f:Feedback,fps=0):Readout=>({score:m.score,best:m.best,drains:m.drains,hits:m.hits,ready:m.ready,charge:m.charge,fps,speed:Math.round(Math.hypot(m.ball.vx,m.ball.vy)),left:input.left,right:input.right,signal:f.signal,chain:f.chain,gain:f.gain,targetMask:f.targetMask});
const keyAction=(code:string):keyof Input|null=>['ShiftLeft','ArrowLeft','KeyA'].includes(code)?'left':['ShiftRight','ArrowRight','KeyD'].includes(code)?'right':code==='Space'?'launch':null;
export function PinballScreen({language,soundEnabled,animations,onExit}:Props){
 const de=language==='de',tr=(en:string,ger:string)=>de?ger:en;
 const hostRef=useRef<HTMLDivElement>(null),machine=useRef(createMachine()),input=useRef<Input>({...IDLE}),keys=useRef(new Set<string>()),touch=useRef<Input>({...IDLE}),audio=useRef<PinballAudio|null>(null),motion=useRef(animations);
 const feedback=useRef(newFeedback());
 const [info,setInfo]=useState(()=>read(machine.current,input.current,feedback.current)),[status,setStatus]=useState<'loading'|'ready'|'error'>('loading'),[generation,setGeneration]=useState(0);
 const [paused,setPaused]=useState(false),pause=useRef(false);
 const reconcile=()=>{const next={...touch.current};for(const code of keys.current){const action=keyAction(code);if(action)next[action]=true;}input.current=next;};
 const clear=()=>{keys.current.clear();touch.current={...IDLE};input.current={...IDLE};machine.current.charge=0;};
 const reset=()=>{clear();machine.current=createMachine(machine.current.best);feedback.current=newFeedback();setInfo(read(machine.current,input.current,feedback.current,info.fps));};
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
  let cancelled=false,app:Application|undefined,observer:ResizeObserver|undefined;const textures:Texture[]=[];
  const init=async()=>{
   try{
    const {Application,Container,Graphics,Sprite,Texture}=await import('pixi.js');
    if(cancelled)return;
    const instance=new Application();
    await instance.init({backgroundAlpha:0,antialias:true,resolution:Math.min(window.devicePixelRatio||1,2),autoDensity:true,preference:'webgl'});
    if(cancelled){instance.destroy(true,{children:true});return;}
    app=instance;host.appendChild(instance.canvas);instance.canvas.setAttribute('aria-label','Midnight Pinball playfield');
    const root=new Container(),board=new Container();instance.stage.addChild(root);root.addChild(board);board.position.set(25,25);
    const playfieldTexture=Texture.from(foundryPlayfield()),flipperTexture=Texture.from(foundryFlipper()),ballTexture=Texture.from(foundryBall());
    textures.push(playfieldTexture,flipperTexture,ballTexture);
    const art=new Sprite(playfieldTexture);art.position.set(-25,-25);art.width=650;art.height=1050;board.addChild(art);
    const glow=new Graphics(),effects=new Graphics(),armShadows=new Graphics(),plunger=new Graphics(),ballShadow=new Graphics();
    board.addChild(glow,effects,armShadows,plunger);
    const arms=machine.current.flippers.map(()=>{
     const arm=new Sprite(flipperTexture);arm.anchor.set(16/130,.5);arm.width=130;arm.height=32;board.addChild(arm);return arm;
    });
    const ball=new Sprite(ballTexture);ball.anchor.set(.5);ball.width=24;ball.height=24;
    ballShadow.ellipse(4,5,RADIUS*1.1,RADIUS*.82).fill({color:0x02070d,alpha:.6});
    board.addChild(ballShadow,ball);
    const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
    let lampElapsed=1;
    const resize=()=>{const w=Math.max(1,host.clientWidth),h=Math.max(1,host.clientHeight);instance.renderer.resize(w,h);const scale=Math.min(w/650,h/1050);root.scale.set(scale);root.position.set((w-650*scale)/2,(h-1050*scale)/2);};
    observer=new ResizeObserver(resize);observer.observe(host);resize();
    let accumulator=0,readAt=0,frames=0,elapsed=0,fps=0;
    const impacts:Hit[]=[];
    const sink=(hit:Hit)=>{observeHit(feedback.current,hit,motion.current&&!reduced.matches);if(impacts.length<32)impacts.push(hit);};
    instance.ticker.maxFPS=144;
    instance.ticker.add(ticker=>{
     const seconds=Math.min(.05,Math.max(0,ticker.deltaMS/1000)),m=machine.current,f=feedback.current,animate=motion.current&&!reduced.matches;
     frames++;elapsed+=Math.max(0,ticker.deltaMS/1000);
     if(!pause.current){accumulator+=seconds;impacts.length=0;while(accumulator>=STEP){step(m,input.current,STEP,sink);accumulator-=STEP;}
      impacts.sort((a,b)=>b.speed-a.speed);
      for(const hit of impacts.slice(0,6))audio.current?.play(hit.kind,hit.speed,hit.x);
     }else accumulator=0;
     advanceFeedback(f,m,pause.current?0:seconds,animate);
     // Keep every visible collision edge locked to the simulation coordinates.
     const b=m.ball;ball.position.set(b.x,b.y);ballShadow.position.set(b.x,b.y);
     armShadows.clear();
     for(let i=0;i<2;i++){
      const f=m.flippers[i],arm=arms[i],tx=f.x+Math.cos(f.angle)*f.length,ty=f.y+Math.sin(f.angle)*f.length;
      armShadows.moveTo(f.x+2,f.y+5).lineTo(tx+2,ty+5).stroke({color:0x030908,width:f.r*2+5,cap:'round',alpha:.65});
      arm.position.set(f.x,f.y);arm.rotation=f.angle;
      arm.tint=input.current[i===0?'left':'right']?0xfff0d7:0xffffff;
     }
     plunger.clear();
     const pull=m.charge*23,base=944+pull;
     // Silver piston and copper spring, within the original shooter channel.
     plunger.roundRect(546,923+RADIUS+pull,12,Math.max(4,base-923-RADIUS-pull),3).fill(0x424e4e);
     plunger.rect(548,923+RADIUS+pull,3,Math.max(4,base-923-RADIUS-pull)).fill(0xd0d5c6);
     plunger.roundRect(535,base,34,8,2).fill(0x97643b).stroke({color:0xe9c08c,width:1});
     plunger.rect(539,base+1,26,2).fill(0xf6d8a6);
     for(let j=0;j<5;j++)plunger.moveTo(543,base+9+j*2).lineTo(561,base+10+j*2).stroke({color:0xa7a29a,width:1.2});
     if(m.ready)plunger.circle(b.x,b.y,RADIUS+5).stroke({color:0xe5bd80,width:1.4,alpha:.65});
     lampElapsed+=seconds;
     if(lampElapsed>=1/60){
      lampElapsed=0;glow.clear();
      if(animate&&f.impact>0){for(const x of [-19,619])glow.roundRect(x-2,45,4,910,2).fill({color:0xffbb6a,alpha:Math.min(.55,f.impact)});}
      const clock=animate?m.time:0;
      // Small printed light inserts in the central furnace emblem. No new targets.
      for(let i=0;i<5;i++){
       const x=208+i*32,active=(f.targetMask&(1<<i))!==0,alpha=active?.92:animate?.15+.12*(.5+.5*Math.sin(clock*1.8-i*.8)):.20;
       glow.roundRect(x-9,632,18,6,2).fill({color:active?0x9fe5d6:0xd9a768,alpha});
       if(active)glow.roundRect(x-11,630,22,10,3).stroke({color:0x9fe5d6,width:1,alpha:.4});
      }
      for(let i=0;i<8;i++){
       const y=347+i*31,level=f.chainTime>0?Math.min(1,f.chain/8):0;
       for(const x of [37,507])glow.roundRect(x-3,y,6,12,2).fill({color:0xffb36a,alpha:i<Math.ceil(level*8)?.8:.15});
      }
      // Light only, never additional solid geometry.
      for(let i=0;i<9;i++){
       const y=245+i*68,alpha=m.ready?(animate ? .24+.55*(.5+.5*Math.sin(clock*4-i*.62)):.65):.16;
       glow.roundRect(529,y,3,17,1).fill({color:0xffc479,alpha});
       glow.roundRect(573,y,3,17,1).fill({color:0xffc479,alpha:alpha*.7});
      }
      for(const o of OBJECTS){
       if(o.kind==='post')continue;
       const hit=Math.max(0,(m.flash[o.id]??0)-m.time)/.16;
       const pulse=animate?Math.max(hit,f.lamps[o.id]??0):hit>0?.7:0;
       if(o.kind==='bumper'){
        glow.circle(o.x,o.y,o.r-5).stroke({color:0xffbe64,width:2,alpha:.38+pulse*.54});
        if(pulse>0){for(let j=0;j<3;j++)glow.circle(o.x,o.y,o.r+3+j*3).stroke({color:0xffbb60,width:3,alpha:pulse*(.29-j*.075)});glow.circle(o.x,o.y,o.r-16).fill({color:0xffebbe,alpha:pulse*.7});}
       }else{
        const marked=(f.targetMask&(1<<(o.id-301)))!==0;
        glow.circle(o.x,o.y,o.r-4).fill({color:marked?0x9fe5d6:0xffc678,alpha:Math.min(1,(marked?.36:.10)+pulse*.62)});
        if(pulse>0)glow.circle(o.x,o.y,o.r+2).stroke({color:0xb6f8e6,width:2,alpha:pulse*.9});
       }
      }
      for(const w of WALLS)if(w.kind==='sling'){
       const hit=Math.max(0,(m.flash[w.id]??0)-m.time)/.16;
       glow.moveTo(w.ax,w.ay).lineTo(w.bx,w.by).stroke({color:0xffc478,width:3,alpha:.2+Math.min(1,animate?Math.max(hit,f.lamps[w.id]??0):hit)*.7});
      }
     }
     effects.clear();
     if(animate){
      for(const p of f.pulses){
       const t=p.age/p.life,alpha=(1-t)*(1-t),strength=p.strength;
       if(p.kind==='bumper'){
        const r=31+t*(24+strength*22);
        effects.circle(p.x,p.y,r).stroke({color:p.color,width:2.5,alpha:alpha*.65});
        effects.circle(p.x,p.y,r+5).stroke({color:p.color,width:1,alpha:alpha*.35});
       }else if(p.kind==='target'){
        const r=12+t*21;
        effects.circle(p.x,p.y,r).stroke({color:p.color,width:2,alpha:alpha*.8});
        for(let i=0;i<4;i++){const a=i*Math.PI/2;effects.moveTo(p.x+Math.cos(a)*r,p.y+Math.sin(a)*r).lineTo(p.x+Math.cos(a)*(r+5),p.y+Math.sin(a)*(r+5)).stroke({color:p.color,width:2,alpha:alpha*.8});}
       }else if(p.kind==='sling'){
        const dx=Math.cos(p.angle),dy=Math.sin(p.angle),nx=-dy,ny=dx;
        for(let i=0;i<3;i++){const shift=(t*25+i*6)*(p.x<300?-1:1);effects.moveTo(p.x-dx*13+nx*shift,p.y-dy*13+ny*shift).lineTo(p.x+dx*13+nx*shift,p.y+dy*13+ny*shift).stroke({color:p.color,width:2,alpha:alpha*(.8-i*.2)});}
       }else if(p.kind==='launch'){
        for(let i=0;i<3;i++)effects.roundRect(540,p.y-t*140-i*18,24,5,2).fill({color:p.color,alpha:alpha*(.6-i*.12)});
       }else if(p.kind==='drain'){
        effects.roundRect(201,946,198,12,2).stroke({color:p.color,width:2,alpha:alpha*.7});
       }else effects.circle(p.x,p.y,5+t*12).stroke({color:p.color,width:1.5,alpha:alpha*.55});
      }
      for(const p of f.sparks){const alpha=1-p.age/p.life;effects.moveTo(p.x-p.vx*.025,p.y-p.vy*.025).lineTo(p.x,p.y).stroke({color:p.color,width:1.6,alpha:alpha*.7});}
     }
     readAt+=seconds;
     if(elapsed>=.5){fps=Math.round(frames/elapsed);frames=0;elapsed=0;}
     if(readAt>=.10){readAt=0;setInfo(read(m,input.current,f,fps));}
    });
    setStatus('ready');
   }catch{if(!cancelled)setStatus('error');}
  };
  void init();
  return()=>{cancelled=true;observer?.disconnect();if(app)app.destroy(true,{children:true});for(const texture of textures)texture.destroy(true);};
 },[generation]);
 const press=(action:keyof Input)=>{if(pause.current||status!=='ready')return;touch.current[action]=true;reconcile();audio.current?.arm();if(action!=='launch')audio.current?.play('coil',350,action==='left'?181:419);};
 const release=(action:keyof Input)=>{touch.current[action]=false;reconcile();};
 const control=(action:keyof Input,label:string,hint:string,active:boolean)=><button type="button" className="pinball-control" data-active={active} disabled={paused||status!=='ready'} onPointerDown={e=>{e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);press(action);}} onPointerUp={e=>{release(action);if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);}} onPointerCancel={()=>release(action)} onLostPointerCapture={()=>release(action)}><strong>{label}</strong><small>{hint}</small></button>;
 return <section className="pinball-screen" data-motion={animations} data-pinball-render={status}>
  <header className="pinball-title"><div><small>THE MIDNIGHT CLUB · DEV BUILD 0.3</small><h1>Midnight Pinball</h1><p>{tr('The Foundry · Industrial series','The Foundry · Industrial Series')}</p></div><div className="pinball-status"><i data-ready={info.ready}/>{paused?tr('Paused','Pausiert'):info.ready?tr('Ready to launch','Abschussbereit'):tr('Ball in play','Kugel im Spiel')}</div></header>
  <div className="pinball-layout">
   <aside className="pinball-side pinball-score"><div className="pinball-brand"><div className="pinball-brand-mark" aria-hidden="true"><i/><i/><i/></div><small>MIDNIGHT WORKS</small><h2>THE FOUNDRY</h2><span>INDUSTRIAL SERIES · No. 01</span></div><div className="pinball-display" data-active={info.gain>0}><span>{tr('SCORE','PUNKTE')}</span><strong>{info.score.toLocaleString(language)}</strong><div className="pinball-score-gain" data-active={info.gain>0}>{info.gain>0?'+'+info.gain.toLocaleString(language):' '}</div><div className="pinball-display-lamps" aria-hidden="true">{Array.from({length:8},(_,i)=><i key={i} data-lit={i<Math.min(8,info.chain)}/>)}</div></div><div className="pinball-stat"><span>{tr('Session best','Sitzungsrekord')}</span><b>{info.best.toLocaleString(language)}</b></div><div className="pinball-stat"><span>{tr('Balls lost','Verlorene Kugeln')}</span><b>{info.drains}</b></div><div className="pinball-stat"><span>{tr('Scoring hits','Punktetreffer')}</span><b>{info.hits}</b></div><div className="pinball-telemetry" data-signal={info.signal}><small>{tr('LIVE SIGNAL','LIVE-SIGNAL')}</small><strong>{signalTitle[info.signal][de?1:0]}</strong><div className="pinball-target-lamps" aria-label={tr('Targets hit this ball','Getroffene Ziele dieser Kugel')}>{Array.from({length:5},(_,i)=><span key={i} data-lit={(info.targetMask&(1<<i))!==0}>{i+1}</span>)}</div><div className="pinball-chain"><span>{tr('Hit sequence','Trefferfolge')}</span><b>{info.chain>1?info.chain+'×':'—'}</b></div></div><div className="pinball-rule"><span className="pinball-stamp">FREE PLAY</span><b>{tr('Free play','Freies Spiel')}</b><p>{tr('Unlimited balls. Test the mechanical feel without stakes or rewards.','Unbegrenzte Kugeln. Teste das mechanische Spielgefühl ohne Einsätze oder Belohnungen.')}</p></div></aside>
   <div className="pinball-table" data-signal={info.signal}><div className="pinball-cabinet-label" aria-hidden="true">FOUNDRY / 01</div><div ref={hostRef} className="pinball-canvas"/>{status!=='ready'&&<div className="pinball-overlay">{status==='loading'?tr('Preparing the machine…','Flipper wird vorbereitet…'):<><b>{tr('Renderer unavailable','Renderer nicht verfügbar')}</b><button onClick={()=>{setStatus('loading');setGeneration(g=>g+1);}}>{tr('Retry','Erneut versuchen')}</button></>}</div>}{paused&&status==='ready'&&<div className="pinball-overlay"><b>{tr('Paused','Pausiert')}</b><button onClick={togglePause}>{tr('Resume','Fortsetzen')}</button></div>}</div>
   <aside className="pinball-side pinball-controls"><small>{tr('MECHANICAL CONTROLS','MECHANISCHE STEUERUNG')}</small><div className="pinball-control-grid">{control('left',tr('Left flipper','Links'),'A / ⇧ L',info.left)}{control('right',tr('Right flipper','Rechts'),'D / ⇧ R',info.right)}</div>
    <div className="pinball-charge"><span>{tr('Plunger tension','Federkraft')} <b>{Math.round(info.charge*100)}%</b></span><progress max={1} value={info.charge}/></div>{control('launch',tr('Hold to charge','Halten zum Spannen'),tr('SPACE · release to launch','LEERTASTE · loslassen'),info.charge>0)}
    <p>{tr('The arrow keys also operate the flippers. Hold a flipper up to catch a slow ball.','Auch die Pfeiltasten steuern die Flipper. Halte einen Flipper oben, um eine langsame Kugel abzufangen.')}</p>
    <div className="pinball-actions"><button onClick={togglePause}>{paused?tr('Resume','Fortsetzen'):tr('Pause','Pause')} · P</button><button onClick={reset}>{tr('Reset','Neustart')} · R</button></div>
    <details className="pinball-debug"><summary>{tr('Technical readout','Technische Anzeige')}</summary><div className="pinball-stat"><span>{tr('Fixed step','Feste Simulation')}</span><b>480 Hz</b></div><div className="pinball-stat"><span>Render FPS</span><b>{info.fps||'—'}</b></div><div className="pinball-stat"><span>{tr('Ball speed','Kugeltempo')}</span><b>{info.speed}</b></div><p>{tr('Planar dynamics · moving contact surfaces · powered impulses','Planare Dynamik · bewegte Kontaktflächen · aktive Impulse')}</p></details>
    <button onClick={onExit}>← Chill Lounge</button>
   </aside>
  </div>
 </section>;
}
