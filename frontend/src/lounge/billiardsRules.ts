import {rack,spotObject,POCKETS,WIDTH,HEIGHT,RADIUS,placeCue,aimTrace} from './billiardsPhysics';
import type {Table,Impact,Spin} from './billiardsPhysics';
export type Mode='practice'|'eight'|'nine';
export type Opponent='local'|'ai';
export type Difficulty='casual'|'club'|'expert';
export type Player=0|1;
export type Group='solids'|'stripes';
export type Match={id?:string;visit?:number;mode:Mode;opponent:Opponent;difficulty:Difficulty;turn:Player;groups:[Group|null,Group|null];breaking:boolean;ballInHand:boolean;winner:Player|null;reason:string;fouls:[number,number];turns:number;table:Table};
export type Stroke={cueRailBefore:boolean;cueRailsBefore:number;first:number|null;rails:Set<number>;afterRail:boolean;potted:{id:number;pocket:number}[];called:number|null;legal:number[]};
export function newMatch(mode:Mode,opponent:Opponent='ai',difficulty:Difficulty='club'):Match{return {id:crypto.randomUUID(),visit:0,mode,opponent,difficulty,turn:0,groups:[null,null],breaking:mode!=='practice',ballInHand:false,winner:null,reason:'break',fouls:[0,0],turns:0,table:rack(mode)};}
const group=(id:number):Group|null=>id>=1&&id<=7?'solids':id>=9&&id<=15?'stripes':null;
const other=(p:Player):Player=>p===0?1:0;
export function legalTargets(m:Match):number[]{
 const live=m.table.balls.filter(b=>b.id>0&&!b.potted).map(b=>b.id);
 if(m.mode==='nine')return live.length?[Math.min(...live)]:[];
 if(m.mode==='practice')return live;
 if(m.breaking)return live;
 const g=m.groups[m.turn];
 if(!g)return live.filter(id=>id!==8);
 const ids=live.filter(id=>group(id)===g);return ids.length?ids:live.filter(id=>id===8);
}
export function beginStroke(m:Match,called:number|null):Stroke{return {cueRailBefore:false,cueRailsBefore:0,first:null,rails:new Set(),afterRail:false,potted:[],called,legal:legalTargets(m)};}
export function noteImpact(s:Stroke,e:Impact){
 if(e.kind==='ball'&&s.first===null&&(e.id===0||e.otherId===0))s.first=e.id===0?(e.otherId??null):e.id;
 if(e.kind==='rail'&&e.id===0&&s.first===null){s.cueRailBefore=true;s.cueRailsBefore++;}
 if(e.kind==='rail'&&s.first!==null){s.afterRail=true;if(e.id!==0)s.rails.add(e.id);}
 if(e.kind==='pocket'){
  const pocket=POCKETS.findIndex(p=>Math.hypot(p.x-e.x,p.y-e.y)<1);
  if(!s.potted.some(p=>p.id===e.id))s.potted.push({id:e.id,pocket});
 }
}
export function finishStroke(m:Match,s:Stroke){
 if(m.mode==='practice'){m.turns++;m.reason='practice';return;}
 const player=m.turn,next=other(player),objects=s.potted.filter(p=>p.id!==0),scratch=s.potted.some(p=>p.id===0);
 const wasBreak=m.breaking;
 const wrong=s.first===null||!s.legal.includes(s.first);
 // Lounge house rules: a legal first object contact is enough to open the
 // table. The tournament four-object-ball cushion requirement would otherwise
 // repeatedly rerack weak but valid breaks with this physical cloth model.
 const noRail=!wasBreak&&!objects.length&&!s.afterRail;
 const foul=scratch||wrong||noRail;
 m.turns++;m.breaking=false;m.reason=foul?(scratch?'scratch':wrong?'wrong-first':'no-rail'):'miss';
 if(foul)m.fouls[player]++;else m.fouls[player]=0;
 const eight=objects.find(p=>p.id===8),nine=objects.find(p=>p.id===9);
 if(m.mode==='eight'&&eight){
  if(wasBreak){spotObject(m.table,8);}
  else{m.winner=!foul&&s.legal.length===1&&s.legal[0]===8&&s.called===eight.pocket?player:next;m.reason=m.winner===player?'eight-win':'eight-loss';return;}
 }
 if(m.mode==='nine'&&nine){
  if(!foul){m.winner=player;m.reason='nine-win';return;}
  spotObject(m.table,9);
 }
 if(m.mode==='nine'&&m.fouls[player]>=3){m.winner=next;m.reason='three-fouls';return;}
 if(foul){m.turn=next;m.ballInHand=true;m.table.needsCue=true;return;}
 if(m.mode==='eight'&&!wasBreak&&!m.groups[player]){
  const g=objects.map(p=>group(p.id)).find(g=>g!==null);
  if(g){m.groups[player]=g;m.groups[next]=g==='solids'?'stripes':'solids';}
 }
 const keep=objects.some(p=>m.mode==='nine'||p.id!==8&&(wasBreak||!m.groups[player]||group(p.id)===m.groups[player]));
 if(keep)m.reason='continue';else m.turn=next;
}
export function moveCue(m:Match,x:number,y:number){if(!m.ballInHand||m.winner!==null)return false;if(!placeCue(m.table,x,y))return false;m.ballInHand=false;return true;}
type Point={x:number;y:number};
const length=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y);
function clear(m:Match,a:Point,b:Point,ignore:number[]){
 const dx=b.x-a.x,dy=b.y-a.y,d=dx*dx+dy*dy;if(d<1)return false;
 return !m.table.balls.some(o=>{if(o.potted||ignore.includes(o.id))return false;const t=Math.max(0,Math.min(1,((o.x-a.x)*dx+(o.y-a.y)*dy)/d));return Math.hypot(o.x-a.x-t*dx,o.y-a.y-t*dy)<2*RADIUS+.5;});
}
export type AiShot={angle:number;power:number;spin:Spin;called:number|null};
export function aiPlace(m:Match):boolean{
 const target=m.table.balls.find(b=>legalTargets(m).includes(b.id));
 if(target)for(const p of POCKETS){const d=length(p,target);if(d<1)continue;const x=target.x-(p.x-target.x)/d*95,y=target.y-(p.y-target.y)/d*95;if(clear(m,{x,y},target,[0,target.id])&&moveCue(m,x,y))return true;}
 for(let x=50;x<WIDTH-50;x+=50)for(let y=50;y<HEIGHT-50;y+=50)if(moveCue(m,x,y))return true;return false;
}
export function planAi(m:Match,random=Math.random):AiShot{
 const cue=m.table.balls[0],targets=m.table.balls.filter(b=>legalTargets(m).includes(b.id)),level=m.difficulty;
 const error=level==='casual'?.065:level==='club'?.022:.005;
 const jitter=()=> (random()*2-1)*error;
 if(m.breaking){const t=targets.reduce((a,b)=>a.x<b.x?a:b,targets[0]??cue);return {angle:Math.atan2(t.y-cue.y,t.x-cue.x)+jitter()*.18,power:1,spin:{x:0,y:0},called:null};}
 const candidates:{score:number;shot:AiShot}[]=[];
 for(const b of targets)for(let i=0;i<POCKETS.length;i++){
  const p=POCKETS[i],d=length(b,p);if(d<1)continue;const dx=(p.x-b.x)/d,dy=(p.y-b.y)/d,g={x:b.x-dx*2*RADIUS,y:b.y-dy*2*RADIUS};
  if(g.x<RADIUS||g.x>WIDTH-RADIUS||g.y<RADIUS||g.y>HEIGHT-RADIUS||!clear(m,b,p,[0,b.id])||!clear(m,cue,g,[0,b.id]))continue;
  const travel=length(cue,g);if(travel<1)continue;
  const cut=((g.x-cue.x)*dx+(g.y-cue.y)*dy)/travel;if(cut<.24)continue;
  const angle=Math.atan2(g.y-cue.y,g.x-cue.x);
  if(aimTrace(m.table,angle)?.object?.id!==b.id)continue;
  const power=Math.min(.91,Math.max(.24,(Math.sqrt((travel+d/cut)*125)+190)/1800));
  candidates.push({score:cut*2-travel/1300-d/1100+random()*(level==='casual'?.9:.12),shot:{angle:angle+jitter(),power,spin:{x:0,y:level==='expert'?.22:0},called:i}});
 }
 candidates.sort((a,b)=>b.score-a.score);if(candidates.length)return candidates[0].shot;
 // No direct pot: find legal first contact (including one-rail kick angles).
 for(const b of [...targets].sort((a,b)=>length(cue,a)-length(cue,b))){
  const angle=Math.atan2(b.y-cue.y,b.x-cue.x);if(aimTrace(m.table,angle)?.object?.id===b.id)return {angle:angle+jitter()*.3,power:.46,spin:{x:0,y:0},called:b.id===8?0:null};
 }
 for(const b of targets)for(const g of [{x:-b.x,y:b.y},{x:2*WIDTH-b.x,y:b.y},{x:b.x,y:-b.y},{x:b.x,y:2*HEIGHT-b.y}]){
  const angle=Math.atan2(g.y-cue.y,g.x-cue.x);if(!aimTrace(m.table,angle)?.object)return {angle:angle+jitter()*.2,power:.65,spin:{x:0,y:0},called:b.id===8?0:null};
 }
 return {angle:Math.atan2((targets[0]?.y??HEIGHT/2)-cue.y,(targets[0]?.x??WIDTH/2)-cue.x),power:.65,spin:{x:0,y:0},called:null};
}
const key=(owner:string)=>'midnight.billiards.v1.'+owner;
export function storeMatch(owner:string,m:Match){try{if(!m.table.moving)localStorage.setItem(key(owner),JSON.stringify({version:1,match:m}));}catch{/* optional local save */}}
export function loadMatch(owner:string):Match|null{try{
 const raw=localStorage.getItem(key(owner));if(!raw||raw.length>60000)return null;
 const data=JSON.parse(raw),m=data.match as Match;
 if(data.version!==1||!m||!['practice','eight','nine'].includes(m.mode)||!['ai','local'].includes(m.opponent)||!['casual','club','expert'].includes(m.difficulty)||![0,1].includes(m.turn)||!(m.winner===null||m.winner===0||m.winner===1)||typeof m.breaking!=='boolean'||typeof m.ballInHand!=='boolean'||!Array.isArray(m.groups)||m.groups.length!==2||!m.groups.every(g=>g===null||g==='solids'||g==='stripes')||!Array.isArray(m.fouls)||m.fouls.length!==2||!m.fouls.every(n=>Number.isSafeInteger(n)&&n>=0)||!Number.isSafeInteger(m.turns)||m.turns<0||typeof m.reason!=='string')return null;
 const t=m.table,count=m.mode==='nine'?10:16;
 if(!t||t.moving!==false||typeof t.needsCue!=='boolean'||!Number.isSafeInteger(t.shots)||t.shots<0||!Number.isSafeInteger(t.scratches)||t.scratches<0||!Array.isArray(t.balls)||t.balls.length!==count||new Set(t.balls.map(b=>b.id)).size!==count||!t.balls.every(b=>Number.isInteger(b.id)&&b.id>=0&&b.id<count&&typeof b.potted==='boolean'&&[b.x,b.y,b.angle,b.vx,b.vy,b.rollX,b.rollY,b.side].every(Number.isFinite)&&b.x>=-30&&b.x<=WIDTH+30&&b.y>=-30&&b.y<=HEIGHT+30&&b.vx===0&&b.vy===0&&b.rollX===0&&b.rollY===0&&b.side===0&&Array.isArray(b.orientation)&&b.orientation.length===4&&b.orientation.every(Number.isFinite)&&Math.abs(Math.hypot(...b.orientation)-1)<.01&&(!b.pocket||[b.pocket.x,b.pocket.y].every(Number.isFinite))))return null;
 // Old versions repeatedly reracked under the strict break rule. Clear
 // only that abandoned opening's foul streak; keep the saved table and turn.
 if(m.breaking&&m.reason==='illegal-break'&&t.shots===0){m.fouls=[0,0];m.reason='break';}
 if(typeof m.id!=='string'||!/^[a-f0-9-]{36}$/i.test(m.id))m.id=crypto.randomUUID();
 if(!Number.isSafeInteger(m.visit)||m.visit!<0||m.visit!>15)m.visit=0;
 t.balls.sort((a,b)=>a.id-b.id);return m;
 }catch{return null;}}
