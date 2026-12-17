import {useEffect,useRef,useState} from 'react';
import {W,H,STEP,fire,newRound,step,type Level,type Round} from './bouncePhysics';
import './bounce.css';

import {renderer} from './bounceArt';

function stats(g:Round){
  return {balls:g.balls,left:g.left,score:g.score,chain:g.chain,caught:g.caught,
    done:!g.ball&&(!g.left||!g.balls)};
}
export function BounceScreen({de,motion}:{de:boolean;motion:boolean}){
  const [level,select]=useState<Level|null>(null);
  if(level)return <Board level={level} de={de} motion={motion} back={()=>select(null)}/>;
  return <section className="bounce-menu">
    <small>CHILL LOUNGE · DEV  /  0.3</small>
    <h1>Bounce</h1>
    <h2>{de?'Level auswählen':'Choose a level'}</h2>
    <div>{([1,2] as const).map(id=>
      <button key={id} onClick={()=>select(id)}>
        <Preview level={id}/>
        <span><small>0{id}</small> {title(id,de)} <i>→</i></span>
        <p>{id===1?(de?'Offenes Feld · 13 Goldziele':'Open board · 13 gold targets'):
          (de?'Vier feste Rampen · 14 Goldziele':'Four fixed ramps · 14 gold targets')}</p>
      </button>)}</div>
  </section>;
}
function title(level:Level,de:boolean){
  return level===1?(de?'Sternental':'Star Valley'):(de?'Abendhafen':'Sunset Harbor');
}
function Preview({level}:{level:Level}){
  const ref=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    const canvas=ref.current!;
    const temp=document.createElement('canvas');
    temp.width=W*2;temp.height=H*2;
    renderer(temp.getContext('2d')!,false,level)(newRound(level),.12);
    canvas.getContext('2d')!.drawImage(temp,0,0,W,H);
  },[level]);
  return <canvas aria-hidden="true" ref={ref} width={W} height={H}/>;
}
function Board({de,motion,level,back}:{de:boolean;motion:boolean;level:Level;back:()=>void}){
  const canvas=useRef<HTMLCanvasElement>(null);
  const [game,setGame]=useState(()=>newRound(level));
  const [hud,setHud]=useState(()=>stats(game));
  const angle=useRef(.12);
  const limit=(v:number)=>Math.max(-1.38,Math.min(1.38,v));
  function aim(e:React.PointerEvent<HTMLCanvasElement>){
    if(game.ball)return;
    const rect=e.currentTarget.getBoundingClientRect();
    angle.current=limit(Math.atan2((e.clientX-rect.left)*W/rect.width-W/2,
      Math.max(1,(e.clientY-rect.top)*H/rect.height-48)));
  }
  useEffect(()=>{
    const c=canvas.current!.getContext('2d')!;
    const draw=renderer(c,motion,level);
    let last=performance.now(),pending=0,id=0,previous='';
    function frame(now:number){
      pending+=Math.min(.1,(now-last)/1000);
      last=now;
      while(pending>=STEP){step(game);pending-=STEP;}
      const next=stats(game),key=JSON.stringify(next);
      if(key!==previous){previous=key;setHud(next);}
      draw(game,angle.current);
      id=requestAnimationFrame(frame);
    }
    id=requestAnimationFrame(frame);
    return ()=>cancelAnimationFrame(id);
  },[game,motion,level]);
  return <section className="bounce-stage">
    <div className="bounce-board">
      <canvas width={W*2} height={H*2} ref={canvas} tabIndex={0} aria-label={de?'Bounce Spielfeld':'Bounce board'}
        onPointerMove={aim} onPointerDown={e=>{if(e.button===0){aim(e);fire(game,angle.current);}}}
        onKeyDown={e=>{
          if(e.key==='ArrowLeft'||e.key==='ArrowRight')angle.current=limit(angle.current+(e.key==='ArrowLeft'?-.02:.02));
          else if(e.key===' '||e.key==='Enter'){if(!e.repeat)fire(game,angle.current);}
          else return;
          e.preventDefault();
        }}/>
      {hud.done&&<strong role="status">{hud.left?(de?'Keine Kugeln mehr':'Out of balls'):(de?'Alle Ziele getroffen!':'All targets cleared!')}</strong>}
    </div>
    <aside>
      <small>0{level} · {title(level,de)}</small><h1>Bounce</h1>
      <small>{de?'Punkte':'Score'}</small><b>{hud.score.toLocaleString(de?'de-DE':'en-US')}</b>
      <p>{de?'Kugeln':'Balls'} <em>{hud.balls}</em></p>
      <p>{de?'Goldziele':'Gold targets'} <em>{hud.left}</em></p>
      <div className="bounce-meter" aria-hidden="true">{Array.from({length:10},(_,i)=><i key={i} data-lit={i<hud.chain}/>)}</div>
      <p>{de?'Trefferkette':'Hit streak'} <em>{hud.chain} · ×{Math.min(10,hud.chain||1)}</em></p>
      <div>{hud.caught?(de?'+1 Kugel gefangen!':'+1 ball caught!'):de?'Triff alle goldenen Ziele. Der grüne Fänger gibt dir die Kugel zurück.':'Clear every gold target. Catch the ball on the green pad to get it back.'}</div>
      <div>{de?'Maus zum Zielen, Klick zum Schießen. Alternativ im Spielfeld ← → und Leertaste.':'Aim with the mouse and click to shoot. Or focus the board and use ← → and Space.'}</div>
      <button onClick={()=>{setGame(newRound(level));canvas.current?.focus();}}>{de?'Neue Runde':'New round'}</button>
      <button className="bounce-back" onClick={back}>{de?'Levelauswahl':'Level select'}</button>
    </aside>
  </section>;
}
