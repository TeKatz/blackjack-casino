import {useEffect,useRef,useState} from 'react';
import {advance,levels,fresh} from './legionModel';
import {view} from './legionView';
import './legion.css';

function Landscape({idNumber}:{idNumber:number}){
 const hot=idNumber===1;
 const forest=idNumber===2,neon=idNumber===3;
 const id='route-'+idNumber;
 return <svg viewBox="0 0 640 290" aria-hidden="true">
   <defs><linearGradient id={id} x2="0" y2="1">
     <stop stopColor={forest?'#12384a':neon?'#151147':hot?'#53204b':'#103968'}/><stop offset="1" stopColor={forest?'#bbe578':neon?'#fc49ac':hot?'#ff963b':'#80ebf3'}/>
   </linearGradient></defs>
   <rect width="640" height="290" fill={'url(#'+id+')'}/>
   <circle cx="414" cy="111" r="67" fill={hot?'#ffd27c':'#d7ffff'}/>
   {[0,1].map(side=><g key={side} transform={side?'translate(640 0) scale(-1 1)':''}>
     {forest?<path fill="#317653" d="M0 0H120L142 92L180 50L266 144L320 190V290H0Z"/>:
      neon?<path fill="#23134e" d="M0 28H80V132H115V64H160V123H193V92H229V154H260V127H280V180H320V290H0Z"/>:
      hot?<path fill="#8f3640" d="M0 50H100V114H144V90H220V155H265V203H320V290H0Z"/>:
       <><path fill="#567fba" d="M0 100L80 50L120 119L192 26L300 185H320V290H0Z"/>
       <path fill="#e1fcff" d="M140 93L192 26L245 104L199 77L184 94L169 77Z"/></>}
     <path fill={forest?'#123f31':neon?'#301467':hot?'#421f39':'#0d3654'} d="M0 135L174 163L320 181V290H0Z"/>
     {Array.from({length:10},(_,i)=><g key={i} transform={'translate('+i*24+' '+(185+i*6)+') scale('+(1-i*.065)+')'}>
       {forest?<><rect x="-7" y="-90" width="14" height="120" fill="#61372a"/><circle cy="-88" r="44" fill={i%2?'#438b39':'#77b741'}/></>:
        neon?<rect x="2" y="-109" width="6" height="127" fill={i%2?'#ff3293':'#41fff2'}/>:
        hot?<path fill="#ff6827" d="M0 0L42 11L17 14L110 70L56 61Z"/>:
       <path fill="#135268" d="M0 -128L-26 -80H-14L-41 -25H-28L-50 13H50L28 -25H41L14 -80H26Z"/>}
     </g>)}
     <path fill={forest?'#b8a162':neon?'#411d7a':hot?'#c16b4c':'#89bad1'} d="M291 177H321V290H92Z"/>
     <path fill="#ffdfa1" d="M288 177H294L115 290H85Z"/>
   </g>)}
   {Array.from({length:35},(_,i)=><circle key={i} cx={320+(i%7-3)*(8+Math.floor(i/7)*5)}
     cy={188+Math.floor(i/7)*16} r={3+Math.floor(i/7)*1.6} fill={i<14?'#df243d':'#144fe5'} stroke="#eafaff"/>)}
 </svg>;
}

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
       <Landscape idNumber={i}/>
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
