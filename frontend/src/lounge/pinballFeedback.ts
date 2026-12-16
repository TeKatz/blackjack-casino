import type {Hit,Machine,TableSpec} from './pinballPhysics';
import {MAX_SPEED,TABLES} from './pinballPhysics';

// Presentation-only event stream. No scoring, impulses, or other physics writes.
export type Signal='idle'|'bumper'|'target'|'sling'|'launch'|'drain'|'boost'|'portal'|'nova';
export type Pulse={x:number;y:number;age:number;life:number;strength:number;kind:Hit['kind'];color:number;angle:number};
type Spark={x:number;y:number;vx:number;vy:number;age:number;life:number;color:number};
export type Feedback={pulses:Pulse[];sparks:Spark[];signal:Signal;signalTime:number;chain:number;chainTime:number;gain:number;gainTime:number;impact:number;lastScore:number;lamps:Record<number,number>;targetMask:number};
export const newFeedback=():Feedback=>({pulses:[],sparks:[],signal:'idle',signalTime:0,chain:0,chainTime:0,gain:0,gainTime:0,impact:0,lastScore:0,lamps:{},targetMask:0});
export const hitColor=(kind:Hit['kind'])=>kind==='boost'?0x64ffe1:kind==='target'?0x9fe5d6:kind==='sling'?0xffa05a:kind==='drain'?0xbba38a:kind==='launch'?0xf1d6a0:kind==='flipper'?0xffdca2:0xffc479;
const scored=(kind:Hit['kind']|Signal):kind is 'bumper'|'sling'|'target'|'boost'|'portal'|'nova'=>kind==='bumper'||kind==='sling'||kind==='target'||kind==='boost'||kind==='portal'||kind==='nova';
const weight=(kind:Hit['kind']|Signal)=>kind==='drain'?5:kind==='nova'?5:kind==='launch'?4:kind==='portal'?4:kind==='boost'?4:kind==='target'?3:kind==='bumper'?2:kind==='sling'?1:0;
export function observeHit(f:Feedback,h:Hit,animate:boolean,table:TableSpec=TABLES.foundry){
 const active=scored(h.kind),strength=Math.max(.15,Math.min(1,h.speed/MAX_SPEED)),color=table.id==='overdrive'?(h.kind==='boost'?(h.x<table.drainX?0x48fff0:0xff68ef):h.kind==='bumper'?(h.x<680?0x40e9ff:h.x<1370?0xc06dff:0xff589f):h.kind==='sling'?0xff52c5:h.kind==='target'?0x70ffb9:h.kind==='launch'?0xd297ff:h.kind==='drain'?0xff567c:hitColor(h.kind)):table.id==='orrery'?(h.kind==='nova'?0xffdf8d:h.kind==='portal'?0x93d9cb:h.kind==='target'?0x9bd5c3:0xf3c77a):hitColor(h.kind);
 if(active){
  f.chain=f.chainTime>0?f.chain+1:1;f.chainTime=1.65;
  f.lamps[h.id]=1;
  if(h.kind==='portal')for(const gate of table.portals??[])f.lamps[gate.id]=1;
  if(h.kind==='target'&&h.id>=301&&h.id<301+table.objects.filter(o=>o.kind==='target').length)f.targetMask|=1<<(h.id-301);
 }
 if(scored(h.kind)||h.kind==='launch'||h.kind==='drain'){
  if(f.signalTime<=0||weight(h.kind)>=weight(f.signal)||active&&scored(f.signal)){f.signal=h.kind;f.signalTime=h.kind==='nova'?1.2:h.kind==='drain'?1.5:h.kind==='launch'?.9:.75;}
  if(h.kind==='drain'){f.chain=0;f.chainTime=0;f.targetMask=0;}
  if(h.kind==='launch')f.targetMask=0;
 }
 if(!animate)return;
 if(h.kind==='wall'||h.kind==='post'){if(strength<.42)return;}
 const object=table.objects.find(o=>o.id===h.id),wall=table.walls.find(w=>w.id===h.id);
 const x=h.kind==='drain'?table.drainX:object?.x??h.x,y=h.kind==='drain'?table.height-34:object?.y??h.y;
 const pad=table.boosters.find(p=>p.id===h.id);
 const angle=pad?Math.atan2(pad.vy,pad.vx):wall?Math.atan2(wall.by-wall.ay,wall.bx-wall.ax):0;
 const wide=table.id==='overdrive';
 const life=h.kind==='nova'?.85:h.kind==='portal'?.8:h.kind==='boost'?.8:h.kind==='drain'?.65:active?(wide?.55:.38):h.kind==='launch'?.42:.18;
 if(f.pulses.length>=(wide?40:24))f.pulses.shift();
 f.pulses.push({x,y,age:0,life,strength,kind:h.kind,color,angle});
 if(h.kind==='portal')for(const gate of table.portals??[])if(gate.id!==h.id)f.pulses.push({x:gate.x,y:gate.y,age:0,life,strength,kind:h.kind,color,angle:gate.exitAngle});
 f.impact=Math.max(f.impact,h.kind==='nova'||h.kind==='boost'?1:(h.kind==='bumper'||h.kind==='sling'||h.kind==='flipper')?strength*.75:0);
 if(!active)return;
 const count=h.kind==='nova'?24:wide?(h.kind==='boost'?24:Math.min(16,6+Math.round(strength*10))):Math.min(8,3+Math.round(strength*5));
 for(let i=0;i<count;i++){
  const a=(h.id*1.73+i*2.399963)+f.chain*.31,velocity=wide?70+strength*200+i*5:42+strength*105+i*4;
  if(f.sparks.length>=(wide||table.id==='orrery'?160:64))f.sparks.shift();
  f.sparks.push({x,y,vx:Math.cos(a)*velocity,vy:Math.sin(a)*velocity,age:0,life:(wide?.33:.20)+((i%3)*.045),color});
 }
}
export function advanceFeedback(f:Feedback,m:Machine,dt:number,animate:boolean){
 if(m.score<f.lastScore){f.lastScore=m.score;f.gain=0;f.gainTime=0;}
 if(m.score>f.lastScore){const delta=m.score-f.lastScore;f.gain=(f.gainTime>0?f.gain:0)+delta;f.gainTime=.8;f.lastScore=m.score;}
 f.signalTime=Math.max(0,f.signalTime-dt);if(f.signalTime===0)f.signal='idle';
 f.chainTime=Math.max(0,f.chainTime-dt);if(f.chainTime===0)f.chain=0;
 f.gainTime=Math.max(0,f.gainTime-dt);if(f.gainTime===0)f.gain=0;
 f.impact=Math.max(0,f.impact-dt*4.5);
 for(const id of Object.keys(f.lamps)){const n=Number(id);f.lamps[n]=Math.max(0,f.lamps[n]-dt*2.8);if(f.lamps[n]===0)delete f.lamps[n];}
 if(!animate){f.pulses.length=0;f.sparks.length=0;f.impact=0;return;}
 for(let i=f.pulses.length-1;i>=0;i--){const p=f.pulses[i];p.age+=dt;if(p.age>=p.life)f.pulses.splice(i,1);}
 for(let i=f.sparks.length-1;i>=0;i--){const p=f.sparks[i];p.age+=dt;if(p.age>=p.life){f.sparks.splice(i,1);continue;}p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=120*dt;}
}
export const signalTitle:Record<Signal,[string,string]>={idle:['Systems ready','Systeme bereit'],bumper:['Coil strike','Spulentreffer'],target:['Target contact','Zielkontakt'],sling:['Sling impulse','Schleuderimpuls'],boost:['OVERCLOCK / SIDE BOOST','OVERCLOCK / SEITENBOOST'],portal:['ASTRAL TRANSIT','ASTRALTRANSIT'],nova:['STELLAR NOVA','STERNEN-NOVA'],launch:['Ignition','Zündung'],drain:['Ball returned','Kugel zurück']};
