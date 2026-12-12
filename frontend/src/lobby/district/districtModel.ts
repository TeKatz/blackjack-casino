export const GRID=12;
export const DISTRICT_MODE_ID='midnight-district';
export const BUILDINGS=[
 {id:'house-a',pack:'suburban',file:'building-type-a',en:'House A',de:'Wohnhaus A'},
 {id:'house-b',pack:'suburban',file:'building-type-b',en:'House B',de:'Wohnhaus B'},
 {id:'house-c',pack:'suburban',file:'building-type-c',en:'House C',de:'Wohnhaus C'},
 {id:'tree',pack:'suburban',file:'tree-small',en:'Tree',de:'Baum'},
 {id:'road',pack:'roads',file:'road-straight',en:'Road',de:'Straße'},
] as const;
export type Kind=typeof BUILDINGS[number]['id'];
export type Cell={x:number;z:number};
export type Lot=Cell & {kind:Kind;rotation:number};
export type City=readonly Lot[];
export const asset=(b:typeof BUILDINGS[number],preview=false)=>'/district/'+b.pack+'/'+(preview?'previews/':'')+b.file+(preview?'.png':'.obj');
export const validCell=({x,z}:Cell)=>Number.isInteger(x)&&Number.isInteger(z)&&x>=0&&z>=0&&x<GRID&&z<GRID;
export const at=(city:City,cell:Cell)=>city.find(l=>l.x===cell.x&&l.z===cell.z);
export function editCity(city:City,cell:Cell,kind:Kind|'erase',rotation=0):City{
 if(!validCell(cell))return city;
 const existing=at(city,cell);
 if(kind==='erase')return existing?city.filter(l=>l!==existing):city;
 if(existing||!BUILDINGS.some(b=>b.id===kind))return city;
 return [...city,{...cell,kind,rotation:((Math.trunc(rotation)%4)+4)%4}];
}
export function cameraBasis(turn:number){const a=Math.PI/4+turn*Math.PI/2;return [Math.cos(a),Math.sin(a)] as const;}
export function groundCell(px:number,py:number,width:number,height:number,turn:number,scale:number):Cell|null{
 if(scale<=0)return null;
 const [c,s]=cameraBasis(turn),a=(px-width/2)/scale,b=(py-height/2)/scale/.5;
 const x=Math.floor(a*c+b*s+GRID/2),z=Math.floor(-a*s+b*c+GRID/2);
 const cell={x,z};return validCell(cell)?cell:null;
}
export function parseObj(text:string):Float32Array{
 const vertices:number[][]=[],uvs:number[][]=[],out:number[]=[];
 for(const raw of text.split(/\r?\n/)){
  const [type,...parts]=raw.trim().split(/\s+/);
  if(type==='v')vertices.push(parts.slice(0,3).map(Number));
  if(type==='vt')uvs.push(parts.slice(0,2).map(Number));
  if(type!=='f')continue;
  const refs=parts.map(p=>p.split('/').map(Number));
  for(let i=1;i+1<refs.length;i++){
   const tri=[refs[0],refs[i],refs[i+1]];
   const vs=tri.map(r=>vertices[r[0]>0?r[0]-1:vertices.length+r[0]]);
   if(vs.some(v=>!v||v.length<3||v.some(n=>!Number.isFinite(n))))continue;
   const a=vs[0],b=vs[1],c=vs[2],u=b.map((n,j)=>n-a[j]),v=c.map((n,j)=>n-a[j]);
   const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
   const len=Math.hypot(...n);if(len<1e-10)continue;
   for(let j=0;j<3;j++){const ti=tri[j][1];const uv=uvs[ti>0?ti-1:uvs.length+ti]??[0,0];out.push(...vs[j],...uv,...n.map(x=>x/len));}
  }
 }
 if(!out.length)throw Error('Empty OBJ mesh');
 // Normalize the footprint to one lot, retaining original proportions and centering.
 let minX=Infinity,maxX=-Infinity,minY=Infinity,minZ=Infinity,maxZ=-Infinity;
 for(let i=0;i<out.length;i+=8){minX=Math.min(minX,out[i]);maxX=Math.max(maxX,out[i]);minY=Math.min(minY,out[i+1]);minZ=Math.min(minZ,out[i+2]);maxZ=Math.max(maxZ,out[i+2]);}
 const scale=.94/Math.max(1,maxX-minX,maxZ-minZ);
 for(let i=0;i<out.length;i+=8){out[i]=(out[i]-(minX+maxX)/2)*scale;out[i+1]=(out[i+1]-minY)*scale;out[i+2]=(out[i+2]-(minZ+maxZ)/2)*scale;}
 return new Float32Array(out);
}
