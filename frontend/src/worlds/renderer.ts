import {powers} from './forces';
import type {Strike} from './forces';
import {mesh,lifeVertex,lifeFragment} from './wildlife';
import type {Life} from './life';
import {cloudVolume,skyState} from './atmosphere';
import type {Weather} from './atmosphere';
import {skyVertex,skyFragment,worldVertex,worldFragment} from './shaders';
import type {World,Point} from './terrain';

export type Camera={yaw:number;pitch:number;zoom:number};
export const initialCamera=():Camera=>({yaw:0,pitch:.16,zoom:1});
const distance=(zoom:number)=>1.23+2.18/zoom;
const focal=(aspect:number)=>2.41*Math.min(1,aspect);
function rotation({pitch,yaw}:Camera){
 const c=Math.cos(yaw),s=Math.sin(yaw),a=Math.cos(pitch),b=Math.sin(pitch);
 return new Float32Array([c,s*b,-s*a,0,a,b,s,-c*b,c*a]);
}

// Project the visible surface only on demand. Pick the nearest triangle
// using perspective-correct weights, including coast and mountain silhouettes.
export function makePicker(points:Float32Array,indices:Uint32Array){
 const projected=new Float32Array(points.length);
 return (world:World,cam:Camera,aspect:number,x:number,y:number)=>{
  const m=rotation(cam),z=distance(cam.zoom),f=focal(aspect);
  for(let i=0;i<points.length;i+=3){
   const u=points[i],v=points[i+1],w=points[i+2];
   const r=1+Math.max(world.sea,world.heights[i/3]);
   const k=r/(z-r*(m[2]*u+m[5]*v+m[8]*w));
   projected[i]=f*k*(m[0]*u+m[6]*w)/aspect-x;
   projected[i+1]=f*k*(m[1]*u+m[4]*v+m[7]*w)-y;
   projected[i+2]=k;
  }
  let best=-1,hit:{site:number;centre:Point;level:number}|null=null;
  for(let i=0;i<indices.length;i+=3){
   const a=3*indices[i],b=3*indices[i+1],c=3*indices[i+2];
   const ax=projected[a],bx=projected[b],cx=projected[c];
   if((ax>0&&bx>0&&cx>0)||(ax<0&&bx<0&&cx<0))continue;
   const ay=projected[a+1],by=projected[b+1],cy=projected[c+1];
   const u=bx*cy-cx*by,v=cx*ay-ax*cy,w=ax*by-bx*ay;
   if(u<0||v<0||w<0||u+v+w===0)continue;
   const A=u*projected[a+2],B=v*projected[b+2],C=w*projected[c+2];
   const depth=(A/(1+Math.max(world.sea,world.heights[a/3]))+
    B/(1+Math.max(world.sea,world.heights[b/3]))+C/(1+Math.max(world.sea,world.heights[c/3])))/(u+v+w);
   if(depth<=best)continue;
   best=depth;
   const sum=(j:number)=>A*points[a+j]+B*points[b+j]+C*points[c+j];
   const len=Math.hypot(sum(0),sum(1),sum(2));
   hit={site:(A>=B&&A>=C?a:B>=C?b:c)/3,centre:[sum(0)/len,sum(1)/len,sum(2)/len],
    level:(A*world.heights[a/3]+B*world.heights[b/3]+C*world.heights[c/3])/(A+B+C)};
  }
  return hit;
 };
}

