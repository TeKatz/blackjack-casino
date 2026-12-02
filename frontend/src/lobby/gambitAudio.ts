import {useEffect,useRef,useState} from 'react';
import {MUSIC,soundFor} from './gambitPresentation';
import type {GambitSettings,MusicScene} from './gambitPresentation';
const root='/gambit/external/';
export function useGambitAudio(scene:MusicScene,settings:GambitSettings,masterEnabled:boolean,masterVolume:number){
 const music=useRef<HTMLAudioElement|null>(null),voices=useRef(new Set<HTMLAudioElement>()),[unlocked,setUnlocked]=useState(false),[blocked,setBlocked]=useState(false);
 const gain=Math.max(0,Math.min(1,settings.volume)),level=masterEnabled&&settings.music?Math.min(1,masterVolume*gain):0;
 useEffect(()=>{
  const unlock=()=>{setUnlocked(true);const player=music.current;if(player&&player.volume>0&&player.paused)void player.play().then(()=>setBlocked(false)).catch(()=>setBlocked(true));};
  window.addEventListener('pointerdown',unlock);window.addEventListener('keydown',unlock);
  return()=>{window.removeEventListener('pointerdown',unlock);window.removeEventListener('keydown',unlock);};
 },[]);
 useEffect(()=>{
  const player=new Audio(root+'music/'+MUSIC[scene]+'.ogg');player.loop=true;player.preload='auto';player.volume=0;music.current=player;
  return()=>{player.pause();player.removeAttribute('src');player.load();if(music.current===player)music.current=null;};
 },[scene]);
 useEffect(()=>{
  const player=music.current;if(!player)return;player.volume=level;
  if(level===0){player.pause();setBlocked(false);}else void player.play().then(()=>setBlocked(false)).catch(()=>setBlocked(true));
 },[scene,level,unlocked]);
 useEffect(()=>()=>{for(const voice of voices.current){voice.pause();voice.removeAttribute('src');voice.load();}voices.current.clear();},[]);
 useEffect(()=>{if(!settings.effects){for(const voice of voices.current)voice.pause();voices.current.clear();}},[settings.effects]);
 const play=(kind:string)=>{
  if(!settings.effects||gain===0)return;
  if(voices.current.size>=8){const oldest=voices.current.values().next().value;if(oldest){oldest.pause();voices.current.delete(oldest);}}
  const voice=new Audio(root+'rpg-sfx/'+soundFor(kind)+'.ogg');voice.volume=Math.min(1,.55*gain);voices.current.add(voice);
  const remove=()=>{voices.current.delete(voice);voice.removeAttribute('src');};
  voice.addEventListener('ended',remove,{once:true});voice.addEventListener('error',remove,{once:true});void voice.play().catch(remove);
 };
 return {play,blocked:blocked&&level>0};
}
