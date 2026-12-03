import {useEffect,useRef,useState} from 'react';
import {Application,Graphics} from 'pixi.js';
import {ledgerFrame,ledgerNpcArt,storyArtUrl,type LedgerNpc,ledgerSceneArt} from './gambitLedgerArt';
type Scene=ReturnType<typeof ledgerSceneArt>;

/** Draw exact native pixel cells. The canvas retains a stable frame size and baseline. */
export function LedgerNpcSprite({id,speaking,motion,paused}:{id:LedgerNpc;speaking:boolean;motion:boolean;paused:boolean}){
 const ref=useRef<HTMLCanvasElement>(null),[ready,setReady]=useState(false),art=ledgerNpcArt[id],state=useRef({speaking,motion,paused});
 state.current={speaking,motion,paused};
 useEffect(()=>{
  let disposed=false,timer:number|undefined,index=0,wasSpeaking=state.current.speaking;
  const image=new Image(),draw=()=>{
   if(disposed)return;
   const canvas=ref.current,ctx=canvas?.getContext('2d');if(!canvas||!ctx)return;
   const speaking=state.current.speaking;
   if(wasSpeaking!==speaking){index=0;wasSpeaking=speaking;}
   const f=ledgerFrame(id,speaking,state.current.motion?index:0);
   ctx.imageSmoothingEnabled=false;ctx.clearRect(0,0,art.width,art.height);
   ctx.drawImage(image,f.x,f.y,f.width,f.height,0,0,art.width,art.height);
   if(state.current.motion&&!state.current.paused&&!document.hidden)index=(index+1)%f.count;
  };
  image.onload=()=>{if(disposed)return;draw();setReady(true);timer=window.setInterval(()=>{
   if(!state.current.paused&&!document.hidden&&(state.current.motion||wasSpeaking!==state.current.speaking||index!==0)){
    if(!state.current.motion)index=0;
    draw();
   }
  },150);};
  image.onerror=()=>{if(!disposed)setReady(false);};
  image.src=storyArtUrl(art.file);
  return()=>{disposed=true;if(timer!==undefined)window.clearInterval(timer);image.onload=null;image.onerror=null;};
 },[id,art]);
 return <span className="ledger-npc-sprite" data-ledger-npc={id} data-ledger-npc-ready={ready?'true':'false'} aria-hidden="true"><canvas ref={ref} width={art.width} height={art.height} style={{visibility:ready?'visible':'hidden'}}/></span>;
}

const palette={night:0xe9bd82,dawn:0xffe1ad,violet:0xc2a1ed,gold:0xe5ca84,astral:0x9de2d2};
/** The scene is still fully readable without WebGL. Pixi only adds ambient depth. */
export function LedgerScenery({scene,motion,paused}:{scene:Scene;motion:boolean;paused:boolean}){
 const host=useRef<HTMLDivElement>(null),[ready,setReady]=useState(false),latest=useRef({paused,light:scene.light});latest.current={paused,light:scene.light};
 useEffect(()=>{
  let alive=true;setReady(false);
  const images=[scene.background,scene.foreground].filter((x):x is string=>!!x).map(url=>new Promise<void>((resolve,reject)=>{const i=new Image();i.onload=()=>resolve();i.onerror=reject;i.src=url;}));
  Promise.all(images).then(()=>{if(alive)setReady(true);}).catch(()=>{});
  return()=>{alive=false;};
 },[scene.background,scene.foreground]);
 useEffect(()=>{
  if(!motion)return;
  const el=host.current,parent=el?.closest<HTMLElement>('.ledger-cinematic');if(!el||!parent)return;
  const app=new Application();let cancelled=false,initialized=false,disposed=false,observer:ResizeObserver|undefined,tick:(()=>void)|undefined;
  const pointer={x:0,y:0},smooth={x:0,y:0};
  const move=(e:PointerEvent)=>{if(e.pointerType==='touch')return;const r=parent.getBoundingClientRect();pointer.x=(e.clientX-r.left)/Math.max(1,r.width)-.5;pointer.y=(e.clientY-r.top)/Math.max(1,r.height)-.5;};
  const leave=()=>{pointer.x=0;pointer.y=0;};
  const cleanup=()=>{if(!initialized||disposed)return;disposed=true;observer?.disconnect();if(tick)app.ticker.remove(tick);app.destroy({removeView:true},{children:true,texture:false,textureSource:false});};
  async function start(){
   try{
    await app.init({width:Math.max(1,el!.clientWidth),height:Math.max(1,el!.clientHeight),resolution:Math.min(window.devicePixelRatio||1,1.5),autoDensity:true,backgroundAlpha:0,antialias:false,preference:'webgl'});
    initialized=true;if(cancelled){cleanup();return;}
    const particles=new Graphics();app.stage.addChild(particles);el!.appendChild(app.canvas);
    let w=0,h=0,elapsed=0;
    const resize=()=>{if(cancelled)return;const x=Math.max(1,el!.clientWidth),y=Math.max(1,el!.clientHeight);if(w!==x||h!==y){w=x;h=y;app.renderer.resize(w,h);}};resize();observer=new ResizeObserver(resize);observer.observe(el!);
    tick=()=>{
     if(cancelled||latest.current.paused||document.hidden)return;
     elapsed+=Math.min(40,app.ticker.deltaMS);smooth.x+=(pointer.x-smooth.x)*.045;smooth.y+=(pointer.y-smooth.y)*.045;
     parent!.style.setProperty('--ledger-parallax-x',smooth.x*14+'px');parent!.style.setProperty('--ledger-parallax-y',smooth.y*9+'px');
     particles.clear();const color=palette[latest.current.light];
     for(let i=0;i<32;i++){const layer=1+i%3,x=((i*137.51)%997)/997*w+Math.sin(elapsed*.0003+i)*12+smooth.x*layer*10,y=((i*79.17-elapsed*(.008+layer*.006))%Math.max(1,h)+h)%h;particles.rect(x,y,layer*.7,layer*.7).fill({color,alpha:(.13+.25*(.5+.5*Math.sin(i+elapsed*.001)))*layer/3});}
    };tick();app.render();app.ticker.add(tick);
   }catch{cleanup();}
  }
  parent.addEventListener('pointermove',move);parent.addEventListener('pointerleave',leave);void start();
  return()=>{cancelled=true;parent.removeEventListener('pointermove',move);parent.removeEventListener('pointerleave',leave);parent.style.removeProperty('--ledger-parallax-x');parent.style.removeProperty('--ledger-parallax-y');cleanup();};
 },[motion]);
 return <div className="ledger-scenery" data-ledger-scene={scene.id} data-ledger-scene-ready={ready?'true':'false'} data-light={scene.light} aria-hidden="true">
 <div className="ledger-background" style={{backgroundImage:'url('+scene.background+')'}}/>
 {scene.foreground&&<div className="ledger-background-layer" style={{backgroundImage:'url('+scene.foreground+')'}}/>}
 <div className="ledger-scene-light"/><div className="ledger-pixi-atmosphere" ref={host}/></div>;
}
