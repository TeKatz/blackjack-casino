import {useEffect,useRef} from 'react';
import {createBallArt} from './billiardsBallArt';
import {getCosmetic} from './billiardsCareer';
import {cueParts,TableFinish} from './billiardsDesigns';
import type {Trick} from './billiardsTricks';
import {WIDTH,HEIGHT,POCKETS} from './billiardsPhysics';
type Kind='hero'|'mode'|'cue'|'table'|'balls'|'trick';
const color=(n:number)=>'#'+n.toString(16).padStart(6,'0');
const cache=new Map<string,HTMLCanvasElement>();
function ball(id:number,style:string){
 const key=style+':'+id;let c=cache.get(key);
 if(!c){c=createBallArt(id,style,240).canvas;cache.set(key,c);}return c;
}
function round(ctx:CanvasRenderingContext2D,x:number,y:number,w:number,h:number,r:number,fill:string|CanvasGradient,stroke?:string,width=1){
 ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke();}
}
function circle(ctx:CanvasRenderingContext2D,x:number,y:number,r:number,fill:string|CanvasGradient,stroke?:string,width=1){
 ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke();}
}
function line(ctx:CanvasRenderingContext2D,x:number,y:number,x2:number,y2:number,stroke:string,width=1){
 ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x2,y2);ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke();
}
function gradient(ctx:CanvasRenderingContext2D,x:number,y:number,w:number,h:number,stops:[number,string][]){
 const g=ctx.createLinearGradient(x,y,x+w,y+h);for(const [at,c] of stops)g.addColorStop(at,c);return g;
}
function drawBall(ctx:CanvasRenderingContext2D,id:number,style:string,x:number,y:number,r:number){
 ctx.save();ctx.translate(x,y);
 ctx.beginPath();ctx.ellipse(3,r*.65,r*.98,r*.55,0,0,Math.PI*2);ctx.fillStyle='#0007';ctx.fill();
 ctx.drawImage(ball(id,style),-r,-r,r*2,r*2);ctx.restore();
}
function drawCue(ctx:CanvasRenderingContext2D,id:string,x:number,y:number,length:number,angle:number,scale:number){
 ctx.save();ctx.translate(x,y);ctx.rotate(angle);
 ctx.lineCap='butt';
 for(const p of cueParts(id)){
  const a=p.from*length,b=p.to*length,w=p.width*scale;
  line(ctx,a,3,b,3,'#0008',w+3);
  const g=gradient(ctx,0,-w/2,0,w,[[0,'#ffffff70'],[.24,color(p.color)],[.67,color(p.color)],[1,'#10100c']]);
  round(ctx,a,-w/2,b-a+.15,w,Math.min(1,(b-a)/2),g);
 }
 ctx.restore();
}
function drawTable(ctx:CanvasRenderingContext2D,id:string,x:number,y:number,w:number,h:number,balls=true){
 const finish=TableFinish[id]??TableFinish.emerald,colors=getCosmetic('table',id).colors;
 const b=w*.055,corner=finish.radius/32*b;
 ctx.save();ctx.translate(x,y);
 ctx.shadowColor='#000a';ctx.shadowBlur=15;ctx.shadowOffsetY=9;
 round(ctx,-b,-b,w+2*b,h+2*b,corner+5,color(finish.frame));ctx.shadowBlur=0;ctx.shadowOffsetY=0;
 round(ctx,-b,-b,w+2*b,h+2*b,corner+5,gradient(ctx,0,-b,0,h+2*b,[[0,color(finish.metal)],[.08,color(finish.frame)],[.5,color(finish.frame)],[.94,color(finish.frame)],[1,color(finish.inset)]]),color(finish.metal),1.2);
 round(ctx,-b*.72,-b*.72,w+b*1.44,h+b*1.44,corner,color(finish.inset),color(finish.metal),.8);
 if(id==='royal'||id.startsWith('slate')||id==='wine'){
  for(const yy of [-b*.82,h+b*.82])for(let i=1;i<12;i++){
   const xx=w*i/12;
   if(id==='wine'){ctx.beginPath();ctx.moveTo(xx-5,yy);ctx.lineTo(xx,yy-3);ctx.lineTo(xx+5,yy);ctx.lineTo(xx,yy+3);ctx.closePath();ctx.strokeStyle=color(finish.metal);ctx.stroke();}
   else round(ctx,xx-5,yy-2,10,4,1,id.startsWith('slate')?'#9ccde9':color(finish.metal));
  }
 }else for(const yy of [-b*.86,h+b*.86])line(ctx,b,yy,w-b,yy,'#e1ba7d',.8);
 round(ctx,-b*.36,-b*.36,w+b*.72,h+b*.72,3,colors[0]);
 const felt=ctx.createRadialGradient(w*.45,h*.4,3,w*.5,h*.5,w*.66);felt.addColorStop(0,colors[1]);felt.addColorStop(.8,colors[0]);felt.addColorStop(1,colors[0]);
 round(ctx,0,0,w,h,1,felt);
 ctx.globalAlpha=.13;for(let i=0;i<60;i++)line(ctx,i*w/60,0,i*w/60,h,'#09211c',.4);ctx.globalAlpha=1;
 const gap=w*.034;
 for(const yy of [0,h]){line(ctx,gap,yy,w/2-gap,yy,'#ede7c5',1);line(ctx,w/2+gap,yy,w-gap,yy,'#ede7c5',1);}
 for(const xx of [0,w])line(ctx,xx,gap,xx,h-gap,'#ede7c5',1);
 for(const xx of [0,w/2,w])for(const yy of [0,h]){circle(ctx,xx,yy,b*.63,'#181a19',color(finish.metal),1);circle(ctx,xx,yy,b*.43,'#020707');}
 for(let i=1;i<8;i++)if(i!==4)for(const yy of [-b*.55,h+b*.55])circle(ctx,i*w/8,yy,1.35,'#ebd3a6');
 if(balls){
  const r=w*.014;
  drawBall(ctx,0,'classic',w*.26,h*.54,r);
  let k=1;for(let row=0;row<4;row++)for(let j=0;j<=row;j++)drawBall(ctx,k++,'classic',w*.7+row*r*1.75,h*.5+(j-row/2)*r*2,r);
 }
 ctx.restore();
}
function paint(ctx:CanvasRenderingContext2D,kind:Kind,design:string,layout?:Trick){
 const w=640,h=340;
 ctx.clearRect(0,0,w,h);
 const bg=ctx.createRadialGradient(w*.65,h*.25,10,w*.55,h*.5,w*.65);bg.addColorStop(0,'#3b5145');bg.addColorStop(.55,'#1c322a');bg.addColorStop(1,'#0a1714');ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
 if(kind==='cue'){
  ctx.save();ctx.translate(320,116);ctx.rotate(-.22);ctx.translate(-260,0);
  drawCue(ctx,design,520,0,520,Math.PI,4.4);ctx.restore();
  // Magnified handle and butt section, with the same decorative bands.
  ctx.save();ctx.beginPath();ctx.rect(70,224,500,78);ctx.clip();drawCue(ctx,design,1020,264,960,Math.PI,5.6);ctx.restore();
  line(ctx,70,214,570,214,'#baa27450');
 }else if(kind==='table'){
  drawTable(ctx,design,70,42,500,250);
  if(design==='slate-animated'){
   for(const yy of [18,316])for(const x of [126,242,398,514]){
    ctx.save();ctx.translate(x,yy);ctx.rotate(Math.PI/4);round(ctx,-10,-10,20,20,3,'#112334','#a1deef',2);round(ctx,-4,-4,8,8,1,'#b1e6f5');ctx.restore();
   }
   for(const yy of [25,309]){line(ctx,85,yy,555,yy,'#64c8dc80',3);line(ctx,85,yy,555,yy,'#c7e9ff',.8);}
  }
 }else if(kind==='balls'){
  const positions=[[1,167,128],[10,288,112],[8,402,137],[0,260,232],[13,384,235]];
  for(const [id,x,y] of positions)drawBall(ctx,id,design,x,y,53);

 }else if(kind==='trick'&&layout){
  const x=52,y=36,tw=536,th=268;drawTable(ctx,'emerald',x,y,tw,th,false);
  const p=POCKETS[layout.pocket];
  circle(ctx,x+p.x/WIDTH*tw,y+p.y/HEIGHT*th,8,'#e3bc69','#fff0bb',2);
  if(layout.zone){const z=layout.zone;circle(ctx,x+z.x/WIDTH*tw,y+z.y/HEIGHT*th,z.r/WIDTH*tw,'#8bdac140','#a9f3de',1.3);}
  for(const b of layout.positions)drawBall(ctx,b.id,'classic',x+b.x/WIDTH*tw,y+b.y/HEIGHT*th,7.3);
 }else if(kind==='mode'){
  if(design==='practice'){
   drawTable(ctx,'emerald',65,38,510,255,false);
   drawBall(ctx,0,'classic',165,200,12);drawBall(ctx,3,'classic',358,114,12);drawBall(ctx,7,'classic',460,210,12);
   ctx.setLineDash([8,6]);line(ctx,165,200,340,122,'#f3e4bb',2);ctx.setLineDash([]);circle(ctx,340,122,12,'#ffffff10','#f3e4bb',1.5);
  }else{
   const nine=design==='nine',ids=nine?[1,2,3,4,9,5,6,7,8]:[1,10,2,11,8,3,4,12,5,13,7,6,15,14,9];
   let k=0;
   for(let row=0;row<5;row++){const n=nine?3-Math.abs(row-2):row+1;for(let j=0;j<n;j++)drawBall(ctx,ids[k++],'classic',215+row*48,170+(j-(n-1)/2)*55,27);}
   drawBall(ctx,0,'classic',100,170,26);drawCue(ctx,'classic',71,170,105,Math.PI,2);
  }
 }else{
  ctx.save();ctx.translate(324,168);ctx.rotate(-.12);ctx.translate(-324,-168);
  drawTable(ctx,'emerald',70,50,510,255);
  drawCue(ctx,'ivory',266,218,285,2.77,2);
  ctx.restore();
  drawBall(ctx,8,'classic',522,230,62);drawBall(ctx,9,'classic',432,255,43);
 }
}
export function PoolArtwork({kind,design,layout}:{kind:Kind;design:string;layout?:Trick}){
 const ref=useRef<HTMLCanvasElement>(null);
 const scale=kind==='hero'?3:kind==='trick'?1.5:2;
 useEffect(()=>{const ctx=ref.current?.getContext('2d');if(ctx){ctx.setTransform(scale,0,0,scale,0,0);ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';paint(ctx,kind,design,layout);}},[kind,design,layout?.index,scale]);
 return <canvas className="billiards-artwork" ref={ref} width={640*scale} height={340*scale} aria-hidden="true"/>;
}
