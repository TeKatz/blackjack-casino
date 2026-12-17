import {useEffect,useRef,useState} from 'react';
import {W,H,R,PEG,STEP,catcher,fire,newRound,step,type Round} from './bouncePhysics';
import './bounce.css';

function draw(c:CanvasRenderingContext2D,g:Round,angle:number,motion:boolean){
  c.clearRect(0,0,W,H);
  function orb(x:number,y:number,r:number,color:string){
    const fill=c.createRadialGradient(x-r*.32,y-r*.44,0,x,y,r);
    fill.addColorStop(0,'white');
    fill.addColorStop(.28,color);
    fill.addColorStop(.86,color);
    fill.addColorStop(1,'#182744');
    c.fillStyle=fill;
    c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
  }
  for(const p of g.pegs){
    const age=g.time-p.hit;
    if(p.hit&&age>=.24)continue;
    if(p.gold||p.hit){
      c.strokeStyle=p.hit?'white':'#ffce78';
      c.lineWidth=2;
      c.beginPath();c.arc(p.x,p.y,20+(motion&&p.hit?age*60:0),0,Math.PI*2);c.stroke();
    }
    orb(p.x,p.y,PEG,p.hit?'#fff':p.gold?'#ffae32':'#48bad0');
  }
  if(!g.ball&&g.left&&g.balls){
    // Use the live solver up to the first peg for an accurate aiming guide.
    const preview={...g,pegs:g.pegs.map(p=>({...p}))};
    fire(preview,angle);
    for(let i=0;i<230&&preview.ball&&!preview.chain;i++){
      step(preview);
      if(i%13===0)orb(preview.ball.x,preview.ball.y,3,'#fff');
    }
  }
  c.save();
  c.translate(W/2,48);c.rotate(-angle);
  c.fillStyle='#ffcb80';c.fillRect(-13,0,26,52);
  c.fillStyle='#244464';c.fillRect(-9,0,18,47);
  orb(0,0,25,'#f5b858');
  c.restore();
  const x=catcher(g.time);
  c.fillStyle='#6cf5c5';c.beginPath();c.roundRect(x-78,H-22,156,20,10);c.fill();
  c.fillStyle='#0b3840';c.font='bold 16px sans-serif';c.textAlign='center';c.fillText('+1',x,H-6);
  if(g.ball)orb(g.ball.x,g.ball.y,R,'#fff');
}

function stats(g:Round){
  return {balls:g.balls,left:g.left,score:g.score,chain:g.chain,caught:g.caught,
    done:!g.ball&&(!g.left||!g.balls)};
}
export function BounceScreen({de,motion}:{de:boolean;motion:boolean}){
  const canvas=useRef<HTMLCanvasElement>(null);
  const [game,setGame]=useState(newRound);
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
    c.setTransform(2,0,0,2,0,0);
    let last=performance.now(),pending=0,id=0,previous='';
    function frame(now:number){
      pending+=Math.min(.1,(now-last)/1000);
      last=now;
      while(pending>=STEP){step(game);pending-=STEP;}
      const next=stats(game),key=JSON.stringify(next);
      if(key!==previous){previous=key;setHud(next);}
      draw(c,game,angle.current,motion);
      id=requestAnimationFrame(frame);
    }
    id=requestAnimationFrame(frame);
    return ()=>cancelAnimationFrame(id);
  },[game,motion]);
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
      <small>DEV · 01</small><h1>Bounce</h1>
      <small>{de?'Punkte':'Score'}</small><b>{hud.score.toLocaleString(de?'de-DE':'en-US')}</b>
      <p>{de?'Kugeln':'Balls'} <em>{hud.balls}</em></p>
      <p>{de?'Goldziele':'Gold targets'} <em>{hud.left}</em></p>
      <p>{de?'Trefferkette':'Hit streak'} <em>{hud.chain}</em></p>
      <div>{hud.caught?(de?'+1 Kugel gefangen!':'+1 ball caught!'):de?'Triff alle goldenen Ziele. Der grüne Fänger gibt dir die Kugel zurück.':'Clear every gold target. Catch the ball on the green pad to get it back.'}</div>
      <div>{de?'Maus zum Zielen, Klick zum Schießen. Alternativ im Spielfeld ← → und Leertaste.':'Aim with the mouse and click to shoot. Or focus the board and use ← → and Space.'}</div>
      <button onClick={()=>{setGame(newRound());canvas.current?.focus();}}>{de?'Neue Runde':'New round'}</button>
    </aside>
  </section>;
}
