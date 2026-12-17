// Board units and seconds. At the speed cap a substep travels under 3 units.
export const W=1240, H=760, STEP=1/480, R=11, PEG=15;
export function launch(angle:number){
  return {x:W/2,y:48,vx:650*Math.sin(angle),vy:650*Math.cos(angle)};
}
import {obstacles,position,wind,type Level} from './bounceLevels.ts';
export type {Level} from './bounceLevels.ts';
export const railRadius=10;
const ramps=[
  {x:110,y:225,dx:230,dy:105},{x:1130,y:225,dx:-230,dy:105},
  {x:585,y:430,dx:-200,dy:110},{x:655,y:430,dx:200,dy:110},
];
type Rail=typeof ramps[number];
function contact(x:number,y:number,r:Rail){
  const t=Math.max(0,Math.min(1,((x-r.x)*r.dx+(y-r.y)*r.dy)/(r.dx*r.dx+r.dy*r.dy)));
  const dx=x-r.x-t*r.dx,dy=y-r.y-t*r.dy;
  return {dx,dy,d:Math.hypot(dx,dy)};
}
function layout(level:Level){
  if(level===2){
    const pegs=[];
    for(let row=0;row<8;row++){
      for(let col=-8;col<=8;col++){
        const x=W/2+col*70,y=150+row*70+25*Math.sin(Math.abs(col)*.8+row*.7);
        if(ramps.some(r=>contact(x,y,r).d<54))continue;
        pegs.push({x,y,gold:Math.abs(col)===[4,1,7,3,6,2,7,4][row],hit:0,points:0});
      }
    }
    return pegs;
  }
  return Array.from({length:105},(_,i)=>{
    const row=Math.floor(i/15), col=i%15;
    return {x:W/2+78*(col-7)+19*(row%2?1:-1), y:172+80*row+18*Math.cos(col*.93+row),
      gold:(col+row*3)%8===1, hit:0,points:0};
  });
}
export function newRound(level:Level=1){
  const {rails,bodies,fields}=obstacles(level);
  if(level===2)rails.push(...ramps);
  const pegs=layout(level);
  if(level>2){
    pegs.length=0;
    for(let row=0;row<8;row++){
      for(let col=0;col<17;col++){
        const x=60+70*col+14*Math.sin(row*level);
        const y=151+74*row+19*Math.cos((col-8)*level*.24+row*.67);
        if(rails.some(r=>contact(x,y,r).d<53))continue;
        if(bodies.some(o=>Math.hypot(Math.max(0,Math.abs(x-o.x)-o.ax),Math.max(0,Math.abs(y-o.y)-o.ay))<o.r+44))continue;
        if(fields.some(f=>Math.hypot(x-f.x,y-f.y)<40))continue;
        pegs.push({x,y,gold:false,hit:0,points:0});
      }
    }
    const count=11+level;
    for(let i=0;i<count;i++)pegs[Math.floor((i+.5)*pegs.length/count)].gold=true;
  }
  return {level,rails,bodies,fields,used:new Set<number>(),started:0,pegs,left:pegs.filter(p=>p.gold).length,balls:level<3?10:level<6?13:level<9?12:11, score:0, chain:0,
    ball:null as ReturnType<typeof launch>|null, time:0, caught:false};
}
export type Round=ReturnType<typeof newRound>;
export function fire(g:Round,angle:number){
  if(g.ball||!g.balls||!g.left)return;
  g.started=g.time;g.used=new Set();
  g.ball=launch(angle);
  g.balls--;
  g.chain=0;
  g.caught=false;
}
export const catcher=(t:number)=>W/2+(W/2-100)*Math.sin(t*.99);

