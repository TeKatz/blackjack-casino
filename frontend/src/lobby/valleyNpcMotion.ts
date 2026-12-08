import type {DialogueActor} from './valleyDialogue';
/** Sample the native ten-minute route; no duplicated schedule or gameplay decisions. */
export function sampleNpc(actor:DialogueActor,minuteOffset:number):DialogueActor|null{
 const route=actor.route;if(!route)return {...actor,moving:false};
 const elapsed=Math.max(0,Math.min(10,Number.isFinite(minuteOffset)?minuteOffset:0)),i=Math.floor(elapsed),p=route[i];
 if(!p)return null;
 const n=route[Math.min(10,i+1)],f=elapsed-i;
 if(!n||p.x===n.x&&p.z===n.z)return {...actor,x:p.x,z:p.z,facing:p.facing,moving:false};
 return {...actor,x:p.x+(n.x-p.x)*f,z:p.z+(n.z-p.z)*f,facing:n.facing,moving:true};
}
export function sampleNpcs(actors:readonly DialogueActor[],offset:number):DialogueActor[]{
 return actors.flatMap(a=>{const sample=sampleNpc(a,offset);return sample?[sample]:[];});
}
export function interactionActors(actors:readonly DialogueActor[]):DialogueActor[]{
 return actors.map(a=>({...a,x:Math.round(a.x),z:Math.round(a.z)}));
}
export function npcSignature(actors:readonly DialogueActor[]){
 return actors.map(a=>[a.id,a.area,Math.round(a.x),Math.round(a.z),!!a.questAvailable].join(':')).join('|');
}
export type NpcClock={day:number;minute:number;offset:number};
export function advanceNpcClock(clock:NpcClock,day:number,minute:number,dt:number,running:boolean):NpcClock{
 if(day!==clock.day||minute!==clock.minute)return {day,minute,offset:0};
 return {day,minute,offset:Math.min(10,clock.offset+(running?Math.max(0,dt):0))};
}

/** Resume the minute interval at the saved conversation tile rather than rewinding a walk. */
export function resumeNpcClock(clock:NpcClock,actors:readonly DialogueActor[],fixed:readonly DialogueActor[]):NpcClock{
 let best=clock.offset,dist=Infinity;
 for(const a of actors){
  const old=fixed.find(p=>p.id===a.id&&p.area===a.area);if(!old||!a.route)continue;
  a.route.forEach((p,i)=>{if(!p||p.x!==Math.round(old.x)||p.z!==Math.round(old.z))return;
   const delta=Math.abs(i-clock.offset);if(delta<dist){dist=delta;best=i;}});
 }
 return {...clock,offset:best};
}
