import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import type {Cutscene,SceneAction} from './valleyCutscenes';
import type {DialogueActor} from './valleyDialogue';

type Point={x:number;z:number};
type Tween={from:Point;to:Point;at:number;ms:number};
type Running={scene:Cutscene;index:number;preview:boolean;serial:number};
type Visual={camera:Tween|null;actors:Record<string,Tween>;fade:number;fadeMs:number};
const empty=():Visual=>({camera:null,actors:{},fade:0,fadeMs:0});
function position(t:Tween,now:number,motion:boolean):Point{
 const f=!motion||t.ms===0?1:Math.min(1,Math.max(0,(now-t.at)/t.ms));const v=f*f*(3-2*f);
 return {x:t.from.x+(t.to.x-t.from.x)*v,z:t.from.z+(t.to.z-t.from.z)*v};
}
export function useValleyCutscene(camera:React.RefObject<Point>,actors:readonly DialogueActor[],motion:boolean){
 const [run,setRun]=useState<Running|null>(null),[shade,setShade]=useState({opacity:0,ms:0});
 const active=useRef<Running|null>(null),visual=useRef<Visual>(empty()),seen=useRef(new Set<string>()),serial=useRef(0);
 const actorRef=useRef(actors);actorRef.current=actors;
 function stop(){active.current=null;visual.current=empty();setRun(null);setShade({opacity:0,ms:0});}
 function start(scene:Cutscene,preview=false){
  if(active.current)return false;
  if(!preview&&scene.once)seen.current.add(scene.id);
  visual.current=empty();setShade({opacity:0,ms:0});
  const next={scene,index:0,preview,serial:++serial.current};active.current=next;setRun(next);return true;
 }
 function advance(){
  const current=active.current;if(!current)return;
  if(current.index+1>=current.scene.actions.length){stop();return;}
  const next={...current,index:current.index+1};active.current=next;setRun(next);
 }
 const action=run?.scene.actions[run.index];
 useLayoutEffect(()=>{
  if(!run||!action)return;
  const now=performance.now(),v=visual.current;
  if(action.kind==='camera'){
   const from=v.camera?position(v.camera,now,motion):{...camera.current};
   v.camera={from,to:{x:action.x+.5,z:action.z+.5},at:now,ms:action.ms};
  }
  if(action.kind==='actor'){
   const actor=actorRef.current.find(a=>a.id===action.actor);
   if(actor){const old=v.actors[actor.id];v.actors[actor.id]={from:old?position(old,now,motion):{x:actor.x,z:actor.z},to:{x:action.x,z:action.z},at:now,ms:action.ms};}
  }
  if(action.kind==='fade'){v.fade=action.opacity/100;v.fadeMs=motion?action.ms:0;setShade({opacity:v.fade,ms:v.fadeMs});}
 },[run]);
 useEffect(()=>{
  if(!run||!action||action.kind==='text')return;
  const timer=window.setTimeout(()=>{if(active.current===run)advance();},Math.max(0,action.ms));
  return()=>window.clearTimeout(timer);
 },[run]);
 function sample(now:number,base:Point,source:readonly DialogueActor[]){
  const v=visual.current;
  return {camera:v.camera?position(v.camera,now,motion):base,actors:source.map(a=>v.actors[a.id]?{...a,...position(v.actors[a.id],now,motion)}:a)};
 }
 return {run,active,seen,shade,start,stop,advance,sample};
}
export function ValleyCutscenePlayback({run,shade,language,onNext,onStop}:{run:Running;shade:{opacity:number;ms:number};language:'de'|'en';onNext:()=>void;onStop:()=>void}){
 const a:SceneAction=run.scene.actions[run.index],de=language==='de';
 return <div className="valley-scene-playback" data-valley-scene-playing={run.scene.id}>
  <div className="valley-scene-fade" style={{opacity:shade.opacity,transition:'opacity '+shade.ms+'ms linear'}}/>
  <button className="valley-scene-stop" onClick={onStop}>{run.preview?(de?'Vorschau beenden':'Stop preview'):(de?'Überspringen':'Skip')} · Esc</button>
  {a.kind==='text'&&<div className="valley-scene-caption" role="dialog" aria-modal="true"><small>{run.preview?'Preview · ':''}{run.scene.name} · {run.index+1}/{run.scene.actions.length}</small><strong>{a.speaker}</strong><p>{a[language]}</p><div className="valley-lab-actions"><button data-valley-scene-next onClick={onNext}>{de?'Weiter':'Continue'} · E</button></div></div>}
 </div>;
}
