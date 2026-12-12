import {asset,MODELS,GRID,cellKey,cameraBasis,parseObj,roadMask,roadShape} from './districtModel';
import type {City,Cell,Kind,Lot} from './districtModel';
import {analyzeCity,lotDetails,frontage,influence,neighborhood} from './districtNeighborhood';
import type {Detail,Surface,ViewMode} from './districtNeighborhood';
import {BUILD_MS,REMOVE_MS,REJECT_MS,buildPose,removePose,clamp01,ease} from './districtMotion';
import type {BuildEffect,Rejection} from './districtMotion';
import {VEHICLE_MODELS,vehicleLength} from './districtTraffic';
import type {VehiclePose,VehicleKind} from './districtTraffic';
type Color=readonly [number,number,number];
const surfaceColors:Record<Surface,Color>={lawn:[.40,.56,.34],concrete:[.54,.55,.55],paving:[.48,.57,.60],path:[.76,.75,.66],fence:[.77,.67,.48],industrialFence:[.36,.40,.43],hedge:[.23,.43,.24],residentialZone:[.28,.82,.39],commercialZone:[.26,.59,.97],industrialZone:[.93,.67,.21],natureZone:[.34,.74,.68]};
type Mesh={buffer:WebGLBuffer;count:number;texture:WebGLTexture};
const vertex=`
attribute vec3 aPos;attribute vec2 aUV;attribute vec3 aNormal;
attribute vec4 aInstance;attribute vec3 aTint;
uniform float uInstanced;
varying vec3 vTint;
uniform vec2 uOffset,uRotation,uCamera,uScale,uPan,uModel;
varying vec2 vUV;varying float vLight;
void main(){
 vec2 rot=mix(uRotation,aInstance.zw,uInstanced);
 vec2 offset=mix(uOffset,aInstance.xy,uInstanced);
 vec2 xz=vec2(aPos.x*rot.x-aPos.z*rot.y,aPos.x*rot.y+aPos.z*rot.x)*uModel.x+offset;
 vTint=mix(vec3(1.),aTint,uInstanced);
 float y=aPos.y*uModel.x+uModel.y;
 float x=xz.x*uCamera.x-xz.y*uCamera.y;
 float z=xz.x*uCamera.y+xz.y*uCamera.x;
 gl_Position=vec4(x*uScale.x+uPan.x,(y*.866-z*.5)*uScale.y+uPan.y,-(y*.5+z*.866)/48.,1.);
 vec3 n=vec3(aNormal.x*rot.x-aNormal.z*rot.y,aNormal.y,aNormal.x*rot.y+aNormal.z*rot.x);
 vLight=.63+.37*max(0.,dot(normalize(n),normalize(vec3(-.5,1.,.75))));
 vUV=aUV;
}`;
const fragment=`
precision mediump float;
varying vec2 vUV;varying float vLight;
varying vec3 vTint;
uniform sampler2D uTexture;uniform vec3 uColor;uniform float uAlpha;
void main(){vec4 tex=texture2D(uTexture,vUV);gl_FragColor=vec4(tex.rgb*uColor*vTint*vLight,uAlpha);}
`;
function compile(gl:WebGLRenderingContext,type:number,source:string){
 const s=gl.createShader(type);if(!s)throw Error('Shader unavailable');
 gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){const msg=gl.getShaderInfoLog(s);gl.deleteShader(s);throw Error(msg??'Shader error');}return s;
}
function imageAt(url:string):Promise<HTMLImageElement>{return new Promise((resolve,reject)=>{const image=new Image();image.onload=()=>resolve(image);image.onerror=()=>reject(Error('Missing texture '+url));image.src=url;});}
export class DistrictRenderer{
 private gl:WebGLRenderingContext;
 private program:WebGLProgram;
 private meshes=new Map<string,Mesh>();
 private textures:WebGLTexture[]=[];
 private buffers:WebGLBuffer[]=[];
 private ground:Mesh;
 private groundBatches=new Map<number,[Mesh,Mesh]>();
 private detailCache:{city:City;size:number;normal:[Surface,Mesh][];zones:[Surface,Mesh][]}|null=null;
 private disposed=false;
 private uniforms:Record<string,WebGLUniformLocation|null>={};
 private attributes:number[];
 private instancing:ANGLE_instanced_arrays|null;
 private instanceBuffer:WebGLBuffer|null=null;
 private instanceAttributes:number[];
 private instanceData=new Float32Array(80*7);
 constructor(private canvas:HTMLCanvasElement){
  const gl=canvas.getContext('webgl',{antialias:true,alpha:false});if(!gl)throw Error('WebGL unavailable');this.gl=gl;this.instancing=gl.getExtension('ANGLE_instanced_arrays');
  const program=gl.createProgram();if(!program)throw Error('WebGL unavailable');this.program=program;
  const vs=compile(gl,gl.VERTEX_SHADER,vertex),fs=compile(gl,gl.FRAGMENT_SHADER,fragment);
  gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);gl.deleteShader(vs);gl.deleteShader(fs);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program)??'Link error');
  this.attributes=['aPos','aUV','aNormal'].map(name=>gl.getAttribLocation(program,name));
  this.instanceAttributes=['aInstance','aTint'].map(name=>gl.getAttribLocation(program,name));
  if(this.instancing){this.instanceBuffer=gl.createBuffer();if(this.instanceBuffer)this.buffers.push(this.instanceBuffer);}
  for(const name of ['uOffset','uRotation','uCamera','uScale','uPan','uTexture','uColor','uModel','uAlpha','uInstanced'])this.uniforms[name]=gl.getUniformLocation(program,name);
  const white=this.texture();gl.bindTexture(gl.TEXTURE_2D,white);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,255,255,255]));
  const plane=[[-.49,0,-.49],[.49,0,-.49],[.49,0,.49],[-.49,0,-.49],[.49,0,.49],[-.49,0,.49]].flatMap(v=>[...v,0,0,0,1,0]);
  this.ground=this.mesh(new Float32Array(plane),white);
 }
 private texture(){const gl=this.gl,t=gl.createTexture();if(!t)throw Error('Texture allocation failed');this.textures.push(t);gl.bindTexture(gl.TEXTURE_2D,t);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);return t;}
 private mesh(data:Float32Array,texture:WebGLTexture):Mesh{const gl=this.gl,b=gl.createBuffer();if(!b)throw Error('Buffer allocation failed');this.buffers.push(b);gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);return {buffer:b,count:data.length/8,texture};}
 async load(signal:AbortSignal){
  const assets=[...MODELS,...VEHICLE_MODELS];
  const data=await Promise.all(assets.map(async b=>{const response=await fetch(asset(b),{signal});if(!response.ok)throw Error('Missing model '+b.file);return {id:b.id,pack:b.pack,mesh:parseObj(await response.text(),b.pack==='roads'?1:b.pack==='cars'?vehicleLength[b.id as VehicleKind]:.94)};}));
  const images=await Promise.all([...new Set(assets.map(m=>m.pack))].map(async pack=>({pack,image:await imageAt('/district/'+pack+'/Textures/colormap.png')})));
  if(this.disposed||signal.aborted)return;
  const textures=new Map<string,WebGLTexture>();
  for(const {pack,image} of images){const gl=this.gl,t=this.texture();gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);textures.set(pack,t);}
  for(const model of data)this.meshes.set(model.id,this.mesh(model.mesh,textures.get(model.pack)!));
 }
 private draw(mesh:Mesh,x:number,z:number,rotation:number,color:readonly [number,number,number],size:number,scale=1,lift=0,alpha=1){
  const gl=this.gl,u=this.uniforms;gl.bindBuffer(gl.ARRAY_BUFFER,mesh.buffer);
  for(let i=0;i<3;i++){const loc=this.attributes[i];if(loc<0)continue;gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,[3,2,3][i],gl.FLOAT,false,32,[0,12,20][i]);}
  gl.bindTexture(gl.TEXTURE_2D,mesh.texture);gl.uniform2f(u.uOffset,x-size/2+.5,z-size/2+.5);
  const a=rotation*Math.PI/2;gl.uniform2f(u.uRotation,Math.cos(a),Math.sin(a));gl.uniform3f(u.uColor,...color);gl.uniform2f(u.uModel,scale,lift);gl.uniform1f(u.uAlpha,alpha);gl.drawArrays(gl.TRIANGLES,0,mesh.count);
 }
 private terrain(size:number):[Mesh,Mesh]{
  const cached=this.groundBatches.get(size);if(cached)return cached;
  const groups:[number[],number[]]=[[],[]];
  const plane=[[-.49,0,-.49],[.49,0,-.49],[.49,0,.49],[-.49,0,-.49],[.49,0,.49],[-.49,0,.49]];
  for(let z=0;z<size;z++)for(let x=0;x<size;x++)for(const p of plane)groups[(x+z)%2].push(p[0]+x-size/2+.5,0,p[2]+z-size/2+.5,0,0,0,1,0);
  const batches:[Mesh,Mesh]=[this.mesh(new Float32Array(groups[0]),this.ground.texture),this.mesh(new Float32Array(groups[1]),this.ground.texture)];
  this.groundBatches.set(size,batches);return batches;
 }
 private detailMeshes(city:City,size:number):{normal:[Surface,Mesh][];zones:[Surface,Mesh][]}{
  if(this.detailCache?.city===city&&this.detailCache.size===size)return this.detailCache;
  if(this.detailCache)for(const [,m] of [...this.detailCache.normal,...this.detailCache.zones]){this.gl.deleteBuffer(m.buffer);this.buffers=this.buffers.filter(b=>b!==m.buffer);}
  const layout=analyzeCity(city);
  const generate=(overlay:boolean):[Surface,Mesh][]=>{
   const groups=new Map<Surface,number[]>();
   const push=(d:Detail)=>{
    let v=groups.get(d.surface);if(!v){v=[];groups.set(d.surface,v);}
    const x=d.x-size/2+.5,z=d.z-size/2+.5,x0=x-d.width/2,x1=x+d.width/2,z0=z-d.depth/2,z1=z+d.depth/2,y=d.bottom,y1=y+d.height;
    const quad=(p:number[][],n:number[])=>{for(const i of [0,1,2,0,2,3])v!.push(...p[i],0,0,...n);};
    quad([[x0,y1,z0],[x1,y1,z0],[x1,y1,z1],[x0,y1,z1]],[0,1,0]);
    if(d.height>0){
     quad([[x0,y,z0],[x0,y1,z0],[x0,y1,z1],[x0,y,z1]],[-1,0,0]);
     quad([[x1,y,z1],[x1,y1,z1],[x1,y1,z0],[x1,y,z0]],[1,0,0]);
     quad([[x1,y,z0],[x1,y1,z0],[x0,y1,z0],[x0,y,z0]],[0,0,-1]);
     quad([[x0,y,z1],[x0,y1,z1],[x1,y1,z1],[x1,y,z1]],[0,0,1]);
    }
   };
   for(const n of layout.lots.values())for(const d of lotDetails(n,overlay))push(d);
   return [...groups].map(([surface,data]):[Surface,Mesh]=>[surface,this.mesh(new Float32Array(data),this.ground.texture)]);
  };
  this.detailCache={city,size,normal:generate(false),zones:generate(true)};return this.detailCache;
 }
 private drawVehicles(vehicles:readonly VehiclePose[],size:number){
  const gl=this.gl,u=this.uniforms,ext=this.instancing;
  if(!ext||!this.instanceBuffer||this.instanceAttributes.some(a=>a<0)){
   for(const v of vehicles){const mesh=this.meshes.get(v.kind);if(mesh)this.draw(mesh,v.x,v.z,v.turn,v.tint,size,1,.028);}
   return;
  }
  gl.uniform1f(u.uInstanced,1);gl.uniform2f(u.uModel,1,.028);gl.uniform1f(u.uAlpha,1);gl.uniform3f(u.uColor,1,1,1);
  for(const kind of VEHICLE_MODELS){
   const mesh=this.meshes.get(kind.id);if(!mesh)continue;
   let count=0;
   for(const v of vehicles){if(v.kind!==kind.id||count>=80)continue;const a=v.turn*Math.PI/2,i=count++*7;
    this.instanceData.set([v.x-size/2+.5,v.z-size/2+.5,Math.cos(a),Math.sin(a),...v.tint],i);
   }
   if(!count)continue;
   gl.bindBuffer(gl.ARRAY_BUFFER,mesh.buffer);
   for(let i=0;i<3;i++){const loc=this.attributes[i];if(loc<0)continue;gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,[3,2,3][i],gl.FLOAT,false,32,[0,12,20][i]);}
   gl.bindTexture(gl.TEXTURE_2D,mesh.texture);
   gl.bindBuffer(gl.ARRAY_BUFFER,this.instanceBuffer);gl.bufferData(gl.ARRAY_BUFFER,this.instanceData.subarray(0,count*7),gl.DYNAMIC_DRAW);
   for(let i=0;i<2;i++){const loc=this.instanceAttributes[i];gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,i===0?4:3,gl.FLOAT,false,28,i===0?0:16);ext.vertexAttribDivisorANGLE(loc,1);}
   ext.drawArraysInstancedANGLE(gl.TRIANGLES,0,mesh.count,count);
  }
  for(const loc of this.instanceAttributes){ext.vertexAttribDivisorANGLE(loc,0);gl.disableVertexAttribArray(loc);}
  gl.uniform1f(u.uInstanced,0);
 }
 render(city:City,hover:Cell|null,turn:number,zoom:number,erase:boolean,size=GRID,panX=0,panY=0,kind?:Kind|'erase',rotation=0,allowed=true,effects:readonly BuildEffect[]=[],rejection:Rejection|null=null,now=0,mode:ViewMode='normal',vehicles:readonly VehiclePose[]=[]){
  if(this.disposed)return;
  const gl=this.gl,canvas=this.canvas,rect=canvas.getBoundingClientRect();if(!rect.width||!rect.height)return;
  const dpr=Math.min(window.devicePixelRatio||1,2),w=Math.max(1,Math.round(rect.width*dpr)),h=Math.max(1,Math.round(rect.height*dpr));
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
  const scale=boardScale(rect.width,rect.height,zoom,size)*dpr,[c,s]=cameraBasis(turn),u=this.uniforms;
  gl.viewport(0,0,w,h);gl.clearColor(.055,.085,.12,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.useProgram(this.program);gl.activeTexture(gl.TEXTURE0);gl.uniform1i(u.uTexture,0);gl.uniform1f(u.uInstanced,0);gl.uniform2f(u.uCamera,c,s);gl.uniform2f(u.uScale,2*scale/w,2*scale/h);gl.uniform2f(u.uPan,2*panX*dpr/w,-2*panY*dpr/h);
  const occupiedCells=new Set(city.map(cellKey)),roads=new Set(city.filter(l=>l.kind==='road').map(cellKey));
  const [light,dark]=this.terrain(size),center=size/2-.5,layout=analyzeCity(city);
  this.draw(light,center,center,0,[.30,.43,.36],size);
  this.draw(dark,center,center,0,[.27,.39,.33],size);
  const details=this.detailMeshes(city,size);
  for(const [surface,mesh] of mode==='zones'?details.zones:details.normal)this.draw(mesh,center,center,0,surfaceColors[surface],size);
  if(mode==='influence'&&hover){
   const source:Lot|undefined=layout.index.get(cellKey(hover))??(kind&&kind!=='erase'?{...hover,kind,rotation}:undefined);
   if(source)for(const lot of city){
    const value=influence(source,lot);if(value==='neutral')continue;
    this.draw(this.ground,lot.x,lot.z,0,value==='positive'?[.36,.95,.48]:[.97,.28,.21],size,.91,.012);
   }
  }
  if(hover){
   const occupied=occupiedCells.has(cellKey(hover));
   const color:readonly [number,number,number]=erase?occupied?[.74,.26,.23]:[.42,.45,.46]:!allowed?[.75,.34,.25]:[.43,.79,.53];
   this.draw(this.ground,hover.x,hover.z,0,color,size,.97,.014);
  }
  if(rejection&&now-rejection.start<REJECT_MS){
   const t=clamp01((now-rejection.start)/REJECT_MS);
   this.draw(this.ground,rejection.cell.x,rejection.cell.z,0,[.76,.24+.2*t,.22],size,.98,.017);
  }
  const buildingEffects=new Map(effects.filter(e=>e.kind==='build').map(e=>[cellKey(e.lot),e]));
  for(const lot of city){
   const n=layout.lots.get(cellKey(lot))!;
   const shape=lot.kind==='road'?roadShape(roadMask(lot,roads),lot.rotation):{id:lot.kind,rotation:n.zone==='nature'?lot.rotation:frontage(n)};
   const mesh=this.meshes.get(shape.id);if(!mesh)continue;
   const effect=buildingEffects.get(cellKey(lot));
   const pose=effect?buildPose((now-effect.start)/BUILD_MS):{scale:1,lift:0};
   const modelScale=lot.kind==='road'||n.zone==='nature'?1:.86;
   const color:Color=mode==='zones'&&n.zone!=='infrastructure'?[.75,.78,.76]:[.93,.96,1];
   this.draw(mesh,lot.x,lot.z,shape.rotation,color,size,pose.scale*modelScale,pose.lift+(lot.kind==='road'?0:.009));
  }
  this.drawVehicles(vehicles,size);
  gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
  for(const effect of effects){
   const t=clamp01((now-effect.start)/(effect.kind==='build'?BUILD_MS:REMOVE_MS));
   if(t>=1)continue;
   const {lot}=effect;
   if(effect.kind==='remove'&&!occupiedCells.has(cellKey(lot))){
    const mesh=this.meshes.get(effect.model),pose=removePose(t);
    if(mesh)this.draw(mesh,lot.x,lot.z,effect.rotation,[.94,.84,.71],size,pose.scale*(lot.kind==='road'||lot.kind==='tree'||lot.kind==='park'?1:.86),pose.lift,pose.alpha);
   }
   for(let i=0;i<6;i++){
    const a=i*Math.PI/3,dist=.24+.39*ease(t),alpha=(1-t)*.65;
    this.draw(this.ground,lot.x+Math.cos(a)*dist,lot.z+Math.sin(a)*dist,0,effect.kind==='build'?[.77,.91,.72]:[.86,.72,.56],size,.09*(1-.5*t),.04+.18*Math.sin(t*Math.PI),alpha);
   }
  }
  if(hover&&kind&&kind!=='erase'&&mode!=='influence'&&!occupiedCells.has(cellKey(hover))){
   const candidate:Lot={...hover,kind,rotation},n=neighborhood(candidate,layout.index);
   const shape=kind==='road'?roadShape(roadMask(hover,roads),rotation):{id:kind,rotation:n.zone==='nature'?rotation:frontage(n)};const mesh=this.meshes.get(shape.id);
   if(mesh)this.draw(mesh,hover.x,hover.z,shape.rotation,allowed?[.78,1,.83]:[1,.49,.49],size,kind==='road'||n.zone==='nature'?1:.86,.015,.68);
  }
  gl.depthMask(true);gl.disable(gl.BLEND);
 }
 dispose(){this.disposed=true;for(const b of this.buffers)this.gl.deleteBuffer(b);for(const t of this.textures)this.gl.deleteTexture(t);this.gl.deleteProgram(this.program);}
}
export const boardScale=(width:number,height:number,zoom:number,size=GRID)=>Math.min(width/(size*1.52),height/(size*.95))*zoom;
