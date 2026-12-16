// Midnight Pinball: planar rigid-ball solver in table coordinates.
// Gravity is projected down the inclined playfield; flippers are motor-driven
// kinematic capsules, and powered bumpers inject energy on contact.
export const WIDTH=600,HEIGHT=1000,RADIUS=11,STEP=1/480,MAX_SPEED=2300;
const GRAVITY=485,DRAG=.12,FLIP_SPEED=23,RETURN_SPEED=15;
export type Point={x:number;y:number};
export type Segment={ax:number;ay:number;bx:number;by:number;r:number;kind:'wall'|'sling';id:number};
export type Round={x:number;y:number;r:number;kind:'bumper'|'post'|'target';id:number};
export type Booster={id:number;x:number;y:number;r:number;vx:number;vy:number};
export type Flipper={x:number;y:number;length:number;r:number;angle:number;rest:number;raised:number;omega:number};
export type Ball={x:number;y:number;vx:number;vy:number;roll:number};
export type Input={left:boolean;right:boolean;launch:boolean};
export type Hit={kind:'wall'|'sling'|'bumper'|'target'|'post'|'flipper'|'launch'|'drain'|'boost'|'portal'|'nova';x:number;y:number;speed:number;id:number};
export type TableId='foundry'|'overdrive'|'orrery';
export type Portal={id:number;x:number;y:number;r:number;exitAngle:number};
export type TableSpec={id:TableId;width:number;height:number;walls:Segment[];objects:Round[];boosters:Booster[];portals?:Portal[];flippers:Flipper[];shooter:Point;drainX:number;launchBase:number;launchRange:number};
export type Machine={table:TableSpec;ball:Ball;flippers:Flipper[];ready:boolean;charge:number;score:number;best:number;drains:number;hits:number;time:number;boostEnergy:number;boostLock:number;bumperCharge:Record<number,number>;novaUntil:Record<number,number>;cooldowns:Record<number,number>;flash:Record<number,number>};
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
const pair=(x1:number,x2:number,y:number,length=98):Flipper[]=>[
 {x:x1,y,length,r:10,rest:.32,raised:-.53,angle:.32,omega:0},
 {x:x2,y,length,r:10,rest:Math.PI-.32,raised:Math.PI+.53,angle:Math.PI-.32,omega:0}
];
// Overdrive's asymmetrical three-sector circuit. The lower inlanes share
// the resting flipper's centerline AND capsule radius, so there is no lip.
const widePair=pair(905,1145,735);
const wideWalls:Segment[]=[
 ...[[22,470,22,125],[22,125,62,64],[62,64,145,24],[145,24,1920,24],[1920,24,2034,138],[2034,138,2034,815],
 [1970,176,1970,815],[1970,815,2034,815],
 [22,470,22,835],[22,835,805,835],[805,835,905,794],
 [1970,815,1920,835],[1920,835,1245,835],[1245,835,1145,794],
 [130,155,130,275],[130,275,212,350],[212,350,315,350],
 [420,130,495,205],[495,205,495,268],
 [660,375,730,305],[730,305,790,305],
 [1070,175,1150,245],[1150,245,1220,245],
 [1370,385,1460,310],[1460,310,1545,310],
 [1720,245,1810,320],[1810,320,1810,420]
 ].map(v=>edge(v[0],v[1],v[2],v[3])),
 ...[[22,470,320,535],[320,535,650,735-Math.tan(.32)*255],[650,735-Math.tan(.32)*255,905,735],
 [1970,470,1730,535],[1730,535,1400,735-Math.tan(.32)*255],[1400,735-Math.tan(.32)*255,1145,735]].map(v=>edge(v[0],v[1],v[2],v[3],10)),
 edge(295,410,395,485,6,'sling',101),edge(395,485,280,485,6),edge(280,485,295,410,6),
 edge(765,475,850,560,6,'sling',102),edge(850,560,738,550,6),edge(738,550,765,475,6),
 edge(1290,475,1205,560,6,'sling',103),edge(1205,560,1317,550,6),edge(1317,550,1290,475,6),
 edge(1650,430,1550,505,6,'sling',104),edge(1550,505,1665,505,6),edge(1665,505,1650,430,6)
];
const wideObjects:Round[]=[
 ...[[270,205],[350,285],[585,185],[835,165],[990,320],[1250,150],[1440,190],[1650,280],[1860,160]].map(([x,y],i)=>({id:201+i,x,y,r:34,kind:'bumper' as const})),
 ...[[85,365],[535,365],[1580,205],[1895,365]].map(([x,y],i)=>({id:220+i,x,y,r:28,kind:'bumper' as const})),
 ...[[240,83],[380,83],[560,83],[760,83],[960,83],[1160,83],[1360,83],[1560,83],[1760,83],[1870,103]].map(([x,y],i)=>({id:301+i,x,y,r:13,kind:'target' as const})),
 ...[[570,415],[1010,470],[1510,430],[1770,450],[630,285]].map(([x,y],i)=>({id:401+i,x,y,r:8,kind:'post' as const}))
];
// Flush, non-solid induction pads on the long return lanes.
const wideBoosters:Booster[]=[
 {id:601,x:150,y:465,r:68,vx:760,vy:-810},
 {id:602,x:475,y:550,r:68,vx:650,vy:-900},
 {id:603,x:680,y:620,r:66,vx:590,vy:-840},
 {id:604,x:1845,y:465,r:72,vx:-800,vy:-770},
 {id:605,x:1555,y:565,r:66,vx:-690,vy:-860},
 {id:606,x:1370,y:620,r:66,vx:-590,vy:-920},
];
// Orrery: interrupted orbital rails, twin gates and auxiliary flippers.
const orbitArc=(cx:number,cy:number,r:number,start:number,end:number):Segment[]=>{
 const count=Math.ceil(Math.abs(end-start)/.15);
 return Array.from({length:count},(_,i)=>{const a=start+(end-start)*i/count,b=start+(end-start)*(i+1)/count;return edge(cx+Math.cos(a)*r,cy+Math.sin(a)*r,cx+Math.cos(b)*r,cy+Math.sin(b)*r,5);});
};
const orreryWalls:Segment[]=[
 ...[[22,420,22,125],[22,125,65,66],[65,66,145,24],[145,24,1920,24],[1920,24,2034,138],[2034,138,2034,815],
 [1970,176,1970,815],[1970,815,2034,815],[22,420,22,835],[22,835,805,835],[805,835,905,794],[1970,815,1920,835],[1920,835,1245,835],[1245,835,1145,794]].map(v=>edge(v[0],v[1],v[2],v[3])),
 ...[[22,420,345,535],[345,535,650,735-Math.tan(.32)*255],[650,735-Math.tan(.32)*255,905,735],
 [1970,420,1705,535],[1705,535,1400,735-Math.tan(.32)*255],[1400,735-Math.tan(.32)*255,1145,735]].map(v=>edge(v[0],v[1],v[2],v[3],10)),
 ...orbitArc(1025,315,171,Math.PI*.13,Math.PI*.66),
 ...orbitArc(1025,315,171,Math.PI*1.04,Math.PI*1.62),
 ...orbitArc(1025,315,250,Math.PI*1.14,Math.PI*1.39),
 ...orbitArc(1025,315,250,Math.PI*1.67,Math.PI*1.92),
 ...orbitArc(300,215,145,Math.PI*.92,Math.PI*1.42),
 ...orbitArc(1730,215,145,Math.PI*1.58,Math.PI*2.08),
 edge(270,320,350,380,6,'sling',101),edge(350,380,255,385,6),edge(255,385,270,320,6),
 edge(1760,320,1680,380,6,'sling',102),edge(1680,380,1775,385,6),edge(1775,385,1760,320,6)
];
const orreryObjects:Round[]=[
 ...[[1025,315,43],[750,155,34],[1300,155,34],[104,220,32],[1920,275,32],[825,510,34],[1225,510,34],[1025,585,36],[350,200,34],[1700,200,34],[600,350,34],[1450,350,34]].map(([x,y,r],i)=>({id:201+i,x,y,r,kind:'bumper' as const})),
 ...[[175,90],[470,90],[650,90],[850,85],[1025,85],[1200,85],[1400,90],[1580,90],[1880,90]].map(([x,y],i)=>({id:301+i,x,y,r:13,kind:'target' as const})),
 ...[[675,450],[1375,450],[925,515],[1125,515]].map(([x,y],i)=>({id:401+i,x,y,r:8,kind:'post' as const}))
];
const orreryPortals:Portal[]=[{id:701,x:490,y:280,r:34,exitAngle:-.64},{id:702,x:1560,y:280,r:34,exitAngle:Math.PI+.64}];
export const BOOST_CAPACITY=3;
export const TABLES:Record<TableId,TableSpec>={
 orrery:{id:'orrery',width:2050,height:850,walls:orreryWalls,objects:orreryObjects,boosters:[],portals:orreryPortals,flippers:[...pair(905,1145,735),...pair(430,1620,440)],shooter:{x:2000,y:782},drainX:1025,launchBase:1160,launchRange:730},
 foundry:{id:'foundry',width:WIDTH,height:HEIGHT,walls:WALLS,objects:OBJECTS,boosters:[],flippers:pair(181,419,855),shooter:{x:552,y:923},drainX:300,launchBase:1080,launchRange:810},
 overdrive:{id:'overdrive',width:2050,height:850,walls:wideWalls,objects:wideObjects,boosters:wideBoosters,flippers:widePair,shooter:{x:2000,y:782},drainX:1025,launchBase:1190,launchRange:700}
};
export function createMachine(best=0,id:TableId='foundry'):Machine{
 const table=TABLES[id];return {
 table,ball:{...table.shooter,vx:0,vy:0,roll:0},flippers:table.flippers.map(f=>({...f})),
 ready:true,charge:0,score:0,best,drains:0,hits:0,time:0,boostEnergy:BOOST_CAPACITY,boostLock:0,bumperCharge:{},novaUntil:{},cooldowns:{},flash:{}
 };}
