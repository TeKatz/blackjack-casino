import {WIDTH,HEIGHT,RADIUS,WALLS,OBJECTS,TABLES} from './pinballPhysics';
import type {Booster} from './pinballPhysics';

type Paint=string|CanvasGradient|CanvasPattern;
function surface(w:number,h:number,scale:number){
 const canvas=document.createElement('canvas');canvas.width=Math.ceil(w*scale);canvas.height=Math.ceil(h*scale);
 const ctx=canvas.getContext('2d');if(!ctx)throw Error('Pinball artwork canvas unavailable');
 ctx.scale(scale,scale);return {canvas,ctx};
}
function grad(c:CanvasRenderingContext2D,x:number,y:number,x2:number,y2:number,stops:[number,string][]){
 const g=c.createLinearGradient(x,y,x2,y2);for(const [at,color] of stops)g.addColorStop(at,color);return g;
}
function radial(c:CanvasRenderingContext2D,x:number,y:number,r:number,stops:[number,string][],dx=0,dy=0){
 const g=c.createRadialGradient(x+dx,y+dy,0,x,y,r);for(const [at,color] of stops)g.addColorStop(at,color);return g;
}
function rect(c:CanvasRenderingContext2D,x:number,y:number,w:number,h:number,r:number,fill:Paint,stroke?:Paint,line=1){
 c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=fill;c.fill();if(stroke){c.lineWidth=line;c.strokeStyle=stroke;c.stroke();}
}
function circle(c:CanvasRenderingContext2D,x:number,y:number,r:number,fill:Paint,stroke?:Paint,line=1){
 c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=fill;c.fill();if(stroke){c.lineWidth=line;c.strokeStyle=stroke;c.stroke();}
}
function line(c:CanvasRenderingContext2D,x:number,y:number,x2:number,y2:number,stroke:Paint,width=1,cap:CanvasLineCap='round'){
 c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.strokeStyle=stroke;c.lineWidth=width;c.lineCap=cap;c.stroke();
}
function poly(c:CanvasRenderingContext2D,p:number[][],fill:Paint,stroke?:Paint,width=1){
 c.beginPath();p.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fillStyle=fill;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke();}
}
function label(c:CanvasRenderingContext2D,value:string,x:number,y:number,size:number,color:string,weight=700){
 c.font=weight+' '+size+'px Arial, sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillStyle=color;c.fillText(value,x,y);
}
function bolt(c:CanvasRenderingContext2D,x:number,y:number,r=3.5){
 circle(c,x,y+1,r+.6,'#090b0c');circle(c,x,y,r,radial(c,x,y,r,[[0,'#e5e0d1'],[.5,'#8e928c'],[1,'#343c3e']],-r*.25,-r*.3));
 line(c,x-r*.52,y+r*.48,x+r*.52,y-r*.48,'#32383a',Math.max(.7,r*.35),'butt');
}
function hazard(c:CanvasRenderingContext2D,x:number,y:number,w:number,h:number){
 c.save();c.beginPath();c.roundRect(x,y,w,h,2);c.clip();c.fillStyle='#171918';c.fillRect(x,y,w,h);
 for(let i=-h;i<w+h;i+=18)poly(c,[[x+i,y],[x+i+8,y],[x+i+8-h,y+h],[x+i-h,y+h]],'#bd8541');
 c.restore();rect(c,x,y,w,h,2,'#00000000','#80633c',.8);
}
function plate(c:CanvasRenderingContext2D,x:number,y:number,w:number,h:number){
 rect(c,x+1,y+4,w,h,7,'#090b0d99');rect(c,x,y,w,h,7,grad(c,x,y,x+w,y+h,[[0,'#5d6160'],[.11,'#303a3e'],[.6,'#202a2d'],[1,'#11191c']]),'#7b7561',1.2);
 rect(c,x+4,y+4,w-8,h-8,4,'#111a1d66','#151b1c',.8);
 for(const xx of [x+8,x+w-8])for(const yy of [y+8,y+h-8])bolt(c,xx,yy,2.4);
}
export function foundryPlayfield(){
 const {canvas,ctx:c}=surface(650,1050,2);c.translate(25,25);
 // The cabinet is rendered once at 2x, in the same coordinate system as physics.
 rect(c,-24,-24,648,1048,25,grad(c,-24,0,624,0,[[0,'#1b2022'],[.04,'#79614a'],[.075,'#342b25'],[.13,'#111416'],[.87,'#111416'],[.93,'#44352a'],[.97,'#a0825b'],[1,'#212326']]),'#be9a65',1.5);
 rect(c,-17,-17,634,1034,19,grad(c,0,-17,0,1017,[[0,'#c0aa82'],[.025,'#6e6556'],[.07,'#353a3a'],[.93,'#343a3b'],[.97,'#877353'],[1,'#252526']]),'#272b2c',1.5);
 rect(c,-9,-9,618,1018,13,'#111718','#a08259',1.4);
 rect(c,0,0,WIDTH,HEIGHT,9,grad(c,0,0,WIDTH,HEIGHT,[[0,'#293b3c'],[.38,'#202e30'],[.7,'#172527'],[1,'#131e21']]));
 c.save();c.beginPath();c.roundRect(0,0,WIDTH,HEIGHT,9);c.clip();
 // Fine brushed material; deterministic, no random animation or runtime filters.
 let seed=81253;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 for(let i=0;i<4700;i++){const x=rand()*WIDTH,y=rand()*HEIGHT;c.fillStyle=i%2?'#ffffff06':'#0000000c';c.fillRect(x,y,3+rand()*22,.55+rand()*.65);}
 for(const y of [145,325,495,645,804]){
  line(c,28,y,517,y,'#0c1415',2.4,'butt');line(c,28,y+2,517,y+2,'#82918a38',.8,'butt');
  for(const x of [36,510])bolt(c,x,y+8,2.8);
 }
 // Screen-printed, low contrast furnace motif (not a collision object).
 const heat=radial(c,272,490,300,[[0,'#c07b382a'],[.45,'#a251241a'],[1,'#a2512400']]);c.fillStyle=heat;c.fillRect(22,145,496,650);
 const frame=[[128,340],[272,301],[414,340],[441,521],[393,666],[272,721],[151,666],[103,521]];
 poly(c,frame,'#17232688','#b59a6b55',2);
 poly(c,[[150,350],[272,318],[392,350],[412,521],[372,640],[272,689],[172,640],[132,521]],'#202b2b70','#7c8b7b55',1);
 for(let i=0;i<7;i++){
  const x=168+i*34;line(c,x,502,x,572,'#ac825b55',1.5,'butt');
  line(c,x,575,272+(x-272)*.72,626,'#ac825b50',1.2,'butt');
 }
 // Furnace badge: original etched emblem, intentionally flat ink beneath the ball.
 c.save();c.translate(272,552);
 poly(c,[[-70,-52],[70,-52],[86,-32],[76,54],[0,83],[-76,54],[-86,-32]],'#162425','#b994665e',2);
 for(const x of [-55,55])for(const y of [-37,39])bolt(c,x,y,2.2);
 poly(c,[[-30,-20],[-22,-46],[-6,-28],[7,-52],[33,-15],[29,7],[0,25],[-29,7]],grad(c,0,-52,0,25,[[0,'#edc581'],[.45,'#b6773e'],[1,'#784928']]));
 poly(c,[[-11,5],[2,-17],[13,3],[8,15],[-6,16]],'#f7cb81');
 label(c,'THE FOUNDRY',0,40,17,'#e3c28c');label(c,'MIDNIGHT WORKS',0,58,8,'#9b9c84',600);c.restore();
 for(const x of [53,489]){
  for(let i=0;i<3;i++){rect(c,x-13,185+i*41,26,22,4,'#152022','#656d5c',1);for(let j=0;j<4;j++)line(c,x-7,190+i*41+j*4,x+7,190+i*41+j*4,'#69746c',1.4,'butt');}
 }
 // Head plate and individually numbered target stations.
 rect(c,103,44,338,34,4,'#111b1dcc','#87734c',1);label(c,'TEMPERING ARRAY',272,61,17,'#e3c18c');
 for(const [i,o] of OBJECTS.filter(o=>o.kind==='target').entries()){
  rect(c,o.x-23,85,46,54,6,'#172426','#77765e',1);
  label(c,String(i+1).padStart(2,'0'),o.x,132,9,'#b9b5a0');
 }
 // Launch trough, printed direction chevrons, and drain throat.
 rect(c,524,190,57,772,7,grad(c,524,0,581,0,[[0,'#121719'],[.12,'#666b62'],[.24,'#303e40'],[.74,'#283434'],[.92,'#6a7067'],[1,'#151c1e']]),'#171b1b',1);
 for(let y=230;y<855;y+=68){poly(c,[[536,y+14],[552,y],[568,y+14],[568,y+20],[552,y+6],[536,y+20]],'#ce99565c');}
 rect(c,532,867,40,96,5,'#111a1d','#9a8b68',1);
 rect(c,198,938,204,62,4,grad(c,0,938,0,1000,[[0,'#070a0b'],[.58,'#101819'],[1,'#030607']]),'#6d614b',1.2);
 hazard(c,201,944,198,9);label(c,'RETURN',300,976,13,'#978265');
 for(const x of [41,471]){plate(c,x,823,49,139);for(let i=0;i<8;i++)rect(c,x+12,841+i*13,25,5,2,'#111819','#50564f',.7);}
 // Copper pipework is printed in the otherwise empty lower side areas.
 for(const x of [49,493]){line(c,x,535,x,627,'#12191a',13);line(c,x,535,x,627,grad(c,x-6,0,x+6,0,[[0,'#563c28'],[.35,'#c1945b'],[.7,'#835431'],[1,'#412c20']]),9);for(const y of [552,608])rect(c,x-8,y,16,6,2,'#8e968a','#302f29',1);}
 // The triangular sling housings are behind the exact rubber boundary.
 for(const points of [[[92,660],[157,754],[88,735]],[[452,660],[387,754],[456,735]]]){
  poly(c,points.map(([x,y])=>[x+2,y+6]),'#02070799');
  poly(c,points,grad(c,points[0][0],660,points[1][0],754,[[0,'#6d4930'],[.4,'#b5844c'],[.65,'#4e3728'],[1,'#222b2b']]),'#d5ab73',1.8);
  const x=(points[0][0]+points[1][0]+points[2][0])/3,y=(points[0][1]+points[1][1]+points[2][1])/3;
  for(let i=0;i<3;i++)circle(c,x,y+8*i-7,2.5,i===1?'#e4b46e':'#654f37');
  for(const [xx,yy] of points)bolt(c,xx,yy,3);
 }
 // Exact collision center lines, rounded metal caps and contrasting rubber.
 for(const w of WALLS){
  const r=w.r;
  line(c,w.ax,w.ay+3,w.bx,w.by+3,'#080e0fbb',2*r+5);
  line(c,w.ax,w.ay,w.bx,w.by,w.kind==='sling'?'#38291f':'#101719',2*r+1);
  line(c,w.ax,w.ay,w.bx,w.by,w.kind==='sling'?'#bc8951':'#a3aba2',Math.max(1,2*r-2));
  line(c,w.ax,w.ay-1,w.bx,w.by-1,w.kind==='sling'?'#ffe0a2':'#e0e5d6',1.25);
 }
 for(const o of OBJECTS){
  const {x,y,r}=o;
  if(o.kind==='bumper'){
   // An industrial coil assembly, with clear outer rubber contact ring.
   circle(c,x+2,y+6,r+7,'#060b0dbb');
   circle(c,x,y,r+5,'#1b2425','#b4996d',1);
   circle(c,x,y,r,radial(c,x,y,r,[[0,'#c7c3ad'],[.65,'#6f756a'],[.84,'#222b2b'],[1,'#141a19']],-r*.22,-r*.22),'#dec89e',1.5);
   circle(c,x,y,r-5,grad(c,x-r,y-r,x+r,y+r,[[0,'#ffe0a5'],[.24,'#b98b51'],[.58,'#775131'],[.83,'#d0a260'],[1,'#37271e']]),'#453424',1);
   circle(c,x,y,r-11,'#202829','#a88451',1);
   for(let i=0;i<12;i++){
    const a=i*Math.PI/6;line(c,x+Math.cos(a)*(r-10),y+Math.sin(a)*(r-10),x+Math.cos(a)*(r-5.8),y+Math.sin(a)*(r-5.8),'#f0ca85',1.5);
   }
   circle(c,x,y,r-16,radial(c,x,y,r-16,[[0,'#ffe1a0'],[.45,'#bd8246'],[1,'#4d3222']],-3,-4),'#e9b873',1.1);
   circle(c,x-4,y-5,3.8,'#fff0c1bb');
   label(c,String(o.id-200),x,y+1,11,'#30241c',800);
  }else if(o.kind==='target'){
   circle(c,x+1,y+3,r+2,'#080e0faa');circle(c,x,y,r,grad(c,x-r,y-r,x+r,y+r,[[0,'#d8c6a4'],[.4,'#7d7763'],[1,'#3a3730']]),'#f0d7a4',1.1);
   circle(c,x,y,r-4,radial(c,x,y,r-4,[[0,'#f8d28e'],[.55,'#ac743c'],[1,'#59331e']],-2,-2));
   line(c,x-4,y-4,x+3,y-4,'#fff0bd',1.3);
  }else{
   circle(c,x+1,y+3,r+2,'#070d0eaa');circle(c,x,y,r,radial(c,x,y,r,[[0,'#e4e6d9'],[.45,'#8b9895'],[1,'#303a3b']],-2,-2),'#d0d5c5',1);bolt(c,x,y,3.2);
  }
 }
 c.restore();
 // Hardware on cabinet side panels, outside the collision world.
 for(const x of [-19,619])for(const y of [38,198,358,518,678,838,980])bolt(c,x,y,3.7);
 for(const x of [-12,612])line(c,x,60,x,940,'#d3a56c55',1.2,'butt');
 return canvas;
}
// Sprite origin: pivot at (16,16); the drawn capsule has exactly radius 10.
export function foundryFlipper(){
 const {canvas,ctx:c}=surface(130,32,3);c.translate(16,16);
 line(c,0,0,98,0,'#191a19',20);
 line(c,0,0,98,0,grad(c,0,-9,0,9,[[0,'#817970'],[.14,'#413933'],[.5,'#27211e'],[.9,'#3b3028'],[1,'#110f0d']]),18);
 line(c,0,0,98,0,grad(c,0,-7,0,7,[[0,'#f2d5a0'],[.18,'#c89e62'],[.55,'#8f5c34'],[.78,'#b27d45'],[1,'#503422']]),13);
 line(c,8,-4,91,-4,'#ffe8b699',1.2);line(c,14,4,90,4,'#432d22',1);
 for(let x=28;x<77;x+=7)line(c,x,-2,x+4,2,'#583b28',1.2);
 circle(c,0,0,6.6,grad(c,-6,-6,6,6,[[0,'#f3e8cd'],[.5,'#b5b4a1'],[1,'#57605d']]),'#433c31',1);
 bolt(c,0,0,3.3);circle(c,98,0,3,'#e0bb7e','#6b482d',1);return canvas;
}
export function foundryBall(){
 const {canvas,ctx:c}=surface(24,24,4);c.translate(12,12);
 circle(c,0,0,RADIUS,radial(c,0,0,RADIUS,[[0,'#fcfff8'],[.21,'#e7e9dd'],[.43,'#879c9c'],[.62,'#d6ddce'],[.79,'#697a7a'],[.94,'#344449'],[1,'#b1bdb7']],-4,-4),'#e0e7dc',.6);
 c.save();c.beginPath();c.arc(0,0,RADIUS-.5,0,Math.PI*2);c.clip();
 c.beginPath();c.ellipse(-3,-4,4.4,2.6,-.45,0,Math.PI*2);c.fillStyle='#ffffffdd';c.fill();
 c.beginPath();c.ellipse(3,5,5.5,1.8,.3,0,Math.PI*2);c.fillStyle='#e7b77d70';c.fill();
 c.restore();return canvas;
}

