import {resumeOptionalAudio,closeOptionalAudio} from '../audio/contextLifecycle';
import type {Hit} from './pinballPhysics';
type Sound=Hit['kind']|'coil';
export class PinballAudio{
 private ctx:AudioContext|null=null;private bus:GainNode|null=null;private noise:AudioBuffer|null=null;private enabled=true;
 setEnabled(v:boolean){this.enabled=v;if(this.ctx&&this.bus)this.bus.gain.setTargetAtTime(v?.32:0,this.ctx.currentTime,.02);}
 arm(){if(!this.enabled)return;try{if(!this.ctx){this.ctx=new AudioContext({latencyHint:'interactive'});this.bus=this.ctx.createGain();this.bus.gain.value=.32;this.bus.connect(this.ctx.destination);this.noise=this.ctx.createBuffer(1,Math.floor(this.ctx.sampleRate*.18),this.ctx.sampleRate);const data=this.noise.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;}resumeOptionalAudio(this.ctx);}catch{/* optional audio */}}
 play(kind:Sound,speed:number,x:number){
  const c=this.ctx,bus=this.bus,noise=this.noise;if(!this.enabled||!c||!bus||!noise||c.state!=='running')return;
  try{
   const strength=Math.min(1,Math.sqrt(Math.max(0,speed)/1800)),now=c.currentTime,powered=kind==='bumper'||kind==='sling'||kind==='boost'||kind==='portal'||kind==='nova',length=kind==='nova'?.25:kind==='portal'?.24:kind==='boost'?.17:kind==='drain'?.15:powered?.085:kind==='target'?.055:.035;
   const amp=c.createGain(),pan=c.createStereoPanner(),filter=c.createBiquadFilter(),source=c.createBufferSource(),tone=c.createOscillator(),mix=c.createGain();
   pan.pan.value=Math.max(-.85,Math.min(.85,(x/300-1)*.85));amp.connect(pan);pan.connect(bus);
   amp.gain.setValueAtTime(.0001,now);amp.gain.linearRampToValueAtTime((powered?.22:.14)*Math.max(.15,strength),now+.001);amp.gain.exponentialRampToValueAtTime(.0001,now+length);
   filter.type='bandpass';filter.frequency.value=kind==='boost'?2200:kind==='target'?2600:powered?1300:kind==='coil'?450:kind==='drain'?240:1700;filter.Q.value=1.1;
   source.buffer=noise;source.connect(filter);filter.connect(amp);source.start(now);source.stop(now+length);
   tone.type=powered?'triangle':'sine';tone.frequency.setValueAtTime(kind==='nova'?150:kind==='portal'?220:kind==='boost'?320:kind==='bumper'?760:kind==='sling'?480:kind==='target'?1850:kind==='drain'?120:kind==='coil'?160:kind==='launch'?380:950,now);
   tone.frequency.exponentialRampToValueAtTime(kind==='nova'?1250:kind==='portal'?880:kind==='boost'?1450:kind==='drain'?48:kind==='target'?1100:powered?240:95,now+length);
   mix.gain.value=powered?.65:.28;tone.connect(mix);mix.connect(amp);tone.start(now);tone.stop(now+length+.005);
   tone.onended=()=>{source.disconnect();filter.disconnect();tone.disconnect();mix.disconnect();amp.disconnect();pan.disconnect();};
  }catch{/* optional audio device */}
 }
 dispose(){const c=this.ctx;this.ctx=null;this.bus=null;this.noise=null;closeOptionalAudio(c);}
}
