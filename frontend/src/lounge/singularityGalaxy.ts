import {bands,bandFraction,fieldRadius,horizonRadius,orbitSpeed,regions,PARTICLE_COUNT,diskMass,blackHoleMass,abilityActive} from './singularityModel';
import type {State} from './singularityModel';
import {matterTypes,evolutions,evolutionIndex} from './singularityContent';

// Stable GPU vertices: radius, angle, mass-reservoir index, rank, size,
// brightness, and RGB. No per-frame particle allocations or geometry rebuilds.
export const STAR_STRIDE=9;
const regionRanges=regions.map((_,i)=>[bands.findIndex(b=>b.region===i),bands.length-1-[...bands].reverse().findIndex(b=>b.region===i)] as const);
const random=(i:number)=>{const x=Math.sin(i*12.9898+78.233)*43758.5453;return x-Math.floor(x);};
const clamp=(v:number,lo:number,hi:number)=>Math.min(hi,Math.max(lo,v));
export function generateGalaxy(){
 const data=new Float32Array(PARTICLE_COUNT*STAR_STRIDE);
 let offset=0,seed=1;
 for(let i=0;i<bands.length;i++){
  const b=bands[i],color=regions[b.region].color,type=matterTypes[b.type];
  for(let j=0;j<b.count;j++,seed++){
   const rank=(j+.5)/b.count,r=Math.max(4,b.radius+(rank*2-1)*b.spread),arm=j%4;
   // Dense winding arms, irregular clusters, and scattered inter-arm matter.
   const diffuse=random(seed*13)<.19;
   const a=diffuse?random(seed*17)*Math.PI*2:arm*Math.PI/2+r*.024+(random(seed*7)-.5)*(.24+.27*r/285)+.075*Math.sin(r*.38+arm*2);
   const bright=random(seed*5),size=(.52+Math.pow(bright,5)*1.6)*(j%13===0?type.size:1);
   const tint=random(seed*3),red=((color>>16)&255)/255,green=((color>>8)&255)/255,blue=(color&255)/255;
   const blend=j%13===0?.75:.14,tc=type.color;
   data.set([r,a,i,rank,size,bright,red*(.84+.16*tint)*(1-blend)+((tc>>16)&255)/255*blend,green*(.83+.17*tint)*(1-blend)+((tc>>8)&255)/255*blend,blue*(1-blend)+(tc&255)/255*blend],offset);
   offset+=STAR_STRIDE;
  }
 }
 return data;
}
const VERTEX=`#version 300 es
precision highp float;
in vec4 aOrbit;
in vec2 aStyle;
in vec3 aColor;
uniform vec2 uFractions[58];
uniform vec2 uViewport;
uniform float uScale,uTime,uField,uHorizon,uDrag,uTides,uPixelRatio,uPulse;
uniform vec2 uAnomalyRange;
out vec3 vColor;
out float vAlpha;
void main(){
 int band=int(aOrbit.z);
 vec2 f=uFractions[band];
 float rank=aOrbit.w,r=aOrbit.x,angle=aOrbit.y;
 if(rank<=f.x){gl_Position=vec4(3.,3.,0.,1.);gl_PointSize=1.;vAlpha=0.;vColor=aColor;return;}
 float bound=step(rank,f.y);
 float influence=max(clamp((uField-r+3.)/12.,0.,1.),.65*step(uAnomalyRange.x,aOrbit.z)*step(aOrbit.z,uAnomalyRange.y));
 float orbit=.085*pow(48./max(12.,r),.92);
 float phase=uTime*orbit+influence*.25*(uDrag-1.)*sin(uTime*orbit*1.5+angle);
 float inflow=clamp((f.y-rank)/max(.0000001,f.y-f.x),0.,1.);
 // Unbound bodies are pulled into eccentric paths; bound bodies move inward.
 float deformation=influence*(.12+.05*uPulse+.022*uTides);
 float eccentric=r*(1.-min(.46,deformation)*( .5+.5*sin(angle+phase*1.6)));
 float radius=mix(eccentric,mix(r,uHorizon+1.6,.15+.85*inflow),bound);
 float theta=angle+phase+bound*inflow*(2.4+.22*uDrag)+influence*.35*sin(phase*1.5+rank*18.);
 vec2 p=vec2(cos(theta)*radius,sin(theta)*radius*.83);
 gl_Position=vec4(p*uScale*2./uViewport,0.,1.);
 gl_PointSize=clamp((aStyle.x*1.4+bound*.9)*uPixelRatio*sqrt(max(.7,uScale/uPixelRatio)),1.,10.);
 vColor=mix(aColor,vec3(1.,.72,.44),bound*.45+influence*.11);
 vAlpha=(.10+.32*pow(aStyle.y,3.))*(1.+bound*.95+influence*.18);
}
`;
const FRAGMENT=`#version 300 es
precision mediump float;
in vec3 vColor;
in float vAlpha;
out vec4 outColor;
void main(){
 float d=length(gl_PointCoord-.5)*2.;
 if(d>1.)discard;
 float light=pow(1.-d,1.35);
 outColor=vec4(vColor,vAlpha*light);
}
`;
function compile(gl:WebGL2RenderingContext,type:number,source:string){
 const shader=gl.createShader(type);if(!shader)throw Error('shader unavailable');
 gl.shaderSource(shader,source);gl.compileShader(shader);
 if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)){const error=gl.getShaderInfoLog(shader);gl.deleteShader(shader);throw Error(error??'shader compile');}
 return shader;
}
export function createGalaxyRenderer(glCanvas:HTMLCanvasElement,overlay:HTMLCanvasElement,onMode:(mode:'gpu'|'fallback')=>void){
 const vertices=generateGalaxy(),ctx=overlay.getContext('2d');if(!ctx)throw Error('canvas unavailable');
 let gl:WebGL2RenderingContext|null=null,program:WebGLProgram|null=null,buffer:WebGLBuffer|null=null,vao:WebGLVertexArrayObject|null=null;
 let uniforms:Record<string,WebGLUniformLocation|null>={},gpu=false,disposed=false,width=1,height=1,dpr=1,scale=1;
 const fractions=new Float32Array(bands.length*2);
 function release(){
  if(gl){if(vao)gl.deleteVertexArray(vao);if(buffer)gl.deleteBuffer(buffer);if(program)gl.deleteProgram(program);}
  program=null;buffer=null;vao=null;
 }
 function init(){
  try{
   gl=glCanvas.getContext('webgl2',{alpha:false,antialias:false,preserveDrawingBuffer:false});
   if(!gl)throw Error('WebGL2 unavailable');
   const vs=compile(gl,gl.VERTEX_SHADER,VERTEX),fs=compile(gl,gl.FRAGMENT_SHADER,FRAGMENT);
   program=gl.createProgram();if(!program)throw Error('program unavailable');
   gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);gl.deleteShader(vs);gl.deleteShader(fs);
   if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program)??'link failed');
   buffer=gl.createBuffer();vao=gl.createVertexArray();if(!buffer||!vao)throw Error('buffer unavailable');
   gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
   for(const [name,count,start] of [['aOrbit',4,0],['aStyle',2,4],['aColor',3,6]] as const){
    const loc=gl.getAttribLocation(program,name);if(loc<0)throw Error('attribute unavailable');
    gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,count,gl.FLOAT,false,STAR_STRIDE*4,start*4);
   }
   for(const n of ['uFractions[0]','uViewport','uScale','uTime','uField','uHorizon','uDrag','uTides','uPixelRatio','uPulse','uAnomalyRange'])uniforms[n]=gl.getUniformLocation(program,n);
   gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE);gl.clearColor(.012,.014,.028,1);gpu=true;glCanvas.style.visibility='visible';onMode('gpu');
  }catch{release();gpu=false;glCanvas.style.visibility='hidden';onMode('fallback');}
 }
 const lost=(event:Event)=>{event.preventDefault();gpu=false;glCanvas.style.visibility='hidden';onMode('fallback');};
 const restored=()=>{if(!disposed)init();};
 glCanvas.addEventListener('webglcontextlost',lost);glCanvas.addEventListener('webglcontextrestored',restored);init();
 function resize(w:number,h:number,pixelRatio:number){
  width=Math.max(1,w);height=Math.max(1,h);dpr=clamp(pixelRatio,1,2);
  for(const canvas of [glCanvas,overlay]){canvas.width=Math.max(1,Math.round(width*dpr));canvas.height=Math.max(1,Math.round(height*dpr));}
  gl?.viewport(0,0,glCanvas.width,glCanvas.height);
 }
 function draw(s:State,time:number,zoom:number,motion:boolean,flash:number){
  if(disposed)return;
  const horizon=horizonRadius(s),field=fieldRadius(s),drag=orbitSpeed(s),tides=s.levels[4]+(abilityActive(s,2)?14:0),pulse=s.savedAt<s.pulseUntil;
  const anomaly=abilityActive(s,3),first=anomaly?regionRanges[s.anomalyRegion][0]:99,last=anomaly?regionRanges[s.anomalyRegion][1]:-1;
  scale=Math.min(width/610,height/520)*zoom;
  for(let i=0;i<bands.length;i++){fractions[i*2]=bandFraction(s,i);fractions[i*2+1]=bandFraction(s,i,true);}
  if(gpu&&gl&&program&&vao){
   gl.viewport(0,0,glCanvas.width,glCanvas.height);gl.clear(gl.COLOR_BUFFER_BIT);gl.useProgram(program);gl.bindVertexArray(vao);
   gl.uniform2fv(uniforms['uFractions[0]'],fractions);gl.uniform2f(uniforms.uViewport,glCanvas.width,glCanvas.height);
   gl.uniform1f(uniforms.uScale,scale*dpr);gl.uniform1f(uniforms.uTime,time);gl.uniform1f(uniforms.uField,field);gl.uniform1f(uniforms.uHorizon,horizon);
   gl.uniform1f(uniforms.uDrag,drag);gl.uniform1f(uniforms.uTides,tides);gl.uniform1f(uniforms.uPixelRatio,dpr);gl.uniform1f(uniforms.uPulse,pulse?1:0);gl.uniform2f(uniforms.uAnomalyRange,first,last);
   gl.drawArrays(gl.POINTS,0,PARTICLE_COUNT);
  }
  ctx!.setTransform(dpr,0,0,dpr,0,0);ctx!.clearRect(0,0,width,height);
  ctx!.translate(width/2,height/2);ctx!.scale(scale,scale);
  if(!gpu){
   // Deterministic fallback draws about 12,000 of the very same finite parcels.
   for(let j=0;j<PARTICLE_COUNT;j+=10){
    const o=j*STAR_STRIDE,r=vertices[o],angle=vertices[o+1],band=vertices[o+2],rank=vertices[o+3],size=vertices[o+4],bright=vertices[o+5],a=fractions[band*2],b=fractions[band*2+1];
    if(rank<=a)continue;
    const bound=rank<=b,influence=Math.max(clamp((field-r+3)/12,0,1),band>=first&&band<=last?.65:0),orbit=.085*Math.pow(48/Math.max(12,r),.92),phase=time*orbit+influence*.25*(drag-1)*Math.sin(time*orbit*1.5+angle),inflow=bound?clamp((b-rank)/Math.max(.0000001,b-a),0,1):0;
    const eccentric=r*(1-Math.min(.46,influence*(.12+(pulse?.05:0)+.022*tides))*(.5+.5*Math.sin(angle+phase*1.6)));
    const radius=bound?r+(horizon+1.6-r)*(.15+.85*inflow):eccentric,theta=angle+phase+(bound?inflow*(2.4+.22*drag):0)+influence*.35*Math.sin(phase*1.5+rank*18);
    ctx!.fillStyle='rgba('+Math.round(vertices[o+6]*255)+','+Math.round(vertices[o+7]*255)+','+Math.round(vertices[o+8]*255)+','+(.27+.5*bright)+')';
    ctx!.fillRect(Math.cos(theta)*radius,Math.sin(theta)*radius*.83,size,size);
   }
  }
  const ring=(r:number,y:number,color:string,w:number)=>{ctx!.beginPath();ctx!.ellipse(0,0,r,r*y,0,0,Math.PI*2);ctx!.strokeStyle=color;ctx!.lineWidth=w;ctx!.stroke();};
  if(field<315)ring(field,.83,pulse?'rgba(255,195,132,.60)':'rgba(171,160,240,.29)',pulse?1.1:.65);
  if(flash>0&&motion)ring(field*(1+.12*(1-flash)),.83,'rgba(226,192,255,'+flash*.72+')',1.3);
  if(abilityActive(s,0))ring(field*(.66+.34*(motion?(time*.6)%1:1)),.83,'rgba(151,204,255,.55)',1.3);
  if(abilityActive(s,4)){ring(field*.88,.83,'rgba(221,160,255,.5)',1.5);ring(field,.83,'rgba(221,160,255,.5)',1.5);}
  if(anomaly&&first>=0&&last>=0){ring(bands[first].radius,.83,'rgba(124,239,221,.55)',1.2);ring(bands[last].radius,.83,'rgba(124,239,221,.55)',1.2);}
  const glow=Math.min(1,Math.log10(1+diskMass(s))/Math.max(1,Math.log10(blackHoleMass(s)))+(abilityActive(s,1)?.35:0));
  if(glow>0){
   const g=ctx!.createRadialGradient(0,0,Math.max(0,horizon*.65),0,0,horizon+10+glow*9);
   g.addColorStop(0,'rgba(255,160,75,0)');g.addColorStop(.45,'rgba(255,166,96,'+(.08+glow*.23)+')');g.addColorStop(1,'rgba(133,83,225,0)');
   ctx!.fillStyle=g;ctx!.beginPath();ctx!.arc(0,0,horizon+10+glow*9,0,Math.PI*2);ctx!.fill();
   for(let j=0;j<4;j++)ring(horizon+2+j*2,.83,'rgba(255,186,113,'+(.12+glow*.34)*(1-j*.2)+')',.8);
  }
  ctx!.fillStyle='#020207';ctx!.beginPath();ctx!.arc(0,0,horizon,0,Math.PI*2);ctx!.fill();ring(horizon,1,evolutions[evolutionIndex(blackHoleMass(s))].color,1.05);
 }
 return {resize,draw,dispose(){disposed=true;glCanvas.removeEventListener('webglcontextlost',lost);glCanvas.removeEventListener('webglcontextrestored',restored);release();}};
}