// Overdrive is a new wide-body machine, not a stretched Foundry texture.
// The printed architecture never adds colliders: the steel/rubber edges below
// are derived directly from the selected physical layout.
// The non-solid induction field is wider than its inset physical-looking
// module. Both the baked plate and Pixi lamps use this same visual geometry.
export function overdriveBoosterVisual(pad:Booster){
 const table=TABLES.overdrive;
 let nearest=Infinity,x=pad.x,y=pad.y,tx=1,ty=0;
 for(const rail of table.walls){
  if(rail.r!==10||rail.kind!=='wall')continue;
  const dx=rail.bx-rail.ax,dy=rail.by-rail.ay,length=Math.hypot(dx,dy);
  if(!length)continue;
  const t=Math.max(0,Math.min(1,((pad.x-rail.ax)*dx+(pad.y-rail.ay)*dy)/(length*length)));
  const px=rail.ax+t*dx,py=rail.ay+t*dy,d=Math.hypot(pad.x-px,pad.y-py);
  if(d<nearest){nearest=d;x=px;y=py;tx=dx/length;ty=dy/length;}
 }
 // Orient the normal toward the playable side, not toward the lower cabinet.
 const nx=ty*(pad.x<table.drainX?1:-1),ny=-Math.abs(tx);
 return {x:x+nx*49,y:y+ny*49,r:25,tx,ty,nx,ny,sensorX:x+nx*20,sensorY:y+ny*20};
}
export function overdrivePlayfield(){
 const table=TABLES.overdrive,{width:w,height:h}=table,dx=table.drainX,sx=table.shooter.x;
 // Stay below the common 4096px texture limit; all art uses physical coordinates.
 const {canvas,ctx:c}=surface(w+50,h+50,1.8);c.translate(25,25);
 const neon=(x:number,y:number,x2:number,y2:number,color:string,width=2)=>{
  c.save();c.shadowColor=color;c.shadowBlur=14;line(c,x,y,x2,y2,color,width);c.restore();
 };
 rect(c,-24,-24,w+48,h+48,25,grad(c,0,0,w,h,[[0,'#1c5979'],[.25,'#10142d'],[.56,'#4e205f'],[.83,'#121834'],[1,'#275e80']]),'#a4c7e9',1.5);
 rect(c,-17,-17,w+34,h+34,19,'#080b1b','#262b4f',2);
 rect(c,-10,-10,w+20,h+20,14,'#050818','#5575a6',1.5);
 rect(c,0,0,w,h,9,grad(c,0,0,w,h,[[0,'#061b2b'],[.35,'#0a1429'],[.57,'#1c1030'],[1,'#10162b']]));
 c.save();c.beginPath();c.roundRect(0,0,w,h,9);c.clip();
 const sectors=[{x:380,y:260,r:385,color:'#17cce9',name:'01 / ION ORBIT'},
 {x:1025,y:360,r:410,color:'#b449fa',name:'02 / REACTOR'},
 {x:1660,y:260,r:390,color:'#ff438e',name:'03 / HYPERLANE'}];
 for(const s of sectors){
  c.fillStyle=radial(c,s.x,s.y,s.r,[[0,s.color+'32'],[.58,s.color+'0f'],[1,s.color+'00']]);c.fillRect(0,0,w,h);
  label(c,s.name,s.x===380?295:s.x,134,13,s.color,800);
 }
 // Decorative ink is clipped out of each hardware clearance pocket.
 // Intersect complementary clips individually so overlapping pockets cannot
 // accidentally reopen a hole (as one combined even-odd path would).
 c.save();
 const excludeCircle=(x:number,y:number,r:number)=>{
  c.beginPath();c.rect(0,0,w,h);c.moveTo(x+r,y);c.arc(x,y,r,0,Math.PI*2);c.clip('evenodd');
 };
 const excludeRail=(ax:number,ay:number,bx:number,by:number,r:number)=>{
  c.beginPath();c.rect(0,0,w,h);
  c.save();c.translate(ax,ay);c.rotate(Math.atan2(by-ay,bx-ax));
  c.roundRect(-r,-r,Math.hypot(bx-ax,by-ay)+r*2,r*2,r);c.restore();c.clip('evenodd');
 };
 for(const o of table.objects)excludeCircle(o.x,o.y,o.r+13);
 for(const rail of table.walls)excludeRail(rail.ax,rail.ay,rail.bx,rail.by,rail.r+10);
 for(const pad of table.boosters){const v=overdriveBoosterVisual(pad);excludeCircle(v.x,v.y,v.r+10);}
 // Embedded circuitry and perspective traces, deliberately below the collision hardware.
 for(let y=150;y<690;y+=42)line(c,30,y,w-86,y,'#7294c213',1,'butt');
 for(let x=80;x<w-90;x+=48)line(c,x,150,x,690,'#7294c20e',1,'butt');
 for(const s of sectors){
  for(const r of [112,160,212,265]){
   c.save();c.setLineDash([12,8]);circle(c,s.x,s.y,r,'#00000000',s.color+'36',1.4);c.restore();
  }
  for(let i=0;i<16;i++){
   const a=i*Math.PI/8;line(c,s.x+Math.cos(a)*220,s.y+Math.sin(a)*220,s.x+Math.cos(a)*239,s.y+Math.sin(a)*239,s.color+'60',2,'butt');
  }
 }
 for(const [x,y,side,color] of [[85,385,1,'#20d9ee'],[715,600,-1,'#b45bff'],[1310,610,1,'#f047a3'],[1890,420,-1,'#ff438e']] as const){
  for(let i=0;i<4;i++){const yy=y+i*19,xx=x+side*i*30;
   line(c,xx,yy,xx+side*105,yy,color+'38',1.5,'butt');line(c,xx+side*105,yy,xx+side*155,yy-50,color+'38',1.5,'butt');circle(c,xx,yy,2,color+'80');}
 }
 c.restore();
 rect(c,155,35,w-290,28,5,'#080c1fcc','#7955bb75',1);
 label(c,'O V E R D R I V E    /    OVERCLOCK CIRCUIT',dx,49,16,'#d7edff',800);
 for(const [i,o] of table.objects.filter(o=>o.kind==='target').entries()){
  const color=i<3?'#38e3ff':i<7?'#b879ff':'#ff639f';
  rect(c,o.x-18,o.y-17,51,34,6,'#0b1027',color+'88',1.2);
  label(c,String(i+1).padStart(2,'0'),o.x+23,o.y-5,10,color);
 }
 // Central reactor emblem, printed underneath the playfield.
 c.save();c.translate(dx,615);
 for(const r of [80,104])circle(c,0,0,r,'#00000000','#b662ff55',2);
 poly(c,[[-128,-40],[-90,-65],[90,-65],[128,-40],[105,42],[0,71],[-105,42]],'#100b26','#c06cff88',2);
 neon(-100,-40,-70,-60,'#4de9ff',3);neon(100,-40,70,-60,'#ff4ca4',3);
 poly(c,[[-32,-44],[12,-44],[-1,-10],[34,-10],[-16,40],[-4,3],[-32,3]],grad(c,-36,-44,36,44,[[0,'#6bf9ff'],[.5,'#bd80ff'],[1,'#ff439f']]));
 label(c,'OVERDRIVE',0,41,20,'#f1e4ff',800);label(c,'CORE / 02',0,57,10,'#b1a2e3');c.restore();
 rect(c,sx-28,176,56,h-210,6,grad(c,sx-28,0,sx+28,0,[[0,'#0b1026'],[.2,'#633b83'],[.48,'#11152e'],[.8,'#143b5e'],[1,'#08101f']]),'#9b70e9',1.4);
 for(let y=220;y<720;y+=62)poly(c,[[sx-14,y+13],[sx,y],[sx+14,y+13],[sx+14,y+19],[sx,y+6],[sx-14,y+19]],'#72e6ff99');
 rect(c,sx-21,table.shooter.y-36,42,71,5,'#10132a','#b78bff',1);
 rect(c,dx-102,h-54,204,54,5,'#050716','#a35aff',1.5);
 label(c,'RETURN / CORE',dx,h-16,14,'#c7a2ff');
 for(const [x,ww,color] of [[45,650,'#32daff'],[1380,540,'#ff4b9d']] as const){
  rect(c,x,727,ww,85,8,'#080c1e',color+'66',1.5);
  label(c,x<100?'ION BOOST / CAPACITORS':'PLASMA BOOST / CAPACITORS',x+ww/2,742,12,color);
  for(let i=0;i<12;i++)rect(c,x+18+i*(ww-36)/12,756,(ww-36)/12-6,36,4,'#101b31',color+'66',1);
 }
 // Inset modules follow the rail with a narrow separate sensor strip.
 // All persistent light stays inside the plate, clear of the actual rubber.
 for(const [i,pad] of table.boosters.entries()){
  const v=overdriveBoosterVisual(pad),{x,y,r}=v,color=pad.x<dx?'#40fff1':'#ff62ef',angle=Math.atan2(pad.vy,pad.vx);
  const sx=v.sensorX,sy=v.sensorY;
  line(c,sx-v.tx*28,sy-v.ty*28,sx+v.tx*28,sy+v.ty*28,'#091123',7);
  line(c,sx-v.tx*27,sy-v.ty*27,sx+v.tx*27,sy+v.ty*27,color+'90',2.4);
  for(const k of [-21,0,21])circle(c,sx+v.tx*k,sy+v.ty*k,2.4,color);
  c.save();c.translate(x,y);
  circle(c,0,2,r+3,'#060915');circle(c,0,0,r,radial(c,0,0,r,[[0,'#1b3850'],[.7,'#0b1429'],[1,'#111a30']]),color+'a0',1.5);
  circle(c,0,0,r-4,'#00000000',color+'62',1);
  for(let j=0;j<12;j++){const t=j*Math.PI/6;line(c,Math.cos(t)*(r-8),Math.sin(t)*(r-8),Math.cos(t)*(r-5),Math.sin(t)*(r-5),color+'b0',1.5,'butt');}
  c.save();c.rotate(angle);
  for(let j=-1;j<=1;j++){
   const k=j*9;
   poly(c,[[k-5,-9],[k,-9],[k+8,0],[k,9],[k-5,9],[k+3,0]],color+'b0',color,0.8);
  }
  c.restore();
  // Small ID integrated into the lower side of the module rather than floating over hardware.
  rect(c,-10,11,20,9,3,'#090e20',color+'48',.6);
  label(c,'B'+String(i+1),0,15.5,7,color,800);
  c.restore();
 }
 // Use the physical triangle's third vertex instead of approximating the sling artwork.
 for(const s of table.walls.filter(s=>s.kind==='sling')){
  const next=table.walls.find(v=>v.ax===s.bx&&v.ay===s.by);
  if(!next)continue;
  const color=s.ax<dx?'#39dfff':'#ff529e',points=[[s.ax,s.ay],[s.bx,s.by],[next.bx,next.by]];
  poly(c,points.map(([x,y])=>[x+4,y+6]),'#020511bb');
  poly(c,points,grad(c,s.ax,s.ay,s.bx,s.by,[[0,'#1b3857'],[.55,'#31214f'],[1,'#101425']]),color,1.8);
  const cx=(s.ax+s.bx+next.bx)/3,cy=(s.ay+s.by+next.by)/3;
  poly(c,points.map(([x,y])=>[cx+(x-cx)*.58,cy+(y-cy)*.58]),color+'45',color+'99',1);
 }
 // Rail thickness is the collider's thickness. No inset geometry at the flipper hinge.
 for(const s of table.walls){
  const color=s.kind==='sling'?(s.ax<dx?'#40e6ff':'#ff5aac'):s.ax+s.bx<dx*2?'#4ed5fa':'#d980ff';
  line(c,s.ax,s.ay+4,s.bx,s.by+4,'#020514bb',s.r*2+5);
  line(c,s.ax,s.ay,s.bx,s.by,'#131c35',s.r*2);
  line(c,s.ax,s.ay,s.bx,s.by,color+'99',Math.max(1,s.r*2-3));
  neon(s.ax,s.ay-1,s.bx,s.by-1,color,Math.min(3,s.r));
 }
 for(const o of table.objects){
  const {x,y,r}=o,color=x<680?'#40e9ff':x<1370?'#c06dff':'#ff589f';
  if(o.kind==='bumper'){
   circle(c,x+3,y+5,r+5,'#020414cc');circle(c,x,y,r,'#101b31',color,2);
   c.save();c.shadowColor=color;c.shadowBlur=15;circle(c,x,y,r-5,'#111529',color,3);c.restore();
   for(let i=0;i<16;i++){const a=i*Math.PI/8;line(c,x+Math.cos(a)*(r-12),y+Math.sin(a)*(r-12),x+Math.cos(a)*(r-8),y+Math.sin(a)*(r-8),color,2);}
   circle(c,x,y,r-15,radial(c,x,y,r-15,[[0,'#eefaff'],[.27,color],[.75,'#262048'],[1,'#13162c']],-3,-4),color,1);
   label(c,String(table.objects.filter(v=>v.kind==='bumper').indexOf(o)+1),x,y,r<30?11:13,'#fff',800);
  }else if(o.kind==='target'){
   circle(c,x+1,y+3,r+2,'#030815aa');circle(c,x,y,r,'#17213b',color,1.5);
   circle(c,x,y,r-4,radial(c,x,y,r-4,[[0,'#ffffff'],[.5,color],[1,'#272448']],-2,-2));
  }else{circle(c,x+1,y+3,r+2,'#060a16aa');circle(c,x,y,r,'#19263c','#b2b7e5',1);bolt(c,x,y,3);}
 }
 c.restore();
 for(const x of [-19,w+19])for(let y=38;y<h-16;y+=100)bolt(c,x,y,3.7);
 neon(12,-12,dx,-12,'#31e3ff',3);neon(dx,-12,w-12,-12,'#ff4eac',3);
 neon(12,h+12,dx,h+12,'#31e3ff',3);neon(dx,h+12,w-12,h+12,'#ff4eac',3);
 return canvas;
}
export function overdriveFlipper(){
 const {canvas,ctx:c}=surface(130,32,3);c.translate(16,16);
 line(c,0,0,98,0,'#151c2d',20);
 line(c,0,0,98,0,grad(c,0,-9,0,9,[[0,'#bbd7e6'],[.25,'#72859e'],[.65,'#354159'],[1,'#172035']]),18);
 line(c,0,0,98,0,grad(c,0,-6,0,6,[[0,'#e1ffff'],[.35,'#39d5f3'],[.7,'#6651b2'],[1,'#a843cd']]),12);
 line(c,9,-4,91,-4,'#d9f7ff',1.3);line(c,14,4,90,4,'#253555',1);
 for(let x=28;x<77;x+=7)line(c,x,-2,x+4,2,'#292d59',1.3);
 circle(c,0,0,6.6,grad(c,-6,-6,6,6,[[0,'#e5f4fb'],[.5,'#94adc1'],[1,'#43536e']]),'#303c56',1);
 bolt(c,0,0,3.3);circle(c,98,0,3,'#bdedf1','#4d7695',1);return canvas;
}