const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,v));
export const tip=(f:Flipper):Point=>({x:f.x+Math.cos(f.angle)*f.length,y:f.y+Math.sin(f.angle)*f.length});
function award(m:Machine,kind:Hit['kind'],id:number,x:number,y:number,speed:number,points:number,sink?: (h:Hit)=>void){
 if(points){m.score+=points;m.best=Math.max(m.best,m.score);m.hits++;m.flash[id]=m.time+.16;}
 sink?.({kind,id,x,y,speed});
}
export function launch(m:Machine,power:number,sink?: (h:Hit)=>void):boolean{
 if(!m.ready||!Number.isFinite(power))return false;
 m.ready=false;m.charge=0;m.boostEnergy=BOOST_CAPACITY;m.boostLock=0;m.ball.vx=0;m.ball.vy=-(m.table.launchBase+clamp(power,0,1)*m.table.launchRange);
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
 if((m.table.boosters.length||m.table.portals?.length)&&kind==='flipper'&&approach>65&&Math.hypot(surfaceX,surfaceY)>120)m.boostEnergy=BOOST_CAPACITY;
 const bounce=kind==='flipper'?.64:kind==='bumper'?.85:kind==='sling'?.78:kind==='target'?.65:.72;
 const impulse=(1+bounce)*approach;
 b.vx+=nx*impulse;b.vy+=ny*impulse;
 // Modest tangential friction, measured relative to the moving surface.
 const tx=-ny,ty=nx,slip=rvx*tx+rvy*ty,j=clamp(-slip*.09,-impulse*.12,impulse*.12);
 b.vx+=tx*j;b.vy+=ty*j;
 const active=kind==='bumper'||kind==='sling'||kind==='target';
 if(active&&approach>28&&(m.cooldowns[id]??0)<=m.time){
  m.cooldowns[id]=m.time+.095;
  // Each Orrery bumper owns its charge. Only a scored impact counts, never solver passes.
  let nova=false;
  if(kind==='bumper'&&m.table.id==='orrery'){const count=(m.bumperCharge[id]??0)+1;nova=count>=10;m.bumperCharge[id]=nova?0:count;if(nova)m.novaUntil[id]=m.time+.65;}
  if(kind!=='target'){const kick=nova?1750:kind==='bumper'?630:510;const normal=b.vx*nx+b.vy*ny;if(normal<kick){b.vx+=nx*(kick-normal);b.vy+=ny*(kick-normal);}}
  award(m,nova?'nova':kind,id,cx,cy,nova?Math.hypot(b.vx,b.vy):approach,nova?500:kind==='bumper'?100:kind==='sling'?25:250,sink);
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
function fireBooster(m:Machine,sink?: (h:Hit)=>void){
 const b=m.ball;
 if(m.boostEnergy<=0||m.time<m.boostLock||b.vy< -85||Math.hypot(b.vx,b.vy)>920)return;
 for(const pad of m.table.boosters){
  if((m.cooldowns[pad.id]??0)>m.time||Math.hypot(b.x-pad.x,b.y-pad.y)>pad.r)continue;
  // Limited injections between moving-flipper strikes prevent idle loops.
  m.boostEnergy--;m.boostLock=m.time+.85;m.cooldowns[pad.id]=m.time+2.2;
  b.vx=pad.vx;b.vy=pad.vy;cap(b);
  award(m,'boost',pad.id,b.x,b.y,Math.hypot(b.vx,b.vy),75,sink);
  break;
 }
}
function firePortal(m:Machine,sink?: (h:Hit)=>void){
 const gates=m.table.portals,b=m.ball;
 if(!gates||m.boostEnergy<=0||m.time<m.boostLock)return;
 for(let i=0;i<gates.length;i++){
  const gate=gates[i];if(Math.hypot(b.x-gate.x,b.y-gate.y)>gate.r-RADIUS*.5)continue;
  const exit=gates[(i+1)%gates.length],dx=Math.cos(exit.exitAngle),dy=Math.sin(exit.exitAngle);
  const speed=clamp(Math.hypot(b.vx,b.vy),780,1550);
  m.boostEnergy--;m.boostLock=m.time+1.15;
  b.x=exit.x+dx*(exit.r+RADIUS+12);b.y=exit.y+dy*(exit.r+RADIUS+12);b.vx=dx*speed;b.vy=dy*speed;
  award(m,'portal',gate.id,gate.x,gate.y,speed,175,sink);
  m.flash[exit.id]=m.time+.16;
  break;
 }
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
  for(let i=0;i<m.flippers.length;i++){
   const f=m.flippers[i],pressed=i%2===0?input.left:input.right,target=pressed?f.raised:f.rest;
   const move=clamp(target-f.angle,-(pressed?FLIP_SPEED:RETURN_SPEED)*h,(pressed?FLIP_SPEED:RETURN_SPEED)*h);
   f.angle+=move;f.omega=move/h;
  }
  if(m.ready)continue;
  const b=m.ball;
  b.vy+=GRAVITY*h;const damping=Math.exp(-DRAG*h);b.vx*=damping;b.vy*=damping;cap(b);
  b.x+=b.vx*h;b.y+=b.vy*h;b.roll=(b.roll+Math.hypot(b.vx,b.vy)*h/RADIUS)%(Math.PI*2);
  for(let pass=0;pass<3;pass++){
   for(let i=0;i<m.table.walls.length;i++){const w=m.table.walls[i];segment(m,w.ax,w.ay,w.bx,w.by,w.r,w.kind,w.id||-i-1,0,sink);}
   for(const o of m.table.objects)contact(m,o.x,o.y,o.r,o.kind,o.id,0,0,sink);
   for(let i=0;i<m.flippers.length;i++){const f=m.flippers[i],p=tip(f);segment(m,f.x,f.y,p.x,p.y,f.r,'flipper',501+i,f.omega,sink);}
  }
  if(m.table.boosters.length)fireBooster(m,sink);
  if(m.table.portals)firePortal(m,sink);
  // The shooter lane is a real return path for weak launches.
  if(b.x>m.table.shooter.x-(m.table.id==='overdrive'?20:17)&&b.y>m.table.shooter.y-15&&Math.abs(b.vy)<75&&Math.abs(b.vx)<45){Object.assign(b,{...m.table.shooter,vx:0,vy:0});m.ready=true;m.charge=0;}
  else if(b.y>m.table.height+18||b.x<-40||b.x>m.table.width+40||b.y<-40){
   award(m,'drain',0,b.x,b.y,Math.hypot(b.vx,b.vy),0,sink);m.drains++;Object.assign(b,{...m.table.shooter,vx:0,vy:0,roll:0});m.ready=true;m.charge=0;
  }
 }
}
