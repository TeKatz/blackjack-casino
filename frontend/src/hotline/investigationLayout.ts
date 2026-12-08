import type {InvestigationState} from './hotlineInvestigation';
export type BoardPoint={x:number;y:number};
export type BoardLink={a:string;b:string};
export type ImageMark={x:number;y:number;w:number;h:number};
export type InvestigationLayout={positions:Record<string,BoardPoint>;links:BoardLink[];marks:Record<string,ImageMark>};
export const initialLayout=():InvestigationLayout=>({positions:{},links:[],marks:{}});
const clamp=(v:number,min:number,max:number)=>Math.min(max,Math.max(min,v));
export function boardPoint(s:InvestigationState,id:string):BoardPoint{const i=Math.max(0,s.board.indexOf(id));return s.layout?.positions[id]??{x:16+(i%3)*252,y:16+Math.floor(i/3)*204};}
export function moveBoardCard(s:InvestigationState,id:string,x:number,y:number):InvestigationState{
 if(!s.board.includes(id)||!Number.isFinite(x)||!Number.isFinite(y))return s;const layout=s.layout??initialLayout();
 return {...s,layout:{...layout,positions:{...layout.positions,[id]:{x:clamp(Math.round(x),0,10000),y:clamp(Math.round(y),0,10000)}}}};
}
export function toggleBoardLink(s:InvestigationState,a:string,b:string):InvestigationState{
 if(a===b||!s.board.includes(a)||!s.board.includes(b))return s;const layout=s.layout??initialLayout();
 const same=(l:BoardLink)=>l.a===a&&l.b===b||l.a===b&&l.b===a;
 const links=layout.links.some(same)?layout.links.filter(l=>!same(l)):[...layout.links,{a,b}];
 return {...s,layout:{...layout,links}};
}
export function removeBoardLayout(s:InvestigationState,id:string):InvestigationState{
 if(!s.layout)return s;const positions={...s.layout.positions};delete positions[id];return {...s,layout:{...s.layout,positions,links:s.layout.links.filter(l=>l.a!==id&&l.b!==id)}};
}
export function normalizeMark(x1:number,y1:number,x2:number,y2:number):ImageMark|null{
 if(![x1,y1,x2,y2].every(Number.isFinite))return null;
 const x=clamp(Math.min(x1,x2),0,1),y=clamp(Math.min(y1,y2),0,1),w=clamp(Math.max(x1,x2),0,1)-x,h=clamp(Math.max(y1,y2),0,1)-y;
 return w<.012||h<.012?null:{x,y,w,h};
}
export function setImageMark(s:InvestigationState,id:string,mark:ImageMark|null):InvestigationState{
 if(mark&&!validMark(mark))return s;const layout=s.layout??initialLayout(),marks={...layout.marks};if(mark)marks[id]=mark;else delete marks[id];return {...s,layout:{...layout,marks}};
}
function validMark(m:ImageMark):boolean{return !!m&&[m.x,m.y,m.w,m.h].every(Number.isFinite)&&m.x>=0&&m.y>=0&&m.w>=.012&&m.h>=.012&&m.x+m.w<=1.000001&&m.y+m.h<=1.000001;}
export function validLayout(v:unknown,board:readonly string[],evidenceIds:readonly string[]):boolean{
 if(v===undefined)return true;if(!v||typeof v!=='object')return false;const l=v as InvestigationLayout;
 if(!l.positions||typeof l.positions!=='object'||Array.isArray(l.positions)||!Array.isArray(l.links)||!l.marks||typeof l.marks!=='object'||Array.isArray(l.marks))return false;
 if(!Object.entries(l.positions).every(([id,p])=>board.includes(id)&&p&&[p.x,p.y].every(n=>Number.isFinite(n)&&n>=0&&n<=10000)))return false;
 if(!l.links.every(e=>e&&e.a!==e.b&&board.includes(e.a)&&board.includes(e.b)))return false;
 if(new Set(l.links.map(e=>[e.a,e.b].sort().join('|'))).size!==l.links.length)return false;
 return Object.entries(l.marks).every(([id,m])=>evidenceIds.includes(id)&&validMark(m));
}
