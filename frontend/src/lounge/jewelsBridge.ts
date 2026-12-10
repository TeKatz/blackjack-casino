import {isRecord as record} from '../bridge/guards';
export type Jewel={id:number;color:number};
export type Board=(Jewel|null)[];
export type JewelFrame={board:Board;removed:number[];score:number;collected:number[];chain:number;kind:'swap'|'clear'|'fall'|'shuffle'};
export type JewelLevel={number:number;name:string;moves:number;score:number;emeralds:number;rubies:number;sapphires:number};
export type JewelRun={level:number;board:Board;moves:number;score:number;collected:number[];bestChain:number;result:'playing'|'win'|'loss'};
export type JewelState={session:string;revision:number;screen:'menu'|'game';hasSaved:boolean;unlocked:number;bestScores:number[];stars:number[];levels:JewelLevel[];run:JewelRun|null};
export type JewelReply={requestId:string;success:boolean;message:string;revision:number;frames:JewelFrame[]};
export type JewelAction='jewels.start'|'jewels.resume'|'jewels.menu'|'jewels.exit'|'jewels.swap';
const count=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0;
const bounded=(v:unknown,n:number)=>count(v)&&v<=n;
const guid=(v:unknown):v is string=>typeof v==='string'&&/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v);
const counts=(v:unknown,n:number):v is number[]=>Array.isArray(v)&&v.length===n&&v.every(count);
const board=(v:unknown):v is Board=>Array.isArray(v)&&v.length===64&&v.every(g=>record(g)&&count(g.id)&&g.id>0&&bounded(g.color,5))&&new Set(v.map(g=>g.id)).size===64;
function run(v:unknown):v is JewelRun{return record(v)&&count(v.level)&&v.level>=1&&v.level<=3&&board(v.board)&&bounded(v.moves,30)&&count(v.score)&&counts(v.collected,6)&&bounded(v.bestChain,64)&&['playing','win','loss'].includes(String(v.result));}
export function isJewelState(v:unknown):v is JewelState {
 return record(v)&&guid(v.session)&&count(v.revision)&&['menu','game'].includes(String(v.screen))&&typeof v.hasSaved==='boolean'&&count(v.unlocked)&&v.unlocked>=1&&v.unlocked<=3&&counts(v.bestScores,3)&&counts(v.stars,3)&&v.stars.every(n=>n<=3)&&Array.isArray(v.levels)&&v.levels.length===3&&v.levels.every((l,i)=>record(l)&&l.number===i+1&&typeof l.name==='string'&&bounded(l.moves,30)&&[l.score,l.emeralds,l.rubies,l.sapphires].every(count))&&(v.screen==='menu'?v.run===null:run(v.run));
}
export function jewelReply(v:unknown):JewelReply|null{
 if(!record(v)||v.type!=='lounge.jewels.result'||!record(v.data))return null;
 const d=v.data;
 if(!guid(d.requestId)||typeof d.success!=='boolean'||typeof d.message!=='string'||!count(d.revision)||!Array.isArray(d.frames)||d.frames.length>131||!d.frames.every(f=>record(f)&&board(f.board)&&Array.isArray(f.removed)&&f.removed.length<=64&&f.removed.every(i=>bounded(i,63))&&count(f.score)&&counts(f.collected,6)&&bounded(f.chain,64)&&['swap','clear','fall','shuffle'].includes(String(f.kind))))return null;
 return d as unknown as JewelReply;
}
export function adjacent(a:number,b:number){return a>=0&&b>=0&&a<64&&b<64&&Math.abs(Math.floor(a/8)-Math.floor(b/8))+Math.abs(a%8-b%8)===1;}
