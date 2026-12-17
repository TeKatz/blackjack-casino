import {initial,restoreProgress,price,progress,research} from './discovery';
import type {Progress,Start,Project} from './discovery';
import {archive} from './chronicle';
import type {Frame} from './chronicle';
import type {Power,Strike} from './forces';
import {biosphere} from './life';
import {skyState} from './atmosphere';
import {daySeconds} from './atmosphere';
import type {Weather} from './atmosphere';
import {clamp,decode,encode,genesis,globe,landPercent,sculpt} from './terrain';
import type {World,Point,Tool} from './terrain';
import {initialCamera,makePicker,renderer} from './renderer';

export type Status={discovery:Progress;latest?:Frame;automatic:boolean;life:ReturnType<ReturnType<typeof biosphere>["stats"]>;minute:number;seed:number;land:number;sea:number;undo:boolean;redo:boolean;zoom:number;
 spinning:boolean;saved:boolean;failed:boolean};
export type Settings={powerTool?:Power;inspect:boolean;layer:number;weather:Weather;speed:number;tool:Tool;radius:number;power:number;motion:boolean};

export function studio(canvas:HTMLCanvasElement,key:string|undefined,settings:Settings,report:(s:Status)=>void,start:Start={name:'Gaia',creative:true,seed:273}){
 const {points,indices}=globe();
 const pick=makePicker(points,indices);
 let gpu=renderer(canvas,points,indices);
 let world:World|null=null,raw:string|null=null;
 try{if(key){raw=localStorage.getItem(key);world=decode(raw,points.length/3);}}catch{/* Session only. */}
 if(raw&&!world)throw Error('Unreadable world');
 let current=world??genesis(points,start.seed);
 if(!world)current.sea=start.sea??0;
 let discovery=restoreProgress(start,raw?JSON.parse(raw).progress:null);
 const life=biosphere(points,indices);
 life.update(current);
 let nextGroup=0,site=-1;
 const identity=new Float32Array([1,0,0,0,1,0,0,0,1]);
 let saved=!!world,failed=false,land=landPercent(points,current);
 let camera=initialCamera(),spinning=false;
 type Snapshot={progress:Progress;log:string;world:World;bio:string;days:number;clock:number};
 const past:Snapshot[]=[],future:Snapshot[]=[];
 let days=16/24;
 const minute=()=>Math.floor((days%1)*1440);
 let frame=0,last=0,clock=0,dirty=true;
 if(world&&raw){
  const stored=JSON.parse(raw);
  if(typeof stored.bio==='string'&&life.restore(world,stored.bio)){
   if(Number.isFinite(stored.days)&&stored.days>=0)days=stored.days;
   if(Number.isFinite(stored.clock)&&stored.clock>=0)clock=stored.clock;
  }
 }
 const log=archive(points,life);
 log.load(world&&raw?JSON.parse(raw).log:undefined,land);
 let effect:(Strike & {age:number})|undefined;
 let observed=log.time();
 let autosave=0;
 let cursor:Point|null=null,previous:Point|null=null;
 let drag:{id:number;x:number;y:number;orbit:boolean;level:number}|null=null;
 let changingSea=false;
 const status=()=>report({discovery:{...discovery},latest:log.latest(),automatic:log.enabled(),life:life.stats(site),minute:minute(),seed:current.seed,land,sea:current.sea,undo:past.length>0,redo:future.length>0,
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
    if(!changingSea&&(!drag||drag.orbit)){
     const cover=skyState(days,identity,settings.weather,current.seed).cover;
     const steps=Math.ceil(dt*settings.speed/.1);
     let geological=false;
     for(let step=0;step<steps;step++)geological=life.tick(current,dt*settings.speed/steps,cover,discovery.tech.includes("flora")?1.6:1)||geological;
     if(geological){gpu.upload(current);land=landPercent(points,current);}
    }
    if(!drag&&!changingSea&&observed!==log.time())observe();
    autosave+=dt;
    if(autosave>=20&&!changingSea&&!drag)persist();
    if(minute()!==old)status();
   }
   if(effect){
    effect.age+=settings.motion?dt/2.5:1;
    if(effect.age>=1)effect=undefined;
   }
   gpu.draw(camera,current.sea,cursor,settings.radius,clock,days,settings.weather,current,life,settings.layer,changingSea,effect);
   dirty=false;
  }
  if(!frame&&((settings.motion&&settings.speed)||spinning||effect))frame=requestAnimationFrame(tick);
 }
 function resize(){
  const scale=Math.min(devicePixelRatio||1,Math.sqrt(3700000/Math.max(1,canvas.clientWidth*canvas.clientHeight)));
  canvas.width=Math.max(1,Math.round(canvas.clientWidth*scale));
  canvas.height=Math.max(1,Math.round(canvas.clientHeight*scale));refresh();
 }
 function checkpoint(){
  past.push({progress:structuredClone(discovery),world:{...current,heights:current.heights.slice()},bio:life.snapshot(),log:log.save(),days,clock});
  if(past.length>24)past.shift();
  future.length=0;
 }
 function persist(){
  autosave=0;
  saved=false;
  try{if(key){localStorage.setItem(key,JSON.stringify({...JSON.parse(encode(current)),progress:discovery,bio:life.snapshot(),log:log.save(),days,clock}));saved=true;}}catch{/* Keep editing after a quota failure. */}
 }
 function commit(reset=false,restore?:string,historyLog?:string,kind="terrain"){
  life.update(current,reset);
  if(restore)life.restore(current,restore);
  land=landPercent(points,current);
  if(reset){log.load(historyLog,land);observed=log.time();effect=undefined;}
  else {discovery.best.edits++;log.observe(land);log.record(kind,land);}
  progress(discovery,life,log.time());
  persist();
  status();refresh();
 }
 function finish(){
  const seaEdit=changingSea;
  const changed=(drag&&!drag.orbit)||changingSea;
  if(drag&&canvas.hasPointerCapture(drag.id))canvas.releasePointerCapture(drag.id);
  drag=null;previous=null;changingSea=false;
  if(changed)commit(false,undefined,undefined,seaEdit?"sea":"terrain");
 }
 function history(redo=false){
  finish();
  const next=(redo?future:past).pop();
  if(!next)return;
  (redo?past:future).push({progress:discovery,world:current,bio:life.snapshot(),log:log.save(),days,clock});
  discovery=next.progress;current=next.world;days=next.days;clock=next.clock;cursor=null;gpu.upload(current);commit(true,next.bio,next.log);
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
 function strike(kind:Power,site:number,centre:Point,automatic=false){
  const cost=automatic?0:price(discovery,kind);
  if(cost>discovery.essence)return;
  checkpoint();
  discovery.essence-=cost;
  if(!automatic&&!discovery.used.includes(kind))discovery.used.push(kind);
  const event={kind,centre,radius:automatic ? .21 : settings.radius,strength:automatic ? .77 : settings.power};
  life.strike(current,event);
  effect={...event,age:0};
  land=landPercent(points,current);
  log.observe(land);
  progress(discovery,life,log.time());
  log.record(kind,land,automatic?'Auto':'',site);
  gpu.upload(current);persist();status();refresh();
 }
 function observe(){
  observed=log.time();log.observe(land);progress(discovery,life,observed);
  const event=log.natural(current.seed);
  if(event){
   const k=event.site*3;
   strike(event.kind,event.site,[points[k],points[k+1],points[k+2]],true);
  }
 }
 function down(e:PointerEvent){
  if(drag||failed||e.button>2)return;
  finish();canvas.focus({preventScroll:true});spinning=false;status();
  const hit=locate(e);
  if(e.button===0&&hit&&settings.powerTool){
   strike(settings.powerTool,hit.site,hit.centre);return;
  }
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
   if(site!==-1){site=-1;status();}
   const scale=3.1/canvas.clientHeight/Math.pow(camera.zoom,.7);
   camera.yaw+=(e.clientX-drag.x)*scale;
   camera.pitch=clamp(camera.pitch+(e.clientY-drag.y)*scale,-Math.PI/2,Math.PI/2);
   drag.x=e.clientX;drag.y=e.clientY;
  }else if((settings.powerTool||settings.tool!=='orbit'||settings.inspect)&&!spinning){
   const hit=locate(e);
   if(settings.inspect&&site!==(hit?.site??-1)){site=hit?.site??-1;
    if(site>=0&&!discovery.seen.includes(life.zones[site])){
     discovery.seen.push(life.zones[site]);discovery.knowledge+=3;
     progress(discovery,life,log.time());
    }
    status();}
   if(!settings.powerTool&&settings.tool==='orbit')return;
   cursor=hit?.centre??null;
   if(drag&&cursor)paint(cursor);
   if(!cursor)previous=null;
  }else return;
  refresh();
 }
 function leave(){if(!drag){cursor=null;if(site!==-1){site=-1;status();}refresh();}}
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
 window.addEventListener('pagehide',()=>{finish();persist();},opts);
 document.addEventListener('visibilitychange',refresh,opts);
 const observer=new ResizeObserver(resize);
 observer.observe(canvas);
 progress(discovery,life,log.time());
 gpu.upload(current);resize();
 if(!world)persist();
 status();
 return {
  history,resetCamera,zoom,finish,
  save(){finish();persist();status();return saved;},
  buy(id:Project){
   if(research(discovery,id)){progress(discovery,life,log.time());persist();status();}
  },
  timeline:log.frames,
  toggleEvents(){log.toggle();persist();status();},
  locateEvent(pin:number){
   const i=pin*3;
   if(pin<0||i>=points.length)return;
   camera={yaw:-Math.atan2(points[i],points[i+2]),pitch:Math.asin(points[i+1]),zoom:2};
   spinning=false;cursor=null;status();refresh();
  },
  introduce(hunter:boolean){
   const ok=life.fauna.introduce(current,hunter);
   if(ok){log.record("arrival",land);persist();status();refresh();}
   return ok;
  },
  rename(id:number,name:string){life.fauna.rename(id,name);persist();status();},
  visit(id?:number){
   const groups=life.herds.filter(h=>id===undefined||h[0].species===id);
   if(!groups.length)return;
   const i=groups[nextGroup++%groups.length][0].at*3;
   camera={yaw:-Math.atan2(points[i],points[i+2]),pitch:Math.asin(points[i+1]),zoom:9};
   spinning=false;cursor=null;status();refresh();
  },
  advance(){
   finish();
   const cover=skyState(days,identity,settings.weather,current.seed).cover;
   for(let i=0;i<20;i++)life.tick(current,.15,cover,discovery.tech.includes("flora")?1.6:1);
   gpu.upload(current);land=landPercent(points,current);
   observe();
   status();refresh();
  },
  setMinute(value:number){
   days=Math.floor(days)+(clamp(value,0,1439)+.01)/1440;
   status();refresh();
  },
  configure(next:Settings){
   if(next.tool!==settings.tool||next.powerTool!==settings.powerTool){finish();cursor=null;spinning=false;status();}
   settings=next;refresh();
  },
  spin(){spinning=!spinning;cursor=null;status();refresh();},
  sea(value:number){
   if(!changingSea){finish();checkpoint();changingSea=true;}
   current.sea=clamp(value,-.1,.1);
   land=landPercent(points,current);status();refresh();
  },
  generate(seed:number,name=discovery.name,creative=discovery.creative,sea=0){
   finish();checkpoint();discovery=initial({seed,name,creative});current=genesis(points,seed);current.sea=sea;days=16/24;clock=0;
   resetCamera();gpu.upload(current);commit(true);
  },
  dispose(){
   events.abort();observer.disconnect();finish();persist();
   cancelAnimationFrame(frame);gpu.dispose();
  }
 };
}
