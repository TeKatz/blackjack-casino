export const structures = [
 {id:'dust',name:['Dust collector','Staubsammler'],cost:12,growth:1.16,rate:1.2,unlock:0},
 {id:'belt',name:['Asteroid belt','Asteroidengürtel'],cost:90,growth:1.19,rate:8,unlock:45},
 {id:'planet',name:['Protoplanet','Protoplanet'],cost:650,growth:1.21,rate:48,unlock:300},
 {id:'star',name:['Star system','Sternsystem'],cost:4500,growth:1.23,rate:280,unlock:2000},
 {id:'nebula',name:['Nebula nursery','Sternentstehungsgebiet'],cost:32000,growth:1.25,rate:1700,unlock:14000},
 {id:'arm',name:['Galactic arm','Galaxienarm'],cost:240000,growth:1.27,rate:11000,unlock:100000},
] as const;
export type State={version:1;matter:number;total:number;levels:number[];focus:number;gravity:number;pending:number;savedAt:number};
const LIMIT=1e100;
export const MAX_PENDING=40;
const safe=(v:unknown,max=LIMIT)=>typeof v==='number'&&Number.isFinite(v)?Math.max(0,Math.min(max,v)):0;
export const fresh=(now:number):State=>({version:1,matter:0,total:0,levels:structures.map(()=>0),focus:0,gravity:0,pending:0,savedAt:now});
export function normalize(raw:unknown,now:number):State{
 if(!raw||typeof raw!=='object'||(raw as Partial<State>).version!==1)return fresh(now);
 const s=raw as Partial<State>,matter=safe(s.matter);
 return {version:1,matter,total:Math.max(matter,safe(s.total)),levels:structures.map((_,i)=>Math.floor(safe(Array.isArray(s.levels)?s.levels[i]:0,250))),focus:Math.floor(safe(s.focus,80)),gravity:Math.floor(safe(s.gravity,80)),pending:safe(s.pending),savedAt:typeof s.savedAt==='number'&&Number.isFinite(s.savedAt)?Math.min(now,Math.max(0,s.savedAt)):now};
}
export function earn(s:State,amount:number):State{amount=safe(amount);return {...s,matter:safe(s.matter+amount),total:safe(s.total+amount)};}
export const pulseValue=(s:State)=>Math.pow(1.7,s.focus)*2;
export const production=(s:State)=>structures.reduce((sum,g,i)=>sum+g.rate*s.levels[i]*(2**Math.floor(s.levels[i]/10)),0)*Math.pow(1.28,s.gravity);
export const cost=(s:State,i:number)=>Math.ceil(structures[i].cost*Math.pow(structures[i].growth,s.levels[i]));
export const upgradeCost=(s:State,kind:'focus'|'gravity')=>Math.ceil((kind==='focus'?20:150)*Math.pow(1.85,s[kind]));
export function buy(s:State,i:number):State{
 if(!Number.isInteger(i)||i<0||i>=structures.length||s.total<structures[i].unlock||s.levels[i]>=250)return s;
 const price=cost(s,i);if(s.matter<price)return s;
 return {...s,matter:s.matter-price,levels:s.levels.map((n,j)=>j===i?n+1:n)};
}
export function upgrade(s:State,kind:'focus'|'gravity'):State{
 const price=upgradeCost(s,kind);if(s[kind]>=80||s.matter<price||(kind==='gravity'&&s.levels[0]===0))return s;
 return {...s,matter:s.matter-price,[kind]:s[kind]+1};
}
export function advance(s:State,now:number):State{
 const elapsed=Math.max(0,Math.min(8*3600,(now-s.savedAt)/1000));
 return {...earn(s,production(s)*elapsed),savedAt:Math.max(s.savedAt,now)};
}
export function recover(s:State,now:number):State{return {...earn(advance(s,now),s.pending),pending:0};}
export type Dust={x:number;y:number;vx:number;vy:number;age:number;value:number};
export function stepDust(p:Dust,dt:number,gravity:number,horizon:number):boolean{
 const r2=p.x*p.x+p.y*p.y,r=Math.sqrt(r2);
 if(r<=horizon)return true;
 const force=gravity/Math.pow(r2+120,1.5);
 p.vx-=p.x*force*dt;p.vy-=p.y*force*dt;
 const drag=Math.exp(-.32*dt);p.vx*=drag;p.vy*=drag;
 p.x+=p.vx*dt;p.y+=p.vy*dt;p.age+=dt;
 return Math.hypot(p.x,p.y)<=horizon;
}
export function makeDust(angle:number,radius:number,value=0):Dust{
 const radial=value>0?75:18,tangent=value>0?12:65;
 return {x:Math.cos(angle)*radius,y:Math.sin(angle)*radius,vx:-Math.cos(angle)*radial-Math.sin(angle)*tangent,vy:-Math.sin(angle)*radial+Math.cos(angle)*tangent,age:0,value};
}
