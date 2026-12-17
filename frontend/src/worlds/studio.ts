import {daySeconds} from './atmosphere';
import type {Weather} from './atmosphere';
import {clamp,decode,encode,genesis,globe,landPercent,sculpt} from './terrain';
import type {World,Point,Tool} from './terrain';
import {initialCamera,makePicker,renderer} from './renderer';

export type Status={minute:number;seed:number;land:number;sea:number;undo:boolean;redo:boolean;zoom:number;
 spinning:boolean;saved:boolean;failed:boolean};
export type Settings={weather:Weather;speed:number;tool:Tool;radius:number;power:number;motion:boolean};

export function studio(canvas:HTMLCanvasElement,key:string|undefined,settings:Settings,report:(s:Status)=>void){
 const {points,indices}=globe();
 const pick=makePicker(points,indices);
 let gpu=renderer(canvas,points,indices);
 let world:World|null=null;
 try{if(key)world=decode(localStorage.getItem(key),points.length/3);}catch{/* Session only. */}
 let current=world??genesis(points,273);
 let saved=!!world,failed=false,land=landPercent(points,current);
 let camera=initialCamera(),spinning=false;
 const past:World[]=[],future:World[]=[];
 let days=16/24;
 const minute=()=>Math.floor((days%1)*1440);
 let frame=0,last=0,clock=0,dirty=true;
 let cursor:Point|null=null,previous:Point|null=null;
 let drag:{id:number;x:number;y:number;orbit:boolean;level:number}|null=null;
 let changingSea=false;
 const status=()=>report({minute:minute(),seed:current.seed,land,sea:current.sea,undo:past.length>0,redo:future.length>0,
  zoom:camera.zoom,spinning,saved,failed});
 function refresh(){
  dirty=true;
  if(!frame&&!failed&&!document.hidden)frame=requestAnimationFrame(tick);
 }
 function tick(now:number){
  frame=0;
  if(failed||document.hidden)return;
  if(dirty||now-last>=32){
   const dt=Math.min(.06,(now-last)/1000);
   last=now;
   if(spinning)camera.yaw+=dt*.08;
   if(settings.motion&&settings.speed){
    const old=minute();
    days+=dt*settings.speed/daySeconds;
    clock+=dt*Math.sqrt(settings.speed);
    if(minute()!==old)status();
   }
   gpu.draw(camera,current.sea,cursor,settings.radius,clock,days,settings.weather,current.seed);
   dirty=false;
  }
  if((settings.motion&&settings.speed)||spinning)frame=requestAnimationFrame(tick);
 }
 function resize(){
  const scale=Math.min(devicePixelRatio||1,Math.sqrt(3700000/Math.max(1,canvas.clientWidth*canvas.clientHeight)));
  canvas.width=Math.max(1,Math.round(canvas.clientWidth*scale));
  canvas.height=Math.max(1,Math.round(canvas.clientHeight*scale));refresh();
 }
 function checkpoint(){
  past.push({...current,heights:current.heights.slice()});
  if(past.length>24)past.shift();
  future.length=0;
 }
 function commit(){
  saved=false;
  try{if(key){localStorage.setItem(key,encode(current));saved=true;}}catch{/* Keep editing after a quota failure. */}
  land=landPercent(points,current);
  status();refresh();
 }
 function finish(){
  const changed=(drag&&!drag.orbit)||changingSea;
  if(drag&&canvas.hasPointerCapture(drag.id))canvas.releasePointerCapture(drag.id);
  drag=null;previous=null;changingSea=false;
  if(changed)commit();
 }
 function history(redo=false){
  finish();
  const next=(redo?future:past).pop();
  if(!next)return;
  (redo?past:future).push(current);
  current=next;cursor=null;gpu.upload(current);commit();
 }
 function resetCamera(){
  camera=initialCamera();cursor=null;spinning=false;status();refresh();
 }
 function zoom(factor:number){
  camera.zoom=clamp(camera.zoom*factor,.75,9);
  cursor=null;status();refresh();
 }
 function wheel(e:WheelEvent){
  e.preventDefault();
  if(!drag)zoom(Math.exp(-clamp(e.deltaY,-150,150)*.0015));
 }
 function locate(e:PointerEvent){
  const r=canvas.getBoundingClientRect();
  return pick(current,camera,canvas.width/canvas.height,(e.clientX-r.left)*2/r.width-1,1-(e.clientY-r.top)*2/r.height);
 }
 function paint(point:Point){
  const from=previous??point;
  const length=Math.hypot(point[0]-from[0],point[1]-from[1],point[2]-from[2]);
  const step=settings.radius*.22;
  if(previous&&length<step)return;
  const count=Math.max(1,Math.floor(length/step));
  for(let i=1;i<=count;i++){
   const t=i/count;
   const x=from[0]+(point[0]-from[0])*t,y=from[1]+(point[1]-from[1])*t,z=from[2]+(point[2]-from[2])*t;
   const r=Math.hypot(x,y,z)||1;
   sculpt(points,current,[x/r,y/r,z/r],settings.tool,settings.radius,settings.power,drag!.level);
  }
  previous=point;gpu.upload(current);refresh();
 }
 function down(e:PointerEvent){
  if(drag||failed||e.button>2)return;
  finish();canvas.focus({preventScroll:true});spinning=false;status();
  const hit=locate(e);
  const orbit=e.button!==0||settings.tool==='orbit'||!hit;
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,orbit,level:hit?.level??0};
  canvas.setPointerCapture(e.pointerId);
  cursor=null;
  if(!orbit&&hit){
   checkpoint();cursor=hit.centre;paint(cursor);
  }
  refresh();
 }
 function move(e:PointerEvent){
  if(failed||(drag&&drag.id!==e.pointerId))return;
  if(drag?.orbit){
   const scale=3.1/canvas.clientHeight/Math.pow(camera.zoom,.7);
   camera.yaw+=(e.clientX-drag.x)*scale;
   camera.pitch=clamp(camera.pitch+(e.clientY-drag.y)*scale,-Math.PI/2,Math.PI/2);
   drag.x=e.clientX;drag.y=e.clientY;
  }else if(settings.tool!=='orbit'&&!spinning){
   cursor=locate(e)?.centre??null;
   if(drag&&cursor)paint(cursor);
   if(!cursor)previous=null;
  }else return;
  refresh();
 }
 function leave(){if(!drag){cursor=null;refresh();}}
 function up(e:PointerEvent){if(drag?.id===e.pointerId)finish();}
 function lose(event:Event){event.preventDefault();finish();failed=true;status();}
 function restore(){
  try{gpu=renderer(canvas,points,indices);gpu.upload(current);failed=false;refresh();}catch{failed=true;}
  status();
 }
 const events=new AbortController(),opts={signal:events.signal};
 canvas.addEventListener('pointerdown',down,opts);
 canvas.addEventListener('pointermove',move,opts);
 canvas.addEventListener('pointerleave',leave,opts);
 canvas.addEventListener('pointerup',up,opts);
 canvas.addEventListener('pointercancel',up,opts);
 canvas.addEventListener('lostpointercapture',up,opts);
 canvas.addEventListener('contextmenu',e=>e.preventDefault(),opts);
 canvas.addEventListener('wheel',wheel,{...opts,passive:false});
 canvas.addEventListener('webglcontextlost',lose,opts);
 canvas.addEventListener('webglcontextrestored',restore,opts);
 window.addEventListener('blur',finish,opts);
 document.addEventListener('visibilitychange',refresh,opts);
 const observer=new ResizeObserver(resize);
 observer.observe(canvas);
 gpu.upload(current);resize();
 status();
 return {
  history,resetCamera,zoom,finish,
  setMinute(value:number){
   days=Math.floor(days)+(clamp(value,0,1439)+.01)/1440;
   status();refresh();
  },
  configure(next:Settings){
   if(next.tool!==settings.tool){finish();cursor=null;spinning=false;status();}
   settings=next;refresh();
  },
  spin(){spinning=!spinning;cursor=null;status();refresh();},
  sea(value:number){
   if(!changingSea){finish();checkpoint();changingSea=true;}
   current.sea=clamp(value,-.1,.1);
   land=landPercent(points,current);status();refresh();
  },
  generate(seed:number){
   finish();checkpoint();current=genesis(points,seed);
   resetCamera();gpu.upload(current);commit();
  },
  dispose(){
   events.abort();observer.disconnect();finish();
   cancelAnimationFrame(frame);gpu.dispose();
  }
 };
}
