import {isRecord as rec} from '../bridge/guards';
import {isArea,tileInArea,type AreaId} from './valleyMaps';

export type DialogueText={en:string;de:string};
export type DialogueSpeaker={id:string;name:DialogueText;portrait:string};
export type DialogueChoice={id:string;text:DialogueText};
export type DialogueView={scene:string;node:string;speaker:DialogueSpeaker;text:DialogueText;emotion:'neutral'|'happy'|'thoughtful'|'sad'|'surprised';choices:DialogueChoice[];canContinue:boolean;ends:boolean;questOffer?:string|null};
export type NpcFacing='up'|'down'|'left'|'right';
export type NpcStep={x:number;z:number;facing:NpcFacing};
export type DialogueActor={id:string;name:DialogueText;area:AreaId;x:number;z:number;sprite:string;questAvailable?:boolean;facing?:NpcFacing;route?:(NpcStep|null)[]|null;moving?:boolean};
const key=(v:unknown):v is string=>typeof v==='string'&&/^[a-z][a-z0-9-]{0,39}$/.test(v);
const localized=(v:unknown,max:number):v is DialogueText=>rec(v)&&typeof v.en==='string'&&typeof v.de==='string'&&v.en.trim().length>0&&v.de.trim().length>0&&v.en.length<=max&&v.de.length<=max;
export function isDialogue(v:unknown):v is DialogueView{
 return rec(v)&&key(v.scene)&&key(v.node)&&rec(v.speaker)&&key(v.speaker.id)&&localized(v.speaker.name,48)&&key(v.speaker.portrait)&&localized(v.text,500)&&['neutral','happy','thoughtful','sad','surprised'].includes(String(v.emotion))&&Array.isArray(v.choices)&&v.choices.length<=4&&v.choices.every(c=>rec(c)&&key(c.id)&&localized(c.text,140))&&new Set(v.choices.map(c=>c.id)).size===v.choices.length&&typeof v.canContinue==='boolean'&&typeof v.ends==='boolean'&&v.canContinue===(v.choices.length===0)&&(!v.ends||v.canContinue)&&(v.questOffer==null||key(v.questOffer));
}
const facing=(v:unknown):v is NpcFacing=>v==='up'||v==='down'||v==='left'||v==='right';
function routeValid(route:unknown,area:AreaId):boolean{
 if(route==null)return true;
 if(!Array.isArray(route)||route.length!==11||!route.some(s=>s!==null))return false;
 if(!route.every(s=>s===null||rec(s)&&typeof s.x==='number'&&typeof s.z==='number'&&tileInArea(area,s.x,s.z)&&facing(s.facing)))return false;
 const steps=route as (NpcStep|null)[];
 return steps.every((s,i)=>{const prev=steps[i-1];return !s||!prev||Math.abs(s.x-prev.x)+Math.abs(s.z-prev.z)<=1;});
}
export function isDialogueActor(v:unknown):v is DialogueActor{
 return rec(v)&&key(v.id)&&localized(v.name,48)&&isArea(v.area)&&typeof v.x==='number'&&typeof v.z==='number'&&tileInArea(v.area,v.x,v.z)&&key(v.sprite)&&(v.questAvailable===undefined||typeof v.questAvailable==='boolean')&&(v.facing===undefined||facing(v.facing))&&routeValid(v.route,v.area);
}
export function nearestActor(actors:readonly DialogueActor[],x:number,z:number){
 return actors.filter(a=>Math.hypot(x-a.x-.5,z-a.z-.5)<=2.25).sort((a,b)=>Math.hypot(x-a.x-.5,z-a.z-.5)-Math.hypot(x-b.x-.5,z-b.z-.5)||a.id.localeCompare(b.id))[0];
}
export const dialogueArtIds=['prop-npc-mara',...['up','down','left','right'].flatMap(dir=>['idle','walk'].map(p=>'prop-npc-mara-'+dir+'-'+p)),...['mara','player'].flatMap(id=>['','-happy','-thoughtful','-sad','-surprised'].map(e=>'prop-portrait-'+id+e))];
export function portraitSlot(d:DialogueView){return d.speaker.portrait+(d.emotion==='neutral'?'':'-'+d.emotion);}
