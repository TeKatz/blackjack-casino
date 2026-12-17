import {W,H,R,PEG,catcher,trajectory,railRadius,type Level,type Round} from './bouncePhysics';

type Brush=CanvasRenderingContext2D;
function disc(c:Brush,x:number,y:number,r:number,color:string|CanvasGradient){
  c.fillStyle=color;
  c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
}
function shine(c:Brush,x:number,y:number,r:number,tint:string){
  const light=c.createRadialGradient(x,y,0,x,y,r);
  light.addColorStop(0,tint);light.addColorStop(1,'transparent');
  disc(c,x,y,r,light);
}
function surface(w:number,h:number){
  const el=document.createElement('canvas');
  el.width=w*2;el.height=h*2;
  const c=el.getContext('2d')!;
  c.scale(2,2);
  return c;
}
function jewel(color:string,gold=false){
  const c=surface(84,84);
  c.translate(42,42);
  shine(c,0,0,42,color+'72');
  disc(c,0,2,PEG+1,'#03091e');
  const g=c.createRadialGradient(-5,-7,0,0,0,PEG);
  ['#ffffff',color,gold?'#e46812':'#124da2','#081831',color].forEach((v,i)=>g.addColorStop([0,.31,.73,.92,1][i],v));
  disc(c,0,0,PEG,g);
  c.strokeStyle=color;c.lineWidth=1.6;
  if(gold){
    c.rotate(Math.PI/4);
    c.strokeRect(-16,-16,32,32);
    disc(c,-16,-16,2.4,'white');disc(c,16,16,2.4,'white');
  }
  return c.canvas;
}
function harbor(){
  const c=surface(W,H);
  const dusk=c.createLinearGradient(0,0,0,H);
  ['#201235','#8c3555','#fa8557','#301935'].forEach((v,i)=>dusk.addColorStop([0,.42,.76,1][i],v));
  c.fillStyle=dusk;c.fillRect(0,0,W,H);
  shine(c,930,295,325,'#ffd178aa');
  disc(c,930,295,127,'#ffc177');
  for(let i=0;i<9;i++){
    c.fillStyle='#b84856';c.fillRect(798,295+15*i,265,2+i);
  }
  for(let j=0;j<3;j++){
    for(let i=0;i<45;i++){
      const x=i*29,y=500+j*60-155*(.5+.5*Math.sin(i*37.3+j*16));
      c.fillStyle=['#7b344c','#452043','#211935'][j];
      c.fillRect(x,y,31,631-y);c.fillRect(x+7,y-14,10,15);
      if(i%4===0)c.fillRect(x+11,y-67,2,62);
      c.fillStyle='#ffaf6559';
      for(let k=0;k<8;k++)if((i+k)%3)c.fillRect(x+4,y+9+k*13,15,3);
    }
  }
  c.fillStyle='#17172f';c.fillRect(0,630,W,130);
  for(let i=0;i<350;i++){
    c.fillStyle=i%3?'#fb795738':'#ffce7545';
    c.fillRect(i*167.4%W,631+(i*i*3.71)%129,6+i%32,2);
  }
  return c.canvas;
}
function landscape(){
  const c=surface(W,H);
  const sky=c.createLinearGradient(0,0,0,H);
  ['#060f29','#142758','#403573','#b26476'].forEach((v,i)=>sky.addColorStop(i/3,v));
  c.fillStyle=sky;c.fillRect(0,0,W,H);
  shine(c,320,235,480,'#0ebbc84d');shine(c,970,284,500,'#a149fb55');
  for(let i=1;i<470;i++){
    const x=(i*751.7)%W,y=(i*i*23.13)%(H-75);
    disc(c,x,y,i%17?.8:1.55,i%17?'#d1edff60':'#fff6ddbf');
  }
  c.strokeStyle='#afdfff24';c.lineWidth=1;
  for(let i=0;i<5;i++){
    c.beginPath();c.ellipse(W/2,H+100,500+110*i,420+80*i,0,0,Math.PI*2);c.stroke();
  }
  for(let layer=0;layer<3;layer++){
    c.fillStyle=['#382c60','#1c2349','#09172f'][layer];
    c.beginPath();c.moveTo(0,H);
    for(let i=0;i<=24;i++)c.lineTo(i*W/24,H-105+layer*38-45*Math.sin(i*12.98+layer*5)-25*Math.sin(i*2.7));
    c.lineTo(W,H);c.fill();
  }
  return c.canvas;
}

