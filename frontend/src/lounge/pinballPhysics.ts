// Midnight Pinball: planar rigid-ball solver in table coordinates.
// Gravity is projected down the inclined playfield; flippers are motor-driven
// kinematic capsules, and powered bumpers inject energy on contact.
export const WIDTH=600,HEIGHT=1000,RADIUS=11,STEP=1/480,MAX_SPEED=2300;
const GRAVITY=485,DRAG=.12,FLIP_SPEED=23,RETURN_SPEED=15;
export type Point={x:number;y:number};
export type Segment={ax:number;ay:number;bx:number;by:number;r:number;kind:'wall'|'sling';id:number};
export type Round={x:number;y:number;r:number;kind:'bumper'|'post'|'target';id:number};
export type Flipper={x:number;y:number;length:number;r:number;angle:number;rest:number;raised:number;omega:number};
export type Ball={x:number;y:number;vx:number;vy:number;roll:number};
export type Input={left:boolean;right:boolean;launch:boolean};
export type Hit={kind:'wall'|'sling'|'bumper'|'target'|'post'|'flipper'|'launch'|'drain';x:number;y:number;speed:number;id:number};
export type Machine={ball:Ball;flippers:Flipper[];ready:boolean;charge:number;score:number;best:number;drains:number;hits:number;time:number;cooldowns:Record<number,number>;flash:Record<number,number>};
const edge=(ax:number,ay:number,bx:number,by:number,r=3,kind:Segment['kind']='wall',id=0):Segment=>({ax,ay,bx,by,r,kind,id});
export const WALLS:Segment[]=[
 ...[[24,725,24,125],[24,125,44,72],[44,72,93,33],[93,33,164,22],[164,22,452,22],[452,22,519,43],[519,43,564,86],[564,86,584,146],[584,146,584,956],
 [520,192,520,956],[520,956,584,956],[24,725,90,790],[90,790,181,855],[520,725,455,790],[455,790,419,855],
 [24,725,24,991],[24,991,124,991],[124,991,181,912],[520,956,476,991],[476,991,419,912],
 [72,340,104,408],[104,408,104,475],[472,340,440,408],[440,408,440,475]].map(p=>edge(p[0],p[1],p[2],p[3])),
 edge(92,660,157,754,6,'sling',101),edge(157,754,88,735,5),edge(88,735,92,660,5),
 edge(452,660,387,754,6,'sling',102),edge(387,754,456,735,5),edge(456,735,452,660,5)
];
export const OBJECTS:Round[]=[
 {id:201,x:170,y:264,r:32,kind:'bumper'},{id:202,x:375,y:264,r:32,kind:'bumper'},{id:203,x:272,y:412,r:34,kind:'bumper'},
 ...[148,210,272,334,396].map((x,i)=>({id:301+i,x,y:108,r:12,kind:'target' as const})),
 ...[[115,530],[429,530],[185,611],[359,611],[181,855],[419,855]].map(([x,y],i)=>({id:401+i,x,y,r:8,kind:'post' as const}))
];
export const IDLE:Input={left:false,right:false,launch:false};
export function createMachine(best=0):Machine{return {
 ball:{x:552,y:923,vx:0,vy:0,roll:0},flippers:[
 {x:181,y:855,length:112,r:10,rest:.32,raised:-.53,angle:.32,omega:0},
 {x:419,y:855,length:112,r:10,rest:Math.PI-.32,raised:Math.PI+.53,angle:Math.PI-.32,omega:0}],
 ready:true,charge:0,score:0,best,drains:0,hits:0,time:0,cooldowns:{},flash:{}
};}
const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,v));
export const tip=(f:Flipper):Point=>({x:f.x+Math.cos(f.angle)*f.length,y:f.y+Math.sin(f.angle)*f.length});
function award(m:Machine,kind:Hit['kind'],id:number,x:number,y:number,speed:number,points:number,sink?: (h:Hit)=>void){
 if(points){m.score+=points;m.best=Math.max(m.best,m.score);m.hits++;m.flash[id]=m.time+.16;}
 sink?.({kind,id,x,y,speed});
}
export function launch(m:Machine,power:number,sink?: (h:Hit)=>void):boolean{
 if(!m.ready||!Number.isFinite(power))return false;
 m.ready=false;m.charge=0;m.ball.vx=0;m.ball.vy=-(1080+clamp(power,0,1)*810);
 award(m,'launch',0,m.ball.x,m.ball.y,-m.ball.vy,0,sink);return true;
}
function cap(b:Ball){const speed=Math.hypot(b.vx,b.vy);if(speed>MAX_SPEED){b.vx*=MAX_SPEED/speed;b.vy*=MAX_SPEED/speed;}}
function contact(m:Machine,cx:number,cy:number,r:number,kind:Hit['kind'],id:number,surfaceX:number,surfaceY:number,sink?: (h:Hit)=>void){
 const b=m.ball,dx=b.x-cx,dy=b.y-cy,dist=Math.hypot(dx,dy),radius=RADIUS+r;
 if(dist>=radius)return;
 const rvx=b.vx-surfaceX,rvy=b.vy-surfaceY,relative=Math.hypot(rvx,rvy);
 const nx=dist>1e-6?dx/dist:relative>1e-6?-rvx/relative:0,ny=dist>1e-6?dy/dist:relative>1e-6?-rvy/relative:-1;
 b.x=cx+nx*(radius+.025);b.y=cy+ny*(radius+.025);
 const approach=-(rvx*nx+rvy*ny);
 if(approach<=0)return;
 const bounce=kind==='flipper'?.64:kind==='bumper'?.85:kind==='sling'?.78:kind==='target'?.65:.72;
 const impulse=(1+bounce)*approach;
 b.vx+=nx*impulse;b.vy+=ny*impulse;
 // Modest tangential friction, measured relative to the moving surface.
 const tx=-ny,ty=nx,slip=rvx*tx+rvy*ty,j=clamp(-slip*.09,-impulse*.12,impulse*.12);
 b.vx+=tx*j;b.vy+=ty*j;
 const active=kind==='bumper'||kind==='sling'||kind==='target';
 if(active&&approach>28&&(m.cooldowns[id]??0)<=m.time){
  m.cooldowns[id]=m.time+.095;
  if(kind!=='target'){const kick=kind==='bumper'?630:510;const normal=b.vx*nx+b.vy*ny;if(normal<kick){b.vx+=nx*(kick-normal);b.vy+=ny*(kick-normal);}}
  award(m,kind,id,cx,cy,approach,kind==='bumper'?100:kind==='sling'?25:250,sink);
 }else if(!active&&approach>65&&(m.cooldowns[id]??0)<=m.time){
  m.cooldowns[id]=m.time+.035;award(m,kind,id,cx,cy,approach,0,sink);
 }
 cap(b);
}
function segment(m:Machine,ax:number,ay:number,bx:number,by:number,r:number,kind:Hit['kind'],id:number,omega=0,sink?: (h:Hit)=>void){
 const dx=bx-ax,dy=by-ay,d=dx*dx+dy*dy,t=d?clamp(((m.ball.x-ax)*dx+(m.ball.y-ay)*dy)/d,0,1):0;
 const x=ax+t*dx,y=ay+t*dy;
 // Contact velocity of the rotating rubber, including its radius.
 let sx=0,sy=0;
 if(omega){const vx=m.ball.x-x,vy=m.ball.y-y,len=Math.hypot(vx,vy)||1;sx=-omega*(y-ay+vy/len*r);sy=omega*(x-ax+vx/len*r);}
 contact(m,x,y,r,kind,id,sx,sy,sink);
}
export function step(m:Machine,input:Input=IDLE,dt=STEP,sink?: (h:Hit)=>void){
 if(!Number.isFinite(dt)||dt<=0)return;
 // 480Hz fixed step with two bounded collision substeps. At maximum speed
 // relative translation is under one ball radius even at the flipper tip.
 const elapsed=Math.min(dt,STEP),h=elapsed/2;
 if(m.ready){
  if(input.launch)m.charge=Math.min(1,m.charge+elapsed*.95);
  else if(m.charge>0)launch(m,m.charge,sink);
 }
 for(let k=0;k<2;k++){
  m.time+=h;
  for(let i=0;i<2;i++){
   const f=m.flippers[i],pressed=i===0?input.left:input.right,target=pressed?f.raised:f.rest;
   const move=clamp(target-f.angle,-(pressed?FLIP_SPEED:RETURN_SPEED)*h,(pressed?FLIP_SPEED:RETURN_SPEED)*h);
   f.angle+=move;f.omega=move/h;
  }
  if(m.ready)continue;
  const b=m.ball;
  b.vy+=GRAVITY*h;const damping=Math.exp(-DRAG*h);b.vx*=damping;b.vy*=damping;cap(b);
  b.x+=b.vx*h;b.y+=b.vy*h;b.roll=(b.roll+Math.hypot(b.vx,b.vy)*h/RADIUS)%(Math.PI*2);
  for(let pass=0;pass<3;pass++){
   for(let i=0;i<WALLS.length;i++){const w=WALLS[i];segment(m,w.ax,w.ay,w.bx,w.by,w.r,w.kind,w.id||-i-1,0,sink);}
   for(const o of OBJECTS)contact(m,o.x,o.y,o.r,o.kind,o.id,0,0,sink);
   for(let i=0;i<2;i++){const f=m.flippers[i],p=tip(f);segment(m,f.x,f.y,p.x,p.y,f.r,'flipper',501+i,f.omega,sink);}
  }
  // The shooter lane is a real return path for weak launches.
  if(b.x>535&&b.y>908&&Math.abs(b.vy)<75&&Math.abs(b.vx)<45){Object.assign(b,{x:552,y:923,vx:0,vy:0});m.ready=true;m.charge=0;}
  else if(b.y>HEIGHT+18||b.x<-40||b.x>WIDTH+40||b.y<-40){
   award(m,'drain',0,b.x,b.y,Math.hypot(b.vx,b.vy),0,sink);m.drains++;Object.assign(b,{x:552,y:923,vx:0,vy:0,roll:0});m.ready=true;m.charge=0;
  }
 }
}
