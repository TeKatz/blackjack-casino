import {asset,MODELS,GRID,cellKey,cameraBasis,parseObj,roadMask,roadShape} from './districtModel';
import type {City,Cell,Kind} from './districtModel';
type Mesh={buffer:WebGLBuffer;count:number;texture:WebGLTexture};
const vertex=`
attribute vec3 aPos;attribute vec2 aUV;attribute vec3 aNormal;
uniform vec2 uOffset,uRotation,uCamera,uScale,uPan;
varying vec2 vUV;varying float vLight;
void main(){
 vec2 xz=vec2(aPos.x*uRotation.x-aPos.z*uRotation.y,aPos.x*uRotation.y+aPos.z*uRotation.x)+uOffset;
 float x=xz.x*uCamera.x-xz.y*uCamera.y;
 float z=xz.x*uCamera.y+xz.y*uCamera.x;
 gl_Position=vec4(x*uScale.x+uPan.x,(aPos.y*.866-z*.5)*uScale.y+uPan.y,-(aPos.y*.5+z*.866)/48.,1.);
 vec3 n=vec3(aNormal.x*uRotation.x-aNormal.z*uRotation.y,aNormal.y,aNormal.x*uRotation.y+aNormal.z*uRotation.x);
 vLight=.63+.37*max(0.,dot(normalize(n),normalize(vec3(-.5,1.,.75))));
 vUV=aUV;
}`;
const fragment=`
precision mediump float;
varying vec2 vUV;varying float vLight;
uniform sampler2D uTexture;uniform vec3 uColor;
void main(){vec4 tex=texture2D(uTexture,vUV);gl_FragColor=vec4(tex.rgb*uColor*vLight,1.);}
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
 private disposed=false;
 private uniforms:Record<string,WebGLUniformLocation|null>={};
 private attributes:number[];
 constructor(private canvas:HTMLCanvasElement){
  const gl=canvas.getContext('webgl',{antialias:true,alpha:false});if(!gl)throw Error('WebGL unavailable');this.gl=gl;
  const program=gl.createProgram();if(!program)throw Error('WebGL unavailable');this.program=program;
  const vs=compile(gl,gl.VERTEX_SHADER,vertex),fs=compile(gl,gl.FRAGMENT_SHADER,fragment);
  gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);gl.deleteShader(vs);gl.deleteShader(fs);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program)??'Link error');
  this.attributes=['aPos','aUV','aNormal'].map(name=>gl.getAttribLocation(program,name));
  for(const name of ['uOffset','uRotation','uCamera','uScale','uPan','uTexture','uColor'])this.uniforms[name]=gl.getUniformLocation(program,name);
  const white=this.texture();gl.bindTexture(gl.TEXTURE_2D,white);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,255,255,255]));
  const plane=[[-.49,0,-.49],[.49,0,-.49],[.49,0,.49],[-.49,0,-.49],[.49,0,.49],[-.49,0,.49]].flatMap(v=>[...v,0,0,0,1,0]);
  this.ground=this.mesh(new Float32Array(plane),white);
 }
 private texture(){const gl=this.gl,t=gl.createTexture();if(!t)throw Error('Texture allocation failed');this.textures.push(t);gl.bindTexture(gl.TEXTURE_2D,t);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);return t;}
 private mesh(data:Float32Array,texture:WebGLTexture):Mesh{const gl=this.gl,b=gl.createBuffer();if(!b)throw Error('Buffer allocation failed');this.buffers.push(b);gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);return {buffer:b,count:data.length/8,texture};}
 async load(signal:AbortSignal){
  const data=await Promise.all(MODELS.map(async b=>{const response=await fetch(asset(b),{signal});if(!response.ok)throw Error('Missing model '+b.file);return {id:b.id,pack:b.pack,mesh:parseObj(await response.text(),b.pack==='roads'?1:.94)};}));
  const images=await Promise.all([...new Set(MODELS.map(m=>m.pack))].map(async pack=>({pack,image:await imageAt('/district/'+pack+'/Textures/colormap.png')})));
  if(this.disposed||signal.aborted)return;
  const textures=new Map<string,WebGLTexture>();
  for(const {pack,image} of images){const gl=this.gl,t=this.texture();gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);textures.set(pack,t);}
  for(const model of data)this.meshes.set(model.id,this.mesh(model.mesh,textures.get(model.pack)!));
 }
 private draw(mesh:Mesh,x:number,z:number,rotation:number,color:readonly [number,number,number],size:number){
  const gl=this.gl,u=this.uniforms;gl.bindBuffer(gl.ARRAY_BUFFER,mesh.buffer);
  for(let i=0;i<3;i++){const loc=this.attributes[i];if(loc<0)continue;gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,[3,2,3][i],gl.FLOAT,false,32,[0,12,20][i]);}
  gl.bindTexture(gl.TEXTURE_2D,mesh.texture);gl.uniform2f(u.uOffset,x-size/2+.5,z-size/2+.5);
  const a=rotation*Math.PI/2;gl.uniform2f(u.uRotation,Math.cos(a),Math.sin(a));gl.uniform3f(u.uColor,...color);gl.drawArrays(gl.TRIANGLES,0,mesh.count);
 }
 render(city:City,hover:Cell|null,turn:number,zoom:number,erase:boolean,size=GRID,panX=0,panY=0,kind?:Kind|'erase',rotation=0,allowed=true){
  if(this.disposed)return;
  const gl=this.gl,canvas=this.canvas,rect=canvas.getBoundingClientRect();if(!rect.width||!rect.height)return;
  const dpr=Math.min(window.devicePixelRatio||1,2),w=Math.max(1,Math.round(rect.width*dpr)),h=Math.max(1,Math.round(rect.height*dpr));
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
  const scale=boardScale(rect.width,rect.height,zoom,size)*dpr,[c,s]=cameraBasis(turn),u=this.uniforms;
  gl.viewport(0,0,w,h);gl.clearColor(.055,.085,.12,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.useProgram(this.program);gl.activeTexture(gl.TEXTURE0);gl.uniform1i(u.uTexture,0);gl.uniform2f(u.uCamera,c,s);gl.uniform2f(u.uScale,2*scale/w,2*scale/h);gl.uniform2f(u.uPan,2*panX*dpr/w,-2*panY*dpr/h);
  const occupiedCells=new Set(city.map(cellKey)),roads=new Set(city.filter(l=>l.kind==='road').map(cellKey));
  for(let z=0;z<size;z++)for(let x=0;x<size;x++){
   const selected=hover?.x===x&&hover.z===z,occupied=occupiedCells.has(cellKey({x,z}));
   const color:readonly [number,number,number]=selected?(erase?occupied?[.74,.26,.23]:[.42,.45,.46]:!allowed?[.75,.34,.25]:[.43,.79,.53]):(x+z)%2?[.27,.39,.33]:[.30,.43,.36];
   this.draw(this.ground,x,z,0,color,size);
  }
  for(const lot of city){const shape=lot.kind==='road'?roadShape(roadMask(lot,roads),lot.rotation):{id:lot.kind,rotation:lot.rotation};const mesh=this.meshes.get(shape.id);if(mesh)this.draw(mesh,lot.x,lot.z,shape.rotation,[.93,.96,1],size);}
  if(hover&&kind&&kind!=='erase'&&!occupiedCells.has(cellKey(hover))){
   const shape=kind==='road'?roadShape(roadMask(hover,roads),rotation):{id:kind,rotation};const mesh=this.meshes.get(shape.id);
   if(mesh)this.draw(mesh,hover.x,hover.z,shape.rotation,allowed?[.72,1,.77]:[1,.42,.42],size);
  }
 }
 dispose(){this.disposed=true;for(const b of this.buffers)this.gl.deleteBuffer(b);for(const t of this.textures)this.gl.deleteTexture(t);this.gl.deleteProgram(this.program);}
}
export const boardScale=(width:number,height:number,zoom:number,size=GRID)=>Math.min(width/(size*1.52),height/(size*.95))*zoom;
