export type Stage={z:number;gates?:string[];enemy?:number;saw?:number;boss?:boolean};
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
export const finish=course[course.length-1].z;
export const cap=5000;
export function applyGate(n:number,gate:string){
  const k=Number(gate.slice(1));
  return Math.max(0,Math.min(cap,gate[0]==='+'?n+k:gate[0]==='−'?n-k:gate[0]==='×'?n*k:Math.floor(n/k)));
}
export const sawX=(id:number,t:number)=>13*Math.sin(t*(1.15+id*.16)+id);
export function formation(n:number){
  const cols=Math.min(75,Math.ceil(Math.sqrt(n*1.6)));
  const rows=Math.ceil(n/Math.max(1,cols));
  const gap=Math.min(.92,27/Math.max(1,cols));
  return {cols,rows,gap};
}
export function spacing(x:number,cols:number,gap:number){
  return Math.min(gap,2*(17.5-Math.abs(x))/Math.max(1,cols-1));
}
export function fresh(){
  return {n:12,x:0,target:0,z:0,time:0,pending:0,index:0,foe:0,attrition:0,peak:12,
    phase:'ready' as 'ready'|'run'|'fight'|'won'|'lost',paused:false,
    flash:'',delta:0,at:-2,hitX:0};
}
export type Legion=ReturnType<typeof fresh>;
function change(g:Legion,n:number,flash:string,x=g.x){
  g.delta=n-g.n;g.n=n;g.flash=flash;g.at=g.time;g.hitX=x;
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
  const stage=course[g.index];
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
  const edge=Math.min(14,17.4-formation(g.n).cols*.123);
  g.x+=Math.max(-dt*21,Math.min(dt*21,Math.min(edge,Math.max(-edge,g.target))-g.x));
  g.z=Math.min(stage.z,g.z+dt*9.5);
  if(g.z<stage.z)return;
  if(stage.enemy){
    g.foe=stage.enemy;g.attrition=0;g.phase='fight';return;
  }
  if(stage.gates){
    const gate=stage.gates[g.x<-6?0:g.x<6?1:2];
    change(g,applyGate(g.n,gate),gate);
  }
  if(stage.saw){
    const x=sawX(stage.saw,g.time);
    const {cols,gap}=formation(g.n);
    let loss=0;
    for(let i=0;i<g.n;i++){
      const offset=(i%cols-(cols-1)/2)*spacing(g.x,cols,gap);
      if(Math.abs(g.x+offset-x)<2.35)loss++;
    }
    change(g,g.n-loss,'✹',x);
  }
  g.index++;
}
