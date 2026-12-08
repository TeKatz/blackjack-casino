import {isDialogue,isDialogueActor,type DialogueView,type DialogueActor} from './valleyDialogue';
import {useEffect,useRef,useState} from 'react';
import {subscribeWebViewMessage} from '../bridge/transport';
import {isRecord as rec} from '../bridge/guards';
import {areaSizes,isArea,tileInArea,type AreaId,type ValleyMap} from './valleyMaps';
import type {Plot,WorldResource} from './valleyWorld';

export type Stack={id:string;count:number;slot?:number};
export type ItemDef={id:string;en:string;de:string;maxStack:number;energy:number;buyPrice:number;sellPrice:number;growthDays:number};
export type Chest={x:number;z:number;items:Stack[]};
export type FarmState={hp?:number;schemaVersion:1;worldVersion:1;economyVersion:1;coins:number;lifetimeSales:number;lastShipment:number;lastShipmentDay:number;pendingShipment:number;shipping:Stack[];area:AreaId;revision:number;day:number;minute:number;energy:number;capacity:number;x:number;z:number;direction:number;harvest:number;inventory:Stack[];plots:Plot[];objects:WorldResource[];chests:Chest[];rain:boolean};
export type FarmIntent={action:string;x?:number;z?:number;item?:string;count?:number;slot?:number;dialogueScene?:string;dialogueNode?:string};
type Position={x:number;z:number;direction:number};
type Reply={version:1;session:string|null;requestId:string;success:boolean;code:string;state:FarmState|null;catalog:ItemDef[];maps:ValleyMap[];actors:DialogueActor[];dialogue:DialogueView|null};
const integer=(v:unknown,min:number,max:number):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=min&&v<=max;
const number=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v);
const id=(v:unknown):v is string=>typeof v==='string'&&/^[a-z][a-z0-9-]{0,39}$/.test(v);
const tile=(p:Record<string,unknown>)=>integer(p.x,0,areaSizes.farm[0]-1)&&integer(p.z,0,areaSizes.farm[1]-1);
const stacks=(v:unknown,max:number):v is Stack[]=>Array.isArray(v)&&v.length<=max&&v.every(s=>rec(s)&&id(s.id)&&integer(s.count,1,999)&&(s.slot===undefined||integer(s.slot,-1,47)));
export function isFarmState(v:unknown):v is FarmState{
 if(!rec(v)||v.schemaVersion!==1||(v.hp!==undefined&&!integer(v.hp,0,100))||v.worldVersion!==1||v.economyVersion!==1||!integer(v.coins,0,1e12)||!integer(v.lifetimeSales,0,1e12)||!integer(v.lastShipment,0,1e12)||!integer(v.lastShipmentDay,0,1_000_000)||!integer(v.pendingShipment,0,1e12)||!stacks(v.shipping,24)||!isArea(v.area)||!integer(v.revision,0,Number.MAX_SAFE_INTEGER)||!integer(v.day,1,1_000_000)||!integer(v.minute,0,1439)||!integer(v.energy,0,100)||!integer(v.harvest,0,2147483647)||!integer(v.capacity,12,48)||v.capacity%12!==0||!number(v.x)||!number(v.z)||v.x<.35||v.z<.35||v.x>areaSizes[v.area][0]-.35||v.z>areaSizes[v.area][1]-.35||!number(v.direction)||typeof v.rain!=='boolean'||!stacks(v.inventory,v.capacity)||!v.inventory.every(s=>integer(s.slot,0,Number(v.capacity)-1))||new Set(v.inventory.map(s=>s.slot)).size!==v.inventory.length)return false;
 return Array.isArray(v.plots)&&v.plots.length<=areaSizes.farm[0]*areaSizes.farm[1]&&v.plots.every(p=>rec(p)&&tile(p)&&(p.kind===null||['carrot','tomato','pumpkin','sunflower','cabbage'].includes(String(p.kind)))&&integer(p.stage,0,4)&&typeof p.wet==='boolean')&&
 Array.isArray(v.objects)&&v.objects.length<=2048&&v.objects.every(o=>rec(o)&&isArea(o.area)&&integer(o.x,0,areaSizes[o.area][0]-1)&&integer(o.z,0,areaSizes[o.area][1]-1)&&['tree','rock','apple','branch'].includes(String(o.kind))&&integer(o.health,0,3)&&integer(o.returnDay,0,1000003))&&
 Array.isArray(v.chests)&&v.chests.length<=32&&v.chests.every(c=>rec(c)&&tile(c)&&stacks(c.items,24));
}
export function isValleyMap(v:unknown):v is ValleyMap{
 if(!rec(v)||!isArea(v.id)||v.width!==areaSizes[v.id][0]||v.height!==areaSizes[v.id][1]||typeof v.en!=='string'||typeof v.de!=='string'||typeof v.indoor!=='boolean'||!Array.isArray(v.tiles)||v.tiles.length!==v.height||!v.tiles.every(t=>typeof t==='string'&&t.length===v.width&&/^[gpwbsfhkcam]+$/.test(t)))return false;
 const area=v.id;
 return (v.landmarks===undefined||Array.isArray(v.landmarks)&&v.landmarks.length<=32&&v.landmarks.every(l=>rec(l)&&id(l.id)&&integer(l.x,0,areaSizes[area][0]-1)&&integer(l.z,0,areaSizes[area][1]-1)&&typeof l.en==='string'&&l.en.length<=80&&typeof l.de==='string'&&l.de.length<=80)&&new Set(v.landmarks.map(l=>l.id)).size===v.landmarks.length)&&Array.isArray(v.scenery)&&v.scenery.length<=200&&v.scenery.every(s=>rec(s)&&id(s.slot)&&integer(s.x,0,areaSizes[area][0]*16)&&integer(s.y,0,areaSizes[area][1]*16))&&Array.isArray(v.portals)&&v.portals.length<=20&&v.portals.every(p=>rec(p)&&id(p.id)&&integer(p.x,0,areaSizes[area][0]-1)&&integer(p.z,0,areaSizes[area][1]-1)&&isArea(p.to)&&number(p.arrivalX)&&number(p.arrivalZ)&&tileInArea(p.to,Math.floor(p.arrivalX),Math.floor(p.arrivalZ))&&typeof p.en==='string'&&typeof p.de==='string'&&integer(p.opens,0,1439)&&integer(p.closes,1,1440));
}
function isReply(v:unknown):v is Reply{
 return rec(v)&&v.version===1&&Array.isArray(v.actors)&&v.actors.length<=128&&v.actors.every(isDialogueActor)&&new Set(v.actors.map(a=>a.id)).size===v.actors.length&&(v.dialogue===null||isDialogue(v.dialogue))&&Array.isArray(v.maps)&&v.maps.length===Object.keys(areaSizes).length&&v.maps.every(isValleyMap)&&new Set(v.maps.map(m=>m.id)).size===Object.keys(areaSizes).length&&(v.session===null||typeof v.session==='string')&&typeof v.requestId==='string'&&typeof v.success==='boolean'&&typeof v.code==='string'&&(v.state===null||isFarmState(v.state))&&Array.isArray(v.catalog)&&v.catalog.length<=100&&v.catalog.every(i=>rec(i)&&id(i.id)&&typeof i.en==='string'&&typeof i.de==='string'&&integer(i.maxStack,1,999)&&integer(i.energy,0,100)&&integer(i.buyPrice,0,100000)&&integer(i.sellPrice,0,100000)&&integer(i.growthDays,0,365));
}
// Reuse unchanged snapshot slices so clock-only replies do not redraw every inventory icon or rebuild collision geometry.
export function retainSnapshot<T>(previous:T,next:T):T{return previous===next||JSON.stringify(previous)===JSON.stringify(next)?previous:next;}
export function useValleyFarm(profile:number,create:boolean,onLoaded:(state:FarmState)=>void,onReply:(reply:Reply,intent:FarmIntent,previous:FarmState|null)=>void){
 const [state,setState]=useState<FarmState|null>(null),[catalog,setCatalog]=useState<ItemDef[]>([]),[maps,setMaps]=useState<ValleyMap[]>([]),[actors,setActors]=useState<DialogueActor[]>([]),[dialogue,setDialogue]=useState<DialogueView|null>(null),[pending,setPending]=useState(false),[error,setError]=useState('');
 const createOnLoad=useRef(create);
 const current=useRef<FarmState|null>(null),session=useRef<string|null>(null),inflight=useRef<{id:string;intent:FarmIntent;timer:number}|null>(null);
 const queued=useRef<{intent:FarmIntent;position:Position}|null>(null);
 const callbacks=useRef({onLoaded,onReply});callbacks.current={onLoaded,onReply};
 const clear=()=>{if(inflight.current)window.clearTimeout(inflight.current.timer);inflight.current=null;setPending(false);};
 function reload(){
  queued.current=null;clear();session.current=null;current.current=null;setState(null);setDialogue(null);setActors([]);setError('');setPending(true);
  if(!window.chrome?.webview){setPending(false);setError('native-only');return;}
  const requestId=crypto.randomUUID();
  inflight.current={id:requestId,intent:{action:'load'},timer:window.setTimeout(()=>{clear();setError('timeout');},8000)};
  window.chrome.webview.postMessage({type:'lobby.valley.ready',version:1,requestId,profile,operation:createOnLoad.current?'new':'load'});
 }
 useEffect(()=>{
  const stop=subscribeWebViewMessage(event=>{
   const data:unknown=event.data;
   if(!rec(data)||data.type!=='lobby.valley.snapshot'||!isReply(data.data))return;
   const reply=data.data,request=inflight.current;
   if(!request||request.id!==reply.requestId)return;
   if(request.intent.action==='load'){
    clear();
    if(reply.success&&reply.state&&reply.session){createOnLoad.current=false;session.current=reply.session;current.current=reply.state;setCatalog(reply.catalog);setMaps(reply.maps);setActors(reply.actors);setDialogue(reply.dialogue);setState(reply.state);callbacks.current.onLoaded(reply.state);}
    else setError(reply.code);
    return;
   }
   if(reply.session!==session.current||!reply.state)return;
   const previous=current.current;clear();
   const next=previous?{...reply.state,inventory:retainSnapshot(previous.inventory,reply.state.inventory),plots:retainSnapshot(previous.plots,reply.state.plots),objects:retainSnapshot(previous.objects,reply.state.objects),chests:retainSnapshot(previous.chests,reply.state.chests),shipping:retainSnapshot(previous.shipping,reply.state.shipping)}:reply.state;
   current.current=next;setActors(old=>retainSnapshot(old,reply.actors));setDialogue(old=>retainSnapshot(old,reply.dialogue));setState(next);callbacks.current.onReply({...reply,state:next},request.intent,previous);
   const waiting=queued.current;queued.current=null;
   if(waiting){if(reply.success||reply.code==='clock'||reply.code==='stale'){if(!send(waiting.intent,waiting.position))callbacks.current.onReply({...reply,state:next,success:false,code:'stale'},waiting.intent,next);}else callbacks.current.onReply({...reply,state:next,success:false},waiting.intent,next);}
  });
  reload();
  return()=>{if(inflight.current)window.clearTimeout(inflight.current.timer);inflight.current=null;queued.current=null;stop();window.chrome?.webview?.postMessage({type:'lobby.valley.close'});};
 },[]);
 function send(intent:FarmIntent,position:Position):boolean{
  const host=window.chrome?.webview,s=current.current,token=session.current;
  if(!host||!s||!token)return false;
  if(inflight.current){if(inflight.current.intent.action==='tick'&&intent.action!=='tick'&&!queued.current){queued.current={intent,position:{...position}};setPending(true);return true;}return false;}
  const requestId=crypto.randomUUID();
  inflight.current={id:requestId,intent,timer:window.setTimeout(()=>{queued.current=null;clear();setError('timeout');session.current=null;},8000)};
  if(intent.action!=='tick')setPending(true);
  host.postMessage({type:'lobby.valley.command',version:1,session:token,expectedRevision:s.revision,requestId,...intent,playerX:position.x,playerZ:position.z,direction:position.direction});
  return true;
 }
 return {state,catalog,maps,actors,dialogue,pending,error,send,reload};
}
