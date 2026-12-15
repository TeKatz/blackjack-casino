import {WIDTH,HEIGHT,RADIUS,POCKETS,rack,placeBall} from './billiardsPhysics';
import type {Match,Stroke} from './billiardsRules';
import {newMatch} from './billiardsRules';
type Point={x:number;y:number};
export type Trick={index:number;chapter:number;pocket:number;first:number;target:number;bank:boolean;control:'none'|'draw'|'follow';positions:{id:number;x:number;y:number}[];ghost:Point;direction:Point};
export const chapters=[
 {en:'Straight Line',de:'Gerade Linie',desc:['Pocket the marked ball with a straight shot.','Versenke die markierte Kugel mit einem geraden Stoß.']},
 {en:'The Cut',de:'Der Schnitt',desc:['Find the correct cut angle.','Finde den richtigen Schnittwinkel.']},
 {en:'Chain Reaction',de:'Kettenreaktion',desc:['Hit ball 1 first to pocket ball 2.','Triff zuerst die 1, um die 2 zu versenken.']},
 {en:'Off the Cushion',de:'Über die Bande',desc:['The cue ball must touch a cushion before contacting the target.','Die Weiße muss vor dem ersten Kugelkontakt eine Bande berühren.']},
 {en:'Cue Ball Control',de:'Kontrolle der Weißen',desc:['Pot the target and control the final position of the cue ball.','Versenke die Zielkugel und kontrolliere die Endposition der Weißen.']},
] as const;
const unit=(x:number,y:number)=>{const d=Math.hypot(x,y)||1;return {x:x/d,y:y/d};};
const add=(a:Point,d:Point,n:number)=>({x:a.x+d.x*n,y:a.y+d.y*n});
export function trickLayout(index:number):Trick{
 const level=Math.max(0,Math.min(49,Math.trunc(index))),chapter=Math.floor(level/10),n=level%10;
 let pocket=(n+[1,4,0,1,2][chapter])%6;
 if(chapter===3)pocket=n%2===0?1:4;
 const p=POCKETS[pocket],top=p.y===0,s=top?1:-1,mirror=n%2===0?1:-1;
 const inward=unit(p.x===0?1:p.x===WIDTH?-1:chapter===3?mirror*(.13+n*.012):mirror*(.05+(n%5)*.11),s*(p.x===0||p.x===WIDTH?1.05:1));
 const dist=chapter===3?68+n*3:chapter===4?115+n*7:80+n*8;
 const target=chapter===2?2:1,object=add(p,inward,dist),ghost=add(object,inward,2*RADIUS);
 let cue:Point,first=1,positions:{id:number;x:number;y:number}[]=[{id:target,...object}];
 if(chapter===2){
  const intermediary=add(object,inward,46+n*3);positions.push({id:1,...intermediary});cue=add(intermediary,inward,65+n*3);
 }else if(chapter===3){
  // Reverse the intended cue direction at the opposite cushion. The
  // slight angle is intentional; actual rebound depends on rubber friction.
  const rail=top?HEIGHT-RADIUS:RADIUS,travel=(rail-ghost.y)/inward.y,bx=ghost.x+inward.x*travel;
  cue={x:Math.max(45,Math.min(WIDTH-45,bx+inward.x*(90+n*5))),y:rail-s*(90+n*5)};
 }else{
  cue=add(ghost,inward,chapter===4?31+n*2:70+n*8);
  if(chapter===1){const tangent={x:-inward.y,y:inward.x};cue=add(cue,tangent,(n%2===0?1:-1)*(45+n*4));}
  cue={x:Math.max(25,Math.min(WIDTH-25,cue.x)),y:Math.max(25,Math.min(HEIGHT-25,cue.y))};
 }
 positions.push({id:0,...cue});
 return {index:level,chapter,pocket,first,target,bank:chapter===3,control:chapter===4?(n%2===0?'draw':'follow'):'none',positions,ghost,direction:{x:-inward.x,y:-inward.y}};
}
export function trickMatch(trick:Trick):Match{
 const m=newMatch('practice','local');m.table=rack();
 const ids=new Set(trick.positions.map(p=>p.id));
 m.table.balls=m.table.balls.filter(b=>ids.has(b.id));
 // Clear all locations before laying out balls to avoid their previous rack.
 for(const b of m.table.balls)b.potted=true;
 for(const p of trick.positions)if(!placeBall(m.table,p.id,p.x,p.y))throw Error('Invalid trickshot layout '+trick.index);
 m.table.balls.sort((a,b)=>a.id-b.id);m.table.needsCue=false;return m;
}
export function trickSuccess(trick:Trick,m:Match,s:Stroke):boolean{
 if(s.first!==trick.first||s.potted.some(p=>p.id===0)||!s.potted.some(p=>p.id===trick.target&&p.pocket===trick.pocket)||trick.bank&&!s.cueRailBefore)return false;
 const cue=m.table.balls.find(b=>b.id===0);if(!cue||cue.potted)return false;
 const projection=(cue.x-trick.ghost.x)*trick.direction.x+(cue.y-trick.ghost.y)*trick.direction.y;
 return trick.control==='none'||(trick.control==='draw'?projection<=-13:projection>=13);
}
