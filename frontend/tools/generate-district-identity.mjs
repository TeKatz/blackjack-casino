import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
function generate(){
 const palette=['#d9d8cd','#ecebe1','#a5b9c3','#42667b','#284858','#36546d','#537a9a','#2e527e','#e7b6a1','#b94136','#8e332c','#e5d5b8','#d7ae5d','#93744a','#6b7b68','#505d61','#303e44','#aeb6b4','#f2f1e6','#ad5039','#668d51','#789e61','#8f6849','#bfc4bf','#4c8f89','#548e9c','#c78e58','#d7a341','#a2a4a0','#663b33','#b77456','#727e8b'];
 const rgb=palette.map(x=>[1,3,5].map(i=>parseInt(x.slice(i,i+2),16)));
 const models={};
 const mesh=(id,fn)=>{const faces=[];const face=(c,...p)=>{for(let i=1;i<p.length-1;i++)faces.push({c,p:[p[0],p[i],p[i+1]]});};
  // Every surface has outward winding; front entrance convention is +Z.
  const box=(x,y,z,w,h,d,c,top=c)=>{const a=x-w/2,b=x+w/2,l=z-d/2,r=z+d/2,t=y+h;
   face(top,[a,t,l],[a,t,r],[b,t,r],[b,t,l]);
   face(c,[a,y,r],[b,y,r],[b,t,r],[a,t,r]);face(c,[b,y,l],[a,y,l],[a,t,l],[b,t,l]);
   face(c,[b,y,r],[b,y,l],[b,t,l],[b,t,r]);face(c,[a,y,l],[a,y,r],[a,t,r],[a,t,l]);};
  const gable=(x,y,z,w,h,d,c,end=c)=>{const a=x-w/2,b=x+w/2,l=z-d/2,r=z+d/2,t=y+h;
   face(c,[a,y,l],[a,y,r],[x,t,r],[x,t,l]);face(c,[x,t,l],[x,t,r],[b,y,r],[b,y,l]);
   face(end,[a,y,r],[b,y,r],[x,t,r]);face(end,[b,y,l],[a,y,l],[x,t,l]);};
  const cyl=(x,y,z,r,h,c,cap=c,taper=r)=>{for(let i=0;i<12;i++){const a=i*Math.PI/6,b=(i+1)*Math.PI/6,A=[x+Math.cos(a)*r,y,z+Math.sin(a)*r],B=[x+Math.cos(b)*r,y,z+Math.sin(b)*r],C=[x+Math.cos(b)*taper,y+h,z+Math.sin(b)*taper],D=[x+Math.cos(a)*taper,y+h,z+Math.sin(a)*taper];face(c,A,D,C,B);face(cap,[x,y+h,z],C,D);}};
  const front=(x,y,z,w,h,c)=>box(x,y,z,w,h,.014,c);
  const side=(x,y,z,d,h,c)=>box(x,y,z,.014,h,d,c);
  const windows=(xs,ys,z,w=.09,h=.08)=>{for(const y of ys)for(const x of xs){front(x,y,z,w,h,4);front(x,y+h*.54,z+.009,w*.84,h*.39,6);}};
  const car=(x,z,c)=>{box(x,.025,z,.115,.045,.22,c);box(x,.07,z-.015,.085,.045,.115,4);for(const dx of [-.055,.055])for(const dz of [-.07,.07])box(x+dx,.012,z+dz,.027,.035,.045,16);};
  fn({box,gable,cyl,front,side,windows,car,face});models[id]=faces;
 };
 mesh('police-station',({box,front,side,windows,car})=>{
  box(0,0,0,.98,.025,.98,15,17);
  box(-.09,.025,-.18,.68,.30,.48,1);box(-.09,.325,-.18,.72,.045,.52,7);
  box(.28,.025,-.19,.25,.19,.46,7);box(.28,.215,-.19,.28,.035,.49,5);
  windows([-.32,-.17,.03],[.13],.067,.105,.10);
  front(-.07,.026,.067,.12,.17,4);front(.28,.036,.049,.17,.13,4);
  front(-.09,.26,.067,.48,.054,7);front(-.09,.27,.078,.28,.028,18);
  for(const z of [-.30,-.12])side(-.438,.13,z,.11,.105,4);
  box(-.37,.37,-.31,.025,.18,.025,15);box(-.37,.47,-.27,.025,.06,.085,6);
  for(const x of [-.32,-.09,.16,.39])box(x,.025,.32,.014,.006,.28,18);
  car(-.20,.32,1);car(.275,.32,7);box(-.20,.115,.32,.075,.025,.025,6);box(.275,.115,.32,.075,.025,.025,6);
 });
 mesh('fire-station',({box,front,side,windows})=>{
  box(0,0,0,.98,.025,.98,15,17);
  box(-.07,.025,-.14,.76,.35,.55,8);box(-.07,.375,-.14,.80,.055,.59,9);
  for(const x of [-.31,-.07,.17]){front(x,.03,.143,.205,.26,16);front(x,.046,.153,.177,.225,28);for(let y=.085;y<.26;y+=.044)front(x,y,.165,.173,.009,15);front(x,.29,.145,.20,.035,9);box(x,.027,.31,.20,.006,.31,28);}
  box(.345,.025,-.27,.23,.55,.31,9);box(.345,.575,-.27,.255,.045,.335,10);
  front(.345,.39,-.109,.12,.12,4);front(.345,.21,-.109,.12,.085,4);
  for(const z of [-.30,-.10])side(-.455,.20,z,.12,.09,4);
  box(.345,.62,-.27,.025,.13,.025,15);box(.345,.735,-.27,.085,.026,.035,9);
 });
 mesh('hospital',({box,front,side,windows})=>{
  box(0,0,0,.98,.025,.98,17);
  box(-.16,.025,-.13,.53,.66,.55,1);box(-.16,.685,-.13,.57,.035,.59,24);
  box(.25,.025,-.20,.27,.43,.48,2);box(.25,.455,-.20,.30,.035,.51,24);
  windows([-.34,-.16,.02],[.13,.27,.41,.55],.15,.105,.075);
  windows([.25],[.16,.30],.046,.15,.082);
  for(const z of [-.30,-.12,.06])for(const y of [.15,.31,.47])side(-.43,y,z,.10,.079,4);
  box(-.16,.027,.20,.24,.14,.12,3);box(-.16,.165,.24,.39,.035,.27,24);
  for(const x of [-.33,.01])box(x,.025,.35,.025,.14,.025,17);
  front(.25,.36,.05,.16,.044,9);front(.25,.302,.061,.045,.16,9);
  // Rooftop medical cross, not a decorative rooftop landing facility.
  box(-.16,.721,-.13,.30,.012,.09,9);box(-.16,.722,-.13,.09,.013,.30,9);
  box(.27,.027,.31,.23,.005,.28,3);box(.27,.033,.31,.16,.006,.015,18);box(.27,.034,.31,.015,.006,.16,18);
 });
 mesh('school',({box,gable,front,windows,side})=>{
  box(0,0,0,.98,.025,.98,20);
  box(0,.025,-.265,.82,.26,.33,11);gable(0,.285,-.265,.86,.12,.37,19,11);
  box(-.30,.025,-.015,.23,.245,.37,11);gable(-.30,.27,-.015,.27,.095,.41,19,11);
  box(.30,.025,-.015,.23,.245,.37,11);gable(.30,.27,-.015,.27,.095,.41,19,11);
  windows([-.19,0,.19],[.12],-.095,.11,.10);front(0,.025,-.085,.11,.11,4);
  windows([-.30,.30],[.12],.175,.12,.10);
  for(const z of [-.08,.06]){side(-.423,.10,z,.08,.105,4);side(.423,.10,z,.08,.105,4);}
  box(0,.025,.24,.31,.008,.38,26);box(0,.034,.25,.25,.005,.012,18);box(0,.035,.25,.012,.006,.31,18);
  for(const x of [-.34,.34]){box(x,.025,.32,.19,.025,.07,13);box(x,.05,.32,.19,.025,.07,22);}
  box(0,.025,.42,.024,.20,.024,15);box(.06,.18,.42,.11,.06,.012,12);
 });
 mesh('farm',({box,gable,cyl,front,side})=>{
  box(0,0,0,.98,.018,.98,22);
  box(-.13,.018,-.11,.61,.28,.52,19);gable(-.13,.298,-.11,.65,.23,.56,29,19);
  front(-.13,.018,.158,.27,.25,29);front(-.13,.027,.17,.016,.23,11);
  for(const x of [-.25,-.01])front(x,.14,.17,.017,.19,11);
  front(-.13,.35,.158,.13,.072,11);front(-.13,.358,.17,.095,.052,4);
  for(const z of [-.24,-.02])side(-.44,.15,z,.105,.09,11);
  cyl(.29,.018,-.17,.145,.49,23,17);cyl(.29,.508,-.17,.15,.105,17,28,.025);
  for(const y of [.08,.19,.30,.41])cyl(.29,y,-.17,.15,.018,28);
  box(.285,.02,.14,.24,.12,.15,13);gable(.285,.14,.14,.27,.08,.18,29,13);
  box(-.13,.018,.35,.29,.008,.27,13);
  for(const x of [.22,.35])box(x,.019,.36,.085,.085,.085,12);
 });
 mesh('warehouse',({box,front,side})=>{
  box(0,0,0,.98,.025,.98,17);
  box(0,.025,-.16,.86,.38,.54,23);box(0,.405,-.16,.90,.048,.58,15);
  for(const x of [-.29,0,.29]){front(x,.06,.119,.23,.255,16);front(x,.072,.13,.195,.214,28);for(let y=.1;y<.28;y+=.042)front(x,y,.142,.19,.008,15);box(x,.025,.20,.24,.035,.16,28);}
  for(const x of [-.30,0,.30])front(x,.33,.119,.16,.055,4);
  for(const z of [-.32,-.08])side(.439,.25,z,.13,.08,4);
  for(const [x,z,c] of [[-.27,.36,7],[.27,.36,19]]){box(x,.025,z,.30,.13,.15,c);for(let i=-3;i<=3;i++)front(x+i*.038,.034,z+.078,.012,.11,c===7?5:10);}
 });
 const u32=n=>[(n>>>24)&255,(n>>>16)&255,(n>>>8)&255,n&255];
 const concat=parts=>{const out=new Uint8Array(parts.reduce((s,p)=>s+p.length,0));let at=0;for(const p of parts){out.set(p,at);at+=p.length;}return out;};
 const crc=a=>{let c=0xffffffff;for(const v of a){c^=v;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);}return (c^0xffffffff)>>>0;};
 const chunk=(name,data)=>{const b=concat([Array.from(name,x=>x.charCodeAt(0)),data]);return concat([u32(data.length),b,u32(crc(b))]);};
 const png=(w,h,rgba)=>{const raw=new Uint8Array(h*(w*4+1));for(let y=0;y<h;y++)raw.set(rgba.subarray(y*w*4,(y+1)*w*4),y*(w*4+1)+1);
  let a=1,b=0;for(const x of raw){a=(a+x)%65521;b=(b+a)%65521;}const z=[[0x78,0x01]];for(let i=0;i<raw.length;i+=65535){const len=Math.min(65535,raw.length-i),inv=(~len)&65535;z.push([i+len===raw.length?1:0,len&255,len>>8,inv&255,inv>>8],raw.subarray(i,i+len));}z.push(u32((b<<16)|a));
  return concat([[137,80,78,71,13,10,26,10],chunk('IHDR',[...u32(w),...u32(h),8,6,0,0,0]),chunk('IDAT',concat(z)),chunk('IEND',[])]);
 };
 const out={};
 const tex=new Uint8Array(32*4);for(let i=0;i<32;i++)tex.set([...rgb[i],255],i*4);out['Textures/colormap.png']=png(32,1,tex);
 const normal=p=>{const a=p[1].map((x,i)=>x-p[0][i]),b=p[2].map((x,i)=>x-p[0][i]),n=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],l=Math.hypot(...n)||1;return n.map(v=>v/l);};
 for(const [id,faces] of Object.entries(models)){
  const lines=['# Original Midnight District Building Identity model; +Z frontage','o '+id];for(let i=0;i<32;i++)lines.push('vt '+((i+.5)/32)+' 0.5');
  let index=1;for(const f of faces){for(const v of f.p)lines.push('v '+v.map(n=>Number(n.toFixed(5))).join(' '));lines.push('f '+[index,index+1,index+2].map(v=>v+'/'+(f.c+1)).join(' '));index+=3;}
  out[id+'.obj']=lines.join('\n')+'\n';
  const w=104,h=104,rgba=new Uint8Array(w*h*4),depth=new Float64Array(w*h).fill(-Infinity);
  const proj=([x,y,z])=>[(x-z)*Math.SQRT1_2,(x+z)*Math.SQRT1_2*.5-y*.866,(x+z)*Math.SQRT1_2*.866+y*.5];
  const points=faces.flatMap(f=>f.p.map(proj)),xs=points.map(p=>p[0]),ys=points.map(p=>p[1]),minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys),scale=90/Math.max(maxX-minX,maxY-minY);
  const tr=p=>{const [x,y,z]=proj(p);return [52+(x-(minX+maxX)/2)*scale,52+(y-(minY+maxY)/2)*scale,z];};
  const edge=(a,b,x,y)=>(x-a[0])*(b[1]-a[1])-(y-a[1])*(b[0]-a[0]);
  for(const f of faces){const [a,b,c]=f.p.map(tr),area=edge(a,b,c[0],c[1]);if(Math.abs(area)<1e-8)continue;const n=normal(f.p),light=.63+.37*Math.max(0,(-.5*n[0]+n[1]+.75*n[2])/Math.hypot(.5,1,.75));const color=rgb[f.c].map(v=>Math.round(v*light));
   for(let y=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1])));y<Math.min(h,Math.ceil(Math.max(a[1],b[1],c[1])));y++)for(let x=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0])));x<Math.min(w,Math.ceil(Math.max(a[0],b[0],c[0])));x++){const u=edge(b,c,x+.5,y+.5)/area,v=edge(c,a,x+.5,y+.5)/area,t=1-u-v;if(Math.min(u,v,t)<-1e-7)continue;const z=u*a[2]+v*b[2]+t*c[2],i=y*w+x;if(z<depth[i])continue;depth[i]=z;rgba.set([...color,255],i*4);}
  }
  out['previews/'+id+'.png']=png(w,h,rgba);
 }
 return out;
}
const root=new URL('../public/district/identity/',import.meta.url);
for(const [name,value] of Object.entries(generate())) {const file=new URL(name,root);mkdirSync(new URL('.',file),{recursive:true});writeFileSync(file,value);}
