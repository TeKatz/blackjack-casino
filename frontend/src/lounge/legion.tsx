import {useEffect,useRef,useState} from 'react';
import {advance,course,finish,fresh} from './legionModel';
import {view} from './legionView';
import './legion.css';

export function LegionScreen({de,motion,exit}:{de:boolean;motion:boolean;exit:()=>void}){
 const surface=useRef<HTMLCanvasElement>(null),labels=useRef<HTMLCanvasElement>(null);
 const ref=useRef(fresh());
 const [hud,update]=useState({...ref.current,fps:0});
 const [error,setError]=useState(false);
 const start=()=>{ref.current={...fresh(),phase:'run'};};
 useEffect(()=>{
   const canvas=surface.current!;
   let scene:ReturnType<typeof view>;
   try{scene=view(canvas,labels.current!);}catch{setError(true);return;}
   const keys=new Set<string>();
   function pause(){
     keys.clear();
     const g=ref.current;
     if(g.phase==='run'||g.phase==='fight')g.paused=true;
   }
   function key(e:KeyboardEvent){
     if(e.type==='keyup'){keys.delete(e.code);return;}
     if(e.code==='Escape'&&!e.repeat)ref.current.paused=!ref.current.paused;
     if(['KeyA','KeyD','ArrowLeft','ArrowRight'].includes(e.code)){
       keys.add(e.code);e.preventDefault();
     }
   }
   function point(e:PointerEvent){
     const g=ref.current;
     if(!g.paused&&g.phase==='run')g.target=Math.max(-14,Math.min(14,(e.clientX/canvas.clientWidth-.5)*40));
   }
   canvas.addEventListener('pointermove',point);canvas.addEventListener('pointerdown',point);
   window.addEventListener('keydown',key);window.addEventListener('keyup',key);window.addEventListener('blur',pause);
   let last=performance.now(),tick=last,frames=0,fps=0,id=0,paint=0;
   function frame(now:number){
     const g=ref.current;
     const dt=Math.max(0,Math.min(.1,(now-last)/1000));
     last=now;frames++;
     if(now-tick>=500){fps=Math.round(frames*1000/(now-tick));tick=now;frames=0;}
     const direction=Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft'));
     advance(g,dt,direction);
     if(!g.paused||!paint)scene.render(g,motion);
     if(now-paint>60){update({...g,fps});paint=now;}
     id=requestAnimationFrame(frame);
   }
   id=requestAnimationFrame(frame);
   return ()=>{
     cancelAnimationFrame(id);scene.dispose();
     canvas.removeEventListener('pointermove',point);canvas.removeEventListener('pointerdown',point);
     window.removeEventListener('keydown',key);window.removeEventListener('keyup',key);window.removeEventListener('blur',pause);
   };
 },[motion]);
 const playing=hud.phase==='run'||hud.phase==='fight';
 const stage=course[hud.index];
 const ready=hud.phase==='ready';
 return <section className="legion">
   <canvas ref={surface}/><canvas ref={labels}/>
   <header>
     <button onClick={exit}>← Chill Lounge</button>
     <strong>MIDNIGHT <span>LEGION</span></strong>
     <div><small>{de?'Frostpass':'Frost Pass'} · {Math.floor(hud.z)} / {finish} m</small>
       <progress max={finish} value={hud.z}/></div>
     <b>{hud.n} ⚑</b>
     <small>DEV · {hud.fps} FPS</small>
     <button disabled={!playing} onClick={()=>ref.current.paused=!ref.current.paused}>{hud.paused?'▶':'Ⅱ'}</button>
   </header>
   {playing&&!hud.paused&&<footer>
     {hud.phase==='fight'?(de?'Gegner':'Enemies')+' · '+hud.foe:stage?.gates?
       stage.gates.map((gate,i)=><b key={i} data-active={i===(hud.x<-6?0:hud.x<6?1:2)}>{gate}</b>):
       stage?.saw?(de?'Säge ausweichen':'Dodge the blade'):(de?'Gegner':'Enemies')+' · '+stage?.enemy}
   </footer>}
   {(!playing||hud.paused||error)&&<div className="legion-overlay"><article>
     <small>01　/　{de?'FROSTPASS':'FROST PASS'}　·　DEV</small>
     <h1>{error?'WebGL 2':ready?'Midnight Legion':hud.paused?'Pause':hud.phase==='won'?(de?'Sieg!':'Victory!'):(de?'Niederlage':'Defeat')}</h1>
     <p>{error?(de?'3D-Grafik konnte nicht starten.':'Could not start 3D graphics.'):ready?
       (de?'Steuere mit der Maus oder A und D. Die Mitte deiner Truppe bestimmt das Tor. Weiche den Sägen aus und besiege die rote Legion.':'Steer with the mouse or A and D. Your formation’s center chooses the gate. Dodge the blades and defeat the red legion.'):
       (de?'Größte Armee':'Largest army')+' · '+hud.peak+'　/　'+Math.floor(hud.z)+' m'}</p>
     {!error&&<button onClick={()=>{if(playing)ref.current.paused=false;else start();}}>{playing?(de?'Weiter':'Resume'):ready?(de?'Marsch starten':'Start march'):(de?'Erneut versuchen':'Retry')}</button>}
     {playing&&<button onClick={start}>{de?'Neustart':'Restart'}</button>}
   </article></div>}
 </section>;
}
