export type Point=[number,number,number];
export type Tool='orbit'|'raise'|'lower'|'range'|'smooth'|'level'|'crater';
export type World={seed:number;sea:number;heights:Float32Array};
export const clamp=(n:number,min:number,max:number)=>Math.min(max,Math.max(min,n));

// Integer cube coordinates weld edges and corners before normalization.
// Both position and height are shared, even when a stroke crosses three faces.
export function globe(n=96){
 const ids=new Map<number,number>(),points:number[]=[],triangles:number[]=[];
 for(let axis=0;axis<3;axis++)for(const side of [-1,1]){
  const face:number[]=[];
  for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
   const v=[n*side,2*i-n,2*j-n];
   const x=v[axis],y=v[(axis+1)%3],z=v[(axis+2)%3];
   const key=(x*(2*n+1)+y)*(2*n+1)+z;
   let id=ids.get(key);
   if(id===undefined){
    const len=Math.hypot(x,y,z);
    id=points.length/3;ids.set(key,id);
    points.push(x/len,y/len,z/len);
   }
   const k=face.push(id)-1;
   if(i&&j){
    const a=face[k-n-2],b=face[k-n-1],c=face[k-1];
    if(hash(i,j,axis,side)>0){
     if(side>0)triangles.push(a,b,c,b,id,c);
     else triangles.push(a,c,b,b,c,id);
    }else if(side>0)triangles.push(a,b,id,a,id,c);
    else triangles.push(a,id,b,a,c,id);
   }
  }
 }
 return {points:new Float32Array(points),indices:new Uint32Array(triangles)};
}

function hash(x:number,y:number,z:number,seed:number){
 let h=seed^Math.imul(x,73856093)^Math.imul(y,19349663)^Math.imul(z,83492791);
 h=Math.imul(h^(h>>>16),0x7feb352d);
 h=Math.imul(h^(h>>>15),0x846ca68b);
 return ((h^(h>>>16))>>>0)/2147483648-1;
}
const fade=(x:number)=>x*x*(3-2*x);
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
function noise(x:number,y:number,z:number,s:number){
 const a=Math.floor(x),b=Math.floor(y),c=Math.floor(z);
 const u=fade(x-a),v=fade(y-b);
 const plane=(k:number)=>mix(
  mix(hash(a,b,k,s),hash(a+1,b,k,s),u),
  mix(hash(a,b+1,k,s),hash(a+1,b+1,k,s),u),v);
 return mix(plane(c),plane(c+1),fade(z-c));
}

export function genesis(points:Float32Array,seed:number):World{
 const heights=new Float32Array(points.length/3);
 for(let i=0;i<heights.length;i++){
  const x=points[i*3],y=points[i*3+1],z=points[i*3+2];
  const sample=(f:number,k:number)=>noise(x*f,y*f,z*f,seed+k);
  const continent=sample(2.4,1)+.5*sample(5,2)+.24*sample(11,3)+.12*sample(23,4)+.065*sample(47,5);
  const ridge=Math.pow(1-Math.abs(sample(6,7)),4)*(.6+.4*sample(26,9));
  heights[i]=clamp((continent-.19)*.072+Math.max(0,continent)*ridge*.095,-.13,.15);
 }
 return {seed,sea:0,heights};
}

// All distances are chord lengths on the unit sphere, independent of latitude.
export function sculpt(points:Float32Array,world:World,centre:Point,tool:Tool,radius:number,power:number,level:number){
 if(tool==='orbit')return;
 const h=world.heights,r2=radius*radius;
 const [x,y,z]=centre;
 let sum=0,weight=0;
 const inside:number[]=[];
 for(let i=0;i<h.length;i++){
  const d2=2-2*(x*points[3*i]+y*points[3*i+1]+z*points[3*i+2]);
  if(d2>=r2)continue;
  const t=Math.sqrt(Math.max(0,d2)/r2),w=1-fade(t);
  if(tool==='smooth'){
   inside.push(i,w);sum+=h[i]*w;weight+=w;continue;
  }
  let delta=.027*w*(tool==='lower'?-1:1);
  if(tool==='range')delta=.083*w*w*(.83+.17*hash(i,1,1,world.seed));
  if(tool==='crater')delta=.036*Math.exp(-((t-.72)**2)/.009)-.085*Math.max(0,1-t*t*2.35);
  if(tool==='level')delta=(level-h[i])*Math.min(1,w*3);
  h[i]=clamp(h[i]+power*delta,-.15,.17);
 }
 for(let k=0;k<inside.length;k+=2){
  const i=inside[k];
  h[i]=mix(h[i],sum/weight,power*inside[k+1]);
 }
}

export function landPercent(points:Float32Array,world:World){
 let land=0,total=0;
 // Correct the cube projection's higher sampling density around corners.
 for(let i=0;i<world.heights.length;i++){
  const area=Math.max(Math.abs(points[3*i]),Math.abs(points[3*i+1]),Math.abs(points[3*i+2]))**3;
  total+=area;
  if(world.heights[i]>world.sea)land+=area;
 }
 return Math.round(100*land/total);
}
export function encode(world:World){
 const bytes=new Uint8Array(world.heights.buffer,world.heights.byteOffset,world.heights.byteLength);
 let raw='';
 for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192));
 return JSON.stringify({v:1,seed:world.seed,sea:world.sea,map:btoa(raw)});
}
export function decode(text:string|null,count:number):World|null{
 if(!text)return null;
 try{
  const {v,seed,sea,map}=JSON.parse(text);
  if(v!==1||!Number.isInteger(seed)||seed<1||seed>999999||!Number.isFinite(sea)||Math.abs(sea)>.1||
   typeof map!=='string'||map.length!==4*Math.ceil(count*4/3))return null;
  const raw=atob(map);
  if(raw.length!==count*4)return null;
  const heights=new Float32Array(Uint8Array.from(raw,c=>c.charCodeAt(0)).buffer);
  return heights.every(h=>Number.isFinite(h)&&h>=-.151&&h<=.171)?{seed,sea,heights}:null;
 }catch{return null;}
}
