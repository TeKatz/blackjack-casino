import {position,wind} from './bounceLevels.ts';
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
function surface(w:number,h:number,scale=2){
  const el=document.createElement('canvas');
  el.width=w*scale;el.height=h*scale;
  const c=el.getContext('2d')!;
  c.scale(scale,scale);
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
function harbor(scale:number){
  const c=surface(W,H,scale);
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
function landscape(scale:number){
  const c=surface(W,H,scale);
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

const skies=[
  ['#061f25','#387955','#0d3134'],['#151a51','#419fca','#c6efff'],
  ['#441f45','#db6b3b','#fbc772'],['#0c6d89','#074063','#070f32'],
  ['#1b102c','#8b2437','#ff7936'],['#100530','#76239a','#091630'],
  ['#070b28','#302157','#803d6d'],['#130d24','#812439','#160e26']
];
function panorama(level:Level,scale:number){
  const c=surface(W,H,scale),colors=skies[level-3];
  const sky=c.createLinearGradient(0,0,0,H);
  colors.forEach((v,i)=>sky.addColorStop(i/2,v));
  c.fillStyle=sky;c.fillRect(0,0,W,H);
  function polygon(fill:string,...pts:number[]){
    c.fillStyle=fill;c.beginPath();
    for(let i=0;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);
    c.closePath();c.fill();
  }
  for(let i=0;i<300;i++)disc(c,i*721%W,i*i*7.71%H,i%4*.45,'#ffffff66');
  if(level===3){
    shine(c,600,300,480,'#bbee8344');
    for(let i=0;i<18;i++){
      const x=i*76;
      polygon('#03272b77',x,0,x+38,0,x+13,760,x-36,760);
      disc(c,x,30+60*Math.sin(i),105,'#032d2c');
      disc(c,x,H,80+i%4*24,'#073236');
      shine(c,x,i*153%H,14,'#deff7a');
    }
  }else if(level===4){
    for(let i=0;i<19;i++){
      const x=i*72,y=200+290*(.5+.5*Math.cos(i*2.7));
      polygon('#a5dfff66',x-100,H,x-63,y+125,x,y,x+62,y+94,x+80,H);
      polygon('#244f99aa',x,H,x,y,x+62,y+94,x+80,H);
      polygon('#eaffff99',x-63,y+125,x,y,x+62,y+94,x,y+65);
    }
  }else if(level===5){
    disc(c,920,325,145,'#ffcb74');
    for(let j=0;j<5;j++){
      c.beginPath();c.moveTo(0,H);
      for(let x=0;x<=W;x+=5)c.lineTo(x,405+80*j+86*Math.sin(x*.006+j*2));
      c.lineTo(W,H);c.fillStyle=['#a54239','#d87341','#983738','#642441','#331938'][j];c.fill();
    }
  }else if(level===6){
    for(let i=0;i<12;i++)polygon('#81fff112',i*105,0,i*105+42,0,i*105-165,H,i*105-390,H);
    for(let i=0;i<69;i++){
      const x=i*19;
      c.strokeStyle='#72eae94d';c.lineWidth=2;c.beginPath();c.arc(x,i*137%H,3+i%12,0,7);c.stroke();
      c.strokeStyle=i%2?'#07506a':'#582f64';c.lineWidth=9;
      c.beginPath();c.moveTo(x,H);c.bezierCurveTo(x-80,680,x+70,640,x,690-i*43%165);c.stroke();
    }
  }else if(level===7){
    shine(c,620,325,385,'#ff6826');
    polygon('#29112a',0,710,520,340,720,340,W,720,W,H,0,H);
    for(let i=0;i<9;i++){
      const x=526+23*i;
      polygon('#ff562688',x,340,x+10,340,x+37,463,x+(i-4)*79,740,x+16,478);
    }
    for(let i=0;i<140;i++)disc(c,i*331%W,i*i*15%H,i%4,'#ff9f3caa');
  }else if(level===8){
    c.strokeStyle='#f354df77';c.lineWidth=2;
    for(let i=-16;i<=16;i++){
      c.beginPath();c.moveTo(620+i*18,380);c.lineTo(620+i*116,H);c.stroke();
      c.strokeRect(0,380+i*i*1.6,W,1);
    }
    for(let i=1;i<7;i++)c.strokeRect(620-i*120,380-i*68,240*i,136*i);
  }else if(level===9){
    c.translate(620,385);c.rotate(-.33);
    disc(c,0,0,226,'#bf766e');
    c.save();c.beginPath();c.arc(0,0,226,0,7);c.clip();
    for(let i=-10;i<11;i++){c.fillStyle=i%2?'#eeaa7a':'#733460';c.fillRect(-240,i*24,480,14);}
    c.restore();
    for(let i=0;i<18;i++){c.strokeStyle='#f9d29da6';c.lineWidth=4;c.beginPath();c.ellipse(0,0,330+i*10,66+i*3,0,0,Math.PI);c.stroke();}
  }else{
    shine(c,620,355,510,'#ff8b38');
    for(let i=0;i<96;i++){
      c.save();c.translate(620,355);c.rotate(i*Math.PI/48);
      polygon('#ffde8952',180,-4,300+i*71%220,0,180,4);c.restore();
    }
    disc(c,620,355,213,'#fff2ae');disc(c,620,355,205,'#140c25');
  }
  c.resetTransform();c.fillStyle='#080e244d';c.fillRect(0,0,W*2,H*2);
  return c.canvas;
}

function mechanisms(c:Brush,g:Round){
  c.save();
  for(const f of g.fields){
    const color={wind:'#87ffda',lift:'#ff885c',boost:'#ff68ed',pull:'#ccaaff'}[f.kind];
    if(f.kind==='lift'&&g.ball&&g.used.has(f.x))c.globalAlpha=.22;
    disc(c,f.x,f.y,f.r,color+'24');
    c.strokeStyle=color;c.lineWidth=2;c.setLineDash([9,6]);
    c.beginPath();c.arc(f.x,f.y,f.r,0,2*Math.PI);c.stroke();c.setLineDash([]);
    c.font='bold 34px system-ui';c.fillStyle=color;
    c.fillText(f.kind==='lift'?'↑':f.kind==='boost'?'»':f.kind==='pull'?'◎':
      f.force*wind(g.level,g.time)>0?'→':'←',f.x,f.y+11);
    c.globalAlpha=1;
  }
  for(const o of g.bodies){
    const {x,y}=position(o,g.time);
    c.strokeStyle='#ffffff55';c.lineWidth=2;c.beginPath();
    c.ellipse(o.x,o.y,o.ax,o.ay,0,0,2*Math.PI);c.stroke();
    const color=g.level===3?'#ff8088':g.level===6?'#eb9cff':g.level===7?'#ff803d':'#e4faff';
    disc(c,x,y,o.r,color);disc(c,x,y,o.r-3,'#22203e');
    shine(c,x,y,o.r,color);
    if(g.level===3){
      c.fillStyle='white';c.fillRect(x-4,y,8,15);
      c.fillStyle='#ff7777';c.beginPath();c.arc(x,y,18,Math.PI,2*Math.PI);c.fill();
      for(const dx of [-8,6])disc(c,x+dx,y-7,3,'white');
    }else if(g.level===6){
      c.fillStyle=color;c.beginPath();c.arc(x,y,18,Math.PI,2*Math.PI);c.fill();
      for(const dx of [-12,0,12])c.fillRect(x+dx-2,y+2,4,13);
    }else{
      disc(c,x,y,o.r*.43,color);disc(c,x-4,y-4,4,'white');
    }
  }
  c.restore();
}

export function renderer(c:Brush,motion:boolean,level:Level){
  const scale=c.canvas.width/W;
  const sky=level>2?panorama(level,scale):level===2?harbor(scale):landscape(scale),blue=jewel('#72eaff'),gold=jewel('#ffda71',true);
  const trail:{x:number;y:number;t:number}[]=[];
  let caughtAt=-1,catchX=0,wasCaught=false;
  let guide:{x:number;y:number}[]=[],lastAngle=NaN,lastScore=-1;
  c.setTransform(c.canvas.width/W,0,0,c.canvas.height/H,0,0);
  c.textAlign='center';
  return (g:Round,angle:number)=>{
    c.drawImage(sky,0,0,W,H);
    mechanisms(c,g);
    c.save();c.lineCap='round';
    for(const r of g.rails){
      c.beginPath();c.moveTo(r.x,r.y);c.lineTo(r.x+r.dx,r.y+r.dy);
      c.lineWidth=railRadius*2;c.strokeStyle='#ffce98';c.stroke();
      c.lineWidth=15;c.strokeStyle='#221d39';c.stroke();
      c.lineWidth=4;c.strokeStyle=level===4?'#8bffff':'#ff796c';c.stroke();
      for(const t of [0,1])disc(c,r.x+t*r.dx,r.y+t*r.dy,5,'#fff0d3');
    }
    c.restore();
    for(const p of g.pegs){
      if(!p.hit)c.drawImage(p.gold?gold:blue,p.x-42,p.y-42,84,84);
      else if(g.time-p.hit<.24)disc(c,p.x,p.y,PEG,'#fff5cf');
    }
    if(!g.ball&&g.left&&g.balls){
      if(level>=6||lastAngle!==angle||lastScore!==g.score){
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
