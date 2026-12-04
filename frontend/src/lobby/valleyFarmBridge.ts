import {useEffect,useRef,useState} from 'react';
import {subscribeWebViewMessage} from '../bridge/transport';
import {isRecord as rec} from '../bridge/guards';
import type {Plot,WorldResource} from './valleyWorld';

export type Stack={id:string;count:number};
export type ItemDef={id:string;en:string;de:string;maxStack:number;energy:number};
export type Chest={x:number;z:number;items:Stack[]};
export type FarmState={schemaVersion:1;revision:number;day:number;minute:number;energy:number;capacity:number;x:number;z:number;direction:number;harvest:number;inventory:Stack[];plots:Plot[];objects:WorldResource[];chests:Chest[];rain:boolean};
export type FarmIntent={action:string;x?:number;z?:number;item?:string;count?:number};
type Position={x:number;z:number;direction:number};
type Reply={version:1;session:string|null;requestId:string;success:boolean;code:string;state:FarmState|null;catalog:ItemDef[]};
const integer=(v:unknown,min:number,max:number):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=min&&v<=max;
const number=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v);
const id=(v:unknown):v is string=>typeof v==='string'&&/^[a-z][a-z0-9-]{0,39}$/.test(v);
const tile=(p:Record<string,unknown>)=>integer(p.x,0,17)&&integer(p.z,0,17);
const stacks=(v:unknown,max:number):v is Stack[]=>Array.isArray(v)&&v.length<=max&&v.every(s=>rec(s)&&id(s.id)&&integer(s.count,1,999));
export function isFarmState(v:unknown):v is FarmState{
 if(!rec(v)||v.schemaVersion!==1||!integer(v.revision,0,Number.MAX_SAFE_INTEGER)||!integer(v.day,1,1_000_000)||!integer(v.minute,0,1439)||!integer(v.energy,0,100)||!integer(v.harvest,0,2147483647)||!integer(v.capacity,12,48)||v.capacity%12!==0||!number(v.x)||!number(v.z)||!number(v.direction)||typeof v.rain!=='boolean'||!stacks(v.inventory,v.capacity))return false;
 return Array.isArray(v.plots)&&v.plots.length<=324&&v.plots.every(p=>rec(p)&&tile(p)&&(p.kind===null||['carrot','tomato','pumpkin','sunflower','cabbage'].includes(String(p.kind)))&&integer(p.stage,0,4)&&typeof p.wet==='boolean')&&
 Array.isArray(v.objects)&&v.objects.length<=324&&v.objects.every(o=>rec(o)&&tile(o)&&['tree','rock','apple','branch'].includes(String(o.kind))&&integer(o.health,0,3)&&integer(o.returnDay,0,1000003))&&
 Array.isArray(v.chests)&&v.chests.length<=32&&v.chests.every(c=>rec(c)&&tile(c)&&stacks(c.items,24));
}
function isReply(v:unknown):v is Reply{
 return rec(v)&&v.version===1&&(v.session===null||typeof v.session==='string')&&typeof v.requestId==='string'&&typeof v.success==='boolean'&&typeof v.code==='string'&&(v.state===null||isFarmState(v.state))&&Array.isArray(v.catalog)&&v.catalog.length<=100&&v.catalog.every(i=>rec(i)&&id(i.id)&&typeof i.en==='string'&&typeof i.de==='string'&&integer(i.maxStack,1,999)&&integer(i.energy,0,100));
}
export function useValleyFarm(onLoaded:(state:FarmState)=>void,onReply:(reply:Reply,intent:FarmIntent)=>void){
 const [state,setState]=useState<FarmState|null>(null),[catalog,setCatalog]=useState<ItemDef[]>([]),[pending,setPending]=useState(false),[error,setError]=useState('');
 const current=useRef<FarmState|null>(null),session=useRef<string|null>(null),inflight=useRef<{id:string;intent:FarmIntent;timer:number}|null>(null);
 const callbacks=useRef({onLoaded,onReply});callbacks.current={onLoaded,onReply};
 const clear=()=>{if(inflight.current)window.clearTimeout(inflight.current.timer);inflight.current=null;setPending(false);};
 function reload(){
  clear();session.current=null;current.current=null;setState(null);setError('');setPending(true);
  if(!window.chrome?.webview){setPending(false);setError('native-only');return;}
  const requestId=crypto.randomUUID();
  inflight.current={id:requestId,intent:{action:'load'},timer:window.setTimeout(()=>{clear();setError('timeout');},8000)};
  window.chrome.webview.postMessage({type:'lobby.valley.ready',version:1,requestId});
 }
 useEffect(()=>{
  const stop=subscribeWebViewMessage(event=>{
   const data:unknown=event.data;
   if(!rec(data)||data.type!=='lobby.valley.snapshot'||!isReply(data.data))return;
   const reply=data.data,request=inflight.current;
   if(!request||request.id!==reply.requestId)return;
   if(request.intent.action==='load'){
    clear();
    if(reply.success&&reply.state&&reply.session){session.current=reply.session;current.current=reply.state;setCatalog(reply.catalog);setState(reply.state);callbacks.current.onLoaded(reply.state);}
    else setError(reply.code);
    return;
   }
   if(reply.session!==session.current||!reply.state)return;
   clear();current.current=reply.state;setState(reply.state);callbacks.current.onReply(reply,request.intent);
  });
  reload();
  return()=>{if(inflight.current)window.clearTimeout(inflight.current.timer);inflight.current=null;stop();window.chrome?.webview?.postMessage({type:'lobby.valley.close'});};
 },[]);
 function send(intent:FarmIntent,position:Position):boolean{
  const host=window.chrome?.webview,s=current.current,token=session.current;
  if(!host||!s||!token||inflight.current)return false;
  const requestId=crypto.randomUUID();
  inflight.current={id:requestId,intent,timer:window.setTimeout(()=>{clear();setError('timeout');session.current=null;},8000)};
  setPending(true);
  host.postMessage({type:'lobby.valley.command',version:1,session:token,expectedRevision:s.revision,requestId,...intent,playerX:position.x,playerZ:position.z,direction:position.direction});
  return true;
 }
 return {state,catalog,pending,error,send,reload};
}
