import {useEffect,useRef,useState} from 'react';
// Only start audio after a user interaction; the tray toggle can silence it.
export function usePhoneRing(ringing:boolean,initialEnabled=true,connectionLost=false,investigatorLine=false,unread=0){
 const context=useRef<AudioContext|null>(null);
 const [soundEnabled,setSoundEnabled]=useState(initialEnabled);
 const [unlocked,setUnlocked]=useState(false);
 const playedLoss=useRef(connectionLost),lastUnread=useRef(unread);
 const unlockRing=()=>{
  if(unlocked)return;
  try{const ctx=context.current??new AudioContext();context.current=ctx;
   if(ctx.state==='running')setUnlocked(true);else void ctx.resume().then(()=>setUnlocked(true)).catch(()=>{});
  }catch{/* WebAudio may be unavailable; visual notification remains. */}
 };
 useEffect(()=>{
  const ctx=context.current;if(!ctx||!ringing||!soundEnabled||!unlocked)return;
  const live=new Set<OscillatorNode>();
  const ring=()=>{if(ctx.state!=='running')return;
   for(const offset of [0,.28]){
    const osc=ctx.createOscillator(),gain=ctx.createGain(),at=ctx.currentTime+offset;
    osc.type='sine';osc.frequency.value=440;gain.gain.setValueAtTime(0,at);gain.gain.linearRampToValueAtTime(.035,at+.015);gain.gain.setValueAtTime(.035,at+.17);gain.gain.linearRampToValueAtTime(0,at+.21);
    osc.connect(gain);gain.connect(ctx.destination);live.add(osc);osc.onended=()=>{live.delete(osc);osc.disconnect();gain.disconnect();};osc.start(at);osc.stop(at+.22);
   }
  };
  ring();const timer=window.setInterval(ring,2600);
  return ()=>{window.clearInterval(timer);for(const osc of live){try{osc.stop();}catch{/* already ended */}}};
 },[ringing,soundEnabled,unlocked]);
 useEffect(()=>{
  if(!connectionLost){playedLoss.current=false;return;}
  if(playedLoss.current)return;playedLoss.current=true;
  const ctx=context.current;if(!ctx||ctx.state!=='running'||!soundEnabled||!unlocked)return;
  const frames=Math.floor(ctx.sampleRate*.8),buffer=ctx.createBuffer(1,frames,ctx.sampleRate),data=buffer.getChannelData(0);
  for(let i=0;i<frames;i++){const t=i/ctx.sampleRate;data[i]=(Math.random()*2-1)*Math.sin(Math.PI*i/frames)*(.35+.65*Math.sin(t*37)**2);}
  const noise=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();noise.buffer=buffer;filter.type='bandpass';filter.frequency.value=780;filter.Q.value=1.8;gain.gain.value=.075;noise.connect(filter);filter.connect(gain);gain.connect(ctx.destination);noise.start();noise.onended=()=>{noise.disconnect();filter.disconnect();gain.disconnect();};
  return ()=>{try{noise.stop();}catch{}};
 },[connectionLost,soundEnabled,unlocked]);
 useEffect(()=>{const ctx=context.current;if(!ctx||!investigatorLine||!soundEnabled||!unlocked)return;const buffer=ctx.createBuffer(1,ctx.sampleRate*4,ctx.sampleRate),data=buffer.getChannelData(0);let seed=8431,low=0;for(let i=0;i<data.length;i++){seed=(Math.imul(seed,1664525)+1013904223)|0;const noise=seed/2147483648;low=low*.9+noise*.1;data[i]=(noise-low)*.055+Math.sin(i/ctx.sampleRate*Math.PI*2*100)*.018;}const node=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();node.buffer=buffer;node.loop=true;filter.type='bandpass';filter.frequency.value=740;filter.Q.value=.7;gain.gain.setValueAtTime(0,ctx.currentTime);gain.gain.linearRampToValueAtTime(.055,ctx.currentTime+.2);node.connect(filter);filter.connect(gain);gain.connect(ctx.destination);node.start();return()=>{try{node.stop();}catch{}node.disconnect();filter.disconnect();gain.disconnect();};},[investigatorLine,soundEnabled,unlocked]);
 useEffect(()=>{const old=lastUnread.current;lastUnread.current=unread;const ctx=context.current;if(unread<=old||!ctx||!soundEnabled||!unlocked)return;const node=ctx.createOscillator(),gain=ctx.createGain(),t=ctx.currentTime;node.type='sine';node.frequency.setValueAtTime(620,t);node.frequency.setValueAtTime(880,t+.11);gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(.025,t+.015);gain.gain.exponentialRampToValueAtTime(.0001,t+.28);node.connect(gain);gain.connect(ctx.destination);node.start(t);node.stop(t+.3);node.onended=()=>{node.disconnect();gain.disconnect();};return()=>{try{node.stop();}catch{}};},[unread,soundEnabled,unlocked]);
 useEffect(()=>()=>{const ctx=context.current;context.current=null;if(ctx)void ctx.close().catch(()=>{});},[]);
 return {soundEnabled,unlockRing,toggleSound:()=>setSoundEnabled(v=>!v)};
}
