// Original procedural art and simulation for the Midnight Valley visual prototype.
export type CropKind='carrot'|'tomato'|'pumpkin'|'sunflower'|'cabbage';
export type Plot={x:number;z:number;kind:CropKind|null;stage:number;wet:boolean};
export const crops:readonly CropKind[]=['carrot','tomato','pumpkin','sunflower','cabbage'];
export const cropNames:Record<CropKind,[string,string]>={carrot:['Carrot','Karotte'],tomato:['Tomato','Tomate'],pumpkin:['Pumpkin','Kürbis'],sunflower:['Sunflower','Sonnenblume'],cabbage:['Cabbage','Kohl']};
export const initialPlots=():Plot[]=>Array.from({length:20},(_,i)=>({x:8+i%5,z:9+Math.floor(i/5),kind:i<15?crops[i%5]:null,stage:i<15?1+Math.floor(i/5):0,wet:false}));
export function nextDay(plots:readonly Plot[]):Plot[]{return plots.map(p=>({...p,stage:p.kind&&p.wet?Math.min(4,p.stage+1):p.stage,wet:false}));}
export function tendPlot(p:Plot,tool:'seed'|'water'|'harvest',kind:CropKind):{plot:Plot;harvested:boolean}{
 if(tool==='seed'&&!p.kind)return {plot:{...p,kind,stage:0},harvested:false};
 if(tool==='water'&&p.kind)return {plot:{...p,wet:true},harvested:false};
 if(tool==='harvest'&&p.kind&&p.stage===4)return {plot:{...p,kind:null,stage:0,wet:false},harvested:true};
 return {plot:p,harvested:false};
}
export function project(x:number,z:number,y=0):[number,number]{return [(x-z)*28,(x+z)*14-y];}
export function unproject(x:number,y:number):[number,number]{return [x/56+y/28,y/28-x/56];}
export function walkable(x:number,z:number):boolean{return x>.35&&z>.35&&x<17.65&&z<17.65&&!(x>2.65&&x<7.35&&z>2.65&&z<6.35)&&!(x>12.65&&x<17.35&&z>1.65&&z<6.35);}
export type WorldView={x:number;z:number;zoom:number;hour:number;time:number;rain:boolean;motion:boolean;plots:readonly Plot[];player:{x:number;z:number;moving:boolean;direction:number};selected:Plot|null};
type Point=[number,number];
const noise=(x:number,z:number)=>{const a=Math.sin(x*127.1+z*311.7)*43758.5453;return a-Math.floor(a);};
export function drawValley(c:CanvasRenderingContext2D,w:number,h:number,v:WorldView){
 const bg=c.createLinearGradient(0,0,0,h);bg.addColorStop(0,'#243b43');bg.addColorStop(1,'#789080');c.fillStyle=bg;c.fillRect(0,0,w,h);
 c.save();c.translate(w/2,h*.48);c.scale(v.zoom,v.zoom);const center=project(v.x,v.z);c.translate(-center[0],-center[1]);
 const P=project;
 function poly(points:Point[],color:string,stroke?:string){c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fillStyle=color;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=.65;c.stroke();}}
 function line(a:Point,b:Point,color:string,width=1){c.beginPath();c.moveTo(...a);c.lineTo(...b);c.strokeStyle=color;c.lineWidth=width;c.lineCap='round';c.stroke();}
 function oval(x:number,y:number,rx:number,ry:number,color:string){c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fillStyle=color;c.fill();}
 function tile(x:number,z:number,color:string,y=0){poly([P(x,z,y),P(x+1,z,y),P(x+1,z+1,y),P(x,z+1,y)],color);}
 function block(x:number,z:number,dx:number,dz:number,height:number,top:string,left:string,right:string,base=0){
  poly([P(x,z+dz,base),P(x+dx,z+dz,base),P(x+dx,z+dz,base+height),P(x,z+dz,base+height)],left);
  poly([P(x+dx,z,base),P(x+dx,z+dz,base),P(x+dx,z+dz,base+height),P(x+dx,z,base+height)],right);
  poly([P(x,z,base+height),P(x+dx,z,base+height),P(x+dx,z+dz,base+height),P(x,z+dz,base+height)],top);
 }
 const greens=['#7b9b61','#829f65','#78965d','#86a26a','#75945b'];
 for(let z=0;z<18;z++)for(let x=0;x<18;x++){
  const n=noise(x,z),water=x>=13&&x<=16&&z>=2&&z<=5;
  const path=(x===5&&z>=6)||(z===7&&x>=5&&x<=13)||(x===13&&z>=6&&z<=9);
  if(x===17||z===17)block(x,z,1,1,0,greens[0],'#55744d','#486748',-9);
  tile(x,z,water?'#4c8791':path?['#c3ab80','#c9b188','#bda47b'][Math.floor(n*3)]:greens[Math.floor(n*5)]);
  const [a,b]=P(x+.48,z+.48);
  if(water){const wave=v.motion?Math.sin(v.time*1.5+x+z)*4:0;line([a-13+wave,b],[a+9+wave,b],'#83b9b6',1.3);line([a-4,b+5],[a+8,b+5],'#396f7c',1);}
  else if(!path&&n>.55){line([a,b+3],[a-2,b-2],'#537d4a');line([a,b+3],[a+3,b-4],'#a2b67a');if(n>.92)oval(a+3,b-4,2,1.8,'#f4dda1');}
 }
 const objects:{depth:number;draw:()=>void}[]=[];
 const add=(depth:number,draw:()=>void)=>objects.push({depth,draw});
 function tree(x:number,z:number,seed:number){
  const [a,b]=P(x,z);const sway=v.motion?Math.sin(v.time*1.2+seed)*2:0;
  oval(a+5,b+3,23,10,'#38543c55');block(x-.11,z-.11,.22,.22,29,'#bc9561','#886144','#674b37');
  const colors=['#456e4e','#5b8657','#779b60','#96af6b'];
  for(let i=0;i<6;i++){const u=noise(seed,i),q=noise(i,seed);oval(a+(u-.5)*36+sway,b-39+(q-.5)*25,17+q*7,15+u*5,colors[i%4]);}
  oval(a-5+sway,b-52,16,10,'#a8bd7444');
 }
 [[1,2],[1,6],[1.5,10],[2,15],[4,16],[7,16],[10,16],[15,15],[16,12],[16,8],[12,1],[9,1],[7,1],[16,1]].forEach(([x,z],i)=>add(x+z,()=>tree(x,z,i+1)));
 add(13,()=>{
  const x=3,z=3,dx=4,dz=3,H=49;
  block(x-.13,z-.13,dx+.26,dz+.26,5,'#c7b59b','#8b8b79','#797a68');
  block(x,z,dx,dz,H,'#f2dfb6','#e1bf90','#b9916c',5);
  for(let i=0;i<5;i++){line(P(x,z+dz,10+i*8),P(x+dx,z+dz,10+i*8),'#bc986b',.8);line(P(x+dx,z,10+i*8),P(x+dx,z+dz,10+i*8),'#987655',.8);}
  const roof=H+5,peak=roof+32;
  poly([P(x-.3,z-.3,roof),P(x+dx/2,z-.3,peak),P(x+dx/2,z+dz+.3,peak),P(x-.3,z+dz+.3,roof)],'#a45f4d','#70463c');
  poly([P(x+dx/2,z-.3,peak),P(x+dx+.3,z-.3,roof),P(x+dx+.3,z+dz+.3,roof),P(x+dx/2,z+dz+.3,peak)],'#854638','#623d34');
  poly([P(x-.3,z+dz+.3,roof),P(x+dx/2,z+dz+.3,peak),P(x+dx+.3,z+dz+.3,roof)],'#d9ba8a','#8e6549');
  for(let i=0;i<7;i++){const zz=z-.3+i*.55;line(P(x-.3,zz,roof),P(x+dx/2,zz,peak),'#bd7860',1);line(P(x+dx/2,zz,peak),P(x+dx+.3,zz,roof),'#ab6651',1);}
  block(5.8,3.8,.42,.45,23,'#c4b8a4','#8d8275','#70645c',roof+14);
  const front=(a:number,b:number,y:number,k:number,col:string)=>poly([P(a,z+dz+.015,y),P(b,z+dz+.015,y),P(b,z+dz+.015,k),P(a,z+dz+.015,k)],col);
  front(4.65,5.45,5,39,'#765344');front(4.76,5.33,9,35,'#9b7952');oval(...P(5.2,z+dz+.02,22),1.9,1.9,'#e5bf74');
  for(const a of [3.45,5.9]){front(a,a+.65,22,42,'#745643');front(a+.07,a+.58,25,39,'#f6d590');line(P(a+.32,z+dz+.03,25),P(a+.32,z+dz+.03,39),'#8e7357',1.5);}
  block(4.5,6.03,1.1,.48,5,'#cdb28b','#927653','#82664a');
 });
 for(const p of v.plots){
  tile(p.x,p.z,p.wet?'#694d3e':'#926c4e');
  for(let i=1;i<=3;i++)line(P(p.x+.12,p.z+i*.23),P(p.x+.88,p.z+i*.23),p.wet?'#493b35':'#6d4d39',1.6);
  if(v.selected?.x===p.x&&v.selected.z===p.z)poly([P(p.x,p.z),P(p.x+1,p.z),P(p.x+1,p.z+1),P(p.x,p.z+1)],'#f5e5ad25','#fff0bc');
  add(p.x+p.z+1,()=>{
   if(!p.kind)return;
   const [a,b]=P(p.x+.5,p.z+.5);const s=p.stage;const sway=v.motion?Math.sin(v.time*2+p.x)*1.5:0;
   if(s===0){oval(a,b,3,1.8,'#e0c48d');return;}
   const height=6+s*5;
   oval(a,b+2,12,5,'#332f273a');
   if(p.kind==='cabbage'){for(let i=0;i<6;i++){const ang=i*Math.PI/3;oval(a+Math.cos(ang)*s*2,b-5+Math.sin(ang)*s*1.5,3+s*2,3+s,'#659b55');}oval(a,b-6,3+s*1.8,3+s*1.5,'#a6bd72');return;}
   line([a,b],[a+sway,b-height],'#426d39',2);
   for(let i=0;i<s+1;i++){const yy=b-3-i*4;oval(a-3+sway,yy-2,4+s,2.4,'#598a43');oval(a+4+sway,yy-4,4+s,2.5,'#86a957');}
   if(s>=3){const ripe=s===4;
    if(p.kind==='tomato'){for(let i=0;i<3;i++){oval(a+(i-1)*6+sway,b-8-i*4,4,4,ripe?'#c95444':'#a2af64');oval(a+(i-1)*6-1+sway,b-9-i*4,1.3,1.3,'#f2ba8b');}}
    if(p.kind==='pumpkin'){oval(a,b-3,ripe?12:7,ripe?8:5,ripe?'#dc914b':'#9fa555');oval(a-3,b-4,3,6,'#edac60');line([a,b-9],[a+2,b-13],'#54723e',2);}
    if(p.kind==='carrot'){poly([[a-4,b-4],[a+4,b-4],[a+1,b+3]],ripe?'#f0a45b':'#c6ad72');}
    if(p.kind==='sunflower'){for(let i=0;i<9;i++){const ang=i*Math.PI*2/9;oval(a+sway+Math.cos(ang)*7,b-height+Math.sin(ang)*7,3.5,3.5,ripe?'#f2c65c':'#d8bd76');}oval(a+sway,b-height,5,5,'#805d39');}
   }
  });
 }
 for(let x=8;x<13;x++)add(x+8,()=>{block(x+.1,7.8,.14,.14,13,'#c4a277','#a5825d','#806344');line(P(x+.17,7.87,8),P(x+1.12,7.87,8),'#ae9067',3);});
 add(v.player.x+v.player.z,()=>{
  const [a,b]=P(v.player.x,v.player.z);const step=v.player.moving&&v.motion?Math.sin(v.time*15)*3:0;
  oval(a,b+2,9,4,'#263d3270');
  line([a-3,b-10],[a-4+step,b-1],'#48536a',4);line([a+3,b-10],[a+4-step,b-1],'#48536a',4);
  oval(a-4+step,b-1,3.5,2,'#674c3c');oval(a+4-step,b-1,3.5,2,'#674c3c');
  oval(a,b-15,8,10,'#e6bb7c');oval(a,b-14,6,8,'#597b78');
  line([a-7,b-19],[a-8-step,b-10],'#e8c1a0',4);line([a+7,b-19],[a+8+step,b-10],'#e8c1a0',4);
  oval(a,b-29,8,9,'#edc3a0');oval(a,b-35,9,5,'#8e5e3e');oval(a,b-35,12,3,'#caa46a');oval(a,b-39,7,5,'#d7b67c');
  const side=Math.cos(v.player.direction)*2;oval(a+side-2,b-29,1,1.4,'#4b403c');oval(a+side+2,b-29,1,1.4,'#4b403c');
 });
 objects.sort((a,b)=>a.depth-b.depth).forEach(o=>o.draw());c.restore();
 const night=Math.max(0,Math.min(.62,(Math.abs(v.hour-12)-5)/9));
 if(night>0){c.fillStyle='rgba(25,36,81,'+night+')';c.fillRect(0,0,w,h);}
 if(v.hour>=16&&v.hour<20){c.fillStyle='rgba(244,161,99,.09)';c.fillRect(0,0,w,h);}
 if(v.rain){c.fillStyle='#455a7325';c.fillRect(0,0,w,h);for(let i=0;i<120;i++){const x=noise(i,9)*w,y=(noise(i,5)*h+(v.motion?v.time*300:0))%h;line([x,y],[x-6,y+14],'#d2e7ec55',1);}}
}