/** Hand-drawn mechanical planetarium. All solid components use solver coordinates. */
export function orreryPlayfield(preview=false){
 const table=TABLES.orrery,{width:w,height:h}=table;
 const {canvas,ctx:c}=surface(w+50,h+50,1.8);c.translate(25,25);
 const gold='#d2aa68',ivory='#ead6a1',blue='#6da6ab';
 rect(c,-24,-24,w+48,h+48,30,grad(c,0,0,w,h,[[0,'#805033'],[.22,'#25151a'],[.5,'#69432d'],[.8,'#2c1c22'],[1,'#986746']]),'#c6a477',2);
 rect(c,-14,-14,w+28,h+28,22,'#171c24','#ab8150',3);
 rect(c,0,0,w,h,14,grad(c,0,0,w,h,[[0,'#152c39'],[.45,'#0c1826'],[1,'#27212e']]),'#d5ac71',1.5);
 c.save();c.beginPath();c.roundRect(0,0,w,h,14);c.clip();
 let seed=381;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 for(let i=0;i<720;i++){const x=28+rand()*(w-56),y=55+rand()*(h-110);circle(c,x,y,rand()>.94?1.8:.65,i%4?'#e1d5ac40':'#7fbbd17a');}
 const cx=1025,cy=315;
 for(const r of [94,133,204,283]){
  c.save();c.setLineDash([2,10]);circle(c,cx,cy,r,'#00000000','#c6a47750',1.4);c.restore();
 }
 for(let i=0;i<48;i++){const t=i*Math.PI/24;line(c,cx+Math.cos(t)*278,cy+Math.sin(t)*278,cx+Math.cos(t)*(i%4?285:296),cy+Math.sin(t)*(i%4?285:296),'#c6a47775',i%4?1:2);}
 for(const [x,y,t] of [[500,175,'LUNA'],[1550,175,'SOL']] as const){
  circle(c,x,y,69,'#0e1b28','#a0804d55',1);circle(c,x,y,55,'#00000000','#a0804d80',1);
  for(let i=0;i<12;i++){const q=i*Math.PI/6;line(c,x+Math.cos(q)*58,y+Math.sin(q)*58,x+Math.cos(q)*65,y+Math.sin(q)*65,gold,1);}
  label(c,t,x,y,14,ivory);
 }
 rect(c,780,34,490,28,5,'#1c2530','#b79a65',1);
 label(c,'T H E   O R R E R Y  /  ASTRAL ATLAS',1025,48,16,ivory,800);
 circle(c,cx,cy,81,'#14202c','#ba955b55',1);circle(c,cx,cy,70,'#00000000','#e6c98280',2);
 for(let i=0;i<24;i++){const t=i*Math.PI/12;line(c,cx+Math.cos(t)*48,cy+Math.sin(t)*48,cx+Math.cos(t)*65,cy+Math.sin(t)*65,gold,i%2?1:2);}
 for(const [i,gate] of (table.portals??[]).entries()){
  const {x,y,r}=gate,col=i===0?'#84c1c0':'#dca66a';
  circle(c,x,y,r+6,'#121b27','#c2a16a',2);
  circle(c,x,y,r,radial(c,x,y,r,[[0,'#050813'],[.58,'#172a3d'],[1,col]]),col,2);
  for(let j=0;j<12;j++){const t=j*Math.PI/6;line(c,x+Math.cos(t)*(r+1),y+Math.sin(t)*(r+1),x+Math.cos(t)*(r+5),y+Math.sin(t)*(r+5),ivory,2);}
  label(c,i?'II':'I',x,y,16,ivory);label(c,i?'SOL GATE':'LUNA GATE',x,y-52,13,col);
 }
 for(const s of table.walls.filter(s=>s.kind==='sling')){
  const next=table.walls.find(v=>v.ax===s.bx&&v.ay===s.by);if(!next)continue;
  const points=[[s.ax,s.ay],[s.bx,s.by],[next.bx,next.by]];
  poly(c,points,'#392c31',gold,2);
 }
 for(const s of table.walls){
  line(c,s.ax,s.ay+3,s.bx,s.by+3,'#050913',s.r*2+5);
  line(c,s.ax,s.ay,s.bx,s.by,'#684a32',s.r*2+1);
  line(c,s.ax,s.ay,s.bx,s.by,gold,Math.max(1,s.r*2-3));
  line(c,s.ax,s.ay-1,s.bx,s.by-1,ivory,1.3);
 }
 for(const o of table.objects){
  const {x,y,r}=o;
  circle(c,x+2,y+4,r+2,'#060912aa');
  if(o.kind==='bumper'){
   circle(c,x,y,r,'#503c36',gold,2);circle(c,x,y,r-5,'#162a34',ivory,1.5);
   for(let j=0;j<10;j++){const t=j*Math.PI/5-Math.PI/2;line(c,x+Math.cos(t)*(r-9),y+Math.sin(t)*(r-9),x+Math.cos(t)*(r-4),y+Math.sin(t)*(r-4),'#574938',3,'butt');}
   circle(c,x,y,r-13,radial(c,x,y,r-13,[[0,'#37464b'],[.45,'#1c2a33'],[1,'#101722']],-3,-4),gold,1);
   if(preview)label(c,'0',x,y,17,'#dbc79d');
  }else if(o.kind==='target'){
   circle(c,x,y,r,'#273b3e',gold,1.6);circle(c,x,y,r-4,radial(c,x,y,r-4,[[0,'#d7f0d7'],[.5,blue],[1,'#253a40']]));
  }else{circle(c,x,y,r,'#2e3030',gold,1);bolt(c,x,y,3);}
 }
 // Two astronomical instruments sit under the return lanes, outside the
 // playable ball area. Their celestial bodies are separate Pixi sprites.
 for(const [x,title] of [[350,'LUNAR ATLAS'],[1695,'SOLAR ATLAS']] as const){
  rect(c,x-275,680,550,140,11,'#101b28','#a0804d99',1.4);
  rect(c,x-267,688,534,124,8,'#172431','#675b4b',1);
  label(c,title,x,697,12,ivory,800);
  for(const [rx,ry] of [[85,18],[145,28],[208,38]]){
   c.beginPath();c.ellipse(x,755,rx,ry,0,0,Math.PI*2);c.strokeStyle='#c9ad6b60';c.lineWidth=1.1;c.stroke();
  }
  for(let j=0;j<32;j++){const t=j*Math.PI/16;line(c,x+Math.cos(t)*228,755+Math.sin(t)*43,x+Math.cos(t)*234,755+Math.sin(t)*46,'#9b835b80',1);}
  circle(c,x,755,15,radial(c,x,755,15,[[0,'#ffefbb'],[.45,'#d7a058'],[1,'#674533']]),gold,1);
  if(preview){circle(c,x-84,755,10,'#7eb3b9',ivory,1);circle(c,x+145,755,14,'#b67e52',gold,1);circle(c,x-207,755,8,'#b8c5c6',ivory,1);}
  label(c,'10 HITS / NOVA',x,809,10,gold);
 }
 label(c,'A S T R A L   R E T U R N',1025,826,12,gold);
 for(let y=230;y<755;y+=62){line(c,1985,y+9,2000,y-2,gold,2);line(c,2000,y-2,2015,y+9,gold,2);}
 c.restore();
 for(const x of [-15,w+15])for(let y=60;y<h;y+=120)bolt(c,x,y,4);
 return canvas;
}

