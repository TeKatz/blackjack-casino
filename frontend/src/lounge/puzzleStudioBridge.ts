import {isRecord as rec} from '../bridge/guards';
export type StudioMode='nonograms'|'mahjong';
export type StudioTile={x:number;y:number;z:number;face:number;removed:boolean;free:boolean};
export type StudioLevel={level:number;tiles:number;layers:number;started:boolean;legacy:boolean};
export type NonogramLevel={level:number;size:number;started:boolean};
export type StudioState={screen?:'menu'|'game';levels?:StudioLevel[];nonogramLevels?:NonogramLevel[];mode:StudioMode;level:number;total:number;completed:number[];size:number;rows:number[][];columns:number[][];marks:number[];tiles:StudioTile[];moves:number;hints:number;finished:boolean;canUndo:boolean;hasPair:boolean;hint:number[]};
export type StudioPaintMark={index:number;mark:number};
export type StudioIntent={action:'studio.paint';marks:StudioPaintMark[]}|{action:'studio.exit'|'studio.menu'|'studio.reset'|'studio.hint'|'studio.undo'}|{action:'studio.select';level:number}|{action:'studio.mark';index:number;mark:number}|{action:'studio.match';first:number;second:number};
const int=(v:unknown,min:number,max:number):v is number=>typeof v==='number'&&Number.isInteger(v)&&v>=min&&v<=max;
export const studioGuid=(v:unknown):v is string=>typeof v==='string'&&/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(v);
const integers=(v:unknown,min:number,max:number,length:number):v is number[]=>Array.isArray(v)&&v.length<=length&&v.every(x=>int(x,min,max));
const half=(v:unknown):v is number=>typeof v==='number'&&v>=0&&v<=20&&Number.isInteger(v*2);
const tile=(v:unknown):v is StudioTile=>rec(v)&&half(v.x)&&half(v.y)&&int(v.z,0,4)&&int(v.face,0,35)&&typeof v.removed==='boolean'&&typeof v.free==='boolean';
export function isStudioState(v:unknown):v is StudioState{
 if(!rec(v)||(v.mode!=='mahjong'&&v.mode!=='nonograms')||v.total!==(v.mode==='mahjong'?30:25)||!int(v.level,0,Number(v.total)-1)
 ||!integers(v.completed,0,Number(v.total)-1,Number(v.total))||!int(v.moves,0,1000000)||!int(v.hints,0,1000000)
 ||typeof v.finished!=='boolean'||typeof v.canUndo!=='boolean'||typeof v.hasPair!=='boolean'||!integers(v.hint,0,199,2)
 ||!Array.isArray(v.rows)||!Array.isArray(v.columns)||!Array.isArray(v.tiles)||!v.tiles.every(tile)||v.tiles.length>200||!integers(v.marks,0,2,625))return false;
 if(v.mode==='mahjong')return (v.screen==='menu'||v.screen==='game')&&Array.isArray(v.levels)&&v.levels.length===30
 &&v.levels.every((l,i)=>rec(l)&&l.level===i&&int(l.tiles,2,200)&&l.tiles%2===0&&int(l.layers,1,5)&&typeof l.started==='boolean'&&typeof l.legacy==='boolean')
 &&v.size===0&&v.marks.length===0&&v.rows.length===0&&v.columns.length===0&&v.tiles.length>0;
 return (v.screen===undefined||v.screen==='menu'||v.screen==='game')
 &&(v.nonogramLevels===undefined||(Array.isArray(v.nonogramLevels)&&v.nonogramLevels.length===25
 &&v.nonogramLevels.every((l,i)=>rec(l)&&l.level===i&&l.size===5*(1+Math.floor(i/5))&&typeof l.started==='boolean')))
 &&int(v.size,5,25)&&v.size%5===0&&v.tiles.length===0&&v.marks.length===Number(v.size)*Number(v.size)&&v.rows.length===v.size&&v.columns.length===v.size
 &&[...v.rows,...v.columns].every(row=>integers(row,0,25,25));
}
export function isStudioReply(v:unknown):v is {requestId:string;success:boolean;message:string;revision:number}{
 return rec(v)&&studioGuid(v.requestId)&&typeof v.success==='boolean'&&typeof v.message==='string'&&v.message.length<240&&int(v.revision,0,Number.MAX_SAFE_INTEGER);
}
export function issueStudioIntent(session:string,revision:number,intent:StudioIntent):string{
 const requestId=crypto.randomUUID();window.chrome?.webview?.postMessage({type:'lounge.puzzle-studio.command',version:1,session,expectedRevision:revision,requestId,...intent});return requestId;
}