export function step(g:Round){
  g.time+=STEP;
  const b=g.ball;
  if(!b)return;
  // Recover a stalled shot without charging another ball.
  if(g.time-g.started>24){g.ball=null;g.balls++;return;}
  const oldX=b.x,oldY=b.y;
  b.vy+=950*STEP;
  for(const f of g.fields){
    const dx=f.x-b.x,dy=f.y-b.y,d=Math.hypot(dx,dy);
    if(d>=f.r)continue;
    if(f.kind==='wind')b.vx+=STEP*f.force*wind(g.level,g.time);
    if(f.kind==='pull'){
      b.vx+=STEP*f.force*dx/f.r;
      b.vy+=STEP*f.force*dy/f.r;
    }
  }
  const drag=Math.min(1-.055*STEP,1350/Math.hypot(b.vx,b.vy));
  b.vx*=drag;
  b.vy*=drag;
  b.x+=b.vx*STEP;
  b.y+=b.vy*STEP;
  if(b.x<R||b.x>W-R){
    b.x=Math.max(R,Math.min(W-R,b.x));
    b.vx*=-.87;
  }
  if(b.y<R){b.y=R;b.vy=Math.abs(b.vy)*.87;}
  for(const f of g.fields){
    if(f.kind!=='lift'&&f.kind!=='boost')continue;
    if(Math.hypot(oldX-f.x,oldY-f.y)<f.r||Math.hypot(b.x-f.x,b.y-f.y)>=f.r)continue;
    if(f.kind==='lift'&&b.vy>0&&!g.used.has(f.x)){g.used.add(f.x);b.vy=-f.force;b.vx+=f.x<W/2?230:-230;}
    if(f.kind==='boost'){b.vx*=f.force;b.vy*=f.force;}
  }
  for(const o of g.bodies){
    const q=position(o,g.time);
    const dx=b.x-q.x,dy=b.y-q.y,d=Math.hypot(dx,dy);
    if(d>=R+o.r)continue;
    const nx=d?dx/d:0,ny=d?dy/d:-1;
    b.x=q.x+nx*(o.r+R);b.y=q.y+ny*(o.r+R);
    const vn=(b.vx-q.vx)*nx+(b.vy-q.vy)*ny;
    if(vn<0){
      const impulse=-1.87*vn+(g.level===3?215:0);
      b.vx+=nx*impulse;b.vy+=ny*impulse;
    }
  }
  for(const rail of g.rails){
    const {dx,dy,d}=contact(b.x,b.y,rail);
    if(d>=R+railRadius)continue;
    const nx=d?dx/d:0,ny=d?dy/d:-1;
    b.x+=nx*(R+railRadius-d);
    b.y+=ny*(R+railRadius-d);
    const vn=b.vx*nx+b.vy*ny;
    if(vn<0){const k=g.level===4?1.99:1.84;b.vx-=k*vn*nx;b.vy-=k*vn*ny;}
  }
  for(const p of g.pegs){
    if(p.hit&&g.time-p.hit>=.24)continue;
    const dx=b.x-p.x, dy=b.y-p.y, d2=dx*dx+dy*dy;
    if(d2>=(PEG+R)**2)continue;
    const d=Math.sqrt(d2), nx=d?dx/d:0, ny=d?dy/d:-1;
    b.x=p.x+nx*(PEG+R);
    b.y=p.y+ny*(PEG+R);
    // Reflect only the incoming normal component with restitution 0.78.
    const vn=b.vx*nx+b.vy*ny;
    if(vn>=0)continue;
    b.vx-=1.78*vn*nx;
    b.vy-=1.78*vn*ny;
    if(!p.hit){
      p.hit=g.time;
      if(p.gold)g.left--;
      p.points=(p.gold?500:100)*Math.min(10,++g.chain);
      g.score+=p.points;
    }
  }
  if(b.y+R>=H-22&&Math.abs(b.x-catcher(g.time))<=78&&b.y+R-b.vy*STEP<H-22){
    g.caught=true;
    g.balls++;
    g.ball=null;
  }else if(b.y>H+R)g.ball=null;
}

// A catch or drain can remove the preview ball during the current step.
export function trajectory(g:Round,angle:number){
  const preview={...g,pegs:g.pegs.map(p=>({...p}))};
  fire(preview,angle);
  const dots=[];
  for(let i=0;i<520&&preview.ball&&!preview.chain;i++){
    step(preview);
    if(!preview.ball||preview.ball.y+R>=H-22)break;
    if(i%12===0)dots.push({x:preview.ball.x,y:preview.ball.y});
  }
  return dots;
}
