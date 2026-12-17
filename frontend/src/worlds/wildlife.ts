// Low-poly meshes in a local east/up/north frame. The final attribute
// identifies legs and head for procedural walking and grazing.
export function mesh(animal:boolean){
 const data:number[]=[];
 function part(x:number,y:number,z:number,w:number,h:number,d:number,tint:number,joint=0,cone=false){
  const sides=cone?7:4;
  function vertex(i:number,top:boolean,scale:number){
   const angle=(i+.5)*Math.PI*2/sides;
   data.push(x+Math.cos(angle)*w*scale,y+(top?h:0),z+Math.sin(angle)*d*scale,tint,joint);
  }
  for(let i=0;i<sides;i++){
   for(const [k,top,r] of [[i,0,1],[i+1,0,1],[i,1,cone?0:.86],
    [i,1,.86],[i+1,0,1],[i+1,1,.86],[i,1,.86],[i+1,1,.86],[0,1,0],
    [i,0,1],[i+1,0,1],[0,0,0]].slice(0,cone?3:12))vertex(k,!!top,r);
  }
 }
 if(!animal){
  part(0,-.17,0,.105,.76,.105,0);
  part(0,.29,0,.39,.66,.39,1,0,true);
  part(0,.56,0,.30,.64,.30,2,0,true);
 }else{
  part(0,.29,0,.73,.46,.39,1);
  part(.48,.58,0,.28,.36,.25,2,2);
  part(.67,.61,0,.16,.15,.19,0,2);
  for(const s of [-1,1]){
   part(.39,.89,.12*s,.06,.21,.066,0,2,true);
   for(const t of [-1,1])part(t*.32,-.05,s*.16,.096,.43,.09,0,s*t);
  }
 }
 return new Float32Array(data);
}
export const lifeVertex=`#version 300 es
layout(location=0) in vec3 shape;
layout(location=1) in vec2 detail;
layout(location=2) in vec3 anchor;
layout(location=3) in vec2 state;
layout(location=4) in vec4 genes;
uniform mat3 spin;
uniform float focal,aspect,distanceZ;
uniform bool animal;
out vec3 pos,tint;
void main(){
 vec3 n=normalize(anchor),east=normalize(cross(vec3(0,1,0),n)),north=cross(n,east);
 vec3 v=shape;
 if(animal){
  if(abs(detail.y)==1.)v.x+=.145*detail.y*sin(12.566*max(state.y,0.))*(1.-v.y*2.);
  if(detail.y==2.&&state.y<0.)v.xy+=vec2(.13,-.42);
  v.y*=.8+genes.y*.4;
  if(genes.w>.5){v.y*=.78;v.x*=1.24;v.z*=.84;}
  v.xz=mat2(cos(state.x),sin(state.x),-sin(state.x),cos(state.x))*v.xz;
  v*=.014*genes.x;
  tint=detail.x<.5?vec3(.21,.105,.07):detail.x<1.5?vec3(.95,.48,.14):vec3(1.,.84,.54);
  if(detail.x>.5){
   tint=mix(tint,vec3(.99,.96,.89),smoothstep(.42,.82,genes.z));
   if(genes.w>.5)tint=mix(vec3(.21,.17,.31),vec3(.57,.72,.95),genes.z);
  }
 }else{
  if(state.y>6.5){v.xz*=1.24;v.y*=.82;}
  v*=state.x;
  tint=detail.x<.5?vec3(.32,.17,.08):mix(vec3(.035,.31,.26),vec3(.22,.58,.13),state.y-6.);
  if(state.y>7.5)tint=vec3(.035,.47,.23);
  if(detail.x>1.5)tint*=1.28;
 }
 pos=spin*(anchor+east*v.x+n*v.y+north*v.z);
 float w=distanceZ-pos.z;
 gl_Position=vec4(pos.xy*vec2(focal/aspect,focal),w*1.01-.18,w);
}`;
export const lifeFragment=`#version 300 es
precision highp float;
in vec3 pos,tint;
uniform vec3 sun;
out vec4 color;
void main(){
 vec3 normal=normalize(cross(dFdx(pos),dFdy(pos)));
 float day=smoothstep(-.23,.29,dot(normalize(pos),sun));
 color=vec4(tint*(.24+day*(.37+.65*max(dot(normal,sun),0.))),1.);
}`;
