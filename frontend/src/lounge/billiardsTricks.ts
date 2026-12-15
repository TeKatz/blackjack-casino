import {rack,placeBall} from './billiardsPhysics';
import type {Match,Stroke} from './billiardsRules';
import {newMatch} from './billiardsRules';
import {TRICK_LAYOUTS} from './billiardsTrickLayouts';
type Point={x:number;y:number};
export type Trick={index:number;chapter:number;pocket:number;first:number;target:number;bank:boolean;minRails:number;maxRails:number;control:'none'|'draw'|'follow';positions:{id:number;x:number;y:number}[];ghost:Point;direction:Point;zone?:Point&{r:number}};
export const chapters=[
 {en:'Precision',de:'Präzision',desc:['Pot the marked ball. Longer cuts and obstacles appear after the opening three shots.','Versenke die markierte Kugel. Nach den ersten drei Stößen folgen längere Schnittwinkel und Hindernisse.']},
 {en:'Needle Thread',de:'Nadelöhr',desc:['Find a precise cut through a crowded table. Leave every other ball on the table.','Finde den präzisen Schnittwinkel zwischen den Hindernissen. Alle anderen Kugeln müssen auf dem Tisch bleiben.']},
 {en:'Chain Reaction',de:'Kettenreaktion',desc:['Hit ball 1 first to pot ball 2 in the marked pocket. No other ball may fall.','Triff zuerst die 1, um die 2 in der markierten Tasche zu versenken. Keine weitere Kugel darf fallen.']},
 {en:'Off the Cushion',de:'Über die Bande',desc:['Contact the indicated number of cushions with the cue ball before hitting the object ball.','Berühre mit der Weißen die angegebene Anzahl Banden vor dem ersten Kugelkontakt.']},
 {en:'Cue Ball Control',de:'Kontrolle der Weißen',desc:['Pot the target and stop the cue ball inside the highlighted zone.','Versenke die Zielkugel und stoppe die Weiße innerhalb der markierten Zielzone.']},
] as const;
export function trickLayout(index:number):Trick{return TRICK_LAYOUTS[Math.max(0,Math.min(49,Math.trunc(index)))]??TRICK_LAYOUTS[0];}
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
 if(s.first!==trick.first||s.potted.length!==1||!s.potted.some(p=>p.id===trick.target&&p.pocket===trick.pocket)||s.cueRailsBefore<trick.minRails||s.cueRailsBefore>trick.maxRails)return false;
 const cue=m.table.balls.find(b=>b.id===0);if(!cue||cue.potted)return false;
 return !trick.zone||Math.hypot(cue.x-trick.zone.x,cue.y-trick.zone.y)<=trick.zone.r;
}
