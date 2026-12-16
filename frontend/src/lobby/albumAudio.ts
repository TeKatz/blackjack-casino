import {closeOptionalAudio,resumeOptionalAudio} from '../audio/contextLifecycle';
import type {AlbumRarity} from './albumBridge';

export type AlbumCue='seal'|'crack'|'deal'|'flip'|'rare'|'ultra'|'finish';
let context:AudioContext|null=null;
let paper:AudioBuffer|null=null;

export function stopAlbumAudio(){
 closeOptionalAudio(context);
 context=null;
 paper=null;
}

// Original Foley and a D major pentatonic motif. Schedule against the audio
// clock so short transients stay together even when React is rendering art.
export function playAlbumCue(cue:AlbumCue,enabled:boolean,rarity:AlbumRarity='Common',index=0){
 if(!enabled||typeof window==='undefined'||!window.AudioContext)return;
 try{
  const ctx=context??=new AudioContext();
  resumeOptionalAudio(ctx);
  const start=ctx.currentTime+.005;
  const rank=['Common','Uncommon','Rare','Epic','Legendary'].indexOf(rarity);
  const out=ctx.createGain();
  out.gain.value=.56;
  out.connect(ctx.destination);
  let voices=0;
  function envelope(source:AudioScheduledSourceNode,node:AudioNode,offset:number,length:number,peak:number,attack:number){
   const t=start+offset;
   const amp=ctx.createGain();
   amp.gain.setValueAtTime(0,t);
   amp.gain.linearRampToValueAtTime(peak,t+attack);
   amp.gain.exponentialRampToValueAtTime(.0001,t+length);
   node.connect(amp).connect(out);
   voices++;
   source.onended=()=>{amp.disconnect();if(--voices===0)out.disconnect();};
   source.start(t);
   source.stop(t+length+.006);
  }
  function note(hz:number,at:number,duration:number,level:number,end=hz){
   const o=ctx.createOscillator();
   o.frequency.setValueAtTime(hz,start+at);
   o.frequency.exponentialRampToValueAtTime(end,start+at+duration*.68);
   envelope(o,o,at,duration,level,.006);
  }
  function rustle(at:number,length:number,from:number,to:number,volume:number,rise=.005){
   if(!paper){
    paper=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate);
    const samples=paper.getChannelData(0);
    for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
   }
   const s=ctx.createBufferSource(),filter=ctx.createBiquadFilter();
   s.buffer=paper;
   s.playbackRate.value=.87+(at*3% .29);
   filter.type='bandpass';
   filter.Q.value=.85;
   filter.frequency.setValueAtTime(from,start+at);
   filter.frequency.exponentialRampToValueAtTime(to,start+at+length);
   s.connect(filter);
   envelope(s,filter,at,length,volume,rise);
  }
  function bell(hz:number,at:number,duration:number,level:number){
   note(hz,at,duration,level);
   note(hz*2.008,at,duration*.55,level*.32);
   note(hz*3.97,at,duration*.22,level*.09);
  }
  if(cue==='seal'){
   rustle(0,.14,2400,800,.21);
   note(178,0,.19,.16,64);
   rustle(.073,.09,4300,2100,.11);
  }else if(cue==='crack'){
   rustle(0,.41,420,3600,.18,.24);
   for(let i=0;i<12;i++)rustle(.22+i*.021,.053,3200+i%3*970,900,.12+i%2*.06);
   note(195,.45,.43,.21,45);
   rustle(.45,.5,5400,310,.27);
   bell(440,.48,.68,.054);
   bell(659.25,.58,.55,.03+rank*.006);
  }else if(cue==='deal'){
   for(let i=0;i<5;i++){
    rustle(i*.066,.21,780,3700,.105,.047);
    note(250+i*21,.31+i*.066,.08,.056,97);
   }
  }else if(cue==='finish'){
   [293.66,440,587.33].forEach((hz,i)=>bell(hz,i*.085,.61,.056));
  }else{
   rustle(0,.21,840,5100,.16,.075);
   note(192,.18,.14,.12,78);
   const pitch=[293.66,329.63,369.99,440,587.33][index]??440;
   bell(pitch,.19,.42+.09*rank,.083);
   if(rank>=1)bell(pitch*2,.24,.4,.024);
   if(rank>=2)bell(880,.31,.52,.034);
   if(cue==='rare'||cue==='ultra'){
    note(146.83,.18,.8,.075);
    bell(1108.73,.39,.66,.033);
    if(rank===4||cue==='ultra')bell(1318.51,.48,.72,.03);
    if(cue==='ultra'){
     rustle(.18,.72,700,4600,.08,.29);
     [1174.66,1479.98,1760,2349.32].forEach((hz,i)=>bell(hz,.51+i*.076,.85,.027));
    }
   }
  }
 }catch{/* An unavailable device must never interrupt a committed opening. */}
}