/** Small cached spherical textures; orbit motion is applied to sprites only. */
export function orreryPlanetArt(kind:number){
 const {canvas,ctx:c}=surface(100,100,2);
 const x=50,y=50,r=30;
 const colors=kind===0?['#d5f3e7','#5c9b9f','#153b50']:kind===1?['#ffe2aa','#ba8157','#51343c']:['#f5e8d0','#a2adb8','#364657'];
 if(kind===1){c.save();c.translate(x,y);c.rotate(-.25);c.beginPath();c.ellipse(0,0,46,13,0,Math.PI,Math.PI*2);c.strokeStyle='#d3b17e';c.lineWidth=6;c.stroke();c.restore();}
 circle(c,x,y,r,radial(c,x,y,r,[[0,colors[0]],[.44,colors[1]],[1,colors[2]]],-10,-12),'#d0bd9177',1);
 c.save();c.beginPath();c.arc(x,y,r-1,0,Math.PI*2);c.clip();
 for(let j=0;j<5;j++){const yy=30+j*9;c.beginPath();c.moveTo(15,yy);c.bezierCurveTo(35,yy-7,65,yy+9,85,yy-3);c.strokeStyle=kind===0?'#bce3d84a':'#eed6b346';c.lineWidth=3+j%2;c.stroke();}
 c.restore();
 if(kind===1){c.save();c.translate(x,y);c.rotate(-.25);c.beginPath();c.ellipse(0,0,46,13,0,0,Math.PI);c.strokeStyle='#e2c48f';c.lineWidth=5;c.stroke();c.restore();}
 return canvas;
}
