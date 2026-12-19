import {useEffect,useRef,useState} from 'react';
import type {Application,Texture} from 'pixi.js';
import {createMachine,step,RADIUS,STEP,TABLES,IDLE,BOOST_CAPACITY} from './pinballPhysics';
import type {Input,Machine,Hit,TableId} from './pinballPhysics';
import {PinballAudio} from './pinballAudio';
import {foundryPlayfield,foundryFlipper,foundryBall,overdrivePlayfield,overdriveFlipper,overdriveBoosterVisual,orreryPlayfield,orreryPlanetArt} from './pinballArtwork';
import {newFeedback,observeHit,advanceFeedback,signalTitle} from './pinballFeedback';
import type {Feedback,Signal} from './pinballFeedback';
import {loadPinballFacts,mergePinballFacts,samePinballFacts,persistPinballFacts,reportPinballFacts,recordPinballHit} from './pinballProgress';

type Props={teamInputs?:[string,string];language:'de'|'en';soundEnabled:boolean;animations:boolean;profileKey:string;nativeFacts?:Record<string,number>|null;masteryPoints:number;onExit:()=>void};
type Readout={score:number;best:number;drains:number;hits:number;ready:boolean;charge:number;fps:number;speed:number;left:boolean;right:boolean;signal:Signal;chain:number;gain:number;targetMask:number;boostEnergy:number};
const read=(m:Machine,input:Input,f:Feedback,fps=0):Readout=>({score:m.score,best:m.best,drains:m.drains,hits:m.hits,ready:m.ready,charge:m.charge,fps,speed:Math.round(Math.hypot(m.ball.vx,m.ball.vy)),left:input.left,right:input.right,signal:f.signal,chain:f.chain,gain:f.gain,targetMask:f.targetMask,boostEnergy:m.boostEnergy});
const keyAction=(code:string):keyof Input|null=>['ShiftLeft','ArrowLeft','KeyA'].includes(code)?'left':['ShiftRight','ArrowRight','KeyD'].includes(code)?'right':code==='Space'?'launch':null;
type TableProps=Props&{tableId:TableId;best:number;onBest:(best:number)=>void;onHit:(hit:Hit,points:number,ballScore:number,chain:number)=>void;onFlush:()=>void};
const tableNames:Record<TableId,string>={foundry:'The Foundry',overdrive:'Overdrive',orrery:'The Orrery'};
function TablePreview({id}:{id:TableId}){
 const ref=useRef<HTMLCanvasElement>(null);
 useEffect(()=>{const canvas=ref.current,ctx=canvas?.getContext('2d');if(!canvas||!ctx)return;
  const source=id==='orrery'?orreryPlayfield(true):id==='overdrive'?overdrivePlayfield():foundryPlayfield();
  ctx.clearRect(0,0,canvas.width,canvas.height);const scale=Math.min(canvas.width/source.width,canvas.height/source.height),w=source.width*scale,h=source.height*scale;
  ctx.imageSmoothingQuality='high';ctx.drawImage(source,(canvas.width-w)/2,(canvas.height-h)/2,w,h);source.width=source.height=1;
 },[id]);
 return <canvas ref={ref} width={1000} height={540} aria-hidden="true"/>;
}
export function PinballScreen(props:Props){
 const [selected,setSelected]=useState<TableId|null>(null),records=useRef<Record<TableId,number>>({foundry:0,overdrive:0,orrery:0});
 const de=props.language==='de',tr=(en:string,ger:string)=>de?ger:en;
 const facts=useRef(loadPinballFacts(props.profileKey,props.nativeFacts)),native=useRef(props.nativeFacts),lastSaved=useRef({...facts.current});
 native.current=props.nativeFacts;
 const flush=()=>{if(props.teamInputs)return;if(!samePinballFacts(facts.current,lastSaved.current)){persistPinballFacts(props.profileKey,facts.current);lastSaved.current={...facts.current};}if(!samePinballFacts(facts.current,native.current))reportPinballFacts(props.profileKey,facts.current);};
 useEffect(()=>{facts.current=mergePinballFacts(facts.current,props.nativeFacts);},[props.nativeFacts]);
 useEffect(()=>{flush();const timer=window.setInterval(flush,2500);window.addEventListener('pagehide',flush);return()=>{window.clearInterval(timer);window.removeEventListener('pagehide',flush);flush();};},[props.profileKey]);
 if(selected)return <PinballTable key={selected} {...props} tableId={selected} best={records.current[selected]} onBest={value=>{records.current[selected]=Math.max(records.current[selected],value);}} onHit={(hit,points,ballScore,chain)=>recordPinballHit(facts.current,selected,hit,points,ballScore,chain)} onFlush={flush} onExit={()=>{flush();setSelected(null);}}/>;
 return <section className="pinball-screen pinball-selection" data-motion={props.animations}>
  <header className="pinball-title"><div><small>THE MIDNIGHT CLUB · PINBALL 1.0</small><h1>Pinball Works</h1><p>{tr('Choose your machine','Wähle deinen Flipper')} · {props.masteryPoints.toLocaleString(props.language)} MP</p></div><button onClick={props.onExit}>← Chill Lounge</button></header>
  <div className="pinball-select-grid">{(['foundry','overdrive','orrery'] as const).map((id,i)=><button key={id} type="button" className="pinball-select-card" data-pinball-table={id} onClick={()=>setSelected(id)}>
   <div className="pinball-select-art"><TablePreview id={id}/><span>0{i+1} / {id==='foundry'?'INDUSTRIAL':id==='orrery'?'ASTRAL ATLAS':'WIDE BODY'}</span></div>
   <div className="pinball-select-copy"><h2>{tableNames[id]}</h2><p>{id==='foundry'?tr('Classic portrait cabinet · 3 bumpers · 5 targets','Klassischer Hochformattisch · 3 Bumper · 5 Ziele'):id==='orrery'?tr('Celestial widebody · twin portals · charged bumpers','Astronomischer Breitformat-Tisch · Portale · Ladebumper'):tr('Overclock circuit · 13 bumpers · 6 side boosters','Overclock Circuit · 13 Bumper · 6 Seitenbooster')}</p><span>{tr('Best single ball','Beste Einzelkugel')}: {facts.current[`${id}-best-ball`].toLocaleString(props.language)} · {facts.current[`${id}-balls`].toLocaleString(props.language)} {tr('balls','Kugeln')}</span><b>{tr('Play table','Tisch spielen')} →</b></div>
  </button>)}</div>
 </section>;
}
export function PinballTable({teamInputs,language,soundEnabled,animations,onExit,tableId,best,onBest,onHit,onFlush}:TableProps){
 const table=TABLES[tableId],orrery=tableId==='orrery',wide=tableId!=='foundry',targets=table.objects.filter(o=>o.kind==='target'),accent=orrery?0xd9b572:wide?0x7ed9f4:0xffc478;
 const de=language==='de',tr=(en:string,ger:string)=>de?ger:en;
 const hostRef=useRef<HTMLDivElement>(null),machine=useRef(createMachine(best,tableId)),input=useRef<Input>({...IDLE}),keys=useRef(new Set<string>()),touch=useRef<Input>({...IDLE}),audio=useRef<PinballAudio|null>(null),motion=useRef(animations);
 const feedback=useRef(newFeedback()),lastScore=useRef(0),ballStartScore=useRef(0);
 const [info,setInfo]=useState(()=>read(machine.current,input.current,feedback.current)),[status,setStatus]=useState<'loading'|'ready'|'error'>('loading'),[generation,setGeneration]=useState(0);
 const [paused,setPaused]=useState(false),pause=useRef(false);
 const pads=useRef<Input>({...IDLE});
 const reconcile=()=>{const next={...touch.current};
  for(const action of ['left','right','launch'] as const)if(pads.current[action])next[action]=true;for(const code of keys.current){const action=keyAction(code);if(action)next[action]=true;}input.current=next;};
 const clear=()=>{keys.current.clear();pads.current={...IDLE};touch.current={...IDLE};input.current={...IDLE};machine.current.charge=0;};
 const reset=()=>{onFlush();clear();lastScore.current=0;ballStartScore.current=0;machine.current=createMachine(machine.current.best,tableId);feedback.current=newFeedback();setInfo(read(machine.current,input.current,feedback.current,info.fps));};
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
   if(teamInputs&&action!=='launch'&&teamInputs[action==='left'?0:1].startsWith('pad'))return;
   e.preventDefault();if(!keys.current.has(e.code)){keys.current.add(e.code);reconcile();audio.current?.arm();if(action!=='launch')audio.current?.play('coil',350,machine.current.flippers[action==='left'?0:1].x/table.width*600);}
  };
  const up=(e:KeyboardEvent)=>{if(keyAction(e.code)){e.preventDefault();keys.current.delete(e.code);reconcile();}};
  const blur=()=>{clear();if(!pause.current){pause.current=true;setPaused(true);}};
  const visibility=()=>{if(document.hidden)blur();};
  window.addEventListener('keydown',down,true);window.addEventListener('keyup',up,true);window.addEventListener('blur',blur);document.addEventListener('visibilitychange',visibility);
  return()=>{window.removeEventListener('keydown',down,true);window.removeEventListener('keyup',up,true);window.removeEventListener('blur',blur);document.removeEventListener('visibilitychange',visibility);};
 },[onExit,status,teamInputs]);
 useEffect(()=>{
  if(!teamInputs||status!=='ready'||!teamInputs.some(id=>id.startsWith('pad')))return;
  const timer=window.setInterval(()=>{
   if(pause.current||document.hidden||!document.hasFocus())return;
   let devices:readonly (Gamepad|null)[]=[];
   try{devices=navigator.getGamepads?.()??[];}catch{return;}
   const next={...IDLE};
   for(const i of [0,1]){
    const id=teamInputs[i];
    if(!id.startsWith('pad'))continue;
    const pad=devices[id==='pad1'?0:1];
    if(!pad?.connected)continue;
    const side=i===0?'left':'right';
    next[side]=!!(pad.buttons[0]?.pressed||pad.buttons[4+i]?.pressed);
    if(next[side]&&!pads.current[side]){audio.current?.arm();audio.current?.play('coil',350,machine.current.flippers[i].x/table.width*600);}
    if(pad.buttons[1]?.pressed)next.launch=true;
   }
   pads.current=next;reconcile();
  },8);
  return ()=>window.clearInterval(timer);
 },[teamInputs,status]);
 useEffect(()=>{
  const host=hostRef.current;if(!host)return;
  let cancelled=false,app:Application|undefined,observer:ResizeObserver|undefined;const textures:Texture[]=[];
  const init=async()=>{
   try{
    const {Application,Container,Graphics,Sprite,Texture,Text}=await import('pixi.js');
    if(cancelled)return;
    const instance=new Application();
    await instance.init({backgroundAlpha:0,antialias:true,resolution:Math.min(window.devicePixelRatio||1,2),autoDensity:true,preference:'webgl'});
    if(cancelled){instance.destroy(true,{children:true});return;}
    app=instance;host.appendChild(instance.canvas);instance.canvas.setAttribute('aria-label','Pinball Works playfield');
    const root=new Container(),board=new Container();instance.stage.addChild(root);root.addChild(board);board.position.set(25,25);
    const playfieldTexture=Texture.from(orrery?orreryPlayfield():wide?overdrivePlayfield():foundryPlayfield()),flipperTexture=Texture.from(wide&&!orrery?overdriveFlipper():foundryFlipper()),ballTexture=Texture.from(foundryBall());
    textures.push(playfieldTexture,flipperTexture,ballTexture);
    const art=new Sprite(playfieldTexture);art.position.set(-25,-25);art.width=table.width+50;art.height=table.height+50;board.addChild(art);
    const planets=orrery?Array.from({length:3},(_,i)=>Texture.from(orreryPlanetArt(i))):[];
    textures.push(...planets);
    const orbits=orrery?[350,1695].flatMap((cx,side)=>planets.map((texture,i)=>{
     const sprite=new Sprite(texture);sprite.anchor.set(.5);sprite.width=sprite.height=[37,45,29][i];board.addChild(sprite);
     return {sprite,cx,rx:[85,145,208][i],ry:[18,28,38][i],phase:i*2.15+side*1.1,speed:[.52,.32,.18][i]*(side?-1:1)};
    })):[];
    const glow=new Graphics(),effects=new Graphics(),armShadows=new Graphics(),plunger=new Graphics(),ballShadow=new Graphics();
    board.addChild(glow,effects,armShadows,plunger);
    const arms=machine.current.flippers.map(()=>{
     const arm=new Sprite(flipperTexture);arm.anchor.set(16/130,.5);arm.width=130;arm.height=32;board.addChild(arm);return arm;
    });
    const counters=orrery?table.objects.filter(o=>o.kind==='bumper').map(o=>{
     const text=new Text({text:'0',style:{fontFamily:'Arial',fontWeight:'bold',fontSize:o.r>40?24:19,fill:0xffe6b3}});
     text.anchor.set(.5);text.position.set(o.x,o.y);board.addChild(text);return {o,text};
    }):[];
    const ball=new Sprite(ballTexture);ball.anchor.set(.5);ball.width=24;ball.height=24;
    ballShadow.ellipse(4,5,RADIUS*1.1,RADIUS*.82).fill({color:0x02070d,alpha:.6});
    board.addChild(ballShadow,ball);
    const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
    let lampElapsed=1;
    const trail:{x:number;y:number}[]=[];
    const resize=()=>{const w=Math.max(1,host.clientWidth),h=Math.max(1,host.clientHeight);instance.renderer.resize(w,h);const sw=table.width+50,sh=table.height+50,scale=Math.min(w/sw,h/sh);root.scale.set(scale);root.position.set((w-sw*scale)/2,(h-sh*scale)/2);};
    observer=new ResizeObserver(resize);observer.observe(host);resize();
    let accumulator=0,readAt=0,frames=0,elapsed=0,fps=0;
    const impacts:Hit[]=[];
    const sink=(hit:Hit)=>{const m=machine.current;if(hit.kind==='launch')ballStartScore.current=m.score;const points=Math.max(0,m.score-lastScore.current);lastScore.current=m.score;observeHit(feedback.current,hit,motion.current&&!reduced.matches,table);onHit(hit,points,Math.max(0,m.score-ballStartScore.current),feedback.current.chain);if(hit.kind==='drain')onFlush();if(impacts.length<32)impacts.push(hit);};
    instance.ticker.maxFPS=144;
    instance.ticker.add(ticker=>{
     const seconds=Math.min(.05,Math.max(0,ticker.deltaMS/1000)),m=machine.current,f=feedback.current,animate=motion.current&&!reduced.matches;
     frames++;elapsed+=Math.max(0,ticker.deltaMS/1000);
     if(!pause.current){accumulator+=seconds;impacts.length=0;while(accumulator>=STEP){step(m,input.current,STEP,sink);accumulator-=STEP;}
      impacts.sort((a,b)=>b.speed-a.speed);
      for(const hit of impacts.slice(0,6))audio.current?.play(hit.kind,hit.speed,hit.x/table.width*600);
     }else accumulator=0;
     advanceFeedback(f,m,pause.current?0:seconds,animate);
     for(const orbit of orbits){
      const t=orbit.phase+(animate?m.time*orbit.speed:0);
      orbit.sprite.position.set(orbit.cx+Math.cos(t)*orbit.rx,755+Math.sin(t)*orbit.ry);
      orbit.sprite.rotation=animate?Math.sin(t)*.18:0;
     }
     for(const {o,text} of counters){
      const count=m.bumperCharge[o.id]??0,burst=(m.novaUntil[o.id]??0)>m.time;
      const value=String(burst&&count===0?10:count);
      if(text.text!==value)text.text=value;
      text.tint=burst?0xffffff:count>=8?0xffba70:0xffe6b3;
     }
     // Keep every visible collision edge locked to the simulation coordinates.
     const b=m.ball;ball.position.set(b.x,b.y);ballShadow.position.set(b.x,b.y);
     armShadows.clear();
     for(let i=0;i<m.flippers.length;i++){
      const f=m.flippers[i],arm=arms[i],tx=f.x+Math.cos(f.angle)*f.length,ty=f.y+Math.sin(f.angle)*f.length;
      armShadows.moveTo(f.x+2,f.y+5).lineTo(tx+2,ty+5).stroke({color:0x030908,width:f.r*2+5,cap:'round',alpha:.65});
      arm.position.set(f.x,f.y);arm.rotation=f.angle;
      arm.tint=input.current[i%2===0?'left':'right']?(wide&&!orrery?0xd4f8ff:0xfff0d7):0xffffff;
     }
     plunger.clear();
     const pull=m.charge*23,sx=table.shooter.x,sy=table.shooter.y,base=sy+21+pull;
     plunger.roundRect(sx-6,sy+RADIUS+pull,12,Math.max(4,base-sy-RADIUS-pull),3).fill(0x424e4e);
     plunger.rect(sx-4,sy+RADIUS+pull,3,Math.max(4,base-sy-RADIUS-pull)).fill(0xd0d5c6);
     plunger.roundRect(sx-17,base,34,8,2).fill(wide?0x466f90:0x97643b).stroke({color:wide?0x9fe5ef:0xe9c08c,width:1});
     plunger.rect(sx-13,base+1,26,2).fill(wide?0xc0eafa:0xf6d8a6);
     for(let j=0;j<5;j++)plunger.moveTo(sx-9,base+9+j*2).lineTo(sx+9,base+10+j*2).stroke({color:0xa7a29a,width:1.2});
     if(m.ready)plunger.circle(b.x,b.y,RADIUS+5).stroke({color:accent,width:1.4,alpha:.65});
     lampElapsed+=seconds;
     if(lampElapsed>=1/60){
      lampElapsed=0;glow.clear();
      if(animate&&f.impact>0){for(const x of [-19,table.width+19])glow.roundRect(x-2,45,4,table.height-90,2).fill({color:accent,alpha:Math.min(.55,f.impact)});}
      const clock=animate?m.time:0;
      if(wide&&!orrery){
       const color=f.signal==='boost'?0x64ffe1:f.signal==='drain'?0xff567c:f.signal==='target'?0x70ffb9:f.signal==='sling'?0xff52c5:f.signal==='launch'?0xd297ff:0x42eaff;
       const power=animate?Math.min(1,f.signalTime*1.1+f.impact+f.chain*.07):0;
       for(const y of [-12,table.height+12]){
        glow.moveTo(12,y).lineTo(table.width-12,y).stroke({color,width:9,alpha:.14+power*.22});
        glow.moveTo(12,y).lineTo(table.width-12,y).stroke({color,width:2,alpha:.42+power*.5});
        if(animate&&power>.08){const x=20+(table.width-40)*((clock*1.25+(y>0?.5:0))%1);glow.moveTo(Math.max(12,x-100),y).lineTo(Math.min(table.width-12,x+100),y).stroke({color:0xffffff,width:3,alpha:power*.75});}
       }
       for(const pad of table.boosters){
        const {x,y,r,tx,ty,sensorX,sensorY}=overdriveBoosterVisual(pad);
        const ready=m.boostEnergy>0&&(m.cooldowns[pad.id]??0)<=m.time&&m.boostLock<=m.time;
        const hit=animate?f.lamps[pad.id]??0:0,base=pad.x<table.drainX?0x40fff1:0xff62ef;
        const phase=animate?.5+.5*Math.sin(clock*5-pad.id*.8):.5;
        glow.circle(x,y,r-4).stroke({color:base,width:2,alpha:ready?.45+phase*.28:.12});
        for(let i=0;i<5;i++){
         const angle=Math.atan2(pad.vy,pad.vx)+(i-2)*.24,rr=r-8;
         glow.moveTo(x+Math.cos(angle)*(rr-5),y+Math.sin(angle)*(rr-5)).lineTo(x+Math.cos(angle)*rr,y+Math.sin(angle)*rr).stroke({color:base,width:2,alpha:ready?.55+phase*.35:.12});
        }
        glow.moveTo(sensorX-tx*25,sensorY-ty*25).lineTo(sensorX+tx*25,sensorY+ty*25).stroke({color:base,width:2.5,alpha:Math.min(1,ready?.35+phase*.4:hit)});
        if(hit>0){glow.circle(x,y,r-2).stroke({color:base,width:4,alpha:hit*.75});glow.circle(x,y,r-6).fill({color:base,alpha:hit*.22});}
       }
       for(const [x,width] of [[45,650],[1380,540]])for(let i=0;i<12;i++){
        const level=Math.min(12,f.chain*2+(m.ready?Math.round(m.charge*12):0));
        glow.roundRect(x+18+i*(width-36)/12,756,(width-36)/12-6,36,4).fill({color,alpha:i<level?.56:.06});
       }
      }
      if(orrery){
       for(const gate of table.portals??[]){
        const ready=m.boostEnergy>0&&m.time>=m.boostLock,hit=f.lamps[gate.id]??0,color=gate.id===701?0x8dd6cb:0xf4c37b;
        glow.circle(gate.x,gate.y,gate.r-5).stroke({color,width:2,alpha:ready?.8:.22});
        if(animate&&ready){const t=clock*1.8;for(let i=0;i<6;i++){const a=t+i*Math.PI/3;glow.circle(gate.x+Math.cos(a)*(gate.r-10),gate.y+Math.sin(a)*(gate.r-10),2.6).fill({color,alpha:.8});}}
        if(hit>0)glow.circle(gate.x,gate.y,gate.r-4).fill({color,alpha:hit*.4});
       }
      }
      // Small printed light inserts in the central furnace emblem. No new targets.
      for(let i=0;i<targets.length&&!orrery;i++){
       const x=wide?targets[i].x+23:208+i*32,y=wide?targets[i].y+7:632,active=(f.targetMask&(1<<i))!==0,alpha=active?.92:animate?.15+.12*(.5+.5*Math.sin(clock*1.8-i*.8)):.20;
       const lampWidth=wide?9:18,lampHeight=wide?3:6;
       glow.roundRect(x-lampWidth/2,y,lampWidth,lampHeight,2).fill({color:active?0x9fe5d6:accent,alpha});
       if(active)glow.roundRect(x-lampWidth/2-1,y-1,lampWidth+2,lampHeight+2,2).stroke({color:0x9fe5d6,width:1,alpha:.4});
      }
      for(let i=0;i<8&&!orrery;i++){
       const y=(wide?221:347)+i*31,level=f.chainTime>0?Math.min(1,f.chain/8):0;
       for(const x of (wide?[37,table.shooter.x-43]:[37,507]))glow.roundRect(x-3,y,6,12,2).fill({color:accent,alpha:i<Math.ceil(level*8)?.8:.15});
      }
      // Light only, never additional solid geometry.
      for(let i=0;i<9&&!orrery;i++){
       const y=(wide?220:245)+i*(wide?62:68),alpha=m.ready?(animate ? .24+.55*(.5+.5*Math.sin(clock*4-i*.62)):.65):.16;
       glow.roundRect(sx-23,y,3,17,1).fill({color:accent,alpha});
       glow.roundRect(sx+21,y,3,17,1).fill({color:accent,alpha:alpha*.7});
      }
      for(const o of table.objects){
       if(o.kind==='post')continue;
       const hit=Math.max(0,(m.flash[o.id]??0)-m.time)/.16;
       const pulse=animate?Math.max(hit,f.lamps[o.id]??0):hit>0?.7:0;
       const lampColor=orrery?accent:wide?(o.x<680?0x40e9ff:o.x<1370?0xc06dff:0xff589f):accent;
       if(o.kind==='bumper'&&orrery){
        const count=m.bumperCharge[o.id]??0,burst=(m.novaUntil[o.id]??0)>m.time;
        for(let j=0;j<10;j++){
         const t=j*Math.PI/5-Math.PI/2,lit=burst||j<count,color=burst?0xfff0a8:count>=8?0xffb05f:0xe6c47f;
         glow.moveTo(o.x+Math.cos(t)*(o.r-9),o.y+Math.sin(t)*(o.r-9)).lineTo(o.x+Math.cos(t)*(o.r-4),o.y+Math.sin(t)*(o.r-4)).stroke({color,width:3,alpha:lit?1:.13});
        }
        if(burst)glow.circle(o.x,o.y,o.r-1).stroke({color:0xffe2a0,width:4,alpha:animate?.4+.5*Math.min(1,((m.novaUntil[o.id]??0)-m.time)/.65):.9});
       }else if(o.kind==='bumper'){
        glow.circle(o.x,o.y,o.r-5).stroke({color:lampColor,width:2,alpha:.38+pulse*.54});
        if(pulse>0){for(let j=0;j<3;j++)glow.circle(o.x,o.y,o.r+3+j*3).stroke({color:lampColor,width:3,alpha:pulse*(.29-j*.075)});glow.circle(o.x,o.y,o.r-16).fill({color:wide?0xc8f8ff:0xffebbe,alpha:pulse*.7});}
       }else{
        const marked=(f.targetMask&(1<<(o.id-301)))!==0;
        glow.circle(o.x,o.y,o.r-4).fill({color:marked?0x9fe5d6:accent,alpha:Math.min(1,(marked?.36:.10)+pulse*.62)});
        if(pulse>0)glow.circle(o.x,o.y,o.r+2).stroke({color:0xb6f8e6,width:2,alpha:pulse*.9});
       }
      }
      for(const w of table.walls)if(w.kind==='sling'){
       const hit=Math.max(0,(m.flash[w.id]??0)-m.time)/.16;
       glow.moveTo(w.ax,w.ay).lineTo(w.bx,w.by).stroke({color:orrery?accent:wide?(w.ax<table.drainX?0x40e9ff:0xff589f):0xffc478,width:3,alpha:.2+Math.min(1,animate?Math.max(hit,f.lamps[w.id]??0):hit)*.7});
      }
     }
     effects.clear();
     if(animate){
      if(wide){
       const last=trail[trail.length-1];
       if(m.ready||Math.hypot(b.vx,b.vy)<260||last&&Math.hypot(last.x-b.x,last.y-b.y)>180)trail.length=0;
       else if(!pause.current){trail.push({x:b.x,y:b.y});if(trail.length>14)trail.shift();}
       for(let i=1;i<trail.length;i++){
        const a=trail[i-1],z=trail[i],fade=i/trail.length;
        effects.moveTo(a.x,a.y).lineTo(z.x,z.y).stroke({color:orrery?0xc8b082:f.signal==='boost'?0x64ffe1:0xa27bff,width:3+fade*11,alpha:fade*.28,cap:'round'});
        effects.moveTo(a.x,a.y).lineTo(z.x,z.y).stroke({color:0xe9ffff,width:1.5+fade*3,alpha:fade*.45,cap:'round'});
       }
      }
      for(const p of f.pulses){
       const t=p.age/p.life,alpha=(1-t)*(1-t),strength=p.strength;
       if(p.kind==='nova'){
        for(let j=0;j<4;j++){const r=28+t*(110+j*22);effects.circle(p.x,p.y,r).stroke({color:j%2?0xffb966:0xffefb5,width:4-j*.7,alpha:alpha*(.8-j*.15)});}
        for(let j=0;j<18;j++){const a=j*Math.PI/9+t*.35,r=40+t*(100+j%3*18);effects.moveTo(p.x+Math.cos(a)*r,p.y+Math.sin(a)*r).lineTo(p.x+Math.cos(a)*(r+14),p.y+Math.sin(a)*(r+14)).stroke({color:0xffe5a0,width:2.5,alpha:alpha*.8});}
       }else if(p.kind==='portal'){
        for(let i=0;i<3;i++){const r=24+t*(55+i*15);effects.circle(p.x,p.y,r).stroke({color:p.color,width:2.8-i*.5,alpha:alpha*(.8-i*.2)});}
        for(let i=0;i<12;i++){const a=i*Math.PI/6+t*3,r=32+t*48;effects.circle(p.x+Math.cos(a)*r,p.y+Math.sin(a)*r,2).fill({color:0xf4d99e,alpha});}
       }else if(p.kind==='boost'){
        const dx=Math.cos(p.angle),dy=Math.sin(p.angle),nx=-dy,ny=dx;
        for(let i=0;i<3;i++){const r=12+t*(65+i*15);effects.circle(p.x,p.y,r).stroke({color:p.color,width:3-i*.65,alpha:alpha*(.48-i*.10)});}
        for(let i=0;i<7;i++){
         const k=(i-3)*9,dist=t*185+i*4;
         effects.moveTo(p.x+dx*dist+nx*k,p.y+dy*dist+ny*k).lineTo(p.x+dx*(dist+30)+nx*k,p.y+dy*(dist+30)+ny*k).stroke({color:i%2?p.color:0xeaffff,width:i===3?5:2,alpha:alpha*.8,cap:'round'});
        }
       }else if(p.kind==='bumper'){
        const r=31+t*(24+strength*22);
        effects.circle(p.x,p.y,r).stroke({color:p.color,width:2.5,alpha:alpha*.65});
        effects.circle(p.x,p.y,r+5).stroke({color:p.color,width:1,alpha:alpha*.35});
        if(wide){effects.circle(p.x,p.y,r+16+t*22).stroke({color:p.color,width:4,alpha:alpha*.32});for(let i=0;i<8;i++){const a=i*Math.PI/4+t;effects.moveTo(p.x+Math.cos(a)*(r+9),p.y+Math.sin(a)*(r+9)).lineTo(p.x+Math.cos(a)*(r+23),p.y+Math.sin(a)*(r+23)).stroke({color:p.color,width:2,alpha:alpha*.7});}}
       }else if(p.kind==='target'){
        const r=12+t*21;
        effects.circle(p.x,p.y,r).stroke({color:p.color,width:2,alpha:alpha*.8});
        for(let i=0;i<4;i++){const a=i*Math.PI/2;effects.moveTo(p.x+Math.cos(a)*r,p.y+Math.sin(a)*r).lineTo(p.x+Math.cos(a)*(r+5),p.y+Math.sin(a)*(r+5)).stroke({color:p.color,width:2,alpha:alpha*.8});}
       }else if(p.kind==='sling'){
        const dx=Math.cos(p.angle),dy=Math.sin(p.angle),nx=-dy,ny=dx;
        for(let i=0;i<3;i++){const shift=(t*25+i*6)*(p.x<table.drainX?-1:1);effects.moveTo(p.x-dx*13+nx*shift,p.y-dy*13+ny*shift).lineTo(p.x+dx*13+nx*shift,p.y+dy*13+ny*shift).stroke({color:p.color,width:2,alpha:alpha*(.8-i*.2)});}
       }else if(p.kind==='launch'){
        for(let i=0;i<3;i++)effects.roundRect(p.x-12,p.y-t*140-i*18,24,5,2).fill({color:p.color,alpha:alpha*(.6-i*.12)});
       }else if(p.kind==='drain'){
        effects.roundRect(table.drainX-99,table.height-54,198,12,2).stroke({color:p.color,width:2,alpha:alpha*.7});
       }else effects.circle(p.x,p.y,5+t*12).stroke({color:p.color,width:1.5,alpha:alpha*.55});
      }
      for(const p of f.sparks){const alpha=1-p.age/p.life;effects.moveTo(p.x-p.vx*.025,p.y-p.vy*.025).lineTo(p.x,p.y).stroke({color:p.color,width:1.6,alpha:alpha*.7});}
     }else trail.length=0;
     readAt+=seconds;
     if(elapsed>=.5){fps=Math.round(frames/elapsed);frames=0;elapsed=0;}
     if(readAt>=.10){readAt=0;setInfo(read(m,input.current,f,fps));onBest(m.best);}
    });
    setStatus('ready');
   }catch{if(!cancelled)setStatus('error');}
  };
  void init();
  return()=>{cancelled=true;observer?.disconnect();if(app)app.destroy(true,{children:true});for(const texture of textures)texture.destroy(true);};
 },[generation]);
 const press=(action:keyof Input)=>{if(pause.current||status!=='ready')return;touch.current[action]=true;reconcile();audio.current?.arm();if(action!=='launch')audio.current?.play('coil',350,machine.current.flippers[action==='left'?0:1].x/table.width*600);};
 const release=(action:keyof Input)=>{touch.current[action]=false;reconcile();};
 const control=(action:keyof Input,label:string,hint:string,active:boolean)=><button type="button" className="pinball-control" data-active={active} disabled={paused||status!=='ready'} onPointerDown={e=>{e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);press(action);}} onPointerUp={e=>{release(action);if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);}} onPointerCancel={()=>release(action)} onLostPointerCapture={()=>release(action)}><strong>{label}</strong><small>{hint}</small></button>;
 return <section className={"pinball-screen"+(wide?" pinball-wide":"")} data-table={tableId} data-target-count={targets.length} data-signal={wide?info.signal:undefined} data-chain={wide&&info.chain>=4?'charged':undefined} data-boost={wide?info.boostEnergy:undefined} data-motion={animations} data-pinball-render={status}>
  {!wide&&<header className="pinball-title"><div><small>THE MIDNIGHT CLUB · PINBALL 1.0</small><h1>Pinball Works</h1><p>{tr('The Foundry · Industrial series','The Foundry · Industrial Series')}</p></div><div className="pinball-status"><i data-ready={info.ready}/>{paused?tr('Paused','Pausiert'):info.ready?tr('Ready to launch','Abschussbereit'):tr('Ball in play','Kugel im Spiel')}</div></header>}
  {wide&&<header className="pinball-wide-hud">
    <div className="pinball-wide-brand"><small>{orrery?'03 · ASTRAL ATLAS':'02 · MIDNIGHT CIRCUIT'}</small><h1>{orrery?'THE ORRERY':'OVERDRIVE'}</h1><span>{paused?tr('Paused','Pausiert'):info.ready?tr('Ready to launch','Abschussbereit'):tr('Ball in play','Kugel im Spiel')}</span></div>
    <div className="pinball-display" data-active={info.gain>0}><span>{tr('SCORE','PUNKTE')}</span><strong>{info.score.toLocaleString(language)}</strong><div className="pinball-score-gain" data-active={info.gain>0}>{info.gain>0?'+'+info.gain.toLocaleString(language):' '}</div></div>
    <div className="pinball-wide-signal" data-signal={info.signal}><small>{tr('LIVE SIGNAL','LIVE-SIGNAL')}</small><strong>{signalTitle[info.signal][de?1:0]}</strong><div className="pinball-target-lamps" aria-label={tr('Targets hit this ball','Getroffene Ziele dieser Kugel')}>{targets.map((o,i)=><span key={o.id} data-lit={(info.targetMask&(1<<i))!==0}>{i+1}</span>)}</div></div>
    <div className="pinball-wide-stat"><span className="pinball-boost-meter">{orrery?tr('Gate charges','Portalladungen'):tr('Boost charge','Boost-Ladung')} <b>{info.boostEnergy}/{BOOST_CAPACITY}</b></span><span>{tr('Best','Rekord')} <b>{info.best.toLocaleString(language)}</b></span><span>{tr('Drains','Verloren')} <b>{info.drains}</b></span><span>{tr('Chain','Trefferfolge')} <b>{info.chain>1?info.chain+'×':'—'}</b></span><div className="pinball-display-lamps" aria-hidden="true">{Array.from({length:8},(_,i)=><i key={i} data-lit={i<Math.min(8,info.chain)}/>)}</div></div>
    <button onClick={onExit}>← {tr('Tables','Tische')}</button>
   </header>}
  <div className="pinball-layout">
   {!wide&&<aside className="pinball-side pinball-score"><div className="pinball-brand"><div className="pinball-brand-mark" aria-hidden="true"><i/><i/><i/></div><small>MIDNIGHT WORKS</small><h2>THE FOUNDRY</h2><span>INDUSTRIAL SERIES · No. 01</span></div><div className="pinball-display" data-active={info.gain>0}><span>{tr('SCORE','PUNKTE')}</span><strong>{info.score.toLocaleString(language)}</strong><div className="pinball-score-gain" data-active={info.gain>0}>{info.gain>0?'+'+info.gain.toLocaleString(language):' '}</div><div className="pinball-display-lamps" aria-hidden="true">{Array.from({length:8},(_,i)=><i key={i} data-lit={i<Math.min(8,info.chain)}/>)}</div></div><div className="pinball-stat"><span>{tr('Session best','Sitzungsrekord')}</span><b>{info.best.toLocaleString(language)}</b></div><div className="pinball-stat"><span>{tr('Balls lost','Verlorene Kugeln')}</span><b>{info.drains}</b></div><div className="pinball-stat"><span>{tr('Scoring hits','Punktetreffer')}</span><b>{info.hits}</b></div><div className="pinball-telemetry" data-signal={info.signal}><small>{tr('LIVE SIGNAL','LIVE-SIGNAL')}</small><strong>{signalTitle[info.signal][de?1:0]}</strong><div className="pinball-target-lamps" aria-label={tr('Targets hit this ball','Getroffene Ziele dieser Kugel')}>{Array.from({length:5},(_,i)=><span key={i} data-lit={(info.targetMask&(1<<i))!==0}>{i+1}</span>)}</div><div className="pinball-chain"><span>{tr('Hit sequence','Trefferfolge')}</span><b>{info.chain>1?info.chain+'×':'—'}</b></div></div><div className="pinball-rule"><span className="pinball-stamp">FREE PLAY</span><b>{tr('Free play','Freies Spiel')}</b><p>{tr('Unlimited balls. Earn Lounge Mastery and challenges without stakes.','Unbegrenzte Kugeln. Sammle Lounge Mastery und Challenges ohne Einsätze.')}</p></div></aside>}
   <div className="pinball-table" data-signal={info.signal}><div className="pinball-cabinet-label" aria-hidden="true">{orrery?'ORRERY / 03':wide?'OVERDRIVE / 02':'FOUNDRY / 01'}</div><div ref={hostRef} className="pinball-canvas"/>{status!=='ready'&&<div className="pinball-overlay">{status==='loading'?tr('Preparing the machine…','Flipper wird vorbereitet…'):<><b>{tr('Renderer unavailable','Renderer nicht verfügbar')}</b><button onClick={()=>{setStatus('loading');setGeneration(g=>g+1);}}>{tr('Retry','Erneut versuchen')}</button></>}</div>}{paused&&status==='ready'&&<div className="pinball-overlay"><b>{tr('Paused','Pausiert')}</b><button onClick={togglePause}>{tr('Resume','Fortsetzen')}</button></div>}</div>
   {!wide&&<aside className="pinball-side pinball-controls"><small>{tr('MECHANICAL CONTROLS','MECHANISCHE STEUERUNG')}</small><div className="pinball-control-grid">{control('left',tr('Left flipper','Links'),'A / ⇧ L',info.left)}{control('right',tr('Right flipper','Rechts'),'D / ⇧ R',info.right)}</div>
    <div className="pinball-charge"><span>{tr('Plunger tension','Federkraft')} <b>{Math.round(info.charge*100)}%</b></span><progress max={1} value={info.charge}/></div>{control('launch',tr('Hold to charge','Halten zum Spannen'),tr('SPACE · release to launch','LEERTASTE · loslassen'),info.charge>0)}
    <p>{tr('The arrow keys also operate the flippers. Hold a flipper up to catch a slow ball.','Auch die Pfeiltasten steuern die Flipper. Halte einen Flipper oben, um eine langsame Kugel abzufangen.')}</p>
    <div className="pinball-actions"><button onClick={togglePause}>{paused?tr('Resume','Fortsetzen'):tr('Pause','Pause')} · P</button><button onClick={reset}>{tr('Reset','Neustart')} · R</button></div>
    <details className="pinball-debug"><summary>{tr('Technical readout','Technische Anzeige')}</summary><div className="pinball-stat"><span>{tr('Fixed step','Feste Simulation')}</span><b>480 Hz</b></div><div className="pinball-stat"><span>Render FPS</span><b>{info.fps||'—'}</b></div><div className="pinball-stat"><span>{tr('Ball speed','Kugeltempo')}</span><b>{info.speed}</b></div><p>{tr('Planar dynamics · moving contact surfaces · powered impulses','Planare Dynamik · bewegte Kontaktflächen · aktive Impulse')}</p></details>
    <button onClick={onExit}>← {tr("Tables","Tische")}</button>
   </aside>}
  </div>
  {wide&&<footer className="pinball-wide-controls">
    {control('left',tr('Left','Links'),'A / ⇧ L',info.left)}
    <div className="pinball-charge"><span>{tr('Plunger','Federkraft')} <b>{Math.round(info.charge*100)}%</b></span><progress max={1} value={info.charge}/></div>
    {control('launch',tr('Launch','Abschuss'),'SPACE',info.charge>0)}
    {control('right',tr('Right','Rechts'),'D / ⇧ R',info.right)}
    <div className="pinball-wide-actions"><button onClick={togglePause}>{paused?tr('Resume','Fortsetzen'):tr('Pause','Pause')} · P</button><button onClick={reset}>{tr('Reset','Neustart')} · R</button></div>
    <span className="pinball-wide-tech">480 Hz · {info.fps||'—'} FPS · {info.speed} u/s</span>
  </footer>}
 </section>;
}
