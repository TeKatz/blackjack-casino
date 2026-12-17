import {useEffect,useRef,useState} from 'react';
import {advance,levels,fresh} from './legionModel';
import {view} from './legionView';
import './legion.css';

export function LegionScreen({de,motion,exit}:{de:boolean;motion:boolean;exit:()=>void}){
 const surface=useRef<HTMLCanvasElement>(null),labels=useRef<HTMLCanvasElement>(null);
 const ref=useRef(fresh());
 const [hud,update]=useState({...ref.current,fps:0});
 const [error,setError]=useState(false);
 function start(level=hud.level){
   ref.current={...fresh(level),phase:'run'};
   update({...ref.current,fps:0});
 }
 const menu=()=>{ref.current=fresh();update({...ref.current,fps:0});};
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
     if(e.code==='Escape'&&!e.repeat&&['run','fight'].includes(ref.current.phase))ref.current.paused=!ref.current.paused;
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
     if(g.phase!=='ready'&&(!g.paused||!paint))scene.render(g,motion);
     if(g.phase!=='ready'&&now-paint>60){update({...g,fps});paint=now;}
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
 const route=levels[hud.level],course=route.stages,finish=course[course.length-1].z;
 const stage=course[hud.index];
 const ready=hud.phase==='ready';
 return <section className="legion">
   <canvas ref={surface}/><canvas ref={labels}/>
   {ready&&!error?<div className="legion-select">
     <button onClick={exit}>← Chill Lounge</button>
     <small>CHILL LOUNGE　 /　 DEV　 /　 0.3</small>
     <h1>Midnight <span>Legion</span></h1>
     <h2>{de?'Wähle deine Route':'Choose your route'}</h2>
     <div>{levels.map((level,i)=><button key={i} onClick={()=>start(i)}>
       <img src={`/lounge/art/legion-${i+1}.webp`} alt="" draggable={false}/>
       <strong>0{i+1}　{level.name[de?0:1]} <span>→</span></strong>
       <small>{level.stages[level.stages.length-1].z} m　·　{(de?['Einzelsägen','Doppelsägen','Dornen & Schildträger','Laser & Drohnen']:['Blades','Twin blades','Thorns & guards','Lasers & drones'])[i]}</small>
     </button>)}</div>
     <p>{de?'Maus oder A / D zum Steuern · Die Mitte deiner Truppe bestimmt das Tor · Esc für Pause':'Mouse or A / D to steer · The center of your army selects the gate · Esc to pause'}</p>
   </div>:<>
   <header>
     <button onClick={exit}>← Chill Lounge</button>
     <strong>MIDNIGHT <span>LEGION</span></strong>
     <div><small>{route.name[de?0:1]} · {Math.floor(hud.z)} / {finish} m</small>
       <progress max={finish} value={hud.z}/></div>
     <b>{hud.n} ⚑</b>
     <small>DEV · {hud.fps} FPS</small>
     <button disabled={!playing} onClick={()=>ref.current.paused=!ref.current.paused}>{hud.paused?'▶':'Ⅱ'}</button>
   </header>
   {playing&&!hud.paused&&<footer>
     {hud.phase==='fight'?(de?'Gegner':'Enemies')+' · '+hud.foe:stage?.gates?
       stage.gates.map((gate,i)=><b key={i} data-active={i===(hud.x<-6?0:hud.x<6?1:2)}>{gate}</b>):
       stage?.safe!==undefined?(de?'Durch die grüne Lücke':'Aim for the green gap'):
       stage?.flank?(de?'Schildwall · Außen angreifen!':'Shield wall · Attack from the sides!'):
       stage?.drone!==undefined?(de?'Drohnen · Rot meiden (−30 %)':'Drones · Avoid red (−30%)'):
       stage?.twin?(de?'Doppelsäge · Mitte ansteuern':'Twin blades · Aim for the center'):stage?.saw?(de?'Säge ausweichen':'Dodge the blade'):(de?'Gegner':'Enemies')+' · '+stage?.enemy}
   </footer>}
   {(!playing||hud.paused||error)&&<div className="legion-overlay"><article>
     <small>0{hud.level+1}　/　{route.name[de?0:1]}　·　DEV</small>
     <h1>{error?'WebGL 2':hud.paused?'Pause':hud.phase==='won'?(de?'Sieg!':'Victory!'):(de?'Niederlage':'Defeat')}</h1>
     <p>{error?(de?'3D-Grafik konnte nicht starten.':'Could not start 3D graphics.'):
       (de?'Größte Armee':'Largest army')+' · '+hud.peak+'　/　'+Math.floor(hud.z)+' m'}</p>
     {!error&&<button onClick={()=>{if(playing)ref.current.paused=false;else start();}}>{playing?(de?'Weiter':'Resume'):(de?'Erneut versuchen':'Retry')}</button>}
     {playing&&<button onClick={()=>start()}>{de?'Neustart':'Restart'}</button>}
     {hud.phase==='won'&&hud.level+1<levels.length&&<button onClick={()=>start(hud.level+1)}>{de?'Nächstes Level':'Next level'}</button>}
     {!error&&<button onClick={menu}>{de?'Levelauswahl':'Level select'}</button>}
   </article></div>}
   </>}
 </section>;
}
