// Original, presentation-only sound synthesis. No samples, external files or RNG.
export type JewelSoundCue='select'|'swap'|'invalid'|'match'|'victory'|'defeat';
type Tone={hz:number;at:number;duration:number;volume:number;type?:OscillatorType};
function classicTones(cue:JewelSoundCue,chain=1):Tone[]{
 const base=440*Math.pow(2,Math.min(5,Math.max(0,chain-1))*2/12);
 switch(cue){
  case 'select':return [{hz:880,at:0,duration:.065,volume:.045},{hz:1760,at:0,duration:.035,volume:.012}];
  case 'swap':return [{hz:330,at:0,duration:.075,volume:.045,type:'triangle'},{hz:660,at:.035,duration:.08,volume:.035}];
  case 'invalid':return [{hz:220,at:0,duration:.11,volume:.04,type:'triangle'},{hz:164.81,at:.05,duration:.12,volume:.027}];
  case 'match':return [1,1.25,1.5,2].flatMap((ratio,i)=>[{hz:base*ratio,at:i*.038,duration:.23+i*.025,volume:.073-i*.01},{hz:base*ratio*2.01,at:i*.038,duration:.075,volume:.012}]);
  case 'victory':return [523.25,659.25,783.99,1046.5,1318.51].flatMap((hz,i)=>[{hz,at:i*.095,duration:.45,volume:.058},{hz:hz*2.004,at:i*.095,duration:.16,volume:.009}]);
  case 'defeat':return [{hz:392,at:0,duration:.28,volume:.045},{hz:329.63,at:.12,duration:.28,volume:.035},{hz:261.63,at:.25,duration:.35,volume:.03}];
 }
}
// The same cue timing and voice cap apply to every cosmetic sound set.
export function jewelTones(cue:JewelSoundCue,chain=1,style='classic'):Tone[]{
 const base=classicTones(cue,chain);
 if(style==='velvet')return base.map(t=>({...t,hz:t.hz*.75,volume:t.volume*.82,type:'triangle',duration:t.duration*1.12}));
 if(style==='crystal')return base.map((t,i)=>({...t,hz:Math.min(3900,t.hz*(i%2===0?1.5:1.25)),volume:t.volume*.82,type:'sine',at:t.at*1.08}));
 if(style==='celestial')return base.map((t,i)=>({...t,hz:Math.min(3900,t.hz*(i%2===0?1:1.5)),volume:t.volume*.78,type:i%2===0?'sine':'triangle',duration:t.duration*1.35}));
 return base;
}
export class RoyalJewelSound{
 private context:AudioContext|null=null;
 private output:GainNode|null=null;
 private voices=new Set<OscillatorNode>();
 unlock(){
  if(!this.context){
   this.context=new AudioContext();
   this.output=this.context.createGain();this.output.gain.value=.65;this.output.connect(this.context.destination);
  }
  if(this.context.state==='suspended')void this.context.resume().catch(()=>{});
 }
 play(cue:JewelSoundCue,chain=1,style='classic'){
  // AudioContext creation/resume is requested by an explicit pointer or keyboard action.
  const ctx=this.context,output=this.output;
  if(!ctx||!output||ctx.state!=='running')return;
  const now=ctx.currentTime;
  for(const tone of jewelTones(cue,chain,style)){
   if(this.voices.size>=48)break;
   const start=now+tone.at,end=start+tone.duration,osc=ctx.createOscillator(),gain=ctx.createGain();
   osc.type=tone.type??'sine';osc.frequency.value=tone.hz;
   gain.gain.setValueAtTime(.0001,start);gain.gain.exponentialRampToValueAtTime(tone.volume,start+.012);gain.gain.exponentialRampToValueAtTime(.0001,end);
   osc.connect(gain);gain.connect(output);this.voices.add(osc);
   osc.onended=()=>{this.voices.delete(osc);osc.disconnect();gain.disconnect();};
   osc.start(start);osc.stop(end+.008);
  }
 }
 preview(style:string){
  this.unlock();const ctx=this.context;if(!ctx)return;
  if(ctx.state==='running')this.play('match',3,style);
  else void ctx.resume().then(()=>{if(this.context===ctx)this.play('match',3,style);}).catch(()=>{});
 }
 dispose(){
  for(const voice of this.voices){try{voice.stop();}catch{/* already ended */}}
  this.voices.clear();this.output?.disconnect();
  if(this.context&&this.context.state!=='closed')void this.context.close().catch(()=>{});
  this.context=null;this.output=null;
 }
}
