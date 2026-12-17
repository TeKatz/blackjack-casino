export type Stage={z:number;gates?:string[];enemy?:number;saw?:number;twin?:boolean;boss?:boolean};
export const course:Stage[]=[
 {z:23,gates:['+32','×2','+16']},{z:51,gates:['×3','+75','×2']},
 {z:82,saw:1},{z:112,enemy:42},
 {z:143,gates:['−20','÷2','+15']},{z:171,gates:['+120','×4','×3']},
 {z:203,saw:2},{z:235,enemy:145},
 {z:266,gates:['×3','+250','×2']},{z:296,gates:['÷2','−80','−150']},
 {z:327,saw:3},{z:362,gates:['+500','×4','×3']},
 {z:397,enemy:410},{z:432,gates:['×2','+750','×3']},
 {z:468,saw:4},{z:506,enemy:1250,boss:true}
];
const canyon:Stage[]=[
 {z:26,gates:['×3','+18','+42']},{z:51,saw:2},
 {z:80,gates:['+90','×4','×2']},{z:112,enemy:85},
 {z:140,gates:['×3','+185','+120']},{z:172,saw:3,twin:true},
 {z:200,gates:['−60','÷2','−100']},{z:228,gates:['+245','×2','×3']},
 {z:258,enemy:315},{z:289,saw:4},
 {z:320,gates:['×4','+510','×2']},{z:347,saw:1,twin:true},
 {z:380,gates:['÷3','−140','÷2']},{z:415,enemy:460},
 {z:446,gates:['+750','×3','×2']},{z:477,saw:5},
 {z:510,gates:['×2','+850','×3']},{z:542,saw:2,twin:true},
 {z:575,gates:['×2','−350','+600']},{z:615,enemy:2050,boss:true}
];
export const levels=[
 {name:['Frostpass','Frost Pass'],stages:course,speed:9.5},
 {name:['Glutschlucht','Ember Canyon'],stages:canyon,speed:11},
];
export function blades(s:Stage,t:number){
  if(!s.saw)return [];
  if(!s.twin)return [sawX(s.saw,t)];
  const x=9+5*Math.sin(1.9*t+s.saw);
  return [-x,x];
}
export const cap=5000;
export function applyGate(n:number,gate:string){
  const k=Number(gate.slice(1));
  return Math.max(0,Math.min(cap,gate[0]==='+'?n+k:gate[0]==='−'?n-k:gate[0]==='×'?n*k:Math.floor(n/k)));
}
export const sawX=(id:number,t:number)=>13*Math.sin(t*(1.15+id*.16)+id);
export function formation(n:number){
  const cols=Math.min(57,Math.ceil(Math.sqrt(n*1.6)));
  const rows=Math.ceil(n/Math.max(1,cols));
  const gap=Math.min(.92,20.5/Math.max(1,cols));
  return {cols,rows,gap};
}
// Reserve room for the entire formation. Even at the cap the center can reach both outer gates.
export function center(x:number,count:number){
  const {cols,gap}=formation(count);
  const limit=Math.min(14,17.4-cols*gap/2);
  return Math.max(-limit,Math.min(limit,x));
}
export function fresh(level=0){
  return {level,n:12,x:0,target:0,z:0,time:0,pending:0,index:0,foe:0,attrition:0,peak:12,
    phase:'ready' as 'ready'|'run'|'fight'|'won'|'lost',paused:false,
    flash:'',delta:0,at:-2,hitX:0};
}
export type Legion=ReturnType<typeof fresh>;
function change(g:Legion,n:number,flash:string,x=g.x){
  g.delta=n-g.n;g.n=n;g.flash=flash;g.at=g.time;g.hitX=x;
  g.x=center(g.x,n);
  g.peak=Math.max(g.peak,n);
  if(!n)g.phase='lost';
}
export function advance(g:Legion,dt:number,direction=0){
  if(g.paused)return;
  g.pending+=dt;
  while(g.pending>=1/120){
    g.pending-=1/120;
    if(direction&&g.phase==='run')g.target=Math.max(-14,Math.min(14,g.x+direction*21/120));
    tick(g,1/120);
  }
}
function tick(g:Legion,dt:number){
  if(g.paused||g.phase==='ready'||g.phase==='lost'||g.phase==='won')return;
  g.time+=dt;
  const route=levels[g.level];
  const stage=route.stages[g.index];
  if(g.phase==='fight'){
    g.attrition+=dt*Math.max(12,(stage.enemy??0)/(stage.boss?5:2.4));
    const loss=Math.min(g.n,g.foe,Math.floor(g.attrition));
    g.attrition-=loss;g.n-=loss;g.foe-=loss;
    if(!g.n)g.phase='lost';
    else if(!g.foe){
      g.phase=stage.boss?'won':'run';g.index++;
      change(g,g.n,'⚔');
    }
    return;
  }
  g.x+=Math.max(-dt*21,Math.min(dt*21,center(g.target,g.n)-g.x));
  g.z=Math.min(stage.z,g.z+dt*route.speed);
  if(g.z<stage.z)return;
  if(stage.enemy){
    g.foe=stage.enemy;g.attrition=0;g.phase='fight';return;
  }
  if(stage.gates){
    const gate=stage.gates[g.x<-6?0:g.x<6?1:2];
    change(g,applyGate(g.n,gate),gate);
  }
  if(stage.saw){
    const cutters=blades(stage,g.time);
    const {cols,gap}=formation(g.n);
    let loss=0;
    for(let i=0;i<g.n;i++){
      const offset=(i%cols-(cols-1)/2)*gap;
      if(cutters.some(x=>Math.abs(g.x+offset-x)<2.35))loss++;
    }
    change(g,g.n-loss,'✹',cutters.length===1?cutters[0]:g.x);
  }
  g.index++;
}
