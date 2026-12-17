import {opening,levels,formation,center,blades,type Legion} from './legionModel';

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
   const forest=g.level===2,neon=g.level===3,hot=g.level===1,course=levels[g.level].stages;
   const party=formation(g.n),fight=g.phase==='fight';
   const length=party.rows*party.gap;
   zoom+=(Math.max(39+length*1.1,19*w/h+length*.55)-zoom)*.07;
   const focus=g.z+6-length*.46,pan=g.x*.11;
   gl.uniform4f(cam,focus,zoom,pan,w/h);gl.uniform1f(clock,g.time);
   gl.clearColor(hot?.95:.65,hot?.56:.82,hot?.3:.95,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
   function label(x:number,y:number,z:number,txt:string,col:string,scale=1){
     const depth=zoom+.73*(z-focus)-.68*y;
     const px=w*.5+(x-pan)*w*.77/depth,py=h*.5-(.68*(z-focus)+.73*y)*w*.77/depth;
     const size=Math.max(14,Math.min(w*.029,w*1.12/depth))*scale;
     ctx.font='900 '+size+'px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
     const width=ctx.measureText(txt).width+size*.84;
     ctx.fillStyle=col;ctx.beginPath();ctx.roundRect(px-width/2,py-size*.71,width,size*1.42,size*.24);ctx.fill();
     ctx.fillStyle='#fff';ctx.fillText(txt,px,py);
   }
   // Repeatable scenery anchored in track coordinates, independent of frame rate.
   put(0,-6,g.z+30,260,1,200,forest?0x165740:neon?0x130e35:hot?0xe84316:0x398ca8);
   const t=motion?g.time:0;
   for(let i=Math.floor((g.z-48)/5);i<(g.z+106)/5;i++){
     const z=i*5;
     put(0,-1.02,z,36,2,4.985,forest?(i%2?0xa78a61:0x9c8058):neon?(i%2?0x292655:0x322c64):hot?(i%2?0xa26854:0xa96e57):(i%2?0x9ab5cd:0xa4bfd4));
     for(const side of [-1,1]){
       const u=i*13.72+side*2.7;
       const stone=forest?0x594630:neon?0x161741:hot?0x633444:0x6482a5;
       put(side*18.2,-1,z,.66,2.7,5,stone);
       put(side*18.2,.37,z,.69,.1,5,forest?0xb5e673:neon?0xff33bd:hot?0xf9ae4a:0xf5fbff);
       put(side*6,0,z,.1,.02,2,0xf9ffff);
       put(side*17.35,0,z,.14,.02,5,forest?0xffed96:neon?0x25fcff:hot?0xffbe61:0xdcfaff);
       for(let j=0;j<4;j++){
         put(side*(15.8+j*.42),.006,z+Math.sin(j+u),.21,.02,.72,stone,.42*side);
         put(side*(19.8+j*.76),-4.9,z+Math.sin(t+u+j),.4,.15,1.9,hot?0xffbb27:0x88e8ff,.5);
       }
       if(neon){
         const x=side*(23+Math.sin(u)*2),height=4+3*Math.sin(u*2);
         put(x,-3,z,5,height*2+6,4.7,0x231845);
         put(x,height,z,5.1,.24,4.75,i%2?0xff38aa:0x29faff);
         for(let j=0;j<7;j++)put(x-side*2.52,height-j*.84,z,.09,.19,3.8,j%3?0x5951d2:0xec4bae);
         put(side*12,.01,z,11.8,.025,.08,0x5452a0);
         put(side*18.2,1.3,z,.18,2.4,.15,0x1edcec);
         continue;
       }
       if(forest){
         const x=side*(23.5+Math.sin(u)*2);
         put(x,-2,z,8,3.9,5.2,0x427431);
         put(x,2,z,1.2,5,1.3,0x664428);
         for(let j=0;j<3;j++){
           put(x+Math.cos(u+j),3.7+j*.92,z+j*.42,4.4-j,1.9,4.2-j,[0x206346,0x448637,0x83b749][j],u);
           put(side*(19+j*.32),.15,z+j,1.25,1.65,1.4,0x548c37,u);
           put(side*19.4,1.1,z+j,.52,.45,.55,j%2?0xffc549:0xf26c8b);
         }
         put(side*18.2,.65,z,.7,1.9,.7,stone);
         continue;
       }
       if(i%3===0){
         put(side*18.2,1.5,z,.38,3,.38,0x293449);
         put(side*18.2,2.9,z,.8,.9,.8,0xffdb81);
         put(side*18.2,3.5,z,1,.26,1,stone);
         for(let j=0;j<5;j++)put(side*(18.5+j*.41),2.1+.14*Math.sin(t*5-j),z+.22*Math.sin(t*4-j),.45,1.05,.08,hot?0xe6332d:0x2457bc);
       }
       const x=side*(24+Math.sin(u)*2);
       if(hot){
         for(let j=0;j<4;j++){
           const height=2.3+j*2+Math.cos(u)*1.5;
           put(x,-5+height*.48,z,6-j*.81,height,5.6-j*.72,[0x4d2536,0x743341,0xaa4637,0xde7140][j],.13);
         }
         put(x,3.42+Math.cos(u)*1.47,z,3.65,.23,3.6,0xffb54c,.13);
         for(let j=0;j<4;j++){
           const rise=(t*2+j*1.6+i+120)%6;
           put(side*(19.8+Math.cos(u+rise)),rise-2,z+j*.65,.17,.34,.17,0xffbd36,rise);
         }
       }else{
         put(x,-3.3,z,7,5,5.2,0xbeddee);
         for(let k=0;k<2;k++){
           const height=1.6+.75*Math.cos(u+k*3);
           const px=x+side*k*3;
           put(px,-.1,z,.45,2,.45,0x574239);
           for(let j=0;j<3;j++){
             const width=height*(1.28-j*.29);
             put(px,j*height*.62,z,width,height*.8,width,0x165869,.75);
             put(px,j*height*.62+height*.34,z,width*.95,height*.29,width*.95,0xeaffff,.75);
           }
         }
       }
       if(i%6===0){
         const px=side*22;
         put(px,1.8,z,4.6,5.8,4.6,stone);
         put(px,4.8,z,5.2,.6,5.2,hot?0xe29347:0xf4ffff);
         for(const dx of [-1.8,1.8])for(const dz of [-1.8,1.8])
           put(px+dx,5.6,z+dz,1.05,1.6,1.05,stone);
         put(px-side*2.32,2,z,.1,1.55,.65,0xffdf83);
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
         for(const side of [-1,1]){
           put(x+side*5.8,.28,z,.92,.54,.88,0x26374a);
           put(x+side*5.8,3.73,z,.68,.56,.67,0xffe9af);
           for(let k=0;k<4;k++){
             const y=.5+(t*3+k*.8)%3;
             put(x+side*(5.3+.18*Math.sin(t*6+k)),y,z,.13,.22,.13,0xffffff);
           }
         }
         for(let k=-1;k<=1;k++){
           const p=(t*2+k+3)%3;
           put(x+2*k,.06,z-1.6+p*.42,.36,.06,.36,color,.78);
         }
         if(z-g.z<39)label(x,3.6,z,gate,bad?'#b62440':gate[0]==='×'?'#682acc':'#047c89');
       }
     }
     if(s.safe!==undefined){
       const mid=opening(s,g.level,g.time);
       for(const side of [-1,1]){
         const end=Math.min(18,Math.max(-18,mid+side*8.5));
         const span=18-side*end;
         if(span<.01)continue;
         const x=end+side*span/2;
         put(x,.04,z,span,.06,2.2,0x922642);
         if(forest){
           put(x,.84,z,span,1.55,1.6,0x35512d);
           for(let j=.35;j<span;j+=.8){
             put(end+side*j,1.65,z,.7,1.1+.5*Math.sin(j),1.25,0x759d30,j);
             put(end+side*j,1.14,z-.91,.36,.4,.83,0xff8167,j*.12);
           }
         }else{
           put(end,1.65,z,.53,3.3,.7,0xff3f97);
           for(let j=0;j<4;j++)put(x,.5+j*.8,z,span,.15,.13,0xff288f);
         }
       }
       for(let j=-1;j<=1;j++)put(mid+j*.75,.08,z-1.6,.65,.08,.65,0x44ff98,.78);
     }
     if(s.saw){
       put(0,.02,z,36,.05,.22,0x9d3544);
       for(const x of blades(s,g.time)){
       for(let j=0;j<6;j++)put(x,.46,z,4.7,.45,.8,0xda3442,g.time*5+j*.524);
       put(x,.78,z,2,.25,2,0xffbd38,g.time*5);
       put(x,.97,z,.68,.26,.68,0x592139,g.time*5);
       for(let j=0;j<6;j++){
         const a=g.time*5+j*Math.PI/3;
         put(x+2*Math.cos(a),.75,z+2*Math.sin(a),.55,.24,.53,0xffe6a8,-a);
       }
       }
     }
     if(s.enemy){
       const engaged=i===g.index&&fight;
       const count=engaged?Math.min(g.foe,s.enemy):s.enemy;
       if(s.flank&&!engaged){
         put(0,.05,z-1,12,.06,2,0xbc4432);
         for(const side of [-1,1])put(side*12,.05,z-1,11.7,.06,2,0x31c58d);
       }
       if(s.drone!==undefined&&!engaged){
         const dx=s.drone;
         put(dx,.04,z-2.5,12,.06,5,0xa31c50);
         for(let j=0;j<6;j++)put(dx,.09,z-5+(j+t*3)%6,11.9,.045,.18,0xff3654);
         put(dx,3.8,z-2,3.1,.82,1.6,0x35224d);
         put(dx,3.6,z-2.83,1.3,.26,.1,0xff245e);
         for(const side of [-1,1]){
           put(dx+side*1.7,4.4,z-2,2.4,.14,.36,0x50e1ff,t*16);
           put(dx+side*1.4,1.9,z-2,.08,3.4,.08,0xff5264);
         }
         if(z-g.z<32)label(dx,5,z-2,'−30%','#ab154b',.64);
       }
       const x=center(g.x*Math.max(0,1-(z-g.z)/26),count);
       squads.push({x,z:z+1,count,red:true,boss:!!s.boss});
       if(s.flank){
         const {cols,gap}=formation(count);
         for(let j=0;j<cols;j++){
           const sx=x+(j-(cols-1)/2)*gap;
           put(sx,.61,z+.67,gap*.89,1.25,.18,0x5d2830);
           put(sx,.65,z+.54,gap*.23,1,.12,0xffca53);
         }
       }
       if(z-g.z<40)label(x,s.boss?6:2.6,z+3,(s.boss?'♛ ':'')+(engaged?g.foe:s.flank&&Math.abs(g.x)<=6?count*2:count),'#ab1b3c',.85);
     }
   }
   // Ground shadows keep the formation readable on the snow.
   for(const squad of squads){
     const {cols,gap,rows}=formation(squad.count);
     const width=gap;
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
   if(motion&&g.phase==='run'){
     for(let j=0;j<36;j++){
       const life=(t*2.8+j*.618)%1;
       const radius=(1-life)*.22;
       put(g.x+Math.sin(j*31)*party.cols*party.gap*.45,.09+life*.55,
         g.z-length-life*2,radius,radius,radius,hot?0xffb672:0xebffff,j);
     }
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
     const width=gap;
     const size=Math.min(1.13,gap*1.19);
     const compact=count>900;
     for(let i=0;i<count;i++){
       const row=Math.floor(i/cols),col=i%cols;
       const dx=(col-(cols-1)/2)*width;
       const dz=row*gap+.15*Math.sin(i*35);
       const a=fight&&row<2?.26*Math.sin(g.time*18+i):0;
       const spawned=motion&&!red&&g.delta>0&&i>=count-g.delta&&age<.52;
       const bounce=spawned?Math.sin(Math.PI*age/.52)*(1+.4*Math.sin(i)):0;
       const bob=.048*Math.abs(Math.sin(g.time*14+i*1.78))+bounce;
       const swing=fight&&row<2?.35*Math.sin(g.time*12+i):0;
       put(x+dx,.015+bob,z+(red?1:-1)*dz+a,size,size,size,red?(forest?0xcc512b:neon?0xff2c9c:0xff3952):0x127aff,(red?Math.PI:0)+swing);
     }
     flush(compact?simple:unit,compact?simpleCount:unitCount);
     if(boss)put(x,0,z+2,4.6,4.6,4.6,0xb01941,Math.PI);
   }
   if(n)flush(unit,unitCount);
   if(motion){
     ctx.fillStyle=forest?'#fee65dab':neon?'#2ffaff91':hot?'#ffcd70b0':'#ffffffae';
     for(let j=0;j<115;j++){
       const px=(j*311+Math.sin(t+j)*24+w)%w,py=((j*197+t*110)%h);
       ctx.fillRect(px,hot?h-py:py,1+j%3,hot?5:1+j%3);
     }
     if(age<.32){
       ctx.strokeStyle=g.delta<0?'#ff675d':'#fff4ad';
       ctx.globalAlpha=1-age/.32;ctx.lineWidth=7;
       ctx.strokeRect(0,0,w,h);ctx.globalAlpha=1;
     }
   }
   if(g.n){
     label(g.x,2.45,g.z+1.1,String(g.n),'#004dc2',.88);
     if(!fight&&age<1)label(g.hitX,6+age*2,g.z,g.flash===String(g.delta)||g.flash==='+'+g.delta?g.flash:g.flash+'   '+(g.delta>0?'+':'')+g.delta,g.delta<0?'#ab1b3c':'#087663',.7);
   }
 }
 return {render,dispose(){gl.deleteBuffer(mesh);gl.deleteBuffer(instances);gl.deleteProgram(program);}};
}
