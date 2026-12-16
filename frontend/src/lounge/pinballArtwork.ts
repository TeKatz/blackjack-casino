import {WIDTH,HEIGHT,RADIUS,WALLS,OBJECTS,TABLES} from './pinballPhysics';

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
export function overdrivePlayfield(){
 const table=TABLES.overdrive,{width:w,height:h}=table;
 const {canvas,ctx:c}=surface(w+50,h+50,2);c.translate(25,25);
 rect(c,-24,-24,w+48,h+48,25,grad(c,-24,-24,w+24,h+24,[[0,'#2d4561'],[.18,'#11192b'],[.52,'#443a60'],[.8,'#17243a'],[1,'#42677c']]),'#9ebed6',1.6);
 rect(c,-16,-16,w+32,h+32,18,grad(c,0,-16,0,h+16,[[0,'#828fae'],[.025,'#303a55'],[.06,'#152033'],[.95,'#222c43'],[.985,'#6b8fa6'],[1,'#171c2d']]),'#0a101d',1.5);
 rect(c,-8,-8,w+16,h+16,12,'#080e1a','#54acc5',1.2);
 rect(c,0,0,w,h,9,grad(c,0,0,w,h,[[0,'#101e38'],[.4,'#13283a'],[.64,'#201e39'],[1,'#101828']]));
 c.save();c.beginPath();c.roundRect(0,0,w,h,9);c.clip();
 const nebula=radial(c,730,340,640,[[0,'#2a779a45'],[.38,'#4e438d30'],[1,'#3a408800']]);c.fillStyle=nebula;c.fillRect(0,0,w,h);
 // Recessed, screen-printed circuit paths and a wide turbine motif.
 let seed=38155;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 for(let i=0;i<5200;i++){const x=random()*w,y=random()*h;c.fillStyle=i%2?'#a1cfff07':'#00000012';c.fillRect(x,y,3+random()*17,.55);}
 for(let i=0;i<6;i++){
  const y=125+i*100;line(c,28,y,1365,y,'#7294c210',1,'butt');
  line(c,28,y+3,1365,y+3,'#060c1a55',1,'butt');
 }
 for(const x of [300,730,1150]){
  for(const r of [112,153,196])circle(c,x,355,r,'#00000000','#7a9cd820',1.5);
  for(let i=0;i<12;i++){
   const a=i*Math.PI/6;line(c,x+Math.cos(a)*167,355+Math.sin(a)*167,x+Math.cos(a)*187,355+Math.sin(a)*187,'#8dcad030',2,'butt');
  }
 }
 for(const x of [68,1330])for(let i=0;i<6;i++){
  rect(c,x-13,159+i*58,26,34,4,'#0c182b','#577d973b',1);
  for(let j=0;j<4;j++)line(c,x-7,165+i*58+j*6,x+7,165+i*58+j*6,'#82c4d84a',1.5,'butt');
 }
 // Silkscreened luminous circuit branches stay underneath the moving ball.
 for(const side of [-1,1])for(let i=0;i<4;i++){
  const x=730+side*(230+i*75),y=440+i*35;
  line(c,x,y,x+side*80,y,'#6fcadc38',2,'butt');
  line(c,x+side*80,y,x+side*130,y+58,'#6fcadc38',2,'butt');
  circle(c,x,y,3,'#76cad65c');
 }
 c.save();c.translate(730,617);
 poly(c,[[-132,-46],[-96,-68],[96,-68],[132,-46],[113,43],[0,77],[-113,43]],'#0c1a2cbb','#6988b475',2);
 poly(c,[[-41,-45],[3,-45],[-7,-10],[34,-10],[-14,43],[-5,7],[-34,7]],grad(c,-40,-40,40,40,[[0,'#a8f4ec'],[.5,'#61c3d6'],[1,'#9979d4']]));
 label(c,'OVERDRIVE',0,35,23,'#d7e9f4',800);label(c,'MIDNIGHT CIRCUIT / 02',0,56,10,'#8da9c9',600);c.restore();
 rect(c,157,37,1150,30,5,'#0d1626aa','#6da3be66',1);
 label(c,'RESONANCE GRID    /    EIGHT CONTACT STATIONS',730,52,15,'#a8e0ec',700);
 for(const [i,o] of table.objects.filter(o=>o.kind==='target').entries()){
  rect(c,o.x-23,72,46,49,6,'#101b30','#699ab86b',1);
  label(c,String(i+1).padStart(2,'0'),o.x,110,10,'#a9c5e5');
 }
 // Shooter, lower return mouth and the under-ramp decorative bays.
 const sx=table.shooter.x;
 rect(c,sx-28,176,56,h-210,6,grad(c,sx-28,0,sx+28,0,[[0,'#09101e'],[.12,'#668caa'],[.3,'#24394d'],[.7,'#18283a'],[.9,'#627eae'],[1,'#0a1422']]),'#0b1424',1);
 for(let y=220;y<720;y+=62)poly(c,[[sx-14,y+13],[sx,y],[sx+14,y+13],[sx+14,y+19],[sx,y+6],[sx-14,y+19]],'#78d8ea62');
 rect(c,sx-21,table.shooter.y-36,42,71,5,'#101e30','#84b9d1',1);
 const dx=table.drainX;
 rect(c,dx-102,h-54,204,54,4,grad(c,0,h-54,0,h,[[0,'#050a12'],[.7,'#111c2c'],[1,'#040810']]),'#6387ad',1.2);
 label(c,'RETURN',dx,h-16,14,'#8cb8d0');
 for(const [x,y,ww] of [[45,680,345],[1040,680,290]]){
  plate(c,x,y+34,ww,94);for(let i=0;i<10;i++)rect(c,x+16+i*(ww-32)/10,y+65,(ww-32)/10-6,32,3,'#0a1726','#405878',.8);
 }
 for(const w of table.walls.filter(w=>w.kind==='sling')){
  const left=w.ax<w.bx;
  const third=[w.ax+(left?-2:2),w.by-18];
  const points=[[w.ax,w.ay],[w.bx,w.by],third];
  poly(c,points.map(([x,y])=>[x+3,y+5]),'#030912aa');
  poly(c,points,grad(c,w.ax,w.ay,w.bx,w.by,[[0,'#7899b8'],[.25,'#385976'],[.64,'#55416f'],[1,'#172c45']]),'#89cbe0',1.5);
  for(const [x,y] of points)bolt(c,x,y,2.6);
 }
 for(const w of table.walls){
  line(c,w.ax,w.ay+3,w.bx,w.by+3,'#020812bb',w.r*2+5);
  line(c,w.ax,w.ay,w.bx,w.by,w.kind==='sling'?'#19263c':'#111a2b',w.r*2+1);
  line(c,w.ax,w.ay,w.bx,w.by,w.kind==='sling'?'#64b5ca':'#8ba4ba',Math.max(1,w.r*2-2));
  line(c,w.ax,w.ay-1,w.bx,w.by-1,'#d9f3fb',1.2);
 }
 for(const o of table.objects){
  const {x,y,r}=o;
  if(o.kind==='bumper'){
   circle(c,x+3,y+6,r+7,'#020716b0');circle(c,x,y,r+5,'#17263b','#779fbf',1.2);
   circle(c,x,y,r,grad(c,x-r,y-r,x+r,y+r,[[0,'#dde4ed'],[.32,'#7c99b1'],[.7,'#2b3c58'],[1,'#18243a']]),'#c0dbea',1.3);
   circle(c,x,y,r-5,'#112335','#6dd3e7',2);
   for(let i=0;i<16;i++){const a=i*Math.PI/8;line(c,x+Math.cos(a)*(r-11),y+Math.sin(a)*(r-11),x+Math.cos(a)*(r-7),y+Math.sin(a)*(r-7),'#8edce9',1.6);}
   circle(c,x,y,r-14,radial(c,x,y,r-14,[[0,'#c7ffff'],[.42,'#498da7'],[.77,'#594e96'],[1,'#202d4d']],-4,-4),'#9fe4f1',1.1);
   label(c,String(o.id-200),x,y,12,'#102b42',800);
  }else if(o.kind==='target'){
   circle(c,x+1,y+3,r+2,'#030815aa');circle(c,x,y,r,'#748ca6','#cee1ed',1.1);
   circle(c,x,y,r-4,radial(c,x,y,r-4,[[0,'#bcf5f4'],[.5,'#5ca5b9'],[1,'#384a70']],-2,-2));
  }else{circle(c,x+1,y+3,r+2,'#060a16aa');circle(c,x,y,r,radial(c,x,y,r,[[0,'#e0edf5'],[.5,'#8095ad'],[1,'#26334a']],-2,-2),'#c3d6e5',1);bolt(c,x,y,3);}
 }
 c.restore();
 for(const x of [-19,w+19])for(let y=38;y<h-16;y+=100)bolt(c,x,y,3.7);
 for(const x of [-12,w+12])line(c,x,55,x,h-55,'#8edbea80',1.3,'butt');
 return canvas;
}
export function overdriveFlipper(){
 const {canvas,ctx:c}=surface(130,32,3);c.translate(16,16);
 line(c,0,0,98,0,'#151c2d',20);
 line(c,0,0,98,0,grad(c,0,-9,0,9,[[0,'#bbd7e6'],[.25,'#72859e'],[.65,'#354159'],[1,'#172035']]),18);
 line(c,0,0,98,0,grad(c,0,-6,0,6,[[0,'#b4eff3'],[.35,'#67acbf'],[.7,'#46679a'],[1,'#493f7f']]),12);
 line(c,9,-4,91,-4,'#d9f7ff',1.3);line(c,14,4,90,4,'#253555',1);
 for(let x=28;x<77;x+=7)line(c,x,-2,x+4,2,'#292d59',1.3);
 circle(c,0,0,6.6,grad(c,-6,-6,6,6,[[0,'#e5f4fb'],[.5,'#94adc1'],[1,'#43536e']]),'#303c56',1);
 bolt(c,0,0,3.3);circle(c,98,0,3,'#bdedf1','#4d7695',1);return canvas;
}
