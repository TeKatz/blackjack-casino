// Board units and seconds. At the speed cap a substep travels under 3 units.
export const W=960, H=760, STEP=1/480, R=11, PEG=15;
export function launch(angle:number){
  return {x:W/2,y:48,vx:650*Math.sin(angle),vy:650*Math.cos(angle)};
}
function layout(){
  return Array.from({length:77},(_,i)=>{
    const row=Math.floor(i/11), col=i%11;
    return {x:60+80*col+40*(row%2), y:172+80*row+18*Math.cos(col*.93+row),
      gold:(col+row*2)%6===1, hit:0};
  });
}
export function newRound(){
  const pegs=layout();
  return {pegs, left:pegs.filter(p=>p.gold).length, balls:10, score:0, chain:0,
    ball:null as ReturnType<typeof launch>|null, time:0, caught:false};
}
export type Round=ReturnType<typeof newRound>;
export function fire(g:Round,angle:number){
  if(g.ball||!g.balls||!g.left)return;
  g.ball=launch(angle);
  g.balls--;
  g.chain=0;
  g.caught=false;
}
export const catcher=(t:number)=>W/2+380*Math.sin(t*1.35);

export function step(g:Round){
  g.time+=STEP;
  const b=g.ball;
  if(!b)return;
  b.vy+=950*STEP;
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
      g.score+=(p.gold?500:100)*Math.min(10,++g.chain);
    }
  }
  if(b.y+R>=H-22&&Math.abs(b.x-catcher(g.time))<=78&&b.y+R-b.vy*STEP<H-22){
    g.caught=true;
    g.balls++;
    g.ball=null;
  }else if(b.y>H+R)g.ball=null;
}
