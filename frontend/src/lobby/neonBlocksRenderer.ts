import {BLOCK_COLORS,blockCells,ghostY} from './neonBlocksEngine';
import type {NeonBlocksRun} from './neonBlocksEngine';
export function drawNeonBlocks(ctx:CanvasRenderingContext2D,s:NeonBlocksRun,w:number,h:number){
 const bg=ctx.createLinearGradient(0,0,w,h);bg.addColorStop(0,'#101d34');bg.addColorStop(1,'#22163e');ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
 const tile=Math.min((h-24)/20,w/23),ox=(w-tile*10)/2,oy=(h-tile*20)/2;
 ctx.fillStyle='#080e1e';ctx.fillRect(ox-4,oy-4,tile*10+8,tile*20+8);
 const cell=(x:number,y:number,p:number,ghost=false)=>{ctx.globalAlpha=ghost?.22:1;ctx.fillStyle=BLOCK_COLORS[p];ctx.fillRect(x+1,y+1,tile-2,tile-2);ctx.strokeStyle='#ffffff66';ctx.strokeRect(x+2,y+2,tile-4,tile-4);ctx.globalAlpha=1;};
 for(let y=0;y<20;y++)for(let x=0;x<10;x++){ctx.strokeStyle='#ffffff10';ctx.strokeRect(ox+x*tile,oy+y*tile,tile,tile);if(s.board[y][x])cell(ox+x*tile,oy+y*tile,s.board[y][x]-1);}
 if(!s.over){for(const [x,y] of blockCells(s.piece,s.rotation)){cell(ox+(s.x+x)*tile,oy+(ghostY(s)+y)*tile,s.piece,true);if(s.y+y>=0)cell(ox+(s.x+x)*tile,oy+(s.y+y)*tile,s.piece);}}
 if(s.clearFlash){ctx.fillStyle='rgba(180,245,255,'+s.clearFlash+')';ctx.fillRect(ox,oy,tile*10,tile*20);}
 const label=(t:string,x:number,y:number)=>{ctx.fillStyle='#d5e7ff';ctx.font='bold '+Math.max(11,tile*.7)+'px sans-serif';ctx.fillText(t,x,y);};
 const preview=(p:number,x:number,y:number)=>{for(const [a,b] of blockCells(p,0))cell(x+a*tile,y+b*tile,p);};
 const lx=ox-5*tile,rx=ox+11*tile;label('HOLD',lx,oy+tile);if(s.hold!==null)preview(s.hold,lx,oy+2*tile);
 label('NEXT',rx,oy+tile);s.next.forEach((p,i)=>preview(p,rx,oy+(2+i*4)*tile));
 label('LV '+s.level,lx,oy+8*tile);label('▤ '+s.lines+(s.mode==='sprint'?'/40':''),lx,oy+10*tile);label('× '+s.combo,lx,oy+12*tile);
 if(s.mode==='ultra')label(Math.ceil(Math.max(0,120-s.elapsed))+' s',lx,oy+14*tile);
}
