// Render-only, texture-preserving mesh LODs. Never modifies simulation lots.
// Quantization is aligned to the original bounding box and retains its silhouette
// extrema. UVs remain on the source triangles; no new textures are required.
export type RenderLod=0|1|2;
export type MeshBounds={min:readonly number[];max:readonly number[];extent:number};
export function meshBounds(data:Float32Array):MeshBounds{
 const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
 for(let i=0;i<data.length;i+=8)for(let a=0;a<3;a++){min[a]=Math.min(min[a],data[i+a]);max[a]=Math.max(max[a],data[i+a]);}
 const x=max[0]-min[0],y=max[1]-min[1],z=max[2]-min[2];
 // Conservative projected diameter under the game's four isometric orientations.
 return {min,max,extent:Math.max(x+z,(x+z)*.5+y*.866)};
}
export function renderLod(projectedPixels:number):RenderLod{return projectedPixels>=48?0:projectedPixels>=18?1:2;}
export function simplifyRenderMesh(data:Float32Array,level:1|2,bounds=meshBounds(data)):Float32Array{
 if(data.length<24*20)return data;
 const {min,max}=bounds,span=max.map((v,i)=>v-min[i]),horizontal=Math.max(span[0],span[2],.001);
 const step=horizontal/(level===1?6:2.5);
 const bins=span.map(v=>Math.max(1,Math.min(32,Math.round(v/step))));
 const snap=(v:number,a:number)=>span[a]<1e-8?min[a]:min[a]+Math.max(0,Math.min(bins[a],Math.round((v-min[a])*bins[a]/span[a])))*span[a]/bins[a];
 type Triangle={vertices:number[];area:number};
 const triangles=new Map<string,Triangle>();
 for(let i=0;i<data.length;i+=24){
  const pos=[0,8,16].map(k=>[0,1,2].map(a=>snap(data[i+k+a],a)));
  const u=pos[1].map((v,a)=>v-pos[0][a]),v=pos[2].map((v,a)=>v-pos[0][a]),n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],length=Math.hypot(...n);
  if(length<1e-9)continue;
  const key=pos.map(q=>q.join(',')).sort().join('|');
  const a=[0,1,2].map(k=>data[i+8+k]-data[i+k]),b=[0,1,2].map(k=>data[i+16+k]-data[i+k]);
  const area=Math.hypot(a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]);
  const old=triangles.get(key);if(old&&old.area>=area)continue;
  const vertices:number[]=[];
  for(let k=0;k<3;k++)vertices.push(...pos[k],data[i+k*8+3],data[i+k*8+4],...n.map(v=>v/length));
  triangles.set(key,{vertices,area});
 }
 if(!triangles.size||triangles.size>=data.length/24*.90)return data;
 const result=new Float32Array(triangles.size*24);let offset=0;
 for(const {vertices} of triangles.values()){result.set(vertices,offset);offset+=24;}
 // Do not collapse a thin or disconnected asset into a flat/empty remnant.
 const reduced=meshBounds(result);
 for(let a=0;a<3;a++)if(span[a]>.001&&(reduced.max[a]-reduced.min[a])<span[a]*.78)return data;
 return result;
}
// Small decorations can be omitted below two pixels without changing footprints.
// Keep all route, platform, bridge, foundation and construction geometry.
export function isRenderDecoration(id:string,scale:number){
 return scale<=.60&&(/^(tree_|plant_|flower_|rock_|crops_|crop_)/.test(id)||id==='district-early-garden-tree'||id==='avenue-oak');
}
export function supportsRenderLod(id:string,pack:string){
 if(pack==='roads'||/^(road|rail|district-dam|district-bridge|district-shore|district-concrete-pad|district-early-construction|district-hub-yard|district-hub-frame)/.test(id))return false;
 if(/runway|taxiway|apron|airport-pavement|navigation-buoy/.test(id))return false;
 return true;
}
type TimerQueryExtension={
 TIME_ELAPSED_EXT:number;GPU_DISJOINT_EXT:number;QUERY_RESULT_AVAILABLE_EXT:number;QUERY_RESULT_EXT:number;
 createQueryEXT():object|null;deleteQueryEXT(q:object):void;beginQueryEXT(target:number,q:object):void;endQueryEXT(target:number):void;getQueryObjectEXT(q:object,pname:number):unknown;
};
// Never synchronously wait for a GPU query. Bounded queue, sparse sampling,
// and disjoint handling keep the diagnostic from creating its own bottleneck.
export class RenderGpuTimer{
 private ext:TimerQueryExtension|null;private pending:object[]=[];private current:object|null=null;private frame=0;ms:number|null=null;
 constructor(private gl:WebGLRenderingContext){this.ext=gl.getExtension('EXT_disjoint_timer_query') as TimerQueryExtension|null;}
 begin(enabled:boolean){
  const ext=this.ext;if(!ext)return;
  if(!enabled){if(this.pending.length)for(const q of this.pending)ext.deleteQueryEXT(q);this.pending=[];this.ms=null;return;}
  if(this.gl.getParameter(ext.GPU_DISJOINT_EXT)){this.ms=null;for(const q of this.pending)ext.deleteQueryEXT(q);this.pending=[];}
  else while(this.pending.length&&ext.getQueryObjectEXT(this.pending[0],ext.QUERY_RESULT_AVAILABLE_EXT)){
   const q=this.pending.shift()!,ns=Number(ext.getQueryObjectEXT(q,ext.QUERY_RESULT_EXT));ext.deleteQueryEXT(q);
   if(Number.isFinite(ns)&&ns>=0){const value=ns/1e6;this.ms=this.ms===null?value:this.ms*.75+value*.25;}
  }
  if(++this.frame%6!==1||this.pending.length>=4||this.current)return;
  const q=ext.createQueryEXT();if(q){ext.beginQueryEXT(ext.TIME_ELAPSED_EXT,q);this.current=q;}
 }
 end(){const ext=this.ext;if(!ext||!this.current)return;ext.endQueryEXT(ext.TIME_ELAPSED_EXT);this.pending.push(this.current);this.current=null;}
 dispose(){const ext=this.ext;if(!ext)return;this.end();for(const q of this.pending)ext.deleteQueryEXT(q);this.pending=[];}
}
export type RenderGpuStats={ms:number|null;triangles:number;originalTriangles:number;draws:number;lodInstances:number;omitted:number;width:number;height:number;tilePixels:number};
