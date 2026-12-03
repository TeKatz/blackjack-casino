import {useEffect,useRef,useState} from 'react';
import {MUSIC,soundFor,normalizedEffectGain} from './gambitPresentation';
import type {GambitSettings,MusicScene} from './gambitPresentation';
const root='/gambit/external/';
const clamp=(v:number)=>Math.max(0,Math.min(1,v));
type Track={player:HTMLAudioElement;mix:number};
type Effect={buffer:AudioBuffer;gain:number};
const cueKinds=['attack','magic','poison','guard','heal','energy','enemy','click','victory','defeat','buy','reward','remove','end'];
function release(player:HTMLAudioElement){player.pause();player.removeAttribute('src');player.load();}
export function useGambitAudio(scene:MusicScene,settings:GambitSettings,masterEnabled:boolean,masterVolume:number,ambience?:'lamp'|'vent'){
 const tracks=useRef(new Map<MusicScene,Track>()),fade=useRef(0),active=useRef<MusicScene|null>(null);
 const context=useRef<AudioContext|null>(null),compressor=useRef<DynamicsCompressorNode|null>(null),buffers=useRef(new Map<string,Promise<Effect>>()),sources=useRef(new Set<AudioBufferSourceNode>()),fallback=useRef(new Set<HTMLAudioElement>());
 const mounted=useRef(false),activated=useRef(false),effectEpoch=useRef(0),[unlockVersion,setUnlockVersion]=useState(0),[blocked,setBlocked]=useState(false);
 const gain=clamp(settings.volume),level=masterEnabled&&settings.music?clamp(masterVolume*gain):0;
 const latest=useRef({level,gain,effects:settings.effects,scene});latest.current={level,gain,effects:settings.effects,scene};
 const apply=()=>{for(const t of tracks.current.values())t.player.volume=clamp(latest.current.level*t.mix);};
 function audioContext(){
  if(!context.current&&typeof AudioContext!=='undefined')try{const ctx=new AudioContext();context.current=ctx;const bus=ctx.createDynamicsCompressor();bus.threshold.value=-12;bus.knee.value=14;bus.ratio.value=5;bus.attack.value=.003;bus.release.value=.15;bus.connect(ctx.destination);compressor.current=bus;}catch{}
  return context.current;
 }
 function loadEffect(file:string,ctx:AudioContext){
  let pending=buffers.current.get(file);
  if(!pending){
   pending=fetch(root+'rpg-sfx/'+file+'.ogg').then(r=>{if(!r.ok)throw Error('Missing effect '+file);return r.arrayBuffer();}).then(data=>ctx.decodeAudioData(data)).then(buffer=>{
    let sum=0,count=0,peak=0;
    for(let c=0;c<buffer.numberOfChannels;c++){const a=buffer.getChannelData(c);for(let i=0;i<a.length;i++){const v=Math.abs(a[i]);peak=Math.max(peak,v);if(v>.008){sum+=v*v;count++;}}}
    return {buffer,gain:normalizedEffectGain(Math.sqrt(sum/Math.max(1,count)),peak)};
   });
   buffers.current.set(file,pending);pending.catch(()=>{if(buffers.current.get(file)===pending)buffers.current.delete(file);});
  }
  return pending;
 }
 useEffect(()=>{
  mounted.current=true;
  const unlock=()=>{const ctx=audioContext(),first=!activated.current;activated.current=true;if(ctx){if(ctx.state!=='running')void ctx.resume().catch(()=>{});if(first)for(const file of new Set(cueKinds.map(soundFor)))void loadEffect(file,ctx).catch(()=>{});}const track=tracks.current.get(latest.current.scene);if(latest.current.level>0&&track?.player.paused){void track.player.play().catch(()=>{});setUnlockVersion(x=>x+1);}else if(first)setUnlockVersion(x=>x+1);};
  window.addEventListener('pointerdown',unlock);window.addEventListener('keydown',unlock);
  return()=>{mounted.current=false;window.removeEventListener('pointerdown',unlock);window.removeEventListener('keydown',unlock);cancelAnimationFrame(fade.current);for(const t of tracks.current.values())release(t.player);tracks.current.clear();active.current=null;for(const s of sources.current)try{s.stop();}catch{}sources.current.clear();for(const a of fallback.current)release(a);fallback.current.clear();const ctx=context.current;context.current=null;compressor.current=null;activated.current=false;if(ctx)void ctx.close().catch(()=>{});buffers.current.clear();};
 },[]);
 // The room tone uses the existing audio context and follows the music gain and gesture lifetime.
 useEffect(()=>{
  if(!ambience||!level||!activated.current)return;
  const ctx=audioContext();if(!ctx)return;
  const motor=ctx.createOscillator(),gainNode=ctx.createGain();
  motor.type=ambience==='lamp'?'triangle':'sine';
  motor.frequency.value=ambience==='lamp'?100:64;gainNode.gain.value=level*.15;
  motor.connect(gainNode);gainNode.connect(ctx.destination);motor.start();
  return()=>{motor.stop();motor.disconnect();gainNode.disconnect();};
 },[ambience,level,unlockVersion]);
 const audible=level>0&&!ambience;
 useEffect(()=>{
  let cancelled=false;
  if(!audible){cancelAnimationFrame(fade.current);for(const t of tracks.current.values())t.player.pause();setBlocked(false);return;}
  let target=tracks.current.get(scene);
  if(!target){const player=new Audio(root+'music/'+MUSIC[scene]+'.ogg');player.loop=true;player.preload='auto';player.volume=0;target={player,mix:0};tracks.current.set(scene,target);}
  const next=target;
  // Never dispose of the outgoing score until its replacement has actually started.
  if(active.current===scene&&next.mix===1){apply();}
  void next.player.play().then(()=>{
   if(cancelled||!mounted.current)return;
   setBlocked(false);cancelAnimationFrame(fade.current);
   const from=new Map([...tracks.current].map(([key,t])=>[key,t.mix]));
   const previous=[...from].some(([key,mix])=>key!==scene&&mix>0);
   const start=performance.now(),duration=previous?2200:550;
   active.current=scene;
   const tick=(now:number)=>{
    const p=clamp((now-start)/duration),smooth=p*p*(3-2*p);
    for(const [key,t] of tracks.current)t.mix=Math.sqrt((from.get(key)??0)**2*(1-smooth)+(key===scene?smooth:0));
    apply();
    if(p<1)fade.current=requestAnimationFrame(tick);
    else for(const [key,t] of tracks.current)if(key!==scene){t.player.pause();t.mix=0;}
   };
   fade.current=requestAnimationFrame(tick);
  }).catch(()=>{if(!cancelled&&mounted.current)setBlocked(true);});
  return()=>{cancelled=true;};
 },[scene,audible,unlockVersion]);
 useEffect(()=>{apply();},[level]);
 useEffect(()=>{if(!settings.effects||gain===0){effectEpoch.current++;for(const s of sources.current)try{s.stop();}catch{}sources.current.clear();for(const a of fallback.current)release(a);fallback.current.clear();}},[settings.effects,gain===0]);
 function playFallback(file:string){
  if(!mounted.current||!latest.current.effects||!latest.current.gain)return;
  if(fallback.current.size>=6){const first=fallback.current.values().next().value;if(first){release(first);fallback.current.delete(first);}}
  const voice=new Audio(root+'rpg-sfx/'+file+'.ogg');voice.volume=.24*latest.current.gain;fallback.current.add(voice);
  const remove=()=>{fallback.current.delete(voice);release(voice);};
  voice.addEventListener('ended',remove,{once:true});voice.addEventListener('error',remove,{once:true});void voice.play().catch(remove);
 }
 const play=(kind:string)=>{
  if(!latest.current.effects||!latest.current.gain)return;
  const file=soundFor(kind),ctx=audioContext(),epoch=effectEpoch.current;
  if(!ctx){playFallback(file);return;}
  const started=performance.now();
  void ctx.resume().then(()=>loadEffect(file,ctx)).then(effect=>{
   if(!mounted.current||effectEpoch.current!==epoch||!latest.current.effects||!latest.current.gain||performance.now()-started>1000)return;
   if(sources.current.size>=6){const oldest=sources.current.values().next().value;if(oldest){try{oldest.stop();}catch{}sources.current.delete(oldest);}}
   const source=ctx.createBufferSource(),volume=ctx.createGain();source.buffer=effect.buffer;volume.gain.value=effect.gain*.65*latest.current.gain;
   source.connect(volume);volume.connect(compressor.current??ctx.destination);sources.current.add(source);source.onended=()=>{sources.current.delete(source);source.disconnect();volume.disconnect();};source.start();
  }).catch(()=>{if(epoch===effectEpoch.current&&performance.now()-started<1000)playFallback(file);});
 };
 return {play,blocked:blocked&&level>0};
}
