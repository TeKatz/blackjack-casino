import {useEffect,useRef,useState} from 'react';
// Only start audio after a user interaction; the tray toggle can silence it.
export function usePhoneRing(ringing:boolean,initialEnabled=true){
 const context=useRef<AudioContext|null>(null);
 const [soundEnabled,setSoundEnabled]=useState(initialEnabled);
 const [unlocked,setUnlocked]=useState(false);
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
 useEffect(()=>()=>{const ctx=context.current;context.current=null;if(ctx)void ctx.close().catch(()=>{});},[]);
 return {soundEnabled,unlockRing,toggleSound:()=>setSoundEnabled(v=>!v)};
}
