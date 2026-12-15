// A specialised, deterministic planar pool solver. Distances are table units;
// the 1000 x 500 bed represents a 2:1 nine-foot playing surface.
export const WIDTH=1000,HEIGHT=500,RADIUS=11.25,STEP=1/240,MAX_SPEED=1800;
const EPS=1e-7,ROLL=46,SLIDE=580, BALL_RESTITUTION=.955,RAIL_RESTITUTION=.79;
export type Quaternion=[number,number,number,number];
export const identity=():Quaternion=>[0,0,0,1];
export type Spin={x:number;y:number}; // x: side english, y: follow (positive) / draw (negative)
export const MAX_SPIN=.82;
export function clampSpin(x:number,y:number):Spin{if(!Number.isFinite(x)||!Number.isFinite(y))return {x:0,y:0};const scale=Math.max(1,Math.hypot(x,y)/MAX_SPIN);return {x:x/scale,y:y/scale};}
export type Impact={kind:'ball'|'rail'|'pocket';speed:number;x:number;y:number;id:number;otherId?:number};
export type Ball={id:number;x:number;y:number;vx:number;vy:number;angle:number;potted:boolean;rollX:number;rollY:number;side:number;orientation:Quaternion; pocket?:{x:number;y:number}};
export type Table={balls:Ball[];shots:number;scratches:number;moving:boolean;needsCue:boolean};
export const POCKETS=[{x:0,y:0,r:25,capture:21},{x:WIDTH/2,y:0,r:22,capture:20},{x:WIDTH,y:0,r:25,capture:21},{x:0,y:HEIGHT,r:25,capture:21},{x:WIDTH/2,y:HEIGHT,r:22,capture:20},{x:WIDTH,y:HEIGHT,r:25,capture:21}] as const;
type Rail={axis:'x'|'y';at:number;lo:number;hi:number;nx:number;ny:number};
export const RAILS:Rail[]=[
 {axis:'y',at:0,lo:34,hi:WIDTH/2-29,nx:0,ny:1},{axis:'y',at:0,lo:WIDTH/2+29,hi:WIDTH-34,nx:0,ny:1},
 {axis:'y',at:HEIGHT,lo:34,hi:WIDTH/2-29,nx:0,ny:-1},{axis:'y',at:HEIGHT,lo:WIDTH/2+29,hi:WIDTH-34,nx:0,ny:-1},
 {axis:'x',at:0,lo:34,hi:HEIGHT-34,nx:1,ny:0},{axis:'x',at:WIDTH,lo:34,hi:HEIGHT-34,nx:-1,ny:0},
];
export const JAWS=RAILS.flatMap(r=>[r.lo,r.hi].map(v=>({x:r.axis==='x'?r.at:v,y:r.axis==='y'?r.at:v,r:4})));
const make=(id:number,x:number,y:number):Ball=>({id,x,y,vx:0,vy:0,angle:0,potted:false,rollX:0,rollY:0,side:0,orientation:identity()});
export function rack(mode:'practice'|'eight'|'nine'='practice'):Table{
 if(mode==='nine'){
  const balls=[make(0,WIDTH*.25,HEIGHT/2)],ids=[1,2,3,4,9,5,6,7,8],spacing=2*RADIUS+.08;let index=0;
  for(let row=0;row<5;row++){const count=3-Math.abs(row-2);for(let j=0;j<count;j++)balls.push(make(ids[index++],WIDTH*.73+row*spacing*Math.sqrt(3)/2,HEIGHT/2+(j-(count-1)/2)*spacing));}
  return {balls,shots:0,scratches:0,moving:false,needsCue:false};
 }
 const balls=[make(0,WIDTH*.25,HEIGHT/2)],ids=[1,10,2,11,8,3,4,12,5,13,7,6,15,14,9],spacing=2*RADIUS+.08;
 let i=0;
 for(let row=0;row<5;row++)for(let j=0;j<=row;j++)balls.push(make(ids[i++],WIDTH*.73+row*spacing*Math.sqrt(3)/2,HEIGHT/2+(j-row/2)*spacing));
 return {balls,shots:0,scratches:0,moving:false,needsCue:false};
}
export function shot(table:Table,angle:number,power:number,spin:Spin={x:0,y:0}):boolean{
 const cue=table.balls.find(b=>b.id===0);
 if(!cue||cue.potted||table.moving||!Number.isFinite(angle)||!Number.isFinite(power)||power<=0)return false;
 const speed=MAX_SPEED*Math.min(1,Math.max(.025,power));
 const tip=clampSpin(spin.x,spin.y),dx=Math.cos(angle),dy=Math.sin(angle);
 cue.vx=dx*speed;cue.vy=dy*speed;
 // A central hit initially slides. Off-centre impulse imparts angular momentum.
 cue.rollX=dx*speed*tip.y*2.5;cue.rollY=dy*speed*tip.y*2.5;cue.side=speed*tip.x*2.5;
 table.shots++;table.moving=true;return true;
}
type Event={t:number;kind:'ball'|'rail'|'jaw'|'pocket';a:Ball;b?:Ball;nx?:number;ny?:number;x?:number;y?:number;radius?:number};
function circleTime(px:number,py:number,vx:number,vy:number,r:number,max:number):number|null{
 const vv=vx*vx+vy*vy,dot=px*vx+py*vy,c=px*px+py*py-r*r;
 if(c<=0)return dot<0?0:null;
 if(vv<EPS||dot>=0)return null;
 const disc=dot*dot-vv*c;if(disc<0)return null;
 const t=(-dot-Math.sqrt(disc))/vv;return t>=-EPS&&t<=max+EPS?Math.max(0,t):null;
}
function railTime(a:Ball,r:Rail,max:number):number|null{
 const v=r.axis==='x'?a.vx:a.vy,n=r.axis==='x'?r.nx:r.ny;
 if(v*n>=-EPS)return null;
 const pos=r.axis==='x'?a.x:a.y;
 const t=(r.at+n*RADIUS-pos)/v;if(t< -EPS||t>max+EPS)return null;
 const along=r.axis==='x'?a.y+a.vy*t:a.x+a.vx*t;
 return along>=r.lo&&along<=r.hi?Math.max(0,t):null;
}
function earliest(balls:Ball[],max:number):Event|null{
 let best:Event|null=null;
 const offer=(event:Event)=>{if(!best||event.t<best.t-EPS)best=event;};
 for(let i=0;i<balls.length;i++){
  const a=balls[i];if(a.potted)continue;
  for(const p of POCKETS){
   const dx=a.x-p.x,dy=a.y-p.y;
   const t=dx*dx+dy*dy<=p.capture*p.capture?0:circleTime(dx,dy,a.vx,a.vy,p.capture,max);
   if(t!==null)offer({t,kind:'pocket',a,x:p.x,y:p.y});
  }
  for(const r of RAILS){const t=railTime(a,r,max);if(t!==null)offer({t,kind:'rail',a,nx:r.nx,ny:r.ny});}
  for(const j of JAWS){const t=circleTime(a.x-j.x,a.y-j.y,a.vx,a.vy,RADIUS+j.r,max);if(t!==null)offer({t,kind:'jaw',a,x:j.x,y:j.y,radius:j.r});}
  for(let k=i+1;k<balls.length;k++){const b=balls[k];if(b.potted)continue;
   const t=circleTime(b.x-a.x,b.y-a.y,b.vx-a.vx,b.vy-a.vy,2*RADIUS,max);
   if(t!==null)offer({t,kind:'ball',a,b});
  }
 }
 return best;
}
// Integrate orientation using actual angular velocity (not travelled distance).
function rotate(b:Ball,dt:number){
 const ax=-b.rollY/RADIUS,ay=b.rollX/RADIUS,az=b.side/RADIUS,w=Math.hypot(ax,ay,az);
 if(w<EPS)return;
 const half=w*dt*.5,k=Math.sin(half)/w,x=ax*k,y=ay*k,z=az*k,c=Math.cos(half),[qx,qy,qz,qw]=b.orientation;
 const next:Quaternion=[c*qx+x*qw+y*qz-z*qy,c*qy-x*qz+y*qw+z*qx,c*qz+x*qy-y*qx+z*qw,c*qw-x*qx-y*qy-z*qz];
 const norm=Math.hypot(...next);b.orientation=[next[0]/norm,next[1]/norm,next[2]/norm,next[3]/norm];
}
function move(balls:Ball[],dt:number){for(const b of balls)if(!b.potted){b.x+=b.vx*dt;b.y+=b.vy*dt;rotate(b,dt);b.angle=(b.angle+b.side*dt/RADIUS)%(2*Math.PI);}}
function emit(sink:((e:Impact)=>void)|undefined,kind:Impact['kind'],b:Ball,speed:number,x=b.x,y=b.y,otherId?:number){if(sink)sink({kind,speed,x,y,id:b.id,otherId});}
function pot(table:Table,b:Ball,x:number,y:number,sink?: (e:Impact)=>void){if(b.potted)return;emit(sink,'pocket',b,Math.hypot(b.vx,b.vy),x,y);b.potted=true;b.pocket={x,y};b.vx=b.vy=b.rollX=b.rollY=b.side=0;if(b.id===0){table.scratches++;table.needsCue=true;}}
const bounded=(n:number,limit:number)=>Math.max(-limit,Math.min(limit,n));
function reflect(a:Ball,nx:number,ny:number,sink?: (e:Impact)=>void){
 const normal=a.vx*nx+a.vy*ny;if(normal>=0)return;
 const impulse=-(1+RAIL_RESTITUTION)*normal,tx=-ny,ty=nx;
 // Tangential cushion impulse includes vertical-axis spin at the contact point.
 const slip=a.vx*tx+a.vy*ty-a.side,j=bounded(-slip/3.5,impulse*.20);
 a.vx+=impulse*nx+j*tx;a.vy+=impulse*ny+j*ty;a.side-=2.5*j;
 a.rollX*=.92;a.rollY*=.92;emit(sink,'rail',a,-normal);
}
function resolve(table:Table,e:Event,sink?: (e:Impact)=>void){
 const a=e.a;
 if(e.kind==='pocket'){pot(table,a,e.x??a.x,e.y??a.y,sink);return;}
 if(e.kind==='ball'&&e.b){
  const b=e.b,dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)||1,nx=dx/d,ny=dy/d,tx=-ny,ty=nx;
  const overlap=2*RADIUS-d;
  if(overlap>=-EPS){const shift=Math.max(0,overlap)/2+.0001;a.x-=nx*shift;a.y-=ny*shift;b.x+=nx*shift;b.y+=ny*shift;}
  const approach=(a.vx-b.vx)*nx+(a.vy-b.vy)*ny;
  if(approach>0){
   const impulse=(1+BALL_RESTITUTION)*approach/2;
   const tangent=(a.vx-b.vx)*tx+(a.vy-b.vy)*ty+a.side+b.side;
   const j=bounded(tangent/7,impulse*.045);
   a.vx-=impulse*nx+j*tx;a.vy-=impulse*ny+j*ty;b.vx+=impulse*nx+j*tx;b.vy+=impulse*ny+j*ty;
   a.side-=2.5*j;b.side-=2.5*j;emit(sink,'ball',a,approach,(a.x+b.x)/2,(a.y+b.y)/2,b.id);
  }
 }else if(e.kind==='rail'){const nx=e.nx??0,ny=e.ny??0;reflect(a,nx,ny,sink);a.x+=nx*.0002;a.y+=ny*.0002;}
 else if(e.kind==='jaw'){const dx=a.x-(e.x??0),dy=a.y-(e.y??0),d=Math.hypot(dx,dy)||1,nx=dx/d,ny=dy/d,r=RADIUS+(e.radius??4)+.0002;reflect(a,nx,ny,sink);a.x=(e.x??0)+nx*r;a.y=(e.y??0)+ny*r;}
}
export function placeBall(table:Table,id:number,x:number,y:number):boolean{
 const cue=table.balls.find(b=>b.id===id);
 if(!cue||table.moving||!Number.isFinite(x)||!Number.isFinite(y)||x<RADIUS+2||x>WIDTH-RADIUS-2||y<RADIUS+2||y>HEIGHT-RADIUS-2||
  POCKETS.some(p=>Math.hypot(x-p.x,y-p.y)<p.r+RADIUS)||
  table.balls.some(b=>b.id!==id&&!b.potted&&Math.hypot(x-b.x,y-b.y)<2*RADIUS+.1))return false;
 Object.assign(cue,{x,y,vx:0,vy:0,potted:false,angle:0,rollX:0,rollY:0,side:0,orientation:identity(),pocket:undefined});if(id===0)table.needsCue=false;return true;
}
export const placeCue=(table:Table,x:number,y:number)=>placeBall(table,0,x,y);
export function spotObject(table:Table,id:number):boolean{
 for(let x=WIDTH*.73;x<=WIDTH-RADIUS-2;x+=RADIUS*.5)if(placeBall(table,id,x,HEIGHT/2))return true;
 for(let x=WIDTH*.73-RADIUS*.5;x>=RADIUS+2;x-=RADIUS*.5)if(placeBall(table,id,x,HEIGHT/2))return true;
 for(let x=30;x<WIDTH-30;x+=25)for(let y=30;y<HEIGHT-30;y+=25)if(placeBall(table,id,x,y))return true;return false;
}
export function respot(table:Table):boolean{
 if(table.moving)return false;
 for(let ring=0;ring<18;ring++)for(const sign of [1,-1])if(placeCue(table,WIDTH*.25,HEIGHT/2+sign*ring*(2*RADIUS+2)))return true;
 for(let x=45;x<WIDTH-45;x+=30)for(let y=45;y<HEIGHT-45;y+=30)if(placeCue(table,x,y))return true;
 return false;
}
export function step(table:Table,dt=STEP,sink?: (e:Impact)=>void){
 if(!table.moving||!Number.isFinite(dt)||dt<=0)return;
 let remain=Math.min(dt,STEP),events=0;
 // Swept circle TOI handles the break without tunnelling through the rack.
 while(remain>EPS&&events<96){
  const e=earliest(table.balls,remain);
  if(!e){move(table.balls,remain);remain=0;break;}
  if(e.t>0){move(table.balls,e.t);remain-=e.t;}
  resolve(table,e,sink);events++;
  if(e.t<EPS){const tiny=Math.min(remain,1e-6);move(table.balls,tiny);remain-=tiny;}
 }
 // In a pathological simultaneous cluster, leave the unprocessed sliver for
 // the next fixed step rather than moving through other balls.
 const elapsed=Math.min(dt,STEP);
 for(const b of table.balls)if(!b.potted){
  // Pocket-mouth safety net; a ball cannot escape the bed between jaw events.
  if(b.x<0||b.x>WIDTH||b.y<0||b.y>HEIGHT){const pocket=POCKETS.find(p=>Math.hypot(b.x-p.x,b.y-p.y)<p.capture+5);if(pocket){pot(table,b,pocket.x,pocket.y,sink);continue;}
   if(b.x<0||b.x>WIDTH){b.x=Math.max(RADIUS,Math.min(WIDTH-RADIUS,b.x));b.vx=-b.vx*RAIL_RESTITUTION;}
   if(b.y<0||b.y>HEIGHT){b.y=Math.max(RADIUS,Math.min(HEIGHT-RADIUS,b.y));b.vy=-b.vy*RAIL_RESTITUTION;}
  }
  // Cloth friction acts against slip at the bottom of the sphere. The
  // angular impulse is 5/2 times the translational impulse for a solid sphere.
  const sx=b.vx-b.rollX,sy=b.vy-b.rollY,slip=Math.hypot(sx,sy);
  if(slip>1e-5){const impulse=Math.min(slip/3.5,SLIDE*elapsed),jx=-sx/slip*impulse,jy=-sy/slip*impulse;
   b.vx+=jx;b.vy+=jy;b.rollX-=2.5*jx;b.rollY-=2.5*jy;
  }
  if(Math.hypot(b.vx-b.rollX,b.vy-b.rollY)<.8){
   const speed=Math.hypot(b.vx,b.vy),next=Math.max(0,speed-ROLL*elapsed-speed*.045*elapsed),factor=speed>.8&&next>.8?next/speed:0;
   b.vx*=factor;b.vy*=factor;b.rollX=b.vx;b.rollY=b.vy;
  }
  b.side=Math.sign(b.side)*Math.max(0,Math.abs(b.side)-(95+Math.abs(b.side)*.12)*elapsed);
  if(Math.abs(b.side)<.8)b.side=0;
 }
 table.moving=table.balls.some(b=>!b.potted&&(b.vx!==0||b.vy!==0||b.rollX!==0||b.rollY!==0||b.side!==0));
}
export type AimTrace={x:number;y:number;object?:Ball;nx?:number;ny?:number};
export function aimTrace(table:Table,angle:number):AimTrace|null{
 const cue=table.balls.find(b=>b.id===0);if(!cue||cue.potted||table.moving)return null;
 const vx=Math.cos(angle),vy=Math.sin(angle),ray={...cue,vx,vy};
 let distance=1600,object:Ball|undefined;
 for(const r of RAILS){const t=railTime(ray,r,distance);if(t!==null)distance=t;}
 for(const j of JAWS){const t=circleTime(cue.x-j.x,cue.y-j.y,vx,vy,RADIUS+j.r,distance);if(t!==null)distance=t;}
 for(const p of POCKETS){const t=circleTime(cue.x-p.x,cue.y-p.y,vx,vy,p.capture,distance);if(t!==null)distance=t;}
 for(const b of table.balls)if(b.id!==0&&!b.potted){const t=circleTime(cue.x-b.x,cue.y-b.y,vx,vy,2*RADIUS,distance);if(t!==null){distance=t;object=b;}}
 const x=cue.x+vx*distance,y=cue.y+vy*distance;
 if(!object)return {x,y};
 const d=Math.hypot(object.x-x,object.y-y)||1;return {x,y,object,nx:(object.x-x)/d,ny:(object.y-y)/d};
}
