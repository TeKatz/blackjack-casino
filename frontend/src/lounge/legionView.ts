import {course,formation,spacing,sawX,type Legion} from './legionModel';

const vertex=`#version 300 es
layout(location=0) in vec3 point;
layout(location=1) in vec3 tint;
layout(location=2) in float limb;
layout(location=3) in vec3 pos;
layout(location=4) in vec3 size;
layout(location=5) in vec3 color;
layout(location=6) in float angle;
uniform vec4 camera;
uniform float time;
out vec3 rgb;
void main(){
  vec3 p=point;
  float stride=sin(time*14.+float(gl_InstanceID)*1.78);
  if(limb!=0.){p.z+=stride*limb*.2;p.y+=max(0.,stride*limb)*.12;}
  p*=size;
  float c=cos(angle),s=sin(angle);
  p=vec3(c*p.x-s*p.z,p.y,s*p.x+c*p.z)+pos;
  float z=p.z-camera.x;
  float depth=camera.y+.73*z-.68*p.y;
  gl_Position=vec4((p.x-camera.z)*1.54,(.68*z+.73*p.y)*1.54*camera.w,depth*.988-1.,depth);
  rgb=mix(tint.r<0.?-tint*color:tint,vec3(.69,.85,.96),smoothstep(24.,94.,z));
}`;
const fragment=`#version 300 es
precision highp float;
in vec3 rgb;
out vec4 outColor;
void main(){outColor=vec4(rgb,1.);}`;

