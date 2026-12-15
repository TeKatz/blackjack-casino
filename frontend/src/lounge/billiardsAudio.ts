import {resumeOptionalAudio,closeOptionalAudio} from '../audio/contextLifecycle';
import type {Impact} from './billiardsPhysics';
type Sound=Impact['kind']|'cue';
export class BilliardsAudio{
 private ctx:AudioContext|null=null;private bus:GainNode|null=null;private noise:AudioBuffer|null=null;private enabled=true;
 setEnabled(v:boolean){this.enabled=v;if(this.ctx&&this.bus)this.bus.gain.setTargetAtTime(v?.42:0,this.ctx.currentTime,.02);}
 arm(){if(!this.enabled)return;try{
  if(!this.ctx){this.ctx=new AudioContext({latencyHint:'interactive'});this.bus=this.ctx.createGain();this.bus.gain.value=.42;this.bus.connect(this.ctx.destination);
   this.noise=this.ctx.createBuffer(1,Math.floor(this.ctx.sampleRate*.24),this.ctx.sampleRate);const data=this.noise.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;}
  resumeOptionalAudio(this.ctx);
 }catch{/* sound is optional */}}
 play(kind:Sound,speed:number,x=500){
  const ctx=this.ctx,bus=this.bus,noise=this.noise;if(!this.enabled||!ctx||!bus||!noise||ctx.state!=='running')return;
  const intensity=Math.min(1,Math.sqrt(Math.max(0,speed)/1800));if(intensity<.07&&kind!=='pocket')return;
  try{
   const now=ctx.currentTime,duration=kind==='pocket'?.19:kind==='rail'?.075:kind==='ball'?.029:.048,level=(kind==='pocket'?.18:.22)*Math.max(.15,intensity);
   const env=ctx.createGain(),pan=ctx.createStereoPanner();pan.pan.value=Math.max(-.8,Math.min(.8,(x/500-1)*.8));env.connect(pan);pan.connect(bus);
   env.gain.setValueAtTime(.0001,now);env.gain.linearRampToValueAtTime(level,now+(kind==='ball'?.0007:.0015));env.gain.exponentialRampToValueAtTime(.0001,now+duration);
   const n=ctx.createBufferSource(),filter=ctx.createBiquadFilter();n.buffer=noise;filter.type='bandpass';filter.frequency.value=kind==='ball'?2450+450*intensity:kind==='cue'?2200:kind==='rail'?620:350;filter.Q.value=kind==='ball'?1.15:.75;n.connect(filter);filter.connect(env);
   const osc=ctx.createOscillator(),tone=ctx.createGain();osc.type=kind==='ball'?'triangle':'sine';osc.frequency.setValueAtTime(kind==='ball'?1170+180*intensity:kind==='cue'?1050:kind==='rail'?180:115,now);osc.frequency.exponentialRampToValueAtTime(kind==='pocket'?55:kind==='rail'?85:kind==='cue'?520:1080+160*intensity,now+duration);tone.gain.value=kind==='ball'?.24:.35;osc.connect(tone);tone.connect(env);
   osc.onended=()=>{n.disconnect();filter.disconnect();osc.disconnect();tone.disconnect();env.disconnect();pan.disconnect();};
   n.start(now);n.stop(now+duration);osc.start(now);osc.stop(now+duration+.01);
  }catch{/* optional device */}}
 dispose(){const ctx=this.ctx;this.ctx=null;this.bus=null;this.noise=null;closeOptionalAudio(ctx);}
}