export function renderer(c:Brush,motion:boolean,level:Level){
  const sky=level===2?harbor():landscape(),blue=jewel('#72eaff'),gold=jewel('#ffda71',true);
  const trail:{x:number;y:number;t:number}[]=[];
  let caughtAt=-1,catchX=0,wasCaught=false;
  let guide:{x:number;y:number}[]=[],lastAngle=NaN,lastScore=-1;
  c.setTransform(2,0,0,2,0,0);
  c.textAlign='center';
  return (g:Round,angle:number)=>{
    c.drawImage(sky,0,0,W,H);
    c.save();c.lineCap='round';
    for(const r of g.rails){
      c.beginPath();c.moveTo(r.x,r.y);c.lineTo(r.x+r.dx,r.y+r.dy);
      c.lineWidth=railRadius*2;c.strokeStyle='#ffce98';c.stroke();
      c.lineWidth=15;c.strokeStyle='#221d39';c.stroke();
      c.lineWidth=4;c.strokeStyle='#ff796c';c.stroke();
      for(const t of [0,1])disc(c,r.x+t*r.dx,r.y+t*r.dy,5,'#fff0d3');
    }
    c.restore();
    for(const p of g.pegs){
      if(!p.hit)c.drawImage(p.gold?gold:blue,p.x-42,p.y-42,84,84);
      else if(g.time-p.hit<.24)disc(c,p.x,p.y,PEG,'#fff5cf');
    }
    if(!g.ball&&g.left&&g.balls){
      if(lastAngle!==angle||lastScore!==g.score){
        guide=trajectory(g,angle);
        lastAngle=angle;lastScore=g.score;
      }
      guide.forEach(p=>disc(c,p.x,p.y,3,'#fff'));
    }
    c.save();c.translate(W/2,48);c.rotate(-angle);
    c.fillStyle='#ffcb80';c.beginPath();c.roundRect(-15,0,30,58,5);c.fill();
    c.fillStyle='#244464';c.fillRect(-10,0,20,51);
    disc(c,0,0,32,'#efc477');disc(c,0,0,29,'#14223e');
    c.drawImage(gold,-42,-42,84,84);c.restore();
    const x=catcher(g.time);
    c.fillStyle='#77ffdb';c.beginPath();c.roundRect(x-78,H-22,156,20,10);c.fill();
    c.fillStyle='#0b3840';c.font='bold 16px system-ui';c.fillText('+1',x,H-6);
    if(motion){
      if(g.caught&&!wasCaught){caughtAt=g.time;catchX=x;}
      wasCaught=g.caught;
      const age=g.time-caughtAt;
      if(age<.75){
        c.globalAlpha=1-age/.75;
        shine(c,catchX,H,145,'#29ffbb');
        c.font='900 30px system-ui';c.fillStyle='#baffee';c.fillText('+1',catchX,H-40-90*age);
        c.globalAlpha=1;
      }
      for(const p of g.pegs){
        const t=(g.time-p.hit)/.64;
        if(!p.hit||t>=1)continue;
        const tint=p.gold?'#ffde72':'#a3faff';
        c.globalAlpha=1-t;
        c.strokeStyle=tint;c.lineWidth=3*(1-t);
        c.beginPath();c.arc(p.x,p.y,16+52*t,0,Math.PI*2);c.stroke();
        for(let i=0;i<(p.gold?18:9);i++){
          const a=i*2.4+p.x,r=16+(55+i%5*11)*t;
          disc(c,p.x+r*Math.cos(a),p.y+r*Math.sin(a)+50*t*t,3*(1-t),tint);
        }
        c.font='900 19px system-ui';c.fillStyle=tint;c.lineWidth=4;c.strokeStyle='#09162e';
        c.strokeText('+'+p.points,p.x,p.y-20-42*t);c.fillText('+'+p.points,p.x,p.y-20-42*t);
        c.globalAlpha=1;
      }
      if(g.ball)trail.push({x:g.ball.x,y:g.ball.y,t:g.time});
      while(trail.length&&g.time-trail[0].t>.14)trail.shift();
      for(const p of trail){
        c.globalAlpha=Math.max(0,1-(g.time-p.t)/.14)*.65;
        disc(c,p.x,p.y,R*c.globalAlpha*1.45,'#bcffff');
      }
      c.globalAlpha=1;
    }
    if(g.ball){
      const {x,y}=g.ball;
      shine(c,x,y,39,'#9bffff');
      disc(c,x,y,R,'#fff');disc(c,x-3,y-3,4,'#cefaff');
    }
  };
}