export function renderer(canvas:HTMLCanvasElement,points:Float32Array,indices:Uint32Array){
 const gl=canvas.getContext('webgl2',{alpha:false,antialias:true});
 if(!gl)throw Error('WebGL 2');
 const buffers:WebGLBuffer[]=[],programs:WebGLProgram[]=[];
 function program(vs:string,fs:string){
  const p=gl!.createProgram()!;
  programs.push(p);
  for(const [type,src] of [[gl!.VERTEX_SHADER,vs],[gl!.FRAGMENT_SHADER,fs]] as const){
   const shader=gl!.createShader(type)!;
   gl!.shaderSource(shader,src);gl!.compileShader(shader);
   gl!.attachShader(p,shader);gl!.deleteShader(shader);
   if(!gl!.getShaderParameter(shader,gl!.COMPILE_STATUS))throw Error(gl!.getShaderInfoLog(shader)??'shader');
  }
  gl!.linkProgram(p);
  if(!gl!.getProgramParameter(p,gl!.LINK_STATUS))throw Error(gl!.getProgramInfoLog(p)??'link');
  const locations=new Map<string,WebGLUniformLocation|null>();
  function uniform(name:string){
   if(!locations.has(name))locations.set(name,gl!.getUniformLocation(p,name));
   return locations.get(name)!;
  }
  return {uniform,use:()=>gl!.useProgram(p),set:(name:string,value:number)=>gl!.uniform1f(uniform(name),value)};
 }
 const sky=program(skyVertex,skyFragment),surface=program(worldVertex,worldFragment);
 function bind(target:number){
  const buf=gl!.createBuffer()!;
  gl!.bindBuffer(target,buf);buffers.push(buf);return buf;
 }
 const living=program(lifeVertex,lifeFragment);
 const batches=[false,true].map(animal=>{
  const vao=gl.createVertexArray();
  gl.bindVertexArray(vao);
  const vertices=mesh(animal);
  bind(gl.ARRAY_BUFFER);
  gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
  let stream:WebGLBuffer|null=null;
  for(let i=0;i<4;i++){
   if(i===2)stream=bind(gl.ARRAY_BUFFER);
   gl.enableVertexAttribArray(i);
   gl.vertexAttribPointer(i,i%2?2:3,gl.FLOAT,false,animal&&i>=2?36:20,i%2?12:0);
   gl.vertexAttribDivisor(i,i>=2?1:0);
  }
  if(animal){
   gl.enableVertexAttribArray(4);gl.vertexAttribPointer(4,4,gl.FLOAT,false,36,20);gl.vertexAttribDivisor(4,1);
  }
  gl.bindVertexArray(null);
  return {vao,stream,count:vertices.length/5,animal};
 });
 const biome=bind(gl.ARRAY_BUFFER);
 gl.vertexAttribPointer(2,3,gl.FLOAT,false,0,0);gl.enableVertexAttribArray(2);
 let revision=-1;
 const texture=gl.createTexture();
 gl.bindTexture(gl.TEXTURE_3D,texture);
 gl.texImage3D(gl.TEXTURE_3D,0,gl.R8,64,64,64,0,gl.RED,gl.UNSIGNED_BYTE,cloudVolume());
 gl.texParameteri(gl.TEXTURE_3D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
 bind(gl.ELEMENT_ARRAY_BUFFER);
 gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
 bind(gl.ARRAY_BUFFER);
 gl.bufferData(gl.ARRAY_BUFFER,points,gl.STATIC_DRAW);
 gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);gl.enableVertexAttribArray(0);
 const terrain=bind(gl.ARRAY_BUFFER);
 gl.vertexAttribPointer(1,1,gl.FLOAT,false,0,0);gl.enableVertexAttribArray(1);
 return {
  upload(world:World){gl.bindBuffer(gl.ARRAY_BUFFER,terrain);gl.bufferData(gl.ARRAY_BUFFER,world.heights,gl.DYNAMIC_DRAW);},
  draw(cam:Camera,sea:number,cursor:Point|null,radius:number,time:number,days:number,weather:Weather,world:World,life:Life,layer:number,editing:boolean,effect?:Strike & {age:number}){
   const seed=world.seed;
   const changed=revision!==life.revision;
   if(changed){
    gl.bindBuffer(gl.ARRAY_BUFFER,biome);
    gl.bufferData(gl.ARRAY_BUFFER,life.climate,gl.DYNAMIC_DRAW);
   }
   const spin=rotation(cam);
   const {sun,moon,cover,storm}=skyState(days,spin,weather,seed);
   const aspect=canvas.width/canvas.height,d=distance(cam.zoom),f=focal(aspect);
   gl.viewport(0,0,canvas.width,canvas.height);
   gl.clear(gl.DEPTH_BUFFER_BIT);
   gl.disable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);
   sky.use();sky.set('aspect',aspect);sky.set('time',time);
   gl.uniform3fv(sky.uniform('sun'),sun);
   gl.uniform3fv(sky.uniform('moon'),moon);
   sky.set('disc',f*(1+sea)/Math.sqrt(d*d-(1+sea)**2));
   gl.drawArrays(gl.TRIANGLES,0,3);
   gl.enable(gl.DEPTH_TEST);gl.enable(gl.CULL_FACE);
   surface.use();surface.set('aspect',aspect);surface.set('time',time);
   surface.set('distanceZ',d);surface.set('focal',f);surface.set('sea',sea);
   gl.uniformMatrix3fv(surface.uniform('spin'),false,spin);
   gl.uniform3fv(surface.uniform('sun'),sun);
   gl.uniform3fv(surface.uniform('moon'),moon);
   surface.set('cover',layer?0:cover);gl.uniform1i(surface.uniform('layer'),layer);surface.set('storm',storm);
   surface.set('drift',time*.012);surface.set('pattern',(seed%997)*.017);
   gl.uniform1i(surface.uniform('clouds'),0);
   gl.uniform3fv(surface.uniform('cursor'),cursor??[0,0,0]);
   surface.set('eventRadius',effect?.radius??0);
   if(effect){
    gl.uniform3fv(surface.uniform('epicentre'),effect.centre);
    const hex=powers.find(p=>p[0]===effect.kind)![3];
    gl.uniform3fv(surface.uniform('eventColor'),[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255));
    surface.set('eventAge',effect.age);
    gl.uniform1i(surface.uniform('eventKind'),powers.findIndex(p=>p[0]===effect.kind));
   }
   surface.set('radius',cursor?radius:0);
   for(const ocean of [0,1]){
    gl.uniform1i(surface.uniform('ocean'),ocean);
    gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_INT,0);
   }
   if(!layer&&!editing){
    living.use();living.set('aspect',aspect);living.set('distanceZ',d);living.set('focal',f);
    gl.uniformMatrix3fv(living.uniform('spin'),false,spin);
    gl.uniform3fv(living.uniform('sun'),sun);
    gl.disable(gl.CULL_FACE);
    for(const batch of batches){
     const count=batch.animal?life.positions(world):life.trees;
     if(!count)continue;
     gl.bindVertexArray(batch.vao);
     if(batch.animal||changed){
      gl.bindBuffer(gl.ARRAY_BUFFER,batch.stream);
      gl.bufferData(gl.ARRAY_BUFFER,(batch.animal?life.animals:life.forests).subarray(0,count*(batch.animal?9:5)),gl.DYNAMIC_DRAW);
     }
     gl.uniform1i(living.uniform('animal'),Number(batch.animal));
     gl.drawArraysInstanced(gl.TRIANGLES,0,batch.count,count);
    }
    revision=life.revision;
    gl.bindVertexArray(null);gl.enable(gl.CULL_FACE);surface.use();
   }
   if(!layer&&cover>0){
    gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    gl.uniform1i(surface.uniform('clouds'),1);
    gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_INT,0);
    gl.depthMask(true);gl.disable(gl.BLEND);
   }
  },
  dispose(){
   for(const b of batches)gl.deleteVertexArray(b.vao);
   gl.deleteTexture(texture);
   for(const b of buffers)gl.deleteBuffer(b);
   for(const p of programs)gl.deleteProgram(p);
  }
 };
}
