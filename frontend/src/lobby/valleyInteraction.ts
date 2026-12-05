import {areaSizes,commerceTile,type AreaId,type Portal,type ValleyMap,type Commerce} from './valleyMaps';
import type {DialogueActor} from './valleyDialogue';

export type Field={x:number;z:number};
export type PlayerPose={x:number;z:number;direction:number};
export type InteractionTarget={kind:'actor';actor:DialogueActor;field:Field}|{kind:'portal';portal:Portal;field:Field}|{kind:'commerce';commerce:Commerce;field:Field}|{kind:'chest';field:Field}|{kind:'bed';field:Field}|{kind:'field';field:Field};
export function facingField(player:PlayerPose,area:AreaId):Field|null{
 const [width,height]=areaSizes[area],x=Math.floor(player.x),z=Math.floor(player.z);
 const dx=Math.cos(player.direction),dz=Math.sin(player.direction);
 const next={x:x+(Math.abs(dx)>=Math.abs(dz)?Math.sign(dx):0),z:z+(Math.abs(dx)<Math.abs(dz)?Math.sign(dz):0)};
 if(next.x<0||next.z<0||next.x>=width||next.z>=height)return null;
 return next;
}
export function interactionTarget(player:PlayerPose,map:ValleyMap|undefined,actors:readonly DialogueActor[],chests:readonly Field[]):InteractionTarget|null{
 if(!map)return null;
 const field=facingField(player,map.id);
 const at=(a:Field,b:Field)=>a.x===b.x&&a.z===b.z;
 const current={x:Math.floor(player.x),z:Math.floor(player.z)};
 if(!field){const exit=map.portals.find(p=>at(p,current));return exit?{kind:'portal',portal:exit,field:current}:null;}
 const actor=actors.find(a=>a.area===map.id&&at(a,field));if(actor)return {kind:'actor',actor,field};
 const portal=map.portals.find(p=>at(p,field));if(portal)return {kind:'portal',portal,field};
 const service=commerceTile(map);if(service&&at(service,field))return {kind:'commerce',commerce:service.kind,field};
 const bed=map.id==='home'?map.scenery.find(s=>s.slot==='prop-interior-bed'):undefined;
 if(bed){const tile={x:Math.floor(bed.x/16),z:Math.floor(bed.y/16)-1};if(at(tile,field)||Math.hypot(player.x-tile.x-.5,player.z-tile.z-.5)<=1.4)return {kind:'bed',field:tile};}
 if(chests.some(c=>at(c,field)))return {kind:'chest',field};
 return {kind:'field',field};
}
export function cycleHotbar(slot:number,delta:number):number{
 if(!Number.isFinite(delta)||delta===0)return slot;
 if(slot<0||slot>=10)return delta>0?0:9;
 return (slot+(delta>0?1:9))%10;
}
export function portalMarker(map:ValleyMap,p:Portal,time:number,motion:boolean){
 const bob=motion?Math.round(Math.sin(time*2.7)*1.6):0;
 let x=p.x*16+8,y=p.z*16+8,direction:'left'|'right'|'up'|'down'='down';
 const door=p.to==='home'?map.scenery.find(s=>s.slot==='house'):p.to==='shop'?map.scenery.find(s=>s.slot==='prop-building-shop'):undefined;
 if(door){x=door.x+32;y=door.y-9;}
 else if(map.id==='village'&&(p.to==='inn'||p.to==='workshop')){const building=map.scenery.find(s=>s.slot===(p.to==='inn'?'prop-building-inn':'prop-building-workshop'));if(building){x=building.x+40;y=building.y-9;}}
 else if(p.x===0){direction='left';x=8;}
 else if(p.x===map.width-1){direction='right';x=map.width*16-8;}
 else if(p.z===0){direction='up';y=8;}
 else if(p.z===map.height-1){direction='down';y=map.height*16-8;}
 return {x,y:Math.max(6,Math.min(map.height*16-6,y+bob)),direction};
}
export function markerAboveActor(x:number,z:number,anchorY=20,time=0,motion=false){
 return {x:Math.round((x+.5)*16),y:Math.round((z+.5)*16-anchorY-7+(motion?Math.sin(time*2.7)*1.4:0))};
}

/** All four L-shaped corners face inward and stay within the tile. */
export function fieldCorners(size=16,length=4){
 const far=size-1,last=size-length;
 return [{x:0,y:0,w:length,h:1},{x:0,y:0,w:1,h:length},
 {x:last,y:0,w:length,h:1},{x:far,y:0,w:1,h:length},
 {x:0,y:far,w:length,h:1},{x:0,y:last,w:1,h:length},
 {x:last,y:far,w:length,h:1},{x:far,y:last,w:1,h:length}];
}
export function worldMarker(facing:Field|null,labOpen:boolean,placing:boolean,removing:boolean,drag:Field|null,hover:Field|null,scenePlaying=false):{field:Field;mode:'play'|'place'|'delete'}|null{
 if(scenePlaying)return null;
 if(labOpen&&drag)return {field:drag,mode:'place'};
 if(labOpen&&(placing||removing))return hover?{field:hover,mode:removing?'delete':'place'}:null;
 return facing?{field:facing,mode:'play'}:null;
}
