import {meshBounds,renderLod,simplifyRenderMesh,supportsRenderLod,isRenderDecoration,RenderGpuTimer} from './districtRenderLod';
import type {RenderGpuStats} from './districtRenderLod';
import {earlyComplete} from './districtEarlyLandmarks';
import {EARLY_LANDMARKS,earlySpec,earlyCells} from './districtModel';
import {bridgeComplete,bridgeProgress,damComplete,damProgress,damPowerCell,hubCenter,hubComplete,hubProgress} from './districtLandmarks';
import {metroVisualStage,metroVisualKey} from './districtMetro';
import {researchStage} from './districtResearch';
import {urbanAppearance,urbanComplexAt} from './districtArchitecture';
import type {World} from './districtEconomy';
import type {IndustryBlueprintPlan} from './districtIndustry';
import type {AirportBlueprintPlan,AirportGuide} from './districtAirportBuilder';
import {airportSurface} from './districtAirport';
import type {AirPose} from './districtAirport';
import {isAirport,isAirportPavement} from './districtModel';
import {asset,MODELS,GRID,cellKey,cameraBasis,parseObj,roadMask,roadShape,isRoad,isService,SERVICE_RULES,serviceTier,materialPalette,visualModel,visualHash,FOREST_MODELS,CROP_MODELS,PARK_MODELS,isRecreation,accessLinks,isRail,railShape,hasRail,railMask,railVisuals,roadConnectionMask,roadElevation,roadLevel,hasOverhead,isRailStation,stationTrackCell,stationAnchor,isWaterBuilding,isWaterDecoration,isShoreBuilding,isPublicRoute} from './districtModel';
import type {City,Cell,Kind,Lot,RoadKind,ServiceKind} from './districtModel';
import {analyzeCity,lotDetails,frontage,influence,neighborhood,categoryOf} from './districtNeighborhood';
import type {Detail,Surface,ViewMode} from './districtNeighborhood';
import type {ServiceReport,ServicePreview} from './districtServices';
import type {UrbanReport} from './districtUrban';
import type {PopulationReport} from './districtPopulation';
import type {UtilityReport} from './districtUtilities';
import {BUILD_MS,REMOVE_MS,REJECT_MS,buildPose,removePose,clamp01,ease} from './districtMotion';
import type {BuildEffect,Rejection} from './districtMotion';
import {VEHICLE_MODELS,vehicleModelLength} from './districtTraffic';
import type {VehiclePose,VehicleModel} from './districtTraffic';
import type {RailPose} from './districtRail';
import type {WaterPose} from './districtWater';
import {shoreBerth,adaptiveShore} from './districtWaterNetwork';
import {shoreParts,shoreTurn} from './districtShoreVisual';
import {originalModel,originalModelIds,DAM_BODY_DEPTH} from './districtOriginalModels';
import {WORLD_SIZE,WATER,worldSize,parcelSize,parcelOf,landscapeKey,terrainHeight,terrainNormal,terrainBlend,terrainTrees,foundation,roadCorners,roadDeckCorners,roadHeight,cellTerrain,clipWaterTriangle,parcelBorders} from './districtTerrain';
import type {Landscape,TerrainPoint} from './districtTerrain';
import type {RoadPlan} from './districtEconomy';
import type {ZoneCell,ZonePreview,ZoneType} from './districtZones';
import {farmCells,researchCells,NEIGHBORS,at,metroSpec,metroCells,isMetroSite,hubSiteCells} from './districtModel';
// Structural ownership is exclusive: landmark road cells must not also
// generate the stock bridge slabs, rails or bridge meshes.
function completedDamRoad(land:Landscape,lot:Lot){const d=(land as World).landmarkDam;return !!d&&damComplete(d)&&isRoad(lot.kind)&&!roadLevel(lot)&&lot.z===d.z&&lot.x>=d.start&&lot.x<=d.end;}
function changedRenderParcels(before:City,after:City,land:Landscape):Set<number>{
 const dirty=new Set<number>(),size=worldSize(land),step=parcelSize(land);
 const mark=(c:Cell)=>{const x0=Math.floor(Math.max(0,c.x-4)/step),x1=Math.floor(Math.min(size-1,c.x+4)/step),z0=Math.floor(Math.max(0,c.z-4)/step),z1=Math.floor(Math.min(size-1,c.z+4)/step);
  for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++)dirty.add(parcelOf({x:x*step,z:z*step},step));};
 const old=analyzeCity(before).index,next=analyzeCity(after).index;
 for(const [key,l] of next){const a=old.get(key);if(!a||a!==l&&(a.kind!==l.kind||a.rotation!==l.rotation||a.rail!==l.rail||a.ramp!==l.ramp||a.level!==l.level||a.platform!==l.platform||a.developer!==l.developer||a.serviceTier!==l.serviceTier))mark(l);}
 for(const [key,l] of old)if(!next.has(key))mark(l);
 const a=accessLinks(before),b=accessLinks(after);
 for(const [key,l] of b){const p=a.get(key);if(!p||p.road!==l.road||p.depth!==l.depth||cellKey(p.parent)!==cellKey(l.parent))mark(l.cell);}
 for(const [key,l] of a)if(!b.has(key))mark(l.cell);
 return dirty;
}
type Color=readonly [number,number,number];
const surfaceColors:Record<Surface,Color>={soil:[.36,.25,.13],crop:[.64,.72,.24],cropGreen:[.37,.59,.22],cropGold:[.77,.68,.28],farmTrack:[.60,.47,.30],lawn:[.40,.56,.34],concrete:[.54,.55,.55],paving:[.48,.57,.60],path:[.76,.75,.66],fence:[.77,.67,.48],industrialFence:[.36,.40,.43],hedge:[.23,.43,.24],residentialZone:[.28,.82,.39],commercialZone:[.26,.59,.97],industrialZone:[.93,.67,.21],natureZone:[.34,.74,.68],serviceZone:[.69,.51,.91],policePad:[.28,.53,.98],firePad:[.95,.28,.18],healthPad:[.23,.86,.72],schoolPad:[.92,.76,.25],foundation:[.43,.44,.39],bridge:[.43,.47,.49],roadMark:[.83,.88,.84],highwayMark:[.97,.78,.28]};
const roadColors:Record<RoadKind,Color>={'country-road':[1.08,.88,.66],road:[.93,.96,1],avenue:[.76,.88,1.08],highway:[.60,.70,.84]};
type TerrainChunk={id:number;x:number;z:number;land:Mesh;water:Mesh|null;edge:Mesh|null;waterEdge:Mesh|null};
type Mesh={buffer:WebGLBuffer;count:number;texture:WebGLTexture;extent?:number;lod?:readonly [Mesh,Mesh]};
type Instance={x:number;z:number;turn:number;tint:Color;lift:number;heights?:readonly [number,number,number,number]};
type InstanceBatch={mesh:Mesh;scale:number;road:boolean;items:Instance[]};
const roadPreviewCities=new WeakMap<RoadPlan,{city:City;planned:City}>();
type StaticLot=Instance&{id:string;key:string;scale:number;road:boolean;height:number;urbanRole?:'building'|'garden'};
type ComplexVisual={anchor:string;keys:readonly string[];lot:StaticLot};
const vertex=`
attribute vec3 aPos;attribute vec2 aUV;attribute vec3 aNormal;
attribute vec4 aInstance;attribute vec4 aTint;attribute vec4 aRoadHeights;
uniform float uInstanced;
varying vec3 vTint;varying vec2 vWorld;
uniform vec4 uHeights;
uniform float uRoad,uDepthRange;
uniform vec2 uOffset,uRotation,uCamera,uScale,uPan,uModel;
varying vec2 vUV;varying float vLight;
void main(){
 vec2 rot=mix(uRotation,aInstance.zw,uInstanced);
 vec2 offset=mix(uOffset,aInstance.xy,uInstanced);
 vec2 xz=vec2(aPos.x*rot.x-aPos.z*rot.y,aPos.x*rot.y+aPos.z*rot.x)*uModel.x+offset;
 vTint=mix(vec3(1.),aTint.rgb,uInstanced);
 vec2 local=xz-offset+vec2(.5);
 vec4 heights=mix(uHeights,aRoadHeights,uInstanced);
 float roadY=mix(mix(heights.x,heights.y,local.x),mix(heights.z,heights.w,local.x),local.y);
 float y=aPos.y*uModel.x+uModel.y+uRoad*roadY+uInstanced*aTint.a;
 vWorld=xz;
 float x=xz.x*uCamera.x-xz.y*uCamera.y;
 float z=xz.x*uCamera.y+xz.y*uCamera.x;
 gl_Position=vec4(x*uScale.x+uPan.x,(y*.866-z*.5)*uScale.y+uPan.y,-(y*.5+z*.866)/uDepthRange,1.);
 vec3 n=vec3(aNormal.x*rot.x-aNormal.z*rot.y,aNormal.y,aNormal.x*rot.y+aNormal.z*rot.x);
 vLight=.63+.37*max(0.,dot(normalize(n),normalize(vec3(-.5,1.,.75))));
 vUV=aUV;
}`;
const fragment=`
precision mediump float;
varying vec2 vUV;varying float vLight;
varying vec3 vTint;varying vec2 vWorld;
uniform float uSurface,uTime,uOwned,uParcelSize,uDetail;
uniform vec4 uBorders;
uniform vec2 uParcelOrigin;
uniform sampler2D uTexture;uniform vec3 uColor;uniform float uAlpha;
float hash21(vec2 p){
 vec3 q=fract(vec3(p.xyx)*.1031);
 q+=dot(q,q.yzx+33.33);
 return fract((q.x+q.y)*q.z);
}
float noise2(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash21(i),hash21(i+vec2(1.,0.)),f.x),mix(hash21(i+vec2(0.,1.)),hash21(i+vec2(1.,1.)),f.x),f.y);
}
void main(){
 vec3 color=vec3(0.);
 if(uSurface>2.5){
  // Darker exposed cross-section of the diorama; no floating or torn edge.
  color=mix(vec3(.20,.25,.19),vec3(.39,.39,.29),clamp(vUV.x,0.,1.))*vLight;
 }else if(uSurface>1.5){
  float depth=smoothstep(0.,.42,vUV.x);
  vec2 p=vWorld;
  float drift=uDetail<.5?.5:noise2(p*.61+vec2(uTime*.065,-uTime*.035));
  float wave1=sin(dot(p,vec2(1.7,3.8))+drift*4.0-uTime*1.1);
  float wave2=uDetail<.5?wave1:sin(dot(p,vec2(-3.2,1.3))+noise2(p*1.2)*3.+uTime*.75);
  float ripples=(wave1+wave2)*.5;
  float glint=uDetail<.5?0.:pow(max(0.,wave1*.65+wave2*.35),7.)*.07;
  vec3 shallow=vec3(.26,.55,.57),deep=vec3(.095,.29,.43);
  color=mix(shallow,deep,depth)+ripples*.018+glint;
  float shoreline=(1.-smoothstep(.006,.060,vUV.x))*(.45+.35*drift);
  color=mix(color,vec3(.61,.76,.69),shoreline*.55);
 }else if(uSurface>.5){
  vec4 macro=texture2D(uTexture,vWorld*.065);
  vec4 detail=texture2D(uTexture,vWorld*.38);
  float mid=macro.r;
  // Alpha is a dedicated grass microstructure; keep RGB and blend weights intact for rock and sand.
  float meadow=uDetail<.5?mid:texture2D(uTexture,vWorld*.045).r;
  float tuft=detail.a;
  float blades=uDetail<.5?.5:texture2D(uTexture,vWorld*.91+vec2(.31,.17)).a;
  vec3 grass=mix(vec3(.30,.43,.20),vec3(.45,.57,.29),meadow);
  grass+=vec3(.25,.30,.15)*(tuft-.5);
  grass+=vec3(.14,.17,.085)*(blades-.5);
  grass=mix(grass,vec3(.55,.58,.32),smoothstep(.64,.86,tuft)*.20);
  vec3 stone=mix(vec3(.32,.34,.33),vec3(.66,.65,.59),macro.g*.28+detail.g*.72);
  vec3 sand=mix(vec3(.52,.49,.35),vec3(.73,.69,.50),macro.b*.55+detail.b*.45);
  float rock=smoothstep(.04,.96,vUV.x+(mid-.5)*.13);
  float shore=smoothstep(.04,.96,vUV.y+(mid-.5)*.10);
  color=mix(mix(grass,stone,rock),sand,shore*(1.-rock*.55))*vLight;
 }else{color=texture2D(uTexture,vUV).rgb*uColor*vTint*vLight;}
 if(uSurface>.5&&uSurface<2.5){
  // Parcel tint and continuous terrain-following border, no extra geometry or draw calls.
  float lum=dot(color,vec3(.299,.587,.114));
  color=mix(mix(color,vec3(lum),.23)*.82,color,uOwned);
  vec2 d=vWorld-uParcelOrigin;
  vec4 edges=vec4(d.x,uParcelSize-d.x,d.y,uParcelSize-d.y);
  vec4 widths=mix(vec4(.06),vec4(.15),uBorders);
  vec4 strokes=(1.-smoothstep(widths,widths+vec4(.065),edges))*uBorders;
  float border=max(max(strokes.x,strokes.y),max(strokes.z,strokes.w));
  color=mix(color,vec3(.76,.88,.57),border*.84);
 }
 gl_FragColor=vec4(color,uAlpha);
}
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
 private roadGhostOutline:Mesh;
 private roadGhostPillar:Mesh;
 private landTexture:WebGLTexture;
 private staticCache:{city:City;key:string;lots:Map<number,StaticLot[]>;roads:Set<string>;complexes:Map<number,Map<string,ComplexVisual>>}|null=null;
 private terrainCache:{key:string;chunks:TerrainChunk[];trees:Cell[]}|null=null;
 private detailCache:{city:City;size:number;landKey:string;normal:Map<number,[Surface,Mesh,number][]>;zones:Map<number,[Surface,Mesh,number][]>}|null=null;
 private viewCache:{city:City;landKey:string;viewKey:string;pending:readonly Lot[];zones:readonly ZoneCell[];parcels:readonly number[];treeDensity:number;footprints:Instance[]|null;forest:Map<string,Instance[]>|null;normal:Map<string,InstanceBatch>|null;effectKey:string;animatedLots:StaticLot[];omitted:number;zoning:Map<boolean,Instance[]>;construction:Instance[]|null;pendingKeys:Set<string>;zoneKeys:Set<string>;owned:Set<number>}|null=null;
 private stableBuffers=new Map<readonly Instance[],WebGLBuffer>();
 private clearStableBuffers(){for(const buffer of this.stableBuffers.values())this.gl.deleteBuffer(buffer);this.stableBuffers.clear();}
 private lastViewKey='';
 private stableFrames=0;
 private disposed=false;
 private visibleWater=false;
 private gpuTimer:RenderGpuTimer;
 private tilePixels=Infinity;
 private submittedTriangles=0;private originalTriangles=0;private drawCalls=0;private lodInstances=0;private omitted=0;
 measureGpu=false;
 adaptiveDetail=false;
 footprintsOnly=false;
 get gpuStats():RenderGpuStats{return {ms:this.gpuTimer.ms,triangles:this.submittedTriangles,originalTriangles:this.originalTriangles,draws:this.drawCalls,lodInstances:this.lodInstances,omitted:this.omitted,width:this.canvas.width,height:this.canvas.height,tilePixels:Number.isFinite(this.tilePixels)?this.tilePixels:0};}
 renderScale=1;
 treeDensity:0|50|100=100;
 get hasVisibleWater(){return this.visibleWater;}
 private uniforms:Record<string,WebGLUniformLocation|null>={};
 private attributes:number[];
 private instancing:ANGLE_instanced_arrays|null;
 private instanceBuffer:WebGLBuffer|null=null;
 private instanceAttributes:number[];
 private instanceData=new Float32Array(256*12);
 constructor(private canvas:HTMLCanvasElement){
  const gl=canvas.getContext('webgl',{antialias:true,alpha:false});if(!gl)throw Error('WebGL unavailable');this.gl=gl;this.instancing=gl.getExtension('ANGLE_instanced_arrays');this.gpuTimer=new RenderGpuTimer(gl);
  const program=gl.createProgram();if(!program)throw Error('WebGL unavailable');this.program=program;
  const vs=compile(gl,gl.VERTEX_SHADER,vertex),fs=compile(gl,gl.FRAGMENT_SHADER,fragment);
  gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);gl.deleteShader(vs);gl.deleteShader(fs);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program)??'Link error');
  this.attributes=['aPos','aUV','aNormal'].map(name=>gl.getAttribLocation(program,name));
  this.instanceAttributes=['aInstance','aTint','aRoadHeights'].map(name=>gl.getAttribLocation(program,name));
  if(this.instancing){this.instanceBuffer=gl.createBuffer();if(this.instanceBuffer)this.buffers.push(this.instanceBuffer);}
  for(const name of ['uOffset','uRotation','uCamera','uScale','uPan','uTexture','uColor','uModel','uAlpha','uInstanced','uHeights','uRoad','uDepthRange','uParcelSize','uSurface','uDetail','uTime','uOwned','uBorders','uParcelOrigin'])this.uniforms[name]=gl.getUniformLocation(program,name);
  const white=this.texture();gl.bindTexture(gl.TEXTURE_2D,white);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,255,255,255]));
  this.landTexture=this.makeLandTexture();
  const plane=[[-.49,0,-.49],[.49,0,-.49],[.49,0,.49],[-.49,0,-.49],[.49,0,.49],[-.49,0,.49]].flatMap(v=>[...v,0,0,0,1,0]);
  this.ground=this.mesh(new Float32Array(plane),white);
  // Construction guides are untextured UI geometry, not new city assets.
  const quad=(p:number[][],normal:number[])=>[0,1,2,0,2,3].flatMap(i=>[...p[i],0,0,...normal]);
  const strip=(x0:number,z0:number,x1:number,z1:number)=>quad([[x0,0,z0],[x1,0,z0],[x1,0,z1],[x0,0,z1]],[0,1,0]);
  this.roadGhostOutline=this.mesh(new Float32Array([...strip(-.49,-.49,.49,-.435),...strip(-.49,.435,.49,.49),...strip(-.49,-.435,-.435,.435),...strip(.435,-.435,.49,.435)]),white);
  const a=.12;
  this.roadGhostPillar=this.mesh(new Float32Array([
   ...quad([[-a,1,-a],[a,1,-a],[a,1,a],[-a,1,a]],[0,1,0]),
   ...quad([[-a,0,-a],[-a,1,-a],[-a,1,a],[-a,0,a]],[-1,0,0]),
   ...quad([[a,0,a],[a,1,a],[a,1,-a],[a,0,-a]],[1,0,0]),
   ...quad([[a,0,-a],[a,1,-a],[-a,1,-a],[-a,0,-a]],[0,0,-1]),
   ...quad([[-a,0,a],[-a,1,a],[a,1,a],[a,0,a]],[0,0,1])
  ]),white);
 }
 private texture(){const gl=this.gl,t=gl.createTexture();if(!t)throw Error('Texture allocation failed');this.textures.push(t);gl.bindTexture(gl.TEXTURE_2D,t);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);return t;}
 private makeLandTexture(){
  const gl=this.gl,t=this.texture(),n=256,pixels=new Uint8Array(n*n*4);
  const hash=(x:number,y:number,seed:number)=>{let v=Math.imul(x,374761393)+Math.imul(y,668265263)+Math.imul(seed,1442695041);v=Math.imul(v^(v>>>13),1274126177);return ((v^(v>>>16))>>>0)/4294967295;};
  const wrap=(v:number,m:number)=>(v%m+m)%m;
  const noise=(x:number,y:number,m:number,seed:number)=>{const a=Math.floor(x),b=Math.floor(y),u=x-a,v=y-b,s=u*u*(3-2*u),q=v*v*(3-2*v);const h=(i:number,j:number)=>hash(wrap(i,m),wrap(j,m),seed);return (h(a,b)*(1-s)+h(a+1,b)*s)*(1-q)+(h(a,b+1)*(1-s)+h(a+1,b+1)*s)*q;};
  const byte=(v:number)=>Math.round(Math.max(0,Math.min(1,v))*255);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   const u=x/n,v=y/n,i=(y*n+x)*4,grain=hash(x,y,7),patch=noise(u*16,v*16,16,3),fine=noise(u*64,v*64,64,5);
   const cx=u*16,cy=v*16,ix=Math.floor(cx),iy=Math.floor(cy);let first=Infinity,second=Infinity,shade=0;
   for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const a=ix+dx,b=iy+dy,wx=wrap(a,16),wy=wrap(b,16),d=Math.hypot(cx-a-.15-.7*hash(wx,wy,11),cy-b-.15-.7*hash(wx,wy,13));if(d<first){second=first;first=d;shade=hash(wx,wy,17);}else if(d<second)second=d;}
   const crack=Math.min(1,(second-first)*8);
   pixels[i]=byte(.28+patch*.28+fine*.22+grain*.22);
   pixels[i+1]=byte(.18+crack*(.24+shade*.34)+fine*.13+grain*.10);
   pixels[i+2]=byte(.38+patch*.23+grain*.25+fine*.14);
   // Periodic, irregular tufts with narrow directional blade marks, not another blurred noise layer.
   // Their spacing remains readable even when the finest grains disappear into the mip chain.
   const tx=u*32,ty=v*32,bx=Math.floor(tx),by=Math.floor(ty);
   let tuft=0,shadow=0;
   for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
    const a=bx+dx,b=by+dy,wx=wrap(a,32),wy=wrap(b,32);
    const px=tx-a-.18-.64*hash(wx,wy,41),py=ty-b-.18-.64*hash(wx,wy,43);
    const angle=hash(wx,wy,47)*Math.PI*2,c=Math.cos(angle),sn=Math.sin(angle);
    const along=px*c+py*sn,across=-px*sn+py*c;
    const length=.24+.21*hash(wx,wy,53),width=.10+.11*hash(wx,wy,59);
    const oval=(along/length)**2+(across/width)**2;
    const shape=Math.max(0,1-oval);
    const streak=.65+.35*Math.cos(across*36+hash(wx,wy,61)*6.2831853);
    tuft=Math.max(tuft,Math.min(1,shape*2.7)*streak*(.7+.3*hash(wx,wy,67)));
    const dark=((along-.075)/length)**2+((across+.07)/width)**2;
    shadow=Math.max(shadow,Math.max(0,1-dark));
   }
   const smallPatch=noise(u*24,v*24,24,71);
   pixels[i+3]=byte(.48+(smallPatch-.5)*.24+(fine-.5)*.14+(grain-.5)*.14+tuft*.39-shadow*.31);
  }
  gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,n,n,0,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.generateMipmap(gl.TEXTURE_2D);return t;
 }
 private mesh(data:Float32Array,texture:WebGLTexture):Mesh{const gl=this.gl,b=gl.createBuffer();if(!b)throw Error('Buffer allocation failed');this.buffers.push(b);gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);return {buffer:b,count:data.length/8,texture};}
 private modelMesh(id:string,pack:string,data:Float32Array,texture:WebGLTexture):Mesh{
  const mesh=this.mesh(data,texture),bounds=meshBounds(data);mesh.extent=bounds.extent;
  if(supportsRenderLod(id,pack)&&data.length>=24*20){
   const middle=simplifyRenderMesh(data,1,bounds),far=simplifyRenderMesh(data,2,bounds),midMesh=middle===data?mesh:this.mesh(middle,texture);
   const farMesh=far===data||far.length>=middle.length?midMesh:this.mesh(far,texture);mesh.lod=[midMesh,farMesh];
  }return mesh;
 }
 private selectMesh(mesh:Mesh,scale:number,instances:number){const level=this.adaptiveDetail?renderLod(this.tilePixels*scale*(mesh.extent??1)):0,chosen=level&&mesh.lod?mesh.lod[level-1]:mesh;if(chosen!==mesh)this.lodInstances+=instances;this.originalTriangles+=mesh.count/3*instances;this.submittedTriangles+=chosen.count/3*instances;this.drawCalls++;return chosen;}
 async load(signal:AbortSignal){
  const assets=[...MODELS,...VEHICLE_MODELS].filter(b=>!originalModelIds.includes(b.id));
  const data=await Promise.all(assets.map(async b=>{
   const response=await fetch(asset(b),{signal});if(!response.ok)throw Error('Missing model '+b.file);
   const obj=await response.text(),footprint=b.pack==='district-airport'?1:b.id==='ship-cargo-c'?.94:b.id==='ship-ocean-liner-small'?.76:b.id==='boat-fishing-small'?.46:b.id==='boat-sail-a'?.36:b.id==='navigation-buoy'?.19:b.id==='harbor-dock'?.82:b.id==='rail-track'||b.id==='rail-overlay'?1:b.id==='rail-corner'?.623056:b.id==='rail-switch-curve'?.5875:b.id==='shipping-container'?.44:b.id==='city-bus'?.48:b.id==='passenger-station'?1.0:b.pack==='kenney/train-1.1'?.55:(b.pack==='roads'||b.id==='road-bridge-deck')?1:b.pack==='cars'?vehicleModelLength[b.id as VehicleModel]:.94;
   if(b.pack==='kenney/nature-2.1'||b.pack==='city-kit-cc0'||b.pack==='quaternius-container'||b.pack==='district-airport'){
    const material=await fetch(asset(b).replace(/\.obj$/,'.mtl'),{signal});if(!material.ok)throw Error('Missing materials '+b.file);
    const palette=materialPalette(await material.text());
    return {id:b.id,pack:b.pack,mesh:parseObj(obj,footprint,palette.uv),palette};
   }
   const mesh=parseObj(obj,footprint);
   // Reuse the stock Kenney bridge's textured structural body below the
   // normal road deck; the asphalt on top retains our original lane width.
   if(b.id==='road-bridge-deck')for(let i=0;i<mesh.length;i+=8)mesh[i+1]=(mesh[i+1]-.52)*.24;
   // Align the original quarter-circle to the two half-tile endpoints.
   if(b.id==='rail-corner'||b.id==='rail-switch-curve'){const shift=b.id==='rail-corner'?.18847:.20625;for(let i=0;i<mesh.length;i+=8){mesh[i]-=shift;mesh[i+2]-=shift;}}
   if(b.id==='rail-track'||b.id==='rail-overlay')for(let i=0;i<mesh.length;i+=8){mesh[i]*=1.30;mesh[i+1]*=1.6;}
   if(b.id==='rail-corner'||b.id==='rail-switch-curve')for(let i=0;i<mesh.length;i+=8){const dx=mesh[i]+.5,dz=mesh[i+2]+.5,len=Math.hypot(dx,dz);if(len>.001){const radius=.5+(len-.5)*1.30;mesh[i]=-.5+dx*radius/len;mesh[i+2]=-.5+dz*radius/len;}mesh[i+1]*=1.6;}
   return {id:b.id,pack:b.pack,mesh,palette:undefined};
  }));
  const images=await Promise.all([...new Set(assets.map(m=>m.pack))].filter(pack=>pack!=='kenney/nature-2.1'&&pack!=='city-kit-cc0'&&pack!=='quaternius-container'&&pack!=='district-airport').map(async pack=>({pack,image:await imageAt('/district/'+pack+'/Textures/colormap.png')})));
  if(this.disposed||signal.aborted)return;
  const textures=new Map<string,WebGLTexture>();
  for(const {pack,image} of images){const gl=this.gl,t=this.texture();gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);textures.set(pack,t);}
  for(const model of data){
   let texture=textures.get(model.pack);
   if(model.palette){const gl=this.gl,p=model.palette;texture=this.texture();gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,p.width,1,0,gl.RGBA,gl.UNSIGNED_BYTE,p.pixels);}
   if(!texture)throw Error('Missing texture '+model.id);
   this.meshes.set(model.id,this.modelMesh(model.id,model.pack,model.mesh,texture));
  }
  for(const id of originalModelIds){const model=originalModel(id)!;const gl=this.gl,p=model.palette,texture=this.texture();gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,p.width,1,0,gl.RGBA,gl.UNSIGNED_BYTE,p.pixels);this.meshes.set(id,this.modelMesh(id,'original',model.mesh,texture));}
 }
 private draw(mesh:Mesh,x:number,z:number,rotation:number,color:readonly [number,number,number],size:number,scale=1,lift=0,alpha=1,heights?:readonly [number,number,number,number]){
  mesh=this.selectMesh(mesh,scale,1);
  const gl=this.gl,u=this.uniforms;gl.bindBuffer(gl.ARRAY_BUFFER,mesh.buffer);
  for(let i=0;i<3;i++){const loc=this.attributes[i];if(loc<0)continue;gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,[3,2,3][i],gl.FLOAT,false,32,[0,12,20][i]);}
  gl.bindTexture(gl.TEXTURE_2D,mesh.texture);gl.uniform2f(u.uOffset,x-size/2+.5,z-size/2+.5);
  const a=rotation*Math.PI/2;gl.uniform2f(u.uRotation,Math.cos(a),Math.sin(a));gl.uniform3f(u.uColor,...color);gl.uniform2f(u.uModel,scale,lift);gl.uniform1f(u.uAlpha,alpha);gl.uniform1f(u.uRoad,heights?1:0);if(heights)gl.uniform4f(u.uHeights,...heights);gl.drawArrays(gl.TRIANGLES,0,mesh.count);
 }
 private removeMesh(m:Mesh){this.gl.deleteBuffer(m.buffer);this.buffers=this.buffers.filter(b=>b!==m.buffer);}
 private terrain(land:Landscape):{key:string;chunks:TerrainChunk[];trees:Cell[]}{
  const key=landscapeKey(land),size=worldSize(land),parcel=parcelSize(land),step=size===WORLD_SIZE?.5:1;if(this.terrainCache?.key===key)return this.terrainCache;
  if(this.terrainCache)for(const c of this.terrainCache.chunks){this.removeMesh(c.land);if(c.water)this.removeMesh(c.water);if(c.edge)this.removeMesh(c.edge);if(c.waterEdge)this.removeMesh(c.waterEdge);}
  const chunks:TerrainChunk[]=[];
  // Shared half-tile samples keep adjoining parcels seamless and smooth the material weights.
  const samples=new Map<string,number[]>();
  const sample=(x:number,z:number)=>{
   const key=x+':'+z;let v=samples.get(key);
   if(!v){const normal=terrainNormal(land,x,z);v=[x-size/2+.5,terrainHeight(land,x,z),z-size/2+.5,...terrainBlend(land,x,z,normal),...normal];samples.set(key,v);}return v;
  };
  for(let cz=0;cz<size;cz+=parcel)for(let cx=0;cx<size;cx+=parcel){
   const data:number[]=[],water:number[]=[],edge:number[]=[],waterEdge:number[]=[];
   for(let z=cz-.5;z<cz+parcel-.5;z+=step)for(let x=cx-.5;x<cx+parcel-.5;x+=step){
    const verts=[sample(x,z),sample(x+step,z),sample(x+step,z+step),sample(x,z+step)];
    for(const i of [0,1,2,0,2,3])data.push(...verts[i]);
    for(const ids of [[0,1,2],[0,2,3]]){
     const triangle:TerrainPoint[]=ids.map(i=>[verts[i][0],verts[i][1],verts[i][2]]);
     for(const v of clipWaterTriangle(triangle))water.push(v[0],WATER,v[2],Math.max(0,WATER-v[1]),0,0,1,0);
    }
    // Seal the four exterior world edges to a shared base; clip river cross-sections
    // to the real wet portion of each edge instead of extending a rectangular plane.
    const wall=(a:number[],b:number[],normal:number[])=>{
     const base=-.85*size/WORLD_SIZE;
     const push=(target:number[],p:number[],q:number[],topA:number,topB:number,bottomA:number,bottomB:number,wet=false)=>{
      const points=[[p[0],topA,p[2]],[q[0],topB,q[2]],[q[0],bottomB,q[2]],[p[0],bottomA,p[2]]];
      for(const i of [0,1,2,0,2,3]){const v=points[i];target.push(...v,wet?Math.max(.06,WATER-v[1]):Math.min(1,Math.max(0,(v[1]-base)/1.8)),0,...normal);}
     };
     push(edge,a,b,a[1],b[1],base,base);
     if(a[1]>=WATER&&b[1]>=WATER)return;
     let p=a,q=b;
     if((a[1]<WATER)!==(b[1]<WATER)){
      const t=(WATER-a[1])/(b[1]-a[1]),hit=[a[0]+(b[0]-a[0])*t,WATER,a[2]+(b[2]-a[2])*t];
      if(a[1]>=WATER)p=hit;else q=hit;
     }
     push(waterEdge,p,q,WATER,WATER,p[1],q[1],true);
    };
    if(x===-.5)wall(verts[3],verts[0],[-1,0,0]);
    if(x+step===size-.5)wall(verts[1],verts[2],[1,0,0]);
    if(z===-.5)wall(verts[0],verts[1],[0,0,-1]);
    if(z+step===size-.5)wall(verts[2],verts[3],[0,0,1]);
   }
   chunks.push({id:cz/parcel*5+cx/parcel,x:cx+parcel/2-.5,z:cz+parcel/2-.5,land:this.mesh(new Float32Array(data),this.landTexture),water:water.length?this.mesh(new Float32Array(water),this.ground.texture):null,edge:edge.length?this.mesh(new Float32Array(edge),this.ground.texture):null,waterEdge:waterEdge.length?this.mesh(new Float32Array(waterEdge),this.ground.texture):null});
  }
  this.terrainCache={key,chunks,trees:terrainTrees(land)};return this.terrainCache;
 }
 private detailMeshes(city:City,size:number,land:Landscape,overlay:boolean,visibleChunks:ReadonlySet<number>):[Surface,Mesh,number][]{
  const landKey=landscapeKey(land),mode=overlay?'zones':'normal';
  if(!this.detailCache||this.detailCache.size!==size||this.detailCache.landKey!==landKey){
   if(this.detailCache)for(const map of [this.detailCache.normal,this.detailCache.zones])for(const list of map.values())for(const [,m] of list)this.removeMesh(m);
   this.detailCache={city,size,landKey,normal:new Map(),zones:new Map()};
  }else if(this.detailCache.city!==city){
   const dirty=changedRenderParcels(this.detailCache.city,city,land);
   for(const map of [this.detailCache.normal,this.detailCache.zones])for(const chunk of dirty){for(const [,m] of map.get(chunk)??[])this.removeMesh(m);map.delete(chunk);}
   this.detailCache.city=city;
  }
  const cached=this.detailCache[mode],missing=new Set([...visibleChunks].filter(chunk=>!cached.has(chunk)));
  if(!missing.size)return [...visibleChunks].flatMap(chunk=>cached.get(chunk)??[]);
  const layout=analyzeCity(city);
  const generate=(overlay:boolean):[Surface,Mesh,number][]=>{
   const groups=new Map<string,{surface:Surface;chunk:number;data:number[]}>();
   const group=(surface:Surface,chunk:number)=>{const key=surface+':'+chunk;let g=groups.get(key);if(!g){g={surface,chunk,data:[]};groups.set(key,g);}return g.data;};
   const push=(d:Detail,deck?:Lot)=>{
    const chunk=parcelOf({x:Math.round(d.x),z:Math.round(d.z)},parcelSize(land));if(!missing.has(chunk))return;const v=group(d.surface,chunk);
    const x=d.x-size/2+.5,z=d.z-size/2+.5,x0=x-d.width/2,x1=x+d.width/2,z0=z-d.depth/2,z1=z+d.depth/2,y=d.bottom+foundation(land,d.x,d.z),y1=y+d.height;
    const quad=(p:number[][],n:number[])=>{for(const i of [0,1,2,0,2,3])v!.push(...p[i],0,0,...n);};
    // Grounds, access strips and fences use the same heightfield as adjoining roads.
    // Only the small central structural plinth and bridge piers remain level.
    if(deck||d.surface!=='foundation'&&d.surface!=='bridge'){
     const h=(px:number,pz:number)=>{const x=px+size/2-.5,z=pz+size/2-.5;return roadHeight(land,x,z)+(deck?roadElevation(deck,x,z):0)+d.bottom;};
     const a=h(x0,z0),b=h(x1,z0),c=h(x1,z1),e=h(x0,z1),top=d.height;
     quad([[x0,a+top,z0],[x1,b+top,z0],[x1,c+top,z1],[x0,e+top,z1]],[0,1,0]);
     if(top>0){quad([[x0,a,z0],[x0,a+top,z0],[x0,e+top,z1],[x0,e,z1]],[-1,0,0]);quad([[x1,b,z0],[x1,c,z1],[x1,c+top,z1],[x1,b+top,z0]],[1,0,0]);quad([[x1,b,z0],[x1,b+top,z0],[x0,a+top,z0],[x0,a,z0]],[0,0,-1]);quad([[x0,e,z1],[x0,e+top,z1],[x1,c+top,z1],[x1,c,z1]],[0,0,1]);}return;
    }
    quad([[x0,y1,z0],[x1,y1,z0],[x1,y1,z1],[x0,y1,z1]],[0,1,0]);
    if(d.height>0){
     quad([[x0,y,z0],[x0,y1,z0],[x0,y1,z1],[x0,y,z1]],[-1,0,0]);
     quad([[x1,y,z1],[x1,y1,z1],[x1,y1,z0],[x1,y,z0]],[1,0,0]);
     quad([[x1,y,z0],[x1,y1,z0],[x0,y1,z0],[x0,y,z0]],[0,0,-1]);
     quad([[x0,y,z1],[x0,y1,z1],[x1,y1,z1],[x1,y,z1]],[0,0,1]);
    }
   };
   for(const n of layout.lots.values()){
    const lot=n.lot;if(!missing.has(parcelOf(lot,parcelSize(land))))continue;const base=foundation(land,lot.x,lot.z),ground=cellTerrain(land,lot);
    if(!overlay&&!isWaterBuilding(lot.kind)&&!hasRail(lot)&&!isRoad(lot.kind)&&n.zone!=='nature'&&lot.kind!=='farm-field'&&lot.kind!=='bus-stop'){
     const half=.30,low=Math.min(...[-half,half].flatMap(x=>[-half,half].map(z=>terrainHeight(land,lot.x+x,lot.z+z))));
     if(base-low>.015)push({surface:'foundation',x:lot.x,z:lot.z,width:.60,depth:.60,height:base-low,bottom:low-base});
    }
    if(!overlay&&(isRailStation(lot.kind)||lot.kind==='bus-stop')){push({surface:'paving',x:lot.x,z:lot.z,width:.98,depth:.98,height:0,bottom:.006});for(const d of NEIGHBORS){const other=layout.index.get(cellKey({x:lot.x+d.x,z:lot.z+d.z}));if(other&&isRoad(other.kind))push({surface:'path',x:lot.x+d.x*.42,z:lot.z+d.z*.42,width:d.x?.16:.36,depth:d.z?.16:.36,height:0,bottom:.012});}}
    if(!overlay&&isRoad(lot.kind)){
     const elevated=roadLevel(lot)>0,structure=!completedDamRoad(land,lot)&&(ground.wet||elevated||lot.ramp!==undefined);
     if(structure){
      const level=roadLevel(lot),deck=roadHeight(land,lot.x,lot.z)+roadElevation(lot),mask=roadConnectionMask(city,lot);
      // A load-bearing slab follows the exact deck plane, including ramps.
      push({surface:'bridge',x:lot.x,z:lot.z,width:.98,depth:.98,height:.105,bottom:-.11},lot);
      const open=lot.ramp!==undefined?((1<<lot.ramp)|(1<<((lot.ramp+2)%4))):mask;
      for(let i=0;i<4;i++){const d=NEIGHBORS[i];if(open&(1<<i))continue;
       push({surface:'bridge',x:lot.x+d.x*.462,z:lot.z+d.z*.462,width:d.x?.055:.98,depth:d.z?.055:.98,height:.12,bottom:.015},lot);
      }
      const clear=!isPublicRoute(lot,worldSize(land))&&(!level||!at(city,{x:lot.x,z:lot.z,level:0})&&(level===1||!at(city,{x:lot.x,z:lot.z,level:1})));
      // Ground-level low bridges retain submerged piers; elevated river spans
      // leave the navigable center clear. No pillar may intersect a lower road.
      if(clear&&(!ground.wet||!level)){
       const bottom=ground.wet?ground.low:terrainHeight(land,lot.x,lot.z),top=deck-.11;
       if(top>bottom+.025)push({surface:'bridge',x:lot.x,z:lot.z,width:.25,depth:.25,height:top-bottom,bottom:bottom-base});
      }
     }
     if(lot.kind==='avenue'||lot.kind==='highway'){
      const surface:Surface=lot.kind==='highway'?'highwayMark':'roadMark';
      const v=group(surface,parcelOf(lot,parcelSize(land)));
      for(const d of [{x:1,z:0},{x:0,z:1},{x:-1,z:0},{x:0,z:-1}]){
       const direction=NEIGHBORS.findIndex(n=>n.x===d.x&&n.z===d.z);
       if(!(roadConnectionMask(city,lot)&(1<<direction)))continue;
       for(const side of [-1,1]){
        const p=([along,across]:number[])=>{const x=lot.x+d.x*along-d.z*across,z=lot.z+d.z*along+d.x*across;return [x-size/2+.5,roadHeight(land,x,z)+roadElevation(lot,x,z)+.034,z-size/2+.5,0,0,0,1,0];};
        const cross=side*.29,points=[[.18,cross-.013],[.49,cross-.013],[.49,cross+.013],[.18,cross+.013]].map(p);
        for(const i of [0,1,2,0,2,3])v.push(...points[i]);
       }
      }
     }
    }
    for(const d of lotDetails(n,overlay))push(d);
   }
   if(!overlay){
    // Local access strips run along plot margins, not through the model center.
    // Only show links actually serving developed rear lots, including their
    // undeveloped approach plots. No extra road tiles or traffic agents.
    const links=accessLinks(city),edges=new Set<string>();
    for(const lot of city){if(!lot.developer)continue;let link=links.get(cellKey(lot));if(!link||link.depth<2)continue;
     while(link){const {cell,parent}=link,key=cellKey(cell);if(edges.has(key))break;edges.add(key);
      const dx=parent.x-cell.x,dz=parent.z-cell.z;
      const width=.085,margin=.445;
      // Connect the fixed northwest corner of each tile to its parent's
      // corner along their shared margin; stop at the public road edge.
      const distance=link.depth===1?(dx<0||dz<0? .055:.945):1;
      const startX=cell.x-margin,startZ=cell.z-margin;
      push({surface:'path',x:startX+dx*distance/2,z:startZ+dz*distance/2,width:dx?distance+width:width,depth:dz?distance+width:width,height:0,bottom:.032});
      if(link.depth===1)break;link=links.get(cellKey(parent));
     }
    }
   }
   return [...groups.values()].map(({surface,data,chunk}):[Surface,Mesh,number]=>[surface,this.mesh(new Float32Array(data),this.ground.texture),chunk]);
  };
  for(const chunk of missing)cached.set(chunk,[]);
  for(const entry of generate(overlay))cached.get(entry[2])!.push(entry);
  return [...visibleChunks].flatMap(chunk=>cached.get(chunk)??[]);
 }
 private staticLots(city:City,land:Landscape){
  const stage=researchStage(land as World),key=landscapeKey(land)+':research:'+stage+':metro:'+metroVisualKey({...land,city} as World);if(this.staticCache?.city===city&&this.staticCache.key===key)return this.staticCache;
  const previous=this.staticCache?.key===key?this.staticCache:null,dirty=previous?changedRenderParcels(previous.city,city,land):null;
  const layout=analyzeCity(city),roads=new Set(city.filter(l=>isRoad(l.kind)).map(cellKey)),lots=new Map<number,StaticLot[]>(previous?.lots),complexes=new Map<number,Map<string,ComplexVisual>>(previous?.complexes);
  if(dirty)for(const id of dirty){lots.delete(id);complexes.delete(id);}
  const research=city.find(l=>l.kind==='research-center'),researchBase=research?Math.max(...researchCells(research).map(c=>foundation(land,c.x,c.z))):0;
  for(const lot of city){
   const chunk=parcelOf({x:Math.max(0,Math.min(worldSize(land)-1,lot.x)),z:Math.max(0,Math.min(worldSize(land)-1,lot.z))},parcelSize(land));if(dirty&&!dirty.has(chunk))continue;
   const n=layout.lots.get(cellKey(lot))!,road=isRoad(lot.kind),rail=isRail(lot.kind),roadConnections=road?(lot.ramp!==undefined?(1<<lot.ramp)|(1<<((lot.ramp+2)%4)):roadConnectionMask(city,lot)):0,shape=isAirport(lot.kind)?airportSurface(city,lot):rail?railShape(railMask(city,lot),lot.rotation):road?roadShape(lot.kind==='highway'&&lot.z===worldSize(land)-1&&lot.x===Math.floor(worldSize(land)*.25)?roadConnections|10:roadConnections,lot.rotation):{id:visualModel(lot,land.seed),rotation:n.zone==='nature'||isRailStation(lot.kind)||isWaterBuilding(lot.kind)?lot.rotation:frontage(n)};
   const id=chunk;let list=lots.get(id);if(!list){list=[];lots.set(id,list);}
   const early=earlySpec(lot.kind);if(early){const base=Math.max(...earlyCells(lot,early.size).map(c=>foundation(land,c.x,c.z)))-.15;list.push({x:lot.x,z:lot.z,id:lot.kind,key:cellKey(lot),turn:0,tint:[1,1,1],scale:early.size,road:false,lift:base,height:base});continue;}
   if(lot.kind==='landmark-freight-hub'){const h=(land as World).landmarkHub;if(h){const center=hubCenter(h),lift=roadHeight(land,center.x,center.z);list.push({x:center.x,z:center.z,id:'landmark-freight-hub',key:cellKey(lot),turn:h.rotation,tint:[1,1,1],scale:5,road:false,lift,height:lift});}continue;}
   const appearance=urbanAppearance(lot,land.seed);
   const berth=adaptiveShore(lot)?shoreBerth(land,lot,c=>layout.index.has(cellKey(c))):null;
   if(berth)shape.rotation=shoreTurn(lot,berth);
   const mega=metroSpec(lot.kind);
   if(mega||lot.kind==='metro-pad'){
    const lift=foundation(land,lot.x,lot.z)+.012,height=terrainHeight(land,lot.x,lot.z),key=cellKey(lot);
    list.push({x:lot.x,z:lot.z,id:'district-concrete-pad',key,turn:0,tint:[1,1,1],scale:1,road:false,lift:lift-.035,height});
    if(mega){
     const phase=metroVisualStage(land as World,lot),tiles=metroCells(lot,mega.size),base=Math.max(...tiles.map(c=>foundation(land,c.x,c.z))),x=lot.x+.5,z=lot.z+.5;
     if(phase===0)list.push({x,z,id:'shipping-container',key,turn:0,tint:[1,1,1],scale:1.6,road:false,lift:base+.025,height:base});
     else list.push({x,z,id:mega.kind,key,turn:0,tint:phase===1?[.78,.78,.70]:phase===2?[.89,.94,.92]:[.97,.99,1],scale:(mega.size-1.1)*(phase===1?.60:phase===2?.84:1),road:false,lift:base+.035,height:base});
     if(phase===3)for(const corner of tiles.filter(c=>Math.abs(c.x-x)===mega.size/2-.5&&Math.abs(c.z-z)===mega.size/2-.5)){
      const h=foundation(land,corner.x,corner.z);list.push({x:corner.x,z:corner.z,id:mega.service?'avenue-oak':mega.id==='water'?'water-tower':'tank',key,turn:0,tint:[1,1,1],scale:.48,road:false,lift:h+.025,height:h});
     }
    }
    continue;
   }
   if((lot.kind==='research-center'||lot.kind==='research-pad')&&research){
    const dx=lot.x-research.x+2,dz=lot.z-research.z+2,lift=foundation(land,lot.x,lot.z)+.012,height=terrainHeight(land,lot.x,lot.z),key=cellKey(lot);
    list.push({x:lot.x,z:lot.z,id:'district-concrete-pad',key,turn:0,tint:[1,1,1],scale:1,road:false,lift:lift-.035,height});
    // One coherent landmark spans the campus rather than a collection of
    // normal offices. All meshes are unmodified existing Kenney assets.
    if(lot.kind==='research-center'&&stage>0){
     const x=research.x+.5,z=research.z+.35;
     list.push({x,z,id:stage===1?'district-frontage-model':'research-landmark',key,turn:0,tint:stage===1?[.82,.83,.80]:stage===2?[.89,.94,.98]:[.97,.99,1],scale:stage===1?4.5:4.7,road:false,lift:researchBase+.042,height:researchBase});
    }
    if(stage===0&&((dx===0&&dz===0)||(dx===5&&dz===5)))list.push({x:lot.x,z:lot.z,id:'shipping-container',key,turn:0,tint:[1,1,1],scale:1.25,road:false,lift:lift+.025,height});
    if(stage===3&&(dx===0||dx===5)&&(dz===0||dz===2||dz===4)){
     list.push({x:lot.x,z:lot.z,id:'avenue-oak',key,turn:(dx+dz)%4,tint:[1,1,1],scale:.48,road:false,lift:lift+.025,height});
    }
    continue;
   }
   if(lot.kind==='farm-field'){
    // Small original crop meshes in two rows, on the same logical field tile.
    const crop=CROP_MODELS[visualHash(lot.x,lot.z)%CROP_MODELS.length];
    const scale=crop==='crops_cornStageD'?.27:crop==='crop_pumpkin'?.57:.47;
    for(const a of [-.23,.23])for(const b of [-.23,.23]){
     const x=lot.x+(lot.rotation%2?b:a),z=lot.z+(lot.rotation%2?a:b);
     list.push({x,z,id:crop,key:cellKey(lot),turn:lot.rotation,tint:[1,1,1],scale,road:false,lift:roadHeight(land,x,z)+.012,height:terrainHeight(land,x,z)});
    }
    continue;
   }
   if(completedDamRoad(land,lot)){
     const d=(land as World).landmarkDam!,bank=lot.x===d.start||lot.x===d.end||!!(roadConnections&10);
     const gate=!bank&&(lot.x-d.start)%4===2;
     list.push({x:lot.x,z:lot.z,id:bank?'district-dam-abutment':gate?'district-dam-spillway-complete':'district-dam-complete',key:cellKey(lot),turn:0,tint:[1,1,1],scale:1,road:true,lift:-DAM_BODY_DEPTH,height:roadHeight(land,lot.x,lot.z),heights:roadDeckCorners(land,lot)});
    }
    if(road&&!completedDamRoad(land,lot)&&(roadLevel(lot)||lot.ramp!==undefined||cellTerrain(land,lot).wet)&&(roadConnections===5||roadConnections===10))list.push({x:lot.x,z:lot.z,id:'road-bridge-deck',key:cellKey(lot),turn:shape.rotation,tint:[1,1,1],scale:1,road:true,lift:-.005,height:roadHeight(land,lot.x,lot.z)+roadElevation(lot),heights:roadDeckCorners(land,lot)});
   if(!rail)list.push({x:lot.x,z:lot.z,id:shape.id,key:cellKey(lot),turn:shape.rotation,urbanRole:appearance?'building':undefined,tint:appearance?appearance.tint:isRoad(lot.kind)?roadColors[lot.kind]:isService(lot.kind)&&serviceTier(lot)>1?serviceTier(lot)===3?[.79,.92,1]:[.90,.98,1]:[.97,.98,1],scale:appearance?appearance.scale:isService(lot.kind)?serviceTier(lot)===3?1.0:serviceTier(lot)===2?.94:.86:isAirport(lot.kind)||isWaterBuilding(lot.kind)?1:isRecreation(lot.kind)?.52:road||n.zone==='nature'?1:.86,road:road||isAirportPavement(lot.kind),lift:road||isAirportPavement(lot.kind)?.004:isWaterDecoration(lot.kind)?WATER+.012:isWaterBuilding(lot.kind)?terrainHeight(land,lot.x,lot.z)+.012:n.zone==='nature'||lot.kind==='bus-stop'?roadHeight(land,lot.x,lot.z)+.009:foundation(land,lot.x,lot.z)+.009,height:road?roadHeight(land,lot.x,lot.z)+roadElevation(lot):terrainHeight(land,lot.x,lot.z),heights:road?roadDeckCorners(land,lot):isAirportPavement(lot.kind)?roadCorners(land,lot):undefined});
   if(appearance){
    // Private gardens and plazas are decoration only. Keep the footprints
    // inside the lot and avoid one new draw-call batch per random scale.
    if(appearance.garden){
     const x=lot.x+(appearance.corner%2?.43:-.43),z=lot.z+(appearance.corner<2?.43:-.43);
     list.push({x,z,id:n.zone==='commercial'?'plant_bushSmall':appearance.scale<.8?'tree_oak':'plant_bushSmall',key:cellKey(lot),turn:appearance.corner,tint:[.91,1,.92],scale:.15,road:false,lift:foundation(land,lot.x,lot.z)+.012,height:terrainHeight(land,x,z),urbanRole:'garden'});
    }
    const group=urbanComplexAt(layout.index,lot,land.seed);
    if(group&&group.members.every(member=>parcelOf(member,parcelSize(land))===chunk)){
     const heights=group.members.map(member=>foundation(land,member.x,member.z)),base=Math.max(...heights);
     // No large structure may bridge uneven terrain or a parcel boundary.
     if(base-Math.min(...heights)<=.12){
      const keys=group.members.map(cellKey),anchor=cellKey(lot);
      const complex:ComplexVisual={anchor,keys,lot:{x:lot.x+.5,z:lot.z+.5,id:group.model,key:anchor,turn:frontage(n),tint:appearance.tint,scale:group.scale,road:false,lift:base+.012,height:base}};
      let byKey=complexes.get(chunk);if(!byKey){byKey=new Map();complexes.set(chunk,byKey);}
      for(const key of keys)byKey.set(key,complex);
     }
    }
   }
   if(hasRail(lot))for(const model of railVisuals(lot.platform?0:railMask(city,lot),lot.rail??lot.rotation,lot.rail!==undefined))list.push({x:lot.x,z:lot.z,id:model.id,key:cellKey(lot),turn:model.rotation,tint:[1,1,1],scale:1,road:true,lift:lot.rail!==undefined?.036:model.id==='rail-switch-curve'?.025:.020,height:terrainHeight(land,lot.x,lot.z),heights:roadCorners(land,lot)});
   if(lot.platform){const owner=stationAnchor(city,lot);if(owner?.kind==='freight-terminal'){const x=lot.x+(owner.x-lot.x)*.34,z=lot.z+(owner.z-lot.z)*.34;list.push({x,z,id:'shipping-container',key:cellKey(lot),turn:owner.rotation,tint:[1,1,1],scale:1,road:false,lift:roadHeight(land,x,z)+.035,height:terrainHeight(land,x,z)});}}
   if(isShoreBuilding(lot.kind)&&lot.kind!=='waterfront-park')for(const part of shoreParts(land,lot,layout.index))list.push({...part,key:cellKey(lot),tint:[1,1,1],road:!!part.heights});
   if(isRecreation(lot.kind)&&!isWaterBuilding(lot.kind)){
    const details=(lot.kind==='civic-plaza'||lot.kind==='monument-garden'||lot.kind==='column-plaza')?[PARK_MODELS[2],PARK_MODELS[3],PARK_MODELS[2],PARK_MODELS[3]]:lot.kind==='botanical-garden'?[PARK_MODELS[0],PARK_MODELS[1],PARK_MODELS[4],PARK_MODELS[2]]:[PARK_MODELS[2],PARK_MODELS[0],PARK_MODELS[2],PARK_MODELS[1]];
    for(let i=0;i<4;i++){const x=lot.x+(i%2?.32:-.32),z=lot.z+(i<2?.32:-.32);list.push({x,z,id:details[i],key:cellKey(lot),turn:i,tint:[1,1,1],scale:.22,road:false,lift:foundation(land,lot.x,lot.z)+.012,height:terrainHeight(land,lot.x,lot.z)});}
   }
  }
  return this.staticCache={city,key,lots,roads,complexes};
 }
 private drawBatch(mesh:Mesh,items:readonly Instance[],size:number,scale=1,road=false,alpha=1,persistent=false){
  if(!items.length)return;
  const gl=this.gl,u=this.uniforms,ext=this.instancing;
  if(!ext||!this.instanceBuffer||this.instanceAttributes.some(a=>a<0)){for(const v of items)this.draw(mesh,v.x,v.z,v.turn,v.tint,size,scale,v.lift,alpha,v.heights);return;}
  mesh=this.selectMesh(mesh,scale,items.length);
  let buffer=persistent?this.stableBuffers.get(items):undefined;
  const upload=!buffer;
  if(!buffer&&persistent){buffer=gl.createBuffer()??undefined;if(buffer)this.stableBuffers.set(items,buffer);}
  if(!buffer)buffer=this.instanceBuffer;
  if(upload){
   if(this.instanceData.length<items.length*12)this.instanceData=new Float32Array(2**Math.ceil(Math.log2(items.length*12)));
   const data=this.instanceData,center=size/2-.5;
   for(let j=0;j<items.length;j++){const v=items[j],a=v.turn*Math.PI/2,i=j*12,h=v.heights;data[i]=v.x-center;data[i+1]=v.z-center;data[i+2]=Math.cos(a);data[i+3]=Math.sin(a);data[i+4]=v.tint[0];data[i+5]=v.tint[1];data[i+6]=v.tint[2];data[i+7]=v.lift;data[i+8]=h?.[0]??0;data[i+9]=h?.[1]??0;data[i+10]=h?.[2]??0;data[i+11]=h?.[3]??0;}
  }
  gl.uniform1f(u.uRoad,road?1:0);gl.uniform1f(u.uInstanced,1);gl.uniform2f(u.uModel,scale,0);gl.uniform1f(u.uAlpha,alpha);gl.uniform3f(u.uColor,1,1,1);
  gl.bindBuffer(gl.ARRAY_BUFFER,mesh.buffer);
  for(let i=0;i<3;i++){const loc=this.attributes[i];if(loc<0)continue;gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,[3,2,3][i],gl.FLOAT,false,32,[0,12,20][i]);}
  gl.bindTexture(gl.TEXTURE_2D,mesh.texture);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);if(upload)gl.bufferData(gl.ARRAY_BUFFER,this.instanceData.subarray(0,items.length*12),buffer===this.instanceBuffer?gl.DYNAMIC_DRAW:gl.STATIC_DRAW);
  for(let i=0;i<3;i++){const loc=this.instanceAttributes[i];gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,4,gl.FLOAT,false,48,i*16);ext.vertexAttribDivisorANGLE(loc,1);}
  ext.drawArraysInstancedANGLE(gl.TRIANGLES,0,mesh.count,items.length);
  for(const loc of this.instanceAttributes){ext.vertexAttribDivisorANGLE(loc,0);gl.disableVertexAttribArray(loc);}
  gl.uniform1f(u.uInstanced,0);gl.uniform1f(u.uRoad,0);
 }
 private drawVehicles(vehicles:readonly VehiclePose[],size:number,land:Landscape,now:number,visible:(x:number,z:number,radius:number,height?:number)=>boolean){
  const batches=new Map<string,Instance[]>(),beacons:Instance[]=[],flash=Math.floor(now/180)%2;
  for(const v of vehicles){const id=v.model??v.kind,height=roadHeight(land,v.x,v.z)+(v.elevation??0);if(!visible(v.x,v.z,1,height))continue;let batch=batches.get(id);if(!batch){batch=[];batches.set(id,batch);}const sx=v.slopeX??0,sz=v.slopeZ??0,heights:Instance['heights']=sx||sz?[(-sx-sz)/2,(sx-sz)/2,(-sx+sz)/2,(sx+sz)/2]:undefined;batch.push({...v,lift:height+.028,heights});if(v.service)beacons.push({x:v.x,z:v.z,turn:v.turn,tint:flash?[.35,.76,1]:v.service==='fire-station'?[1,.24,.14]:[.96,.97,1],lift:height+.24});}
  for(const [id,batch] of batches){const mesh=this.meshes.get(id);if(mesh)this.drawBatch(mesh,batch,size,1,true);}
  if(!this.adaptiveDetail||this.tilePixels>=12)this.drawBatch(this.ground,beacons,size,.065);
 }
 render(city:City,hover:Cell|null,turn:number,zoom:number,erase:boolean,size=GRID,panX=0,panY=0,kind?:Kind|'erase',rotation=0,allowed=true,effects:readonly BuildEffect[]=[],rejection:Rejection|null=null,now=0,mode:ViewMode='normal',vehicles:readonly VehiclePose[]=[],land:Landscape={seed:0,legacySize:12},parcels:readonly number[]=[0],waterMotion=true,roadPreview:RoadPlan|null=null,services?:ServiceReport,serviceKind:ServiceKind='police-station',activeService:ServiceKind|null=null,servicePreview:ServicePreview|null=null,urban?:UrbanReport,utilities?:UtilityReport,activeUtility:'power'|'water'|null=null,pendingLots:readonly Lot[]=[],zones:readonly ZoneCell[]=[],showZoning=false,zonePreview:ZonePreview|null=null,railPoses:readonly RailPose[]=[],closedCrossings:ReadonlySet<string>=new Set(),waterPoses:readonly WaterPose[]=[],airPoses:readonly AirPose[]=[],blueprint:AirportBlueprintPlan|IndustryBlueprintPlan|null=null,airportGuide:AirportGuide|null=null,population?:PopulationReport,roadHeat?:ReadonlyMap<string,{vehicles:number;wait:number}>){
  if(this.disposed)return;
  const gl=this.gl,canvas=this.canvas,rect=canvas.getBoundingClientRect();if(!rect.width||!rect.height)return;
  const dpr=Math.min(Math.min(window.devicePixelRatio||1,1.5)*this.renderScale,Math.sqrt(4500000*this.renderScale*this.renderScale/(rect.width*rect.height))),w=Math.max(1,Math.round(rect.width*dpr)),h=Math.max(1,Math.round(rect.height*dpr));
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
  this.tilePixels=boardScale(rect.width,rect.height,zoom,size);this.submittedTriangles=0;this.originalTriangles=0;this.drawCalls=0;this.lodInstances=0;this.omitted=0;
  const scale=this.tilePixels*dpr,[c,s]=cameraBasis(turn),u=this.uniforms;
  this.gpuTimer.begin(this.measureGpu);
  try{
  gl.viewport(0,0,w,h);gl.clearColor(.055,.085,.12,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.useProgram(this.program);gl.activeTexture(gl.TEXTURE0);gl.uniform1i(u.uTexture,0);gl.uniform1f(u.uInstanced,0);gl.uniform1f(u.uDepthRange,Math.max(64,size*1.1));gl.uniform1f(u.uDetail,this.adaptiveDetail&&this.tilePixels<16?0:1);gl.uniform1f(u.uParcelSize,parcelSize(land));gl.uniform2f(u.uCamera,c,s);gl.uniform2f(u.uScale,2*scale/w,2*scale/h);gl.uniform2f(u.uPan,2*panX*dpr/w,-2*panY*dpr/h);
  const statics=this.staticLots(city,land),roads=statics.roads,layout=analyzeCity(city),occupiedCells=layout.index;
  const terrain=this.terrain(land),center=size/2-.5;
  const viewKey=[rect.width,rect.height,turn,zoom,panX,panY,this.adaptiveDetail,this.footprintsOnly].join(':');
  if(viewKey===this.lastViewKey)this.stableFrames++;else{this.lastViewKey=viewKey;this.stableFrames=0;}
  if(!this.viewCache||this.viewCache.city!==city||this.viewCache.landKey!==statics.key||this.viewCache.viewKey!==viewKey||this.viewCache.pending!==pendingLots||this.viewCache.zones!==zones||this.viewCache.parcels!==parcels||this.viewCache.treeDensity!==this.treeDensity){
   this.clearStableBuffers();this.viewCache={city,landKey:statics.key,viewKey,pending:pendingLots,zones,parcels,treeDensity:this.treeDensity,footprints:null,forest:null,normal:null,effectKey:'',animatedLots:[],omitted:0,zoning:new Map(),construction:null,pendingKeys:new Set(pendingLots.map(cellKey)),zoneKeys:new Set(zones.map(cellKey)),owned:new Set(parcels)};
  }
  const cache=this.viewCache,pendingKeys=cache.pendingKeys,zoneKeys=cache.zoneKeys,persistent=this.stableFrames>=2;
  const visible=(x:number,z:number,radius:number,height=0)=>{
   const dx=x-center,dz=z-center,sx=w/2+panX*dpr+(dx*c-dz*s)*scale,sy=h/2+panY*dpr+((dx*s+dz*c)*.5-height*.866)*scale;
   return sx>=-radius*scale&&sx<=w+radius*scale&&sy>=-radius*scale&&sy<=h+radius*scale;
  };
  const chunks=terrain.chunks.filter(chunk=>visible(chunk.x,chunk.z,parcelSize(land)*.8+8));this.visibleWater=chunks.some(c=>c.water!==null);
  const owned=cache.owned;
  const parcelUniforms=(chunk:TerrainChunk)=>{
   gl.uniform1f(u.uOwned,owned.has(chunk.id)?1:0);
   gl.uniform4f(u.uBorders,...parcelBorders(chunk.id,owned));
   gl.uniform2f(u.uParcelOrigin,chunk.x-size/2+.5-parcelSize(land)/2,chunk.z-size/2+.5-parcelSize(land)/2);
  };
  gl.uniform1f(u.uSurface,3);
  for(const chunk of chunks)if(chunk.edge)this.draw(chunk.edge,center,center,0,[1,1,1],size);
  gl.uniform1f(u.uSurface,1);
  for(const chunk of chunks){parcelUniforms(chunk);this.draw(chunk.land,center,center,0,[1,1,1],size);}
  gl.uniform1f(u.uSurface,2);gl.uniform1f(u.uTime,waterMotion?now/1000:0);
  for(const chunk of chunks){parcelUniforms(chunk);if(chunk.water)this.draw(chunk.water,center,center,0,[1,1,1],size);if(chunk.waterEdge)this.draw(chunk.waterEdge,center,center,0,[1,1,1],size);}
  gl.uniform1f(u.uSurface,0);
  const forest=cache.forest??new Map<string,Instance[]>();
  if(!cache.forest){for(const p of terrain.trees)if(this.treeDensity>0&&(this.treeDensity===100||visualHash(p.x,p.z)%2===0)&&!occupiedCells.has(cellKey(p))&&!hasOverhead(city,p)&&!pendingKeys.has(cellKey(p))&&!zoneKeys.has(cellKey(p))){
   const y=terrainHeight(land,p.x,p.z);if(!visible(p.x,p.z,1.2,y))continue;
   const hash=visualHash(p.x,p.z),id=FOREST_MODELS[hash%FOREST_MODELS.length];let group=forest.get(id);if(!group){group=[];forest.set(id,group);}
   group.push({...p,turn:hash%4,tint:[.89,.96,.89],lift:y});
  }cache.forest=forest;}
  if(!this.footprintsOnly)for(const [id,items] of forest){const mesh=this.meshes.get(id);if(mesh)this.drawBatch(mesh,items,size,.60,false,1,persistent);}
  const visibleChunks=new Set(chunks.map(c=>c.id));
  const details=this.footprintsOnly?[]:this.detailMeshes(city,size,land,mode==='zones',visibleChunks);
  for(const [surface,mesh,chunk] of details)if(visibleChunks.has(chunk)){
   if(this.adaptiveDetail&&mode==='normal'&&this.tilePixels<12&&(['fence','industrialFence','hedge','roadMark','highwayMark'] as Surface[]).includes(surface))continue;
   this.draw(mesh,center,center,0,surfaceColors[surface],size);
  }
  const zoneColors:Record<ZoneType,Color>={residential:[.35,.76,.44],commercial:[.32,.62,.91],industrial:[.92,.71,.29]};
  const access=accessLinks(city),oldZoning=cache.zoning.get(showZoning),zoningTiles:Instance[]=oldZoning??[];if(!oldZoning){for(const z of zones){const key=cellKey(z);if(!visible(z.x,z.z,1,terrainHeight(land,z.x,z.z))||pendingKeys.has(key)||(!showZoning&&occupiedCells.has(key)))continue;zoningTiles.push({x:z.x,z:z.z,turn:0,tint:!access.has(key)?[.48,.37,.31]:z.specialization?[.43,.79,.70]:zoneColors[z.type].map(v=>Math.min(1,v*(.76+z.density*.12))) as unknown as Color,lift:foundation(land,z.x,z.z)+.018});}cache.zoning.set(showZoning,zoningTiles);}
  this.drawBatch(this.ground,zoningTiles,size,.88,false,showZoning?.84:.68,persistent);
  const constructionTiles=cache.construction??(cache.construction=pendingLots.filter(l=>visible(l.x,l.z,2,terrainHeight(land,l.x,l.z))).map((l):Instance=>({x:l.x,z:l.z,turn:0,tint:[.83,.64,.32],lift:foundation(land,l.x,l.z)+.021})));this.drawBatch(this.ground,constructionTiles,size,.88,false,1,persistent);
  if(this.footprintsOnly){
   if(!cache.footprints){const tiles:Instance[]=[],cells=new Set<string>();for(const lot of city){if(isRoad(lot.kind)||isRail(lot.kind)||isAirportPavement(lot.kind)||lot.kind==='district-frontage')continue;const zone=categoryOf(lot.kind),tint:Color=zone==='residential'?[.42,.68,.48]:zone==='commercial'?[.35,.58,.82]:zone==='industrial'?[.78,.65,.38]:zone==='nature'?[.38,.73,.60]:[.67,.66,.76];const early=earlySpec(lot.kind),mega=metroSpec(lot.kind),hub=(land as World).landmarkHub;const area=early?earlyCells(lot,early.size):mega?metroCells(lot,mega.size):lot.kind==='research-center'?researchCells(lot):lot.kind==='farm'?farmCells(lot):lot.kind==='landmark-freight-hub'&&hub?hubSiteCells(hub):[lot];for(const cell of area){const key=cellKey(cell);if(cells.has(key)||cell.x<0||cell.z<0||cell.x>=size||cell.z>=size||!visible(cell.x,cell.z,1,terrainHeight(land,cell.x,cell.z)))continue;cells.add(key);tiles.push({x:cell.x,z:cell.z,turn:0,tint,lift:Math.max(WATER,cellTerrain(land,cell).high)+.025});}}cache.footprints=tiles;}
   this.drawBatch(this.ground,cache.footprints,size,.94,false,1,persistent);this.drawBatch(this.roadGhostOutline,cache.footprints,size,.95,false,1,persistent);
  }
  const coverageKind=activeService??(mode==='services'?serviceKind:null);
  if(coverageKind&&services){
   const tiles:Instance[]=[];
   for(const lot of city){if(!visible(lot.x,lot.z,1,terrainHeight(land,lot.x,lot.z)))continue;const coverage=services.homes.get(cellKey(lot))?.[coverageKind];const facility=services.facilities.get(cellKey(lot));
    if(coverage===undefined&&facility?.kind!==coverageKind)continue;
    const potential=coverage!==undefined&&coverage<1&&servicePreview?.reachable.has(cellKey(lot));
    const tint:Color=facility?.kind===coverageKind?SERVICE_RULES[coverageKind].tint:potential?[.20,.76,1]:coverage===undefined?[.4,.4,.4]:coverage>=.999?[.25,.84,.42]:(coverage>0||services.reachable.get(cellKey(lot))?.[coverageKind])?[.98,.70,.24]:[.95,.25,.23];
    tiles.push({x:lot.x,z:lot.z,turn:0,tint,lift:foundation(land,lot.x,lot.z)+.017});
   }
   this.drawBatch(this.ground,tiles,size,.96);
   if(servicePreview?.connected){const routeTiles:Instance[]=[];for(const key of servicePreview.roads){const lot=layout.index.get(key);if(!lot||!visible(lot.x,lot.z,1,terrainHeight(land,lot.x,lot.z)))continue;routeTiles.push({x:lot.x,z:lot.z,turn:0,tint:[.35,.8,1],lift:roadHeight(land,lot.x,lot.z)+roadElevation(lot)+.043});}this.drawBatch(this.ground,routeTiles,size,.21);}
  }
  if(activeUtility&&utilities){const tiles:Instance[]=[];for(const lot of city){const value=utilities.lots.get(cellKey(lot))?.[activeUtility],facility=utilities.facilities.get(cellKey(lot));if((value===undefined&&!facility)||!visible(lot.x,lot.z,3,terrainHeight(land,lot.x,lot.z)))continue;const tint:Color=facility?(facility.connected&&facility.capacity[activeUtility]>0?[.28,.72,1]:[.45,.49,.5]):value!>=.99?[.25,.84,.42]:value!>=.65?[.98,.70,.24]:[.95,.25,.23];tiles.push({x:lot.x,z:lot.z,turn:0,tint,lift:foundation(land,lot.x,lot.z)+.017});}this.drawBatch(this.ground,tiles,size,.96);}
  if(mode==='land-value'&&urban){const tiles:Instance[]=[];for(const lot of city){const value=urban.values.get(cellKey(lot));if(value===undefined||!visible(lot.x,lot.z,3,terrainHeight(land,lot.x,lot.z)))continue;tiles.push({x:lot.x,z:lot.z,turn:0,tint:value>=72?[.25,.84,.42]:value>=45?[.98,.70,.24]:[.95,.25,.23],lift:foundation(land,lot.x,lot.z)+.017});}this.drawBatch(this.ground,tiles,size,.96);}
  if(mode==='influence'&&hover){
   const source:Lot|undefined=layout.index.get(cellKey(hover))??(kind&&kind!=='erase'?{...hover,kind,rotation}:undefined);
   if(source)for(const lot of city){
    const value=influence(source,lot);if(value==='neutral')continue;
    this.draw(this.ground,lot.x,lot.z,0,value==='positive'?[.36,.95,.48]:[.97,.28,.21],size,.91,foundation(land,lot.x,lot.z)+.012);
   }
  }
  if(zonePreview){const tiles:Instance[]=zonePreview.cells.filter(c=>visible(c.x,c.z,1,terrainHeight(land,c.x,c.z))) .map((c):Instance=>({...c,turn:0,tint:c.valid?(zonePreview.tool.type==='remove'?[.87,.65,.31]:zoneColors[zonePreview.tool.type]):c.unchanged?[.47,.60,.48]:c.reason==='distance'?[.79,.25,.23]:[.47,.49,.50],lift:Math.max(WATER,cellTerrain(land,c).high)+.045}));this.drawBatch(this.ground,tiles,size,.96,false,.86);}
  if(airportGuide&&!blueprint&&!roadPreview&&!zonePreview&&mode==='normal'){
   const suggestions:Instance[]=airportGuide.highlights.filter(c=>visible(c.x,c.z,1,terrainHeight(land,c.x,c.z))).map(c=>({...c,turn:0,tint:[.35,.96,.58],lift:Math.max(WATER,cellTerrain(land,c).high)+.055}));
   this.drawBatch(this.ground,suggestions,size,.82,false,.74);
  }
  if(blueprint&&mode==='normal'){
   const invalid:Instance[]=[],existing:Instance[]=[],good:Instance[]=[];
   for(const c of blueprint.cells){if(c.x<0||c.z<0||c.x>=size||c.z>=size||!visible(c.x,c.z,2,terrainHeight(land,c.x,c.z)))continue;
    const mark:Instance={x:c.x,z:c.z,turn:0,tint:c.status==='ok'?[.35,.92,.57]:c.status==='existing'?[.32,.72,1]:[1,.26,.23],lift:Math.max(WATER,cellTerrain(land,c).high)+.06};
    (c.status==='ok'?good:c.status==='existing'?existing:invalid).push(mark);
   }
   this.drawBatch(this.ground,good,size,.95,false,.55);this.drawBatch(this.ground,existing,size,.92,false,.75);this.drawBatch(this.ground,invalid,size,.96,false,.88);
   const previewRoads=blueprint.previewRoads;
   const batches=new Map<string,InstanceBatch>();
   for(const c of blueprint.cells){if(c.status!=='ok'||!visible(c.x,c.z,2,terrainHeight(land,c.x,c.z)))continue;
    const road=isRoad(c.kind)||isAirportPavement(c.kind),shape=isAirport(c.kind)?airportSurface(blueprint.previewCity,c):isRoad(c.kind)?roadShape(roadMask(c,previewRoads),c.rotation):{id:visualModel(c,land.seed),rotation:c.rotation},mesh=this.meshes.get(shape.id);if(!mesh)continue;
    const key=shape.id+':'+Number(road);let batch=batches.get(key);if(!batch){batch={mesh,scale:1,road,items:[]};batches.set(key,batch);}
    batch.items.push({x:c.x,z:c.z,turn:shape.rotation,tint:blueprint.valid?[.62,1,.76]:[.93,.78,.48],lift:road?.045:foundation(land,c.x,c.z)+.045,heights:road?roadCorners(land,c):undefined});
   }
   for(const b of batches.values())this.drawBatch(b.mesh,b.items,size,b.scale,b.road,.69);
   const links:Instance[]=blueprint.connections.filter(c=>visible(c.x,c.z,1,terrainHeight(land,c.x,c.z))).map(c=>({...c,turn:0,tint:[.32,.76,1],lift:Math.max(WATER,cellTerrain(land,c).high)+.075}));
   this.drawBatch(this.ground,links,size,.64,false,.92);
  }
  if(hover&&!blueprint&&!roadPreview&&!zonePreview&&(mode==='normal'||mode==='influence')){
   const occupied=occupiedCells.has(cellKey(hover))||pendingKeys.has(cellKey(hover));
   const color:readonly [number,number,number]=erase?occupied?[.74,.26,.23]:[.42,.45,.46]:!allowed?[.75,.34,.25]:[.43,.79,.53];
   const mega=kind&&kind!=='erase'?metroSpec(kind):undefined;
   for(const c of mega?metroCells(hover,mega.size):kind==='research-center'?researchCells(hover):kind==='farm'?farmCells(hover):[hover])this.draw(this.ground,c.x,c.z,0,color,size,.97,Math.max(WATER,cellTerrain(land,c).high)+.025);
  }
  if(rejection&&now-rejection.start<REJECT_MS){
   const t=clamp01((now-rejection.start)/REJECT_MS);
   this.draw(this.ground,rejection.cell.x,rejection.cell.z,0,[.76,.24+.2*t,.22],size,.98,Math.max(WATER,cellTerrain(land,rejection.cell).high)+.028);
  }
  const buildingEffects=new Map(effects.filter(e=>e.kind==='build').map(e=>[cellKey(e.lot),e]));
  const canCache=mode==='normal'&&!coverageKind&&!activeUtility;
  const effectKey=[...buildingEffects.values()].filter(e=>visible(e.lot.x,e.lot.z,3,terrainHeight(land,e.lot.x,e.lot.z))).map(e=>cellKey(e.lot)).sort().join('|');
  if(canCache&&cache.effectKey!==effectKey){if(cache.normal)for(const b of cache.normal.values()){const buffer=this.stableBuffers.get(b.items);if(buffer){gl.deleteBuffer(buffer);this.stableBuffers.delete(b.items);}}cache.normal=null;cache.animatedLots=[];cache.effectKey=effectKey;}
  const cachedBatches=canCache?cache.normal:null,batches=cachedBatches??new Map<string,InstanceBatch>();
  if(!cachedBatches){if(canCache)cache.omitted=0;for(const chunk of chunks)for(const individual of statics.lots.get(chunk.id)??[]){
   let lot=individual;
   // Diagnostic modes keep every real lot visible. In normal view a complex
   // dissolves during construction animations, then returns once complete.
   const complex=canCache&&individual.urbanRole?statics.complexes.get(chunk.id)?.get(individual.key):undefined;
   if(complex&&!complex.keys.some(key=>buildingEffects.has(key))){
    if(individual.key!==complex.anchor||individual.urbanRole!=='building')continue;
    lot=complex.lot;
   }
   if(this.footprintsOnly&&!(lot.road||/^rail-/.test(lot.id)))continue;
   if(!visible(lot.x,lot.z,Math.max(3,lot.scale),lot.height))continue;
   const mesh=lot.id==='__research-ground'?this.ground:this.meshes.get(lot.id);if(!mesh)continue;
   if(this.adaptiveDetail&&mode==='normal'&&isRenderDecoration(lot.id,lot.scale)&&this.tilePixels*lot.scale*(mesh.extent??1)<2.5){if(canCache)cache.omitted++;continue;}
   const coverage=coverageKind?services?.homes.get(lot.key)?.[coverageKind]:undefined;
   const potential=coverage!==undefined&&coverage<1&&servicePreview?.reachable.has(lot.key);
   const value=mode==='land-value'?urban?.values.get(lot.key):undefined,utility=activeUtility?utilities?.lots.get(lot.key)?.[activeUtility]:undefined;
   const home=mode==='population'||mode==='quality'?population?.homes.get(lot.key):undefined,roadState=mode==='traffic'&&lot.road?roadHeat?.get(lot.key):undefined;
   const density=home?Math.min(1,Math.log1p(home.residents)/Math.log1p(1000)):0;
   const quality=home?Math.min(1,Math.max(0,home.happiness/100)):0;
   const qualityTint:Color=quality<.5?[1,.30+.86*quality,.24+.08*quality]:[1-1.2*(quality-.5),.73+.25*(quality-.5),.28+.56*(quality-.5)];
   const analysisTint:Color|undefined=roadState?(roadState.wait>=3?[1,.31,.22]:roadState.wait>=1?[1,.73,.28]:[.38,.95,.58]):home?(mode==='population'?[.22+.56*density,.32+.33*density,.52+.48*density]:qualityTint):undefined;
   const tint:Color=analysisTint??(utility!==undefined?(utility>=.99?[.70,1,.75]:utility>=.65?[1,.86,.54]:[1,.57,.53]):value!==undefined?(value>=72?[.70,1,.75]:value>=45?[1,.86,.54]:[1,.57,.53]):coverage!==undefined&&!lot.road?(potential?[.55,.91,1]:coverage>=.999?[.70,1,.75]:(coverage>0||coverageKind!==null&&services?.reachable.get(lot.key)?.[coverageKind])?[1,.86,.54]:[1,.57,.53]):mode==='zones'&&!lot.road?[.75,.78,.76]:lot.tint);
   const effect=buildingEffects.get(lot.key);
   if(effect){if(canCache)cache.animatedLots.push(lot);else{const pose=buildPose((now-effect.start)/BUILD_MS);this.draw(mesh,lot.x,lot.z,lot.turn,tint,size,lot.road?1:pose.scale*lot.scale,lot.lift+pose.lift,1,lot.heights);}continue;}
   const key=lot.id+':'+lot.scale+':'+lot.road;let batch=batches.get(key);
   if(!batch){batch={mesh,scale:lot.scale,road:lot.road,items:[]};batches.set(key,batch);}
   batch.items.push(analysisTint||((mode==='zones'||coverage!==undefined||value!==undefined||utility!==undefined)&&!lot.road)?{...lot,tint}:lot);
  }if(canCache)cache.normal=batches;}
  this.omitted=canCache?cache.omitted:0;
  for(const b of batches.values())this.drawBatch(b.mesh,b.items,size,b.scale,b.road,1,canCache&&persistent);
  if(canCache)for(const lot of cache.animatedLots){const effect=buildingEffects.get(lot.key),mesh=lot.id==='__research-ground'?this.ground:this.meshes.get(lot.id);if(!effect||!mesh)continue;const pose=buildPose((now-effect.start)/BUILD_MS);this.draw(mesh,lot.x,lot.z,lot.turn,lot.tint,size,lot.road?1:pose.scale*lot.scale,lot.lift+pose.lift,1,lot.heights);}
  for(const key of closedCrossings){const [x,z]=key.split(':').map(Number);if(visible(x,z,1,roadHeight(land,x,z)))this.draw(this.ground,x,z,0,[1,.22,.13],size,.14,roadHeight(land,x,z)+.12);}
  // Landmark meshes are drawn separately from the cached ordinary road lots.
  const bridge=(land as World).landmarkBridge;
  if(bridge&&!this.footprintsOnly){
   const progress=bridgeProgress(bridge),done=bridgeComplete(bridge),span=bridge.end-bridge.start-1,x=(bridge.start+bridge.end)/2,z=bridge.z;
   if(visible(x,z,span/2+4,WATER)){
    const marker=this.meshes.get('district-bridge-marker'),pier=this.meshes.get('district-bridge-pier'),deck=this.meshes.get('district-bridge-build-deck'),arch=this.meshes.get('district-bridge-arch-'+span);
    if(!done&&marker)for(let bx=bridge.start;bx<=bridge.end;bx++){if(bx!==bridge.start&&bx!==bridge.end&&(progress>=.32||(bx-bridge.start)%2!==0))continue;this.draw(marker,bx,z,0,[1,1,1],size,.85,Math.max(WATER+.025,roadHeight(land,bx,z)+.035));}
    if(bridge.funded&&pier)for(let bx=bridge.start+2;bx<bridge.end;bx+=3){if(!done&&progress<.18+(bx-bridge.start)/span*.20)continue;this.draw(pier,bx,z,0,[1,1,1],size,1,roadHeight(land,bx,z)-.48);}
    if(!done&&deck&&progress>=.32){
     const count=Math.floor((span+2)*Math.min(1,(progress-.32)/.34));
     for(let i=0;i<count;i++){
      const bx=i%2===0?bridge.start+Math.floor(i/2):bridge.end-Math.floor(i/2);
      this.draw(deck,bx,z,0,[1,1,1],size,1,-.075,1,roadCorners(land,{x:bx,z}));
     }
    }
    if(arch&&progress>=.66)this.draw(arch,x,z,0,done?[1,1,1]:[.88,.89,.82],size,span,roadHeight(land,x,z)+.025);
   }
  }
  const dam=(land as World).landmarkDam;
  if(!this.footprintsOnly&&dam&&!damComplete(dam)){
   const progress=damProgress(dam),span=dam.end-dam.start+1,x=(dam.start+dam.end)/2,z=dam.z;
   if(visible(x,z,span/2+4,WATER)){
    const marker=this.meshes.get('district-bridge-marker'),foundationMesh=this.meshes.get('district-dam-foundation');
    const order=Array.from({length:span},(_,i)=>i%2===0?dam.start+Math.floor(i/2):dam.end-Math.floor(i/2));
    const foundations=Math.floor(span*Math.min(1,progress/.27)),walls=Math.floor(span*Math.min(1,Math.max(0,(progress-.27)/.43))),decks=Math.floor(span*Math.min(1,Math.max(0,(progress-.70)/.30)));
    for(let i=0;i<span;i++){
     const bx=order[i],h=roadHeight(land,bx,z),heights=roadCorners(land,{x:bx,z}),bank=bx===dam.start||bx===dam.end,gate=!bank&&(bx-dam.start)%4===2;
     if(i>=foundations&&marker&&i%2===0)this.draw(marker,bx,z,0,[1,1,1],size,.85,h+.04);
     // Exactly one construction mesh per tile: no overlapping foundation and wall.
     if(i<walls){const mesh=this.meshes.get(i<decks?(bank?'district-dam-abutment':gate?'district-dam-spillway-complete':'district-dam-complete'):(gate?'district-dam-spillway':'district-dam-wall'));if(mesh)this.draw(mesh,bx,z,0,[1,1,1],size,1,-DAM_BODY_DEPTH,1,heights);}
     else if(i<foundations&&foundationMesh)this.draw(foundationMesh,bx,z,0,[1,1,1],size,1,-DAM_BODY_DEPTH,1,heights);
    }
    const plant=damPowerCell(dam);
    if(progress>=.76){const model=this.meshes.get('landmark-hydro-plant');if(model)this.draw(model,plant.x,plant.z,dam.plantZ>dam.z?2:0,[.90,.92,.89],size,progress<.9?.65:.86,foundation(land,plant.x,plant.z));}
    else if(marker)this.draw(marker,plant.x,plant.z,0,[1,1,1],size,.90,foundation(land,plant.x,plant.z));
   }
  }
  const hub=(land as World).landmarkHub;
  if(!this.footprintsOnly&&hub&&!hubComplete(hub)){
   const center=hubCenter(hub),h=roadHeight(land,center.x,center.z),progress=hubProgress(hub);
   if(visible(center.x,center.z,5,h)){
    if(progress>=.12){const mesh=this.meshes.get(progress<.50?'district-hub-yard':progress<.85?'district-hub-frame':'landmark-freight-hub');if(mesh)this.draw(mesh,center.x,center.z,hub.rotation,[.93,.94,.87],size,5,h);}
    else{const marker=this.meshes.get('district-bridge-marker');if(marker)for(const dx of [-2,2])for(const dz of [-2,2])this.draw(marker,center.x+dx,center.z+dz,0,[1,1,1],size,.85,foundation(land,center.x+dx,center.z+dz));}
   }
  }
  // A fixed six-site upper bound: construction markers and garden maturation
  // are dynamic, all finished structures use the static instance batches.
  const earlyWorld=land as World;
  if(!this.footprintsOnly)for(const spec of EARLY_LANDMARKS){
   const site=earlyWorld.landmarkEarly?.[spec.id];if(!site||!visible(site.x,site.z,spec.size+1,terrainHeight(land,site.x,site.z)))continue;
   const lift=Math.max(...earlyCells(site,spec.size).map(c=>foundation(land,c.x,c.z)))-.15;
   if(earlyComplete(spec.id,site)){
    if(spec.id==='landmark-botanical-garden'){const tree=this.meshes.get('district-early-garden-tree'),maturity=Math.max(.15,Math.min(1,(earlyWorld.seconds-(site.completedAt??0))/120));if(tree)for(const x of [-1.18,1.18])for(const z of [-1.14,1.14])this.draw(tree,site.x+x,site.z+z,0,[1,1,1],size,.35+.44*maturity,lift+.22);}
    continue;
   }
   if(site.paid>0){const progress=site.progress/spec.duration,mesh=this.meshes.get(progress<.50?'district-early-construction':spec.id);if(mesh)this.draw(mesh,site.x,site.z,0,[.84,.84,.77],size,spec.size*(progress<.50?1:.66+.34*progress),lift);}
   else{const marker=this.meshes.get('district-bridge-marker');if(marker)for(const c of earlyCells(site,spec.size).filter(c=>spec.size===1||Math.abs(c.x-site.x)===1&&Math.abs(c.z-site.z)===1))this.draw(marker,c.x,c.z,0,[1,1,1],size,.72,foundation(land,c.x,c.z));}
  }
  if(!this.footprintsOnly)this.drawVehicles(vehicles,size,land,now,visible);
  if(!this.footprintsOnly)for(const v of airPoses){if(!visible(v.x,v.z,2,v.height))continue;const mesh=this.meshes.get('airport-aircraft');if(mesh)this.draw(mesh,v.x,v.z,v.turn,[1,1,1],size,.82,v.height);}
  if(!this.footprintsOnly)for(const v of waterPoses){if(!visible(v.x,v.z,1.3,WATER))continue;const mesh=this.meshes.get(v.model);if(mesh)this.draw(mesh,v.x,v.z,v.turn,[1,1,1],size,1,WATER+.014+v.rock);}
  if(!this.footprintsOnly)for(const v of railPoses){const height=roadHeight(land,v.x,v.z);if(!visible(v.x,v.z,1,height))continue;const mesh=this.meshes.get(v.model);if(mesh)this.draw(mesh,v.x,v.z,v.turn,[1,1,1],size,1,height+.062);}
  gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
  for(const effect of effects){
   const t=clamp01((now-effect.start)/(effect.kind==='build'?BUILD_MS:REMOVE_MS));
   if(t>=1)continue;
   const {lot}=effect;
   if(effect.kind==='remove'&&!occupiedCells.has(cellKey(lot))){
    const mesh=this.meshes.get(effect.model),pose=removePose(t);
    if(mesh)this.draw(mesh,lot.x,lot.z,effect.rotation,[.94,.84,.71],size,pose.scale*(urbanAppearance(lot,land.seed)?.scale??(isAirport(lot.kind)||isRoad(lot.kind)||lot.kind==='tree'||lot.kind==='park'?1:.86)),pose.lift+(isAirportPavement(lot.kind)||isRoad(lot.kind)?0:foundation(land,lot.x,lot.z)),pose.alpha,isAirportPavement(lot.kind)||isRoad(lot.kind)?roadCorners(land,lot):undefined);
   }
   for(let i=0;i<6;i++){
    const a=i*Math.PI/3,dist=.24+.39*ease(t),alpha=(1-t)*.65;
    this.draw(this.ground,lot.x+Math.cos(a)*dist,lot.z+Math.sin(a)*dist,0,effect.kind==='build'?[.77,.91,.72]:[.86,.72,.56],size,.09*(1-.5*t),Math.max(WATER,terrainHeight(land,lot.x,lot.z))+.04+.18*Math.sin(t*Math.PI),alpha);
   }
  }
  if(roadPreview?.kind==='erase'){
   // Red overlays on every affected lot, including a farm's full footprint.
   const tiles=roadPreview.cells.filter(c=>visible(c.x,c.z,1,terrainHeight(land,c.x,c.z))).map(c=>({...c,turn:0,tint:[1,.22,.19] as Color,lift:roadHeight(land,c.x,c.z)+roadElevation(c)+.09}));
   this.drawBatch(this.ground,tiles,size,.94,false,.75);
  }else if(roadPreview&&(roadPreview.kind==='airport-runway'||roadPreview.kind==='airport-taxiway')){
   const planned:City=[...city,...roadPreview.cells.filter(c=>c.status==='ok').map(c=>({x:c.x,z:c.z,kind:roadPreview.kind as 'airport-runway'|'airport-taxiway',rotation:roadPreview.rotation??rotation}))];
   for(const c of roadPreview.cells){const good=c.status==='ok',existing=c.status==='existing',shape=airportSurface(planned,{...c,kind:roadPreview.kind,rotation:roadPreview.rotation??rotation}),mesh=this.meshes.get(shape.id);if(good&&mesh)this.draw(mesh,c.x,c.z,shape.rotation,[.64,1,.75],size,1,.04,.78,roadCorners(land,c));else this.draw(this.ground,c.x,c.z,0,existing?[.51,.79,1]:[1,.26,.24],size,.94,existing?roadHeight(land,c.x,c.z)+.065:Math.max(WATER,cellTerrain(land,c).high)+.09,.72);}
  }else if(roadPreview&&isRoad(roadPreview.kind)){
   const routeKind=roadPreview.kind,cached=roadPreviewCities.get(roadPreview);let planned:City;
   if(cached?.city===city)planned=cached.planned;else{const additions:Lot[]=roadPreview.cells.filter(c=>c.status==='ok').map(c=>({x:c.x,z:c.z,kind:routeKind,rotation,...(c.level?{level:c.level}:{}),...(c.ramp!==undefined?{ramp:c.ramp}:{})})),keys=new Set(additions.map(cellKey));planned=[...city.filter(l=>!keys.has(cellKey(l))),...additions];roadPreviewCities.set(roadPreview,{city,planned});}
   const outlines:Instance[]=[],footprints:Instance[]=[];
   for(const c of roadPreview.cells){
    const original=c.status==='existing'?at(planned,c):undefined,lot:Lot=original??{...c,kind:routeKind,rotation};
    const h=roadDeckCorners(land,lot),deck=roadHeight(land,c.x,c.z)+roadElevation(lot);
    const good=c.status==='ok',existing=c.status==='existing',mask=lot.ramp!==undefined?(1<<lot.ramp)|(1<<((lot.ramp+2)%4)):roadConnectionMask(planned,lot);
    const shape=roadShape(mask,rotation),mesh=this.meshes.get(shape.id),tint:Color=good?[.42,.98,.69]:existing?[.51,.79,1]:[1,.26,.24];
    if(!visible(c.x,c.z,3,deck))continue;
    const raised=roadLevel(lot)>0||lot.ramp!==undefined||c.bridge;
    if(raised){
     const ground=cellTerrain(land,c),base=Math.max(WATER,terrainHeight(land,c.x,c.z));
     // Ground projection makes the selected level spatially legible.
     footprints.push({x:c.x,z:c.z,turn:0,tint,lift:base+.035});
     const clear=!isPublicRoute(lot,worldSize(land))&&(!roadLevel(lot)||!at(planned,{x:c.x,z:c.z,level:0})&&(roadLevel(lot)===1||!at(planned,{x:c.x,z:c.z,level:1})));
     if(good&&clear&&(!ground.wet||!roadLevel(lot))&&deck-base>.14)this.draw(this.roadGhostPillar,c.x,c.z,0,tint,size,Math.max(.05,deck-base-.11),base,.63);
     // Bridge model matches the actual deck; corners retain the road shape.
     const bridge=this.meshes.get('road-bridge-deck');
     if(good&&bridge&&(mask===5||mask===10))this.draw(bridge,c.x,c.z,shape.rotation,tint,size,1,.025,.75,h);
    }
    if(good&&mesh)this.draw(mesh,c.x,c.z,shape.rotation,tint,size,1,.065,.88,h);
    else this.draw(this.ground,c.x,c.z,0,tint,size,.94,.085,.65,h);
    outlines.push({x:c.x,z:c.z,turn:0,tint,lift:.095,heights:h});
   }
   this.drawBatch(this.roadGhostOutline,footprints,size,1,false,.48);
   // The thin outline stays visible even behind an existing overpass or
   // building. The actual ghost meshes remain depth-tested for spatial context.
   gl.disable(gl.DEPTH_TEST);
   this.drawBatch(this.roadGhostOutline,outlines,size,1,true,.96);
   gl.enable(gl.DEPTH_TEST);
  }else if(roadPreview){
   const rail=roadPreview.kind==='rail-track',combined=rail?new Set(city.filter(hasRail).map(cellKey)):new Set(roads);for(const c of roadPreview.cells)if(c.status==='ok'||c.status==='existing')combined.add(cellKey(c));
   for(const c of roadPreview.cells){
    const good=c.status==='ok',existing=c.status==='existing';
    const tint:Color=existing?[.51,.79,1]:good?[.42,.94,.52]:[1,.26,.24];
    const shape=c.crossing!==undefined&&rail?{id:'rail-overlay',rotation:c.crossing}:rail?railShape(roadMask(c,combined),rotation):roadShape(roadMask(c,combined),rotation),mesh=this.meshes.get(shape.id);
    if(good&&mesh)this.draw(mesh,c.x,c.z,shape.rotation,tint,size,1,.045,.78,roadCorners(land,c));
    else this.draw(this.ground,c.x,c.z,0,tint,size,.94,existing?roadHeight(land,c.x,c.z)+.065:Math.max(WATER,cellTerrain(land,c).high)+.09,.72);
   }
  }
  const earlyGhost=kind?earlySpec(kind):undefined;
  if(!blueprint&&!roadPreview&&!zonePreview&&hover&&earlyGhost&&mode==='normal'){
   const cells=earlyCells(hover,earlyGhost.size).filter(c=>c.x>=0&&c.z>=0&&c.x<size&&c.z<size),tint:Color=allowed?[.42,.98,.69]:[1,.26,.24];
   const outlines:Instance[]=cells.map(c=>({x:c.x,z:c.z,turn:0,tint,lift:Math.max(WATER,cellTerrain(land,c).high)+.09}));
   this.drawBatch(this.ground,outlines,size,.94,false,.34);
   const mesh=this.meshes.get(earlyGhost.id);if(mesh&&allowed&&cells.length)this.draw(mesh,hover.x,hover.z,0,[.78,1,.83],size,earlyGhost.size,Math.max(...cells.map(c=>foundation(land,c.x,c.z)))-.15,.62);
   gl.disable(gl.DEPTH_TEST);this.drawBatch(this.roadGhostOutline,outlines,size,1,false,.96);gl.enable(gl.DEPTH_TEST);
  }
  if(!earlyGhost&&!blueprint&&!roadPreview&&!zonePreview&&hover&&kind&&kind!=='erase'&&kind!=='research-center'&&mode==='normal'&&!occupiedCells.has(cellKey(hover))&&!pendingKeys.has(cellKey(hover))){
   const candidate:Lot={...hover,kind,rotation},n=neighborhood(candidate,layout.index),mega=metroSpec(kind);
   const shape=isAirport(kind)?airportSurface(city,{...hover,kind,rotation}):isRail(kind)?railShape(roadMask(hover,new Set(city.filter(hasRail).map(cellKey))),rotation):isRoad(kind)?roadShape(roadMask(hover,roads),rotation):{id:visualModel(candidate,land.seed),rotation:n.zone==='nature'||isRailStation(kind)||isWaterBuilding(kind)?rotation:frontage(n)};const mesh=this.meshes.get(shape.id);
   const shore=adaptiveShore(candidate)?shoreBerth(land,candidate,c=>layout.index.has(cellKey(c))):null;if(shore)shape.rotation=shoreTurn(candidate,shore);
   if(mega&&isMetroSite(kind)){const m=this.meshes.get(mega.kind);if(m)this.draw(m,hover.x+.5,hover.z+.5,0,allowed?[.78,1,.83]:[1,.49,.49],size,mega.size-1.1,foundation(land,hover.x,hover.z)+.025,.65);}
   else if(mesh)this.draw(mesh,hover.x,hover.z,shape.rotation,allowed?[.78,1,.83]:[1,.49,.49],size,urbanAppearance(candidate,land.seed)?.scale??(isAirport(kind)||isRoad(kind)||isRail(kind)||isWaterBuilding(kind)||n.zone==='nature'?1:.86),isAirportPavement(kind)||isRoad(kind)||isRail(kind)?.015:isWaterDecoration(kind)?WATER+.015:isWaterBuilding(kind)?terrainHeight(land,hover.x,hover.z)+.015:foundation(land,hover.x,hover.z)+.015,.68,isAirportPavement(kind)||isRoad(kind)||isRail(kind)?roadCorners(land,hover):undefined);
   if(isShoreBuilding(kind)&&kind!=='waterfront-park'){const berth=shoreBerth(land,candidate,c=>layout.index.has(cellKey(c)));if(berth){this.draw(this.ground,berth.x,berth.z,0,allowed?[.2,.72,.68]:[1,.26,.23],size,.85,WATER+.02,.65);for(const part of shoreParts(land,candidate,layout.index)){const segment=this.meshes.get(part.id);if(segment)this.draw(segment,part.x,part.z,part.turn,allowed?[.78,1,.83]:[1,.49,.49],size,part.scale,part.lift,.75,part.heights);}}}
   if(isRailStation(kind)){const c=stationTrackCell(candidate),track=this.meshes.get('rail-track');if(c.x>=0&&c.z>=0&&c.x<size&&c.z<size){this.draw(this.ground,c.x,c.z,0,allowed?[.26,.65,.42]:[.95,.20,.16],size,.93,Math.max(WATER,cellTerrain(land,c).high)+.012,.45);if(track)this.draw(track,c.x,c.z,(rotation+1)%4,allowed?[.78,1,.83]:[1,.49,.49],size,1,.04,.90,roadCorners(land,c));}}
  }
  // Match neighborhood and land-value radii; highlight occupied plots
  // above the scene so towers cannot obscure the preview.
  if(mode==='normal'&&hover&&allowed&&kind&&kind!=='erase'&&!blueprint&&!roadPreview&&!zonePreview&&categoryOf(kind)==='nature'){
   const affected:Instance[]=[];const radius=earlySpec(kind)?.radius??2;
   for(let dx=-radius;dx<=radius;dx++)for(let dz=-radius;dz<=radius;dz++){
    if(Math.abs(dx)+Math.abs(dz)>radius||!dx&&!dz)continue;
    const target=layout.lots.get(cellKey({x:hover.x+dx,z:hover.z+dz}));if(!target||target.zone!=='residential'&&target.zone!=='commercial')continue;
    affected.push({x:target.lot.x,z:target.lot.z,turn:0,tint:[.35,1,.58],lift:Math.max(WATER,cellTerrain(land,target.lot).high)+.065});
   }
   gl.disable(gl.DEPTH_TEST);this.drawBatch(this.roadGhostOutline,affected,size,.97,false,.92);gl.enable(gl.DEPTH_TEST);
  }
  gl.depthMask(true);gl.disable(gl.BLEND);
  }finally{this.gpuTimer.end();}
 }
 dispose(){this.disposed=true;this.gpuTimer.dispose();this.clearStableBuffers();this.viewCache=null;for(const b of this.buffers)this.gl.deleteBuffer(b);for(const t of this.textures)this.gl.deleteTexture(t);this.gl.deleteProgram(this.program);}
}
export const boardScale=(width:number,height:number,zoom:number,size=GRID)=>Math.min(width/(size*1.52),height/(size*.95))*zoom;
