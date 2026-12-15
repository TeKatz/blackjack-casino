import {asset,materialPalette,parseObj} from './districtModel';
import {originalModel,originalModelIds} from './districtOriginalModels';
import type {ModelAsset} from './districtModel';

export type PreviewSize='small'|'medium'|'hero';
export type PreviewPart={model:ModelAsset;x?:number;z?:number;scale?:number;rotation?:number};
const dimensions:Record<PreviewSize,readonly [number,number]>={small:[384,384],medium:[768,432],hero:[1536,1152]};
type Palette=ReturnType<typeof materialPalette>;
type Source={mesh:Float32Array;image?:HTMLImageElement;palette?:Palette};
const sources=new Map<string,Promise<Source>>(),images=new Map<string,Promise<HTMLImageElement>>();
const materialPacks=new Set(['kenney/nature-2.1','city-kit-cc0','quaternius-container','district-airport']);
function atlas(pack:string){
 let p=images.get(pack);if(!p){p=new Promise<HTMLImageElement>((resolve,reject)=>{const image=new Image();image.onload=()=>resolve(image);image.onerror=()=>reject(Error('Missing atlas '+pack));image.src='/district/'+pack+'/Textures/colormap.png';});images.set(pack,p);p.catch(()=>images.delete(pack));}return p;
}
async function read(url:string){const r=await fetch(url);if(!r.ok)throw Error('Missing preview source '+url);return r.text();}
function source(model:ModelAsset){
 const key=originalModelIds.includes(model.id)?'original:'+model.id:asset(model);let p=sources.get(key);if(!p){p=(async()=>{
  const own=originalModel(model.id);if(own)return own;
  const obj=await read(key);
  if(materialPacks.has(model.pack)){const palette=materialPalette(await read(key.replace(/\.obj$/,'.mtl')));return {mesh:parseObj(obj,1,palette.uv),palette};}
  return {mesh:parseObj(obj,1),image:await atlas(model.pack)};
 })();sources.set(key,p);p.catch(()=>sources.delete(key));}return p;
}
const vertex=`
attribute vec3 aPosition;attribute vec2 aUV;attribute vec3 aNormal;
uniform vec3 uPlace;uniform vec2 uTurn;uniform vec2 uFit;uniform vec2 uCenter;uniform float uDepth;
varying vec2 vUV;varying float vLight;
void main(){
 vec3 p=aPosition*uPlace.z;
 p.xz=vec2(p.x*uTurn.x-p.z*uTurn.y,p.x*uTurn.y+p.z*uTurn.x)+uPlace.xy;
 vec3 n=vec3(aNormal.x*uTurn.x-aNormal.z*uTurn.y,aNormal.y,aNormal.x*uTurn.y+aNormal.z*uTurn.x);
 vec2 screen=vec2((p.x-p.z)*.70710678,p.y-(p.x+p.z)*.38);
 gl_Position=vec4((screen-uCenter)*uFit,-(p.x+p.z+p.y*.76)*uDepth,1.);
 vUV=aUV;vLight=.68+.32*max(0.,dot(normalize(n),normalize(vec3(-.5,1.,.35))));
}`;
const fragment=`precision mediump float;
uniform sampler2D uTexture;varying vec2 vUV;varying float vLight;
void main(){vec4 c=texture2D(uTexture,vUV);if(c.a<.05)discard;gl_FragColor=vec4(c.rgb*vLight,c.a);}
`;
function compile(gl:WebGLRenderingContext,type:number,src:string){const shader=gl.createShader(type);if(!shader)throw Error('Preview shader allocation');gl.shaderSource(shader,src);gl.compileShader(shader);if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)){const msg=gl.getShaderInfoLog(shader);gl.deleteShader(shader);throw Error(msg??'Preview shader');}return shader;}
type PreviewContext={canvas:HTMLCanvasElement;gl:WebGLRenderingContext;program:WebGLProgram};
let renderer:PreviewContext|undefined;
function context():PreviewContext{
 if(renderer&&!renderer.gl.isContextLost())return renderer;
 const canvas=document.createElement('canvas'),gl=canvas.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:false,preserveDrawingBuffer:true});
 if(!gl)throw Error('Preview WebGL unavailable');
 const program=gl.createProgram();if(!program)throw Error('Preview program allocation');
 const vs=compile(gl,gl.VERTEX_SHADER,vertex),fs=compile(gl,gl.FRAGMENT_SHADER,fragment);
 gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);gl.deleteShader(vs);gl.deleteShader(fs);
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program)??'Preview link');
 renderer={canvas,gl,program};return renderer;
}
export function previewKey(parts:readonly PreviewPart[],size:PreviewSize){return JSON.stringify([size,parts.map(p=>[originalModelIds.includes(p.model.id)?'original:'+p.model.id:asset(p.model),p.x??0,p.z??0,p.scale??1,p.rotation??0])]);}
async function render(parts:readonly PreviewPart[],size:PreviewSize){
 const models=await Promise.all(parts.map(p=>source(p.model)));
 const {canvas,gl,program}=context(),[width,height]=dimensions[size];
 canvas.width=width;canvas.height=height;gl.viewport(0,0,width,height);gl.clearColor(0,0,0,0);gl.clearDepth(1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.useProgram(program);
 let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity,depth=1;
 const transforms=parts.map(p=>{const angle=(p.rotation??0)*Math.PI/2;return {x:p.x??0,z:p.z??0,scale:p.scale??1,c:Math.cos(angle),s:Math.sin(angle)};});
 models.forEach(({mesh},j)=>{const t=transforms[j];for(let i=0;i<mesh.length;i+=8){
  const px=mesh[i]*t.scale,pz=mesh[i+2]*t.scale,y=mesh[i+1]*t.scale,x=px*t.c-pz*t.s+t.x,z=px*t.s+pz*t.c+t.z;
  const u=(x-z)*.70710678,v=y-(x+z)*.38;minX=Math.min(minX,u);maxX=Math.max(maxX,u);minY=Math.min(minY,v);maxY=Math.max(maxY,v);depth=Math.max(depth,Math.abs(x+z+y*.76));
 }});
 const fit=Math.min(width*.88/Math.max(.01,maxX-minX),height*.88/Math.max(.01,maxY-minY)),uniform=(name:string)=>gl.getUniformLocation(program,name);
 gl.uniform2f(uniform('uFit'),2*fit/width,2*fit/height);gl.uniform2f(uniform('uCenter'),(minX+maxX)/2,(minY+maxY)/2);gl.uniform1f(uniform('uDepth'),.9/depth);gl.uniform1i(uniform('uTexture'),0);
 for(let j=0;j<models.length;j++){
  const m=models[j],t=transforms[j],buffer=gl.createBuffer(),texture=gl.createTexture();if(!buffer||!texture)throw Error('Preview allocation');
  try{
   gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,m.mesh,gl.STATIC_DRAW);
   for(const [name,count,offset] of [['aPosition',3,0],['aUV',2,12],['aNormal',3,20]] as const){const loc=gl.getAttribLocation(program,name);gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,count,gl.FLOAT,false,32,offset);}
   gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
   if(m.palette){gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,m.palette.width,1,0,gl.RGBA,gl.UNSIGNED_BYTE,m.palette.pixels);}
   else if(m.image){gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,m.image);}
   gl.uniform3f(uniform('uPlace'),t.x,t.z,t.scale);gl.uniform2f(uniform('uTurn'),t.c,t.s);gl.drawArrays(gl.TRIANGLES,0,m.mesh.length/8);
  }finally{gl.deleteBuffer(buffer);gl.deleteTexture(texture);}
 }
 return canvas.toDataURL('image/png');
}
// One shared renderer and serial queue. No live canvases or animation loops in cards.
const cache=new Map<string,Promise<string>>();let queue:Promise<unknown>=Promise.resolve();
export function requestPreview(parts:readonly PreviewPart[],size:PreviewSize){
 const key=previewKey(parts,size),old=cache.get(key);if(old){cache.delete(key);cache.set(key,old);return old;}
 const p=queue.then(()=>render(parts,size));queue=p.catch(()=>undefined);cache.set(key,p);
 p.catch(()=>{if(cache.get(key)===p)cache.delete(key);});
 if(cache.size>96)cache.delete(cache.keys().next().value!);
 return p;
}