export function view(canvas:HTMLCanvasElement,overlay:HTMLCanvasElement){
 const context=canvas.getContext('webgl2',{alpha:false,antialias:true});
 if(!context)throw Error('WebGL 2');
 const gl=context;
 const ctx=overlay.getContext('2d')!;
 const program=gl.createProgram()!;
 for(const [kind,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]] as const){
   const shader=gl.createShader(kind)!;gl.shaderSource(shader,source);gl.compileShader(shader);
   if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader)??'shader');
   gl.attachShader(program,shader);gl.deleteShader(shader);
 }
 gl.linkProgram(program);
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('link');
 gl.useProgram(program);gl.enable(gl.DEPTH_TEST);
 const cam=gl.getUniformLocation(program,'camera'),clock=gl.getUniformLocation(program,'time');
 const data:number[]=[];
 function box(x:number,y:number,z:number,w:number,h:number,d:number,col:number,limb=0){
   const r=col<0?-1:(col>>16)/255,g=col<0?-1:(col>>8&255)/255,b=col<0?-1:(col&255)/255;
   for(const [face,k] of [['0123',.78],['4567',.65],['0154',.43],['3267',1.14],['0374',.64],['1265',.91]] as const){
     for(const j of [0,1,2,0,2,3]){
       const i=+face[j];
       data.push(x+(i%4===1||i%4===2?.5:-.5)*w,y+(i%4>=2?.5:-.5)*h,z+(i>=4?.5:-.5)*d,r*k,g*k,b*k,limb);
     }
   }
 }
 box(0,0,0,1,1,1,-1);
 const unit=data.length/7;
 for(const side of [-1,1]){
   box(side*.106,.16,0,.15,.32,.2,0x243550,side);
   box(side*.26,.48,0,.13,.31,.22,-1,-side);
 }
 box(0,.47,0,.4,.4,.29,-1);
 box(0,.67,0,.39,.09,.31,0xffc963);
 box(0,.84,0,.47,.33,.41,-1);
 box(0,.81,.21,.39,.13,.03,0x101c36);
 box(0,1.06,0,.09,.13,.48,0xffdf96);
 const unitCount=data.length/7-unit;
 const simple=data.length/7;
 box(0,.27,0,.4,.54,.32,0x243550);
 box(0,.66,0,.53,.58,.42,-1);
 box(0,.98,0,.16,.09,.4,0xffd77e);
 const simpleCount=data.length/7-simple;
 const mesh=gl.createBuffer(),instances=gl.createBuffer();
 gl.bindBuffer(gl.ARRAY_BUFFER,mesh);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);
 gl.bindBuffer(gl.ARRAY_BUFFER,instances);
 const stream=new Float32Array(8000*10);
 gl.bufferData(gl.ARRAY_BUFFER,stream.byteLength,gl.DYNAMIC_DRAW);
 for(let i=0;i<7;i++){
   gl.bindBuffer(gl.ARRAY_BUFFER,i<3?mesh:instances);
   gl.enableVertexAttribArray(i);
   gl.vertexAttribPointer(i,i===2||i===6?1:3,gl.FLOAT,false,i<3?28:40,(i<3?i:i-3)*12);
   if(i>=3)gl.vertexAttribDivisor(i,1);
 }
 let n=0,zoom=34;
 function put(x:number,y:number,z:number,w:number,h:number,d:number,color:number,a=0){
   stream[n++]=x;stream[n++]=y;stream[n++]=z;stream[n++]=w;stream[n++]=h;stream[n++]=d;
   stream[n++]=(color>>16)/255;stream[n++]=(color>>8&255)/255;stream[n++]=(color&255)/255;stream[n++]=a;
 }
 function flush(start:number,count:number){
   gl.bindBuffer(gl.ARRAY_BUFFER,instances);gl.bufferSubData(gl.ARRAY_BUFFER,0,stream,0,n);
   gl.drawArraysInstanced(gl.TRIANGLES,start,count,n/10);n=0;
 }
 function render(g:Legion,motion:boolean){
   const w=canvas.clientWidth,h=canvas.clientHeight;
   if(!w||!h)return;
   if(canvas.width!==w||canvas.height!==h){
     canvas.width=overlay.width=w;canvas.height=overlay.height=h;gl.viewport(0,0,w,h);
   }
   ctx.clearRect(0,0,w,h);
   const party=formation(g.n),fight=g.phase==='fight';
   const length=party.rows*party.gap;
   zoom+=(Math.max(34+length*1.05,19*w/h+length*.55)-zoom)*.07;
   const focus=g.z+6-length*.46,pan=g.x*.11;
   gl.uniform4f(cam,focus,zoom,pan,w/h);gl.uniform1f(clock,g.time);
   gl.clearColor(.65,.82,.95,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
   function label(x:number,y:number,z:number,txt:string,col:string,scale=1){
     const depth=zoom+.73*(z-focus)-.68*y;
     const px=w*.5+(x-pan)*w*.77/depth,py=h*.5-(.68*(z-focus)+.73*y)*w*.77/depth;
     const size=Math.max(14,Math.min(w*.029,w*1.12/depth))*scale;
     ctx.font='900 '+size+'px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
     const width=ctx.measureText(txt).width+size*.84;
     ctx.fillStyle=col;ctx.beginPath();ctx.roundRect(px-width/2,py-size*.71,width,size*1.42,size*.24);ctx.fill();
     ctx.fillStyle='#fff';ctx.fillText(txt,px,py);
   }
   // Snowbound causeway and pine-covered cliffs.
   put(0,-6,g.z+30,260,1,200,0x398ca8);
   for(let i=Math.floor((g.z-44)/5);i<(g.z+106)/5;i++){
     const z=i*5;
     put(0,-1.02,z,36,2,4.985,i%2?0xa9bfd3:0xb1c7d9);
     for(const side of [-1,1]){
       put(side*18.2,-1,z,.66,2.7,5,0xf5fbff);
       put(side*18.2,.51,z,.45,.32,1,0x6482a5);
       put(side*6,0,z,.1,.02,2,0xf9ffff);
       const x=side*(30+Math.sin(i*12)*3);
       put(x,-3.3,z,12,5,5.2,0xbeddee);
       const t=2.2+Math.cos(i*17+side);
       for(let j=0;j<3;j++){
         put(x,j*t*.58,z,t*(1.3-j*.27),t*.72,t*(1.3-j*.27),0x226575,.75);
         put(x,j*t*.58+t*.33,z,t*(1.24-j*.27),t*.22,t*(1.24-j*.27),0xeaffff,.75);
       }
     }
   }
   const squads=[{x:g.x,z:g.z,count:g.n,red:false,boss:false}];
   for(let i=g.index;i<course.length;i++){
     const s=course[i],z=s.z;
     if(z-g.z>75)break;
     if(s.gates){
       for(let j=0;j<3;j++){
         const x=(j-1)*12,gate=s.gates[j],bad='−÷'.includes(gate[0]);
         const color=bad?0xf64252:gate[0]==='×'?0x9550ff:0x00baba;
         for(const a of [-5.8,5.8])put(x+a,1.8,z,.32,3.6,.46,color);
         put(x,3.65,z,11.9,.26,.48,color);put(x,.035,z,11.6,.06,.7,color);
         if(z-g.z<39)label(x,3.6,z,gate,bad?'#b62440':gate[0]==='×'?'#682acc':'#047c89');
       }
     }
     if(s.saw){
       put(0,.02,z,36,.05,.22,0x9d3544);
       const x=sawX(s.saw,g.time);
       for(let j=0;j<6;j++)put(x,.46,z,4.7,.45,.8,0xda3442,g.time*5+j*.524);
       put(x,.78,z,2,.25,2,0xffbd38,g.time*5);
     }
     if(s.enemy){
       const count=i===g.index&&fight?g.foe:s.enemy;
       const x=g.x*Math.max(0,1-(z-g.z)/26);
       squads.push({x,z:z+1,count,red:true,boss:!!s.boss});
       if(z-g.z<40)label(x,s.boss?6:2.6,z+3,(s.boss?'♛ ':'')+count,'#ab1b3c',.85);
     }
   }
   // Ground shadows keep the formation readable on the snow.
   for(const squad of squads){
     const {cols,gap,rows}=formation(squad.count);
     const width=spacing(squad.x,cols,gap);
     for(let row=0;row<rows;row++){
       const total=Math.min(cols,squad.count-row*cols);
       put(squad.x+(total-cols)*width/2,.055,squad.z+(squad.red?1:-1)*row*gap,total*width,.02,gap*.78,0x748eaa);
     }
   }
   const age=g.time-g.at;
   if(motion&&age<.7)for(let i=0;i<45;i++){
     const r=age*(3+i%11);
     put(g.hitX+r*Math.sin(i*4),.6+age*(10+i%6)-15*age*age,g.z+r*Math.cos(i*4),.18,.24,.18,g.delta<0?0xff5842:0xffdd65,i);
   }
   if(fight&&motion){
     const reach=Math.min(12,party.cols*party.gap*.45);
     for(let i=0;i<80;i++){
       const t=(g.time*2.7+i*.618)%1;
       put(g.x+Math.sin(i*17)*reach,.25+6*t*(1-t),g.z+.5+Math.cos(i)*t,.15,.19,.16,i%3?0xffcd58:0xffffff,i);
     }
   }
   flush(0,unit);
   for(const squad of squads){
     const {x,z,count,red,boss}=squad;
     const {cols,gap}=formation(count);
     const width=spacing(x,cols,gap);
     const size=Math.min(1.13,gap*1.19,width*1.56);
     const compact=count>900;
     for(let i=0;i<count;i++){
       const row=Math.floor(i/cols),col=i%cols;
       const dx=(col-(cols-1)/2)*width;
       const dz=row*gap+.15*Math.sin(i*35);
       const a=fight&&row<2?.26*Math.sin(g.time*18+i):0;
       const bob=compact?.045*Math.sin(g.time*14+i*1.78):0;
       put(x+dx,.015+bob,z+(red?1:-1)*dz+a,size,size,size,red?0xff3952:0x127aff,red?Math.PI:0);
     }
     flush(compact?simple:unit,compact?simpleCount:unitCount);
     if(boss)put(x,0,z+2,4.6,4.6,4.6,0xb01941,Math.PI);
   }
   if(n)flush(unit,unitCount);
   if(g.n){
     label(g.x,2.45,g.z+1.1,String(g.n),'#004dc2',.88);
     if(!fight&&age<1)label(g.hitX,6+age*2,g.z,g.flash+'   '+(g.delta>0?'+':'')+g.delta,g.delta<0?'#ab1b3c':'#087663',.7);
   }
 }
 return {render,dispose(){gl.deleteBuffer(mesh);gl.deleteBuffer(instances);gl.deleteProgram(program);}};
}
