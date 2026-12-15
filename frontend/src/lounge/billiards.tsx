import {useEffect,useRef,useState} from 'react';
import type {Application,Container,Graphics,Text} from 'pixi.js';
import {aimTrace,HEIGHT,JAWS,MAX_SPEED,POCKETS,RADIUS,RAILS,rack,respot,shot,step,STEP,WIDTH} from './billiardsPhysics';
import type {Table} from './billiardsPhysics';

const COLORS=[0xf2eee0,0xe0b744,0x346cc0,0xc84048,0x8055a8,0xe88739,0x2d8e66,0x8e3545,0x151b20];
const color=(id:number)=>COLORS[id>8?id-8:id]??COLORS[0];
const BORDER=55, SCENE_W=WIDTH+BORDER*2,SCENE_H=HEIGHT+BORDER*2;
type Readout={shots:number;potted:number;scratches:number;moving:boolean;needsCue:boolean;fps:number;speed:number};
function read(table:Table,fps=0):Readout{return {shots:table.shots,potted:table.balls.filter(b=>b.id!==0&&b.potted).length,scratches:table.scratches,moving:table.moving,needsCue:table.needsCue,fps,speed:Math.max(0,...table.balls.map(b=>Math.hypot(b.vx,b.vy)))};}

export function BilliardsScreen({language,onExit}:{language:'de'|'en';onExit:()=>void}){
 const tr=(en:string,de:string)=>language==='de'?de:en;
 const holder=useRef<HTMLDivElement>(null),table=useRef(rack()),angle=useRef(0),powerRef=useRef(.72),guideRef=useRef(true);
 const [power,setPower]=useState(72),[guide,setGuide]=useState(true),[info,setInfo]=useState(()=>read(table.current)),[renderState,setRenderState]=useState<'loading'|'ready'|'error'>('loading');
 const [generation,setGeneration]=useState(0);
 const fire=()=>{if(renderState!=='ready')return;if(shot(table.current,angle.current,powerRef.current))setInfo(read(table.current,info.fps));};
 const reset=()=>{table.current=rack();angle.current=0;setInfo(read(table.current,info.fps));};
 const cueAgain=()=>{if(respot(table.current))setInfo(read(table.current,info.fps));};
 useEffect(()=>{
  const host=holder.current;if(!host)return;
  let cancelled=false,app:Application|undefined,observer:ResizeObserver|undefined,removeInput:(()=>void)|undefined;
  const launch=async()=>{
   try{
    const {Application,Container,Graphics,Text}=await import('pixi.js');
    if(cancelled)return;
    const instance=new Application();
    await instance.init({backgroundAlpha:0,antialias:true,resolution:Math.min(window.devicePixelRatio||1,2),autoDensity:true,preference:'webgl'});
    if(cancelled){instance.destroy(true,{children:true});return;}
    app=instance;host.appendChild(instance.canvas);instance.canvas.setAttribute('aria-label','Pool table');instance.canvas.tabIndex=0;
    const root=new Container(),board=new Container();instance.stage.addChild(root);root.addChild(board);board.position.set(BORDER,BORDER);
    const art=new Graphics();board.addChild(art);
    art.roundRect(-51,-51,WIDTH+102,HEIGHT+102,36).fill(0x171310);
    art.roundRect(-47,-47,WIDTH+94,HEIGHT+94,32).fill(0x503b28).stroke({color:0xb99562,width:2});
    art.roundRect(-39,-39,WIDTH+78,HEIGHT+78,25).fill(0x735336);
    art.roundRect(-32,-32,WIDTH+64,HEIGHT+64,21).fill(0x2b221b).stroke({color:0xd0a76e,width:1.5});
    art.roundRect(-16,-16,WIDTH+32,HEIGHT+32,14).fill(0x123a31);
    art.rect(0,0,WIDTH,HEIGHT).fill(0x1d6653);
    for(let i=0;i<14;i++)art.rect(i*WIDTH/14,0,WIDTH/14+.2,HEIGHT).fill({color:0x9aca9b,alpha:i%2===0?.018:.007});
    art.moveTo(WIDTH*.25,7).lineTo(WIDTH*.25,HEIGHT-7).stroke({color:0xd6e3cc,width:1,alpha:.22});
    for(const x of [WIDTH*.25,WIDTH*.73])art.circle(x,HEIGHT/2,2.4).fill({color:0xf2edd7,alpha:.52});
    for(const r of RAILS){
     if(r.axis==='y'){
      const y=r.at===0?-14:HEIGHT;
      art.rect(r.lo,y,r.hi-r.lo,14).fill(0x124837);
      art.moveTo(r.lo,r.at).lineTo(r.hi,r.at).stroke({color:0x6da987,width:3});
     }else{
      const x=r.at===0?-14:WIDTH;
      art.rect(x,r.lo,14,r.hi-r.lo).fill(0x124837);
      art.moveTo(r.at,r.lo).lineTo(r.at,r.hi).stroke({color:0x6da987,width:3});
     }
    }
    for(const j of JAWS)art.circle(j.x,j.y,j.r+1).fill(0x144336);
    for(const p of POCKETS){art.circle(p.x,p.y,p.r+4).fill(0x121c1a).stroke({color:0x8c704e,width:2});art.circle(p.x,p.y,p.r-2).fill(0x050b0b);art.circle(p.x+2,p.y+3,p.r-7).fill(0x0a1112);}
    const diamond=(x:number,y:number)=>art.moveTo(x,y-4).lineTo(x+4,y).lineTo(x,y+4).lineTo(x-4,y).closePath().fill(0xe4c99c);
    for(let k=1;k<8;k++)if(k!==4){diamond(WIDTH*k/8,-28);diamond(WIDTH*k/8,HEIGHT+28);}
    for(let k=1;k<4;k++){diamond(-28,HEIGHT*k/4);diamond(WIDTH+28,HEIGHT*k/4);}
    const aim=new Graphics(),cueArt=new Graphics();board.addChild(aim);
    const sprites=new Map<number,{root:Container;roll:Container;label:Text}>();
    for(let id=0;id<=15;id++){
     const ball=new Container(),shadow=new Graphics(),body=new Graphics(),roll=new Container(),stripe=new Graphics(),glint=new Graphics();
     shadow.ellipse(2,4,RADIUS*1.05,RADIUS*.91).fill({color:0x071c17,alpha:.55});
     body.circle(0,0,RADIUS).fill(0x101f1c);
     body.circle(0,-.3,RADIUS-.55).fill(id>8?0xf0ebd9:color(id));
     if(id>8){stripe.roundRect(-RADIUS+1,-RADIUS*.53,2*RADIUS-2,RADIUS*1.06,5).fill(color(id));roll.addChild(stripe);}
     const label=new Text({text:id===0?'':String(id),style:{fontFamily:'Arial',fontSize:8,fontWeight:'bold',fill:0x19221e}});label.anchor.set(.5);
     if(id!==0){const disk=new Graphics();disk.circle(0,0,5.4).fill(0xf6f0e2);roll.addChild(disk,label);}
     for(let k=0;k<4;k++)glint.circle(-RADIUS*.26,-RADIUS*.31,RADIUS*(.48-k*.085)).fill({color:0xffffff,alpha:.045+k*.018});
     glint.ellipse(-3.9,-4.7,2.5,1.35).fill({color:0xffffff,alpha:.65});glint.circle(0,0,RADIUS-.6).stroke({color:0x101e1c,width:.75,alpha:.6});
     ball.addChild(shadow,body,roll,glint);board.addChild(ball);sprites.set(id,{root:ball,roll,label});
    }
    board.addChild(cueArt);
    const resize=()=>{const width=Math.max(1,host.clientWidth),height=Math.max(1,host.clientHeight);instance.renderer.resize(width,height);const scale=Math.min(width/SCENE_W,height/SCENE_H);root.scale.set(scale);root.position.set((width-SCENE_W*scale)/2,(height-SCENE_H*scale)/2);};
    observer=new ResizeObserver(resize);observer.observe(host);resize();
    const point=(e:PointerEvent)=>{const rect=instance.canvas.getBoundingClientRect();return {x:(e.clientX-rect.left-root.x)/root.scale.x-BORDER,y:(e.clientY-rect.top-root.y)/root.scale.y-BORDER};};
    const aimAt=(e:PointerEvent)=>{const state=table.current,ball=state.balls.find(b=>b.id===0);if(state.moving||!ball||ball.potted)return;const p=point(e);if(p.x<0||p.x>WIDTH||p.y<0||p.y>HEIGHT)return;if(Math.hypot(p.x-ball.x,p.y-ball.y)>3)angle.current=Math.atan2(p.y-ball.y,p.x-ball.x);};
    const pointerDown=(e:PointerEvent)=>{instance.canvas.focus({preventScroll:true});aimAt(e);};
    instance.canvas.addEventListener('pointermove',aimAt);instance.canvas.addEventListener('pointerdown',pointerDown);
    removeInput=()=>{instance.canvas.removeEventListener('pointermove',aimAt);instance.canvas.removeEventListener('pointerdown',pointerDown);};
    let accumulator=0,lastRead=0,frames=0,elapsed=0;
    instance.ticker.maxFPS=144;
    instance.ticker.add(ticker=>{
     const seconds=Math.min(.05,Math.max(0,ticker.deltaMS/1000)),state=table.current;
     accumulator+=seconds;frames++;elapsed+=seconds;
     while(accumulator>=STEP){step(state);accumulator-=STEP;}
     for(const b of state.balls){const node=sprites.get(b.id)!;node.root.visible=!b.potted;node.root.position.set(b.x,b.y);node.roll.rotation=b.angle;}
     aim.clear();cueArt.clear();
     const white=state.balls.find(b=>b.id===0);
     if(white&&!white.potted&&!state.moving){
      const vx=Math.cos(angle.current),vy=Math.sin(angle.current),trace=aimTrace(state,angle.current);
      if(guideRef.current&&trace){
       const length=Math.hypot(trace.x-white.x,trace.y-white.y);
       for(let d=RADIUS+3;d<length;d+=14){const end=Math.min(d+7,length);aim.moveTo(white.x+vx*d,white.y+vy*d).lineTo(white.x+vx*end,white.y+vy*end).stroke({color:0xf7eed3,width:1.7,alpha:.7});}
       aim.circle(trace.x,trace.y,RADIUS).stroke({color:0xf0e3c2,width:1.3,alpha:.6});
       if(trace.object&&trace.nx!==undefined&&trace.ny!==undefined)aim.moveTo(trace.object.x,trace.object.y).lineTo(trace.object.x+trace.nx*95,trace.object.y+trace.ny*95).stroke({color:0xe9c887,width:2,alpha:.65});
      }
      const offset=RADIUS+9+powerRef.current*34,startX=white.x-vx*offset,startY=white.y-vy*offset;
      // The visible cue is clipped conceptually to the table region by limiting its length.
      let length=190;
      for(const [p,v,lo,hi] of [[startX,-vx,-BORDER+7,WIDTH+BORDER-7],[startY,-vy,-BORDER+7,HEIGHT+BORDER-7]])if(Math.abs(v)>1e-6)length=Math.min(length,Math.max(0,((v>0?hi:lo)-p)/v));
      if(length>0){cueArt.moveTo(startX-vx*length,startY-vy*length).lineTo(startX,startY).stroke({color:0x120e0c,width:9,alpha:.7});cueArt.moveTo(startX-vx*length,startY-vy*length).lineTo(startX,startY).stroke({color:0xd3b17a,width:5});cueArt.moveTo(startX-vx*Math.min(12,length),startY-vy*Math.min(12,length)).lineTo(startX,startY).stroke({color:0xd8e7d8,width:4});}
     }
     lastRead+=seconds;
     if(lastRead>=.18){setInfo(read(state,Math.round(frames/Math.max(elapsed,.001))));lastRead=0;frames=0;elapsed=0;}
    });
    setRenderState('ready');
   }catch{if(!cancelled)setRenderState('error');}
  };
  void launch();
  return()=>{cancelled=true;removeInput?.();observer?.disconnect();if(app)app.destroy(true,{children:true});};
 },[generation]);
 useEffect(()=>{
  const key=(e:KeyboardEvent)=>{
   if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();onExit();return;}
   if(e.target instanceof HTMLElement&&(e.target.matches('button,input,select,textarea')||e.target.isContentEditable))return;
   if(e.key===' '){e.preventDefault();if(!e.repeat&&renderState==='ready'&&shot(table.current,angle.current,powerRef.current))setInfo(read(table.current));}
   else if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();if(!table.current.moving)angle.current+=(e.key==='ArrowLeft'?-1:1)*(e.shiftKey?.002:.014);}
  };
  window.addEventListener('keydown',key,true);return()=>window.removeEventListener('keydown',key,true);
 },[onExit,renderState]);
 return <section className="billiards-screen" data-billiards-render={renderState}>
  <header className="billiards-title"><div><small>THE MIDNIGHT CLUB · DEV BUILD 0.1</small><h1>Midnight Billiards</h1><p>{tr('The pool room · Free practice','Der Billardraum · Freies Training')}</p></div><div className="billiards-live"><i data-moving={info.moving}/><span>{info.moving?tr('Balls in motion','Kugeln in Bewegung'):info.needsCue?tr('Cue ball scratched','Spielkugel versenkt'):info.potted===15?tr('Table cleared','Tisch abgeräumt'):tr('Ready to shoot','Bereit zum Stoß')}</span></div></header>
  <div className="billiards-layout">
   <div className="billiards-table-card"><div className="billiards-table-top"><span>9 FT · POOL</span><strong>{tr('Practice table','Trainingstisch')}</strong><span>15 + 1</span></div><div ref={holder} className="billiards-canvas"/>
   {renderState!=='ready'&&<div className="billiards-loading" role="status">{renderState==='loading'?tr('Preparing the table…','Tisch wird vorbereitet…'):<><strong>{tr('WebGL renderer could not start.','WebGL-Renderer konnte nicht starten.')}</strong><button onClick={()=>{setRenderState('loading');setGeneration(v=>v+1);}}>{tr('Retry','Erneut versuchen')}</button></>}</div>}
   <div className="billiards-table-bottom"><span>{tr('Mouse: aim · ←/→: adjust · Shift: fine aim','Maus: zielen · ←/→: korrigieren · Shift: fein zielen')}</span><span>{tr('Space: shoot','Leertaste: stoßen')}</span></div></div>
   <aside className="billiards-controls">
    <article className="billiards-card"><small>{tr('PRACTICE SESSION','TRAININGSEINHEIT')}</small><div className="billiards-count"><strong>{info.potted}<em>/15</em></strong><span>{tr('Balls pocketed','Versenkte Kugeln')}</span></div><div className="billiards-meter"><i style={{width:(info.potted/15*100)+'%'}}/></div><div className="billiards-stats"><div><span>{tr('Shots','Stöße')}</span><b>{info.shots}</b></div><div><span>{tr('Scratches','Weiße versenkt')}</span><b>{info.scratches}</b></div></div></article>
    <article className="billiards-card"><small>{tr('CUE CONTROL','QUEUE-STEUERUNG')}</small><label className="billiards-power"><span>{tr('Shot power','Stoßstärke')}</span><strong>{power}%</strong><input type="range" min="3" max="100" value={power} onChange={e=>{const n=Number(e.target.value);powerRef.current=n/100;setPower(n);}}/></label><div className="billiards-presets">{[25,50,75,100].map(n=><button type="button" key={n} aria-pressed={power===n} onClick={()=>{setPower(n);powerRef.current=n/100;}}>{n}%</button>)}</div><label className="billiards-toggle"><input type="checkbox" checked={guide} onChange={e=>{guideRef.current=e.target.checked;setGuide(e.target.checked);}}/>{tr('Aim guide','Zielhilfe')}</label><button className="billiards-strike" type="button" disabled={renderState!=='ready'||info.moving||info.needsCue||info.potted===15} onClick={fire}>{tr('STRIKE','STOSS AUSFÜHREN')} →</button>{info.needsCue&&<button type="button" disabled={info.moving} onClick={cueAgain}>{tr('Respot cue ball','Weiße neu platzieren')}</button>}<button type="button" onClick={reset}>{tr('Rack again','Kugeln neu aufbauen')}</button></article>
    <article className="billiards-card billiards-debug"><small>PHYSICS LAB · V0.1</small><div><span>{tr('Fixed simulation','Feste Simulation')}</span><b>240 Hz</b></div><div><span>Render FPS</span><b>{info.fps||'—'}</b></div><div><span>{tr('Peak ball speed','Max. Kugeltempo')}</span><b>{Math.round(info.speed/MAX_SPEED*100)}%</b></div><p>{tr('Swept collisions, cushions, pockets and rolling resistance. Free practice only; no match rules or rewards.','Kontinuierliche Kollisionen, Banden, Taschen und Rollreibung. Freies Training ohne Matchregeln oder Belohnungen.')}</p></article>
   </aside>
  </div>
 </section>;
}
