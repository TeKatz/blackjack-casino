// A specialised, deterministic planar pool solver. Distances are table units;
// the 1000 x 500 bed represents a 2:1 nine-foot playing surface.
export const WIDTH=1000,HEIGHT=500,RADIUS=11.25,STEP=1/240,MAX_SPEED=1800;
const EPS=1e-7,ROLL=57, BALL_RESTITUTION=.955,RAIL_RESTITUTION=.79;
export type Ball={id:number;x:number;y:number;vx:number;vy:number;angle:number;potted:boolean};
export type Table={balls:Ball[];shots:number;scratches:number;moving:boolean;needsCue:boolean};
export const POCKETS=[{x:0,y:0,r:25},{x:WIDTH/2,y:0,r:22},{x:WIDTH,y:0,r:25},{x:0,y:HEIGHT,r:25},{x:WIDTH/2,y:HEIGHT,r:22},{x:WIDTH,y:HEIGHT,r:25}] as const;
type Rail={axis:'x'|'y';at:number;lo:number;hi:number;nx:number;ny:number};
export const RAILS:Rail[]=[
 {axis:'y',at:0,lo:32,hi:WIDTH/2-27,nx:0,ny:1},{axis:'y',at:0,lo:WIDTH/2+27,hi:WIDTH-32,nx:0,ny:1},
 {axis:'y',at:HEIGHT,lo:32,hi:WIDTH/2-27,nx:0,ny:-1},{axis:'y',at:HEIGHT,lo:WIDTH/2+27,hi:WIDTH-32,nx:0,ny:-1},
 {axis:'x',at:0,lo:32,hi:HEIGHT-32,nx:1,ny:0},{axis:'x',at:WIDTH,lo:32,hi:HEIGHT-32,nx:-1,ny:0},
];
export const JAWS=RAILS.flatMap(r=>[r.lo,r.hi].map(v=>({x:r.axis==='x'?r.at:v,y:r.axis==='y'?r.at:v,r:3})));
const make=(id:number,x:number,y:number):Ball=>({id,x,y,vx:0,vy:0,angle:0,potted:false});
export function rack():Table{
 const balls=[make(0,WIDTH*.25,HEIGHT/2)],ids=[1,10,2,11,8,3,4,12,5,13,14,6,15,7,9],spacing=2*RADIUS+.08;
 let i=0;
 for(let row=0;row<5;row++)for(let j=0;j<=row;j++)balls.push(make(ids[i++],WIDTH*.73+row*spacing*Math.sqrt(3)/2,HEIGHT/2+(j-row/2)*spacing));
 return {balls,shots:0,scratches:0,moving:false,needsCue:false};
}
export function shot(table:Table,angle:number,power:number):boolean{
 const cue=table.balls.find(b=>b.id===0);
 if(!cue||cue.potted||table.moving||!Number.isFinite(angle)||!Number.isFinite(power)||power<=0)return false;
 const speed=MAX_SPEED*Math.min(1,Math.max(.025,power));
 cue.vx=Math.cos(angle)*speed;cue.vy=Math.sin(angle)*speed;table.shots++;table.moving=true;return true;
}
type Event={t:number;kind:'ball'|'rail'|'jaw'|'pocket';a:Ball;b?:Ball;nx?:number;ny?:number;x?:number;y?:number};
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
   const t=dx*dx+dy*dy<=p.r*p.r?0:circleTime(dx,dy,a.vx,a.vy,p.r,max);
   if(t!==null)offer({t,kind:'pocket',a});
  }
  for(const r of RAILS){const t=railTime(a,r,max);if(t!==null)offer({t,kind:'rail',a,nx:r.nx,ny:r.ny});}
  for(const j of JAWS){const t=circleTime(a.x-j.x,a.y-j.y,a.vx,a.vy,RADIUS+j.r,max);if(t!==null)offer({t,kind:'jaw',a,x:j.x,y:j.y});}
  for(let k=i+1;k<balls.length;k++){const b=balls[k];if(b.potted)continue;
   const t=circleTime(b.x-a.x,b.y-a.y,b.vx-a.vx,b.vy-a.vy,2*RADIUS,max);
   if(t!==null)offer({t,kind:'ball',a,b});
  }
 }
 return best;
}
function move(balls:Ball[],dt:number){for(const b of balls)if(!b.potted){b.x+=b.vx*dt;b.y+=b.vy*dt;b.angle=(b.angle+Math.hypot(b.vx,b.vy)*dt/RADIUS)%(2*Math.PI);}}
function pot(table:Table,b:Ball){if(b.potted)return;b.potted=true;b.vx=b.vy=0;if(b.id===0){table.scratches++;table.needsCue=true;}}
function reflect(a:Ball,nx:number,ny:number){const normal=a.vx*nx+a.vy*ny;if(normal<0){a.vx-=(1+RAIL_RESTITUTION)*normal*nx;a.vy-=(1+RAIL_RESTITUTION)*normal*ny;}}
function resolve(table:Table,e:Event){
 const a=e.a;
 if(e.kind==='pocket'){pot(table,a);return;}
 if(e.kind==='ball'&&e.b){
  const b=e.b,dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)||1,nx=dx/d,ny=dy/d;
  const overlap=2*RADIUS-d;
  if(overlap>=-EPS){const shift=Math.max(0,overlap)/2+.0001;a.x-=nx*shift;a.y-=ny*shift;b.x+=nx*shift;b.y+=ny*shift;}
  const approach=(a.vx-b.vx)*nx+(a.vy-b.vy)*ny;
  if(approach>0){const impulse=(1+BALL_RESTITUTION)*approach/2;a.vx-=impulse*nx;a.vy-=impulse*ny;b.vx+=impulse*nx;b.vy+=impulse*ny;}
 }else if(e.kind==='rail'){const nx=e.nx??0,ny=e.ny??0;reflect(a,nx,ny);a.x+=nx*.0002;a.y+=ny*.0002;}
 else if(e.kind==='jaw'){const dx=a.x-(e.x??0),dy=a.y-(e.y??0),d=Math.hypot(dx,dy)||1;reflect(a,dx/d,dy/d);a.x=(e.x??0)+dx/d*(RADIUS+3.0002);a.y=(e.y??0)+dy/d*(RADIUS+3.0002);}
}
export function placeCue(table:Table,x:number,y:number):boolean{
 const cue=table.balls.find(b=>b.id===0);
 if(!cue||table.moving||!Number.isFinite(x)||!Number.isFinite(y)||x<RADIUS+2||x>WIDTH-RADIUS-2||y<RADIUS+2||y>HEIGHT-RADIUS-2||
  POCKETS.some(p=>Math.hypot(x-p.x,y-p.y)<p.r+RADIUS)||
  table.balls.some(b=>b.id!==0&&!b.potted&&Math.hypot(x-b.x,y-b.y)<2*RADIUS+.1))return false;
 Object.assign(cue,{x,y,vx:0,vy:0,potted:false,angle:0});table.needsCue=false;return true;
}
export function respot(table:Table):boolean{
 if(table.moving)return false;
 for(let ring=0;ring<18;ring++)for(const sign of [1,-1])if(placeCue(table,WIDTH*.25,HEIGHT/2+sign*ring*(2*RADIUS+2)))return true;
 for(let x=45;x<WIDTH-45;x+=30)for(let y=45;y<HEIGHT-45;y+=30)if(placeCue(table,x,y))return true;
 return false;
}
export function step(table:Table,dt=STEP){
 if(!table.moving||!Number.isFinite(dt)||dt<=0)return;
 let remain=Math.min(dt,STEP),events=0;
 // Swept circle TOI handles the break without tunnelling through the rack.
 while(remain>EPS&&events<96){
  const e=earliest(table.balls,remain);
  if(!e){move(table.balls,remain);remain=0;break;}
  if(e.t>0){move(table.balls,e.t);remain-=e.t;}
  resolve(table,e);events++;
  if(e.t<EPS){const tiny=Math.min(remain,1e-6);move(table.balls,tiny);remain-=tiny;}
 }
 // In a pathological simultaneous cluster, leave the unprocessed sliver for
 // the next fixed step rather than moving through other balls.
 const elapsed=Math.min(dt,STEP);
 for(const b of table.balls)if(!b.potted){
  // Pocket-mouth safety net; a ball cannot escape the bed between jaw events.
  if(b.x<0||b.x>WIDTH||b.y<0||b.y>HEIGHT){if(POCKETS.some(p=>Math.hypot(b.x-p.x,b.y-p.y)<p.r+RADIUS+5)){pot(table,b);continue;}
   if(b.x<0||b.x>WIDTH){b.x=Math.max(RADIUS,Math.min(WIDTH-RADIUS,b.x));b.vx=-b.vx*RAIL_RESTITUTION;}
   if(b.y<0||b.y>HEIGHT){b.y=Math.max(RADIUS,Math.min(HEIGHT-RADIUS,b.y));b.vy=-b.vy*RAIL_RESTITUTION;}
  }
  const speed=Math.hypot(b.vx,b.vy),next=Math.max(0,speed-ROLL*elapsed-speed*.075*elapsed);
  if(next<.8||speed<EPS)b.vx=b.vy=0;else{b.vx*=next/speed;b.vy*=next/speed;}
 }
 table.moving=table.balls.some(b=>!b.potted&&(b.vx!==0||b.vy!==0));
}
export type AimTrace={x:number;y:number;object?:Ball;nx?:number;ny?:number};
export function aimTrace(table:Table,angle:number):AimTrace|null{
 const cue=table.balls.find(b=>b.id===0);if(!cue||cue.potted||table.moving)return null;
 const vx=Math.cos(angle),vy=Math.sin(angle),ray={...cue,vx,vy};
 let distance=1600,object:Ball|undefined;
 for(const r of RAILS){const t=railTime(ray,r,distance);if(t!==null)distance=t;}
 for(const j of JAWS){const t=circleTime(cue.x-j.x,cue.y-j.y,vx,vy,RADIUS+j.r,distance);if(t!==null)distance=t;}
 for(const p of POCKETS){const t=circleTime(cue.x-p.x,cue.y-p.y,vx,vy,p.r,distance);if(t!==null)distance=t;}
 for(const b of table.balls)if(b.id!==0&&!b.potted){const t=circleTime(cue.x-b.x,cue.y-b.y,vx,vy,2*RADIUS,distance);if(t!==null){distance=t;object=b;}}
 const x=cue.x+vx*distance,y=cue.y+vy*distance;
 if(!object)return {x,y};
 const d=Math.hypot(object.x-x,object.y-y)||1;return {x,y,object,nx:(object.x-x)/d,ny:(object.y-y)/d};
}
