export type BlockMode='marathon'|'sprint'|'ultra';
export type BlockAction='left'|'right'|'soft'|'rotate'|'reverse'|'drop'|'hold';
type Point=[number,number];
const shapes:Point[][]=[[[0,1],[1,1],[2,1],[3,1]],[[0,0],[1,0],[0,1],[1,1]],[[1,0],[0,1],[1,1],[2,1]],[[1,0],[2,0],[0,1],[1,1]],[[0,0],[1,0],[1,1],[2,1]],[[0,0],[0,1],[1,1],[2,1]],[[2,0],[0,1],[1,1],[2,1]]];
export const BLOCK_COLORS=['#61ddff','#ffd465','#cb83ff','#65e8a4','#ff718b','#7c9cff','#ffa566'];
export type NeonBlocksRun={kind:'neon-blocks';score:number;elapsed:number;over:boolean;seed:number;mode:BlockMode;board:number[][];bag:number[];next:number[];piece:number;rotation:number;x:number;y:number;hold:number|null;canHold:boolean;lines:number;combo:number;level:number;gravity:number;lock:number;lockResets:number;completed:boolean;clearFlash:number};
type Event='score'|'fail'|'stage'|null;
const row=()=>Array<number>(10).fill(0);
export function blockCells(piece:number,rotation:number):Point[]{
 let cells=shapes[piece].map(([x,y]):Point=>[x,y]);
 if(piece===1)return cells;
 const size=piece===0?3:2;
 for(let r=0;r<rotation;r++)cells=cells.map(([x,y]):Point=>[size-y,x]);
 return cells;
}
function rand(s:NeonBlocksRun){s.seed=(Math.imul(s.seed,1664525)+1013904223)>>>0;return s.seed/4294967296;}
function draw(s:NeonBlocksRun){if(!s.bag.length){s.bag=[0,1,2,3,4,5,6];for(let i=6;i>0;i--){const j=Math.floor(rand(s)*(i+1));[s.bag[i],s.bag[j]]=[s.bag[j],s.bag[i]];}}return s.bag.pop()!;}
function fits(s:NeonBlocksRun,x=s.x,y=s.y,r=s.rotation,p=s.piece){return blockCells(p,r).every(([dx,dy])=>{const a=x+dx,b=y+dy;return a>=0&&a<10&&b<20&&(b<0||s.board[b][a]===0);});}
function spawn(s:NeonBlocksRun,p?:number){if(p===undefined){p=s.next.shift()!;s.next.push(draw(s));}s.piece=p;s.x=3;s.y=0;s.rotation=0;s.gravity=0;s.lock=0;s.lockResets=0;if(!fits(s))s.over=true;}
export function createNeonBlocksRun(seed:number,mode:BlockMode='marathon'):NeonBlocksRun{
 const s:NeonBlocksRun={kind:'neon-blocks',score:0,elapsed:0,over:false,seed:seed>>>0,mode,board:Array.from({length:20},row),bag:[],next:[],piece:0,rotation:0,x:3,y:0,hold:null,canHold:true,lines:0,combo:0,level:1,gravity:0,lock:0,lockResets:0,completed:false,clearFlash:0};s.next=[draw(s),draw(s),draw(s)];spawn(s);return s;
}
export function ghostY(s:NeonBlocksRun){let y=s.y;while(fits(s,s.x,y+1))y++;return y;}
function settle(s:NeonBlocksRun):Event{
 for(const [x,y] of blockCells(s.piece,s.rotation)){if(s.y+y<0){s.over=true;return 'fail';}s.board[s.y+y][s.x+x]=s.piece+1;}
 const kept=s.board.filter(r=>r.some(v=>!v)),n=20-kept.length;s.board=[...Array.from({length:n},row),...kept];s.combo=n?s.combo+1:0;
 if(n){s.lines+=n;s.score=Math.min(100000000,s.score+([0,100,300,500,800][n]??800)*s.level+50*Math.max(0,s.combo-1));s.level=1+Math.floor(s.lines/10);s.clearFlash=.2;}
 if(s.mode==='sprint'&&s.lines>=40){s.completed=true;s.over=true;return 'stage';}
 s.canHold=true;spawn(s);return s.over?'fail':n?'score':null;
}
export function actNeonBlocks(s:NeonBlocksRun,a:BlockAction):Event{
 if(s.over)return null;
 if(a==='hold'){if(!s.canHold)return null;const p=s.hold;s.hold=s.piece;s.canHold=false;spawn(s,p===null?undefined:p);return s.over?'fail':null;}
 if(a==='drop'){const y=ghostY(s);s.score=Math.min(100000000,s.score+2*(y-s.y));s.y=y;return settle(s);}
 if(a==='soft'){if(fits(s,s.x,s.y+1)){s.y++;s.score=Math.min(100000000,s.score+1);s.lock=0;return 'score';}return null;}
 let moved=false;
 if(a==='left'||a==='right'){const x=s.x+(a==='left'?-1:1);if(fits(s,x)){s.x=x;moved=true;}}
 else{const r=(s.rotation+(a==='rotate'?1:3))%4;for(const [dx,dy] of [[0,0],[-1,0],[1,0],[-2,0],[2,0],[0,-1],[0,-2]])if(fits(s,s.x+dx,s.y+dy,r)){s.x+=dx;s.y+=dy;s.rotation=r;moved=true;break;}}
 if(moved&&s.lockResets<15){s.lock=0;s.lockResets++;}return null;
}
export function stepNeonBlocks(s:NeonBlocksRun,dt:number):Event{
 if(s.over)return null;s.elapsed+=dt;s.clearFlash=Math.max(0,s.clearFlash-dt);
 const limit=s.mode==='ultra'?120:21600;if(s.elapsed>=limit){s.elapsed=limit;s.completed=s.mode==='ultra';s.over=true;return s.completed?'stage':'fail';}
 s.gravity+=dt;const speed=Math.max(.075,.8*Math.pow(.82,s.level-1));
 while(s.gravity>=speed){s.gravity-=speed;if(fits(s,s.x,s.y+1)){s.y++;s.lock=0;s.lockResets=0;}else break;}
 if(!fits(s,s.x,s.y+1)){s.lock+=dt;if(s.lock>=.38)return settle(s);}else s.lock=0;return null;
}
