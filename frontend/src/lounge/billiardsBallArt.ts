import type {Quaternion} from './billiardsPhysics';
const SIZE=80,CENTER=SIZE/2,R=SIZE/2-1;
const normals:{i:number;x:number;y:number;z:number;light:number;shine:number}[]=[];
for(let y=0;y<SIZE;y++)for(let x=0;x<SIZE;x++){
 const nx=(x+.5-CENTER)/R,ny=(y+.5-CENTER)/R,d=nx*nx+ny*ny;if(d>1)continue;
 const nz=Math.sqrt(1-d),light=.42+.58*Math.max(0,-nx*.38-ny*.44+nz*.813);
 const shine=Math.pow(Math.max(0,-nx*.22-ny*.27+nz*.937),45)*.7;
 normals.push({i:(y*SIZE+x)*4,x:nx,y:ny,z:nz,light,shine});
}
const COLORS=[0xf2eee0,0xe0b744,0x346cc0,0xc84048,0x8055a8,0xe88739,0x2d8e66,0x8e3545,0x151b20];
const PALETTES:Record<string,number[]>={classic:COLORS,jewel:[0xf2eee0,0xe6b964,0x488fbd,0xa9417b,0x6950ad,0xd78b43,0x258f86,0x883b5b,0x101923],pastel:[0xf5eee2,0xf0cb8b,0x96bfe1,0xe6a0ad,0xb7a6df,0xe6ad8e,0x9bcab5,0xc28e9c,0x33394c],gold:[0xf4ead5,0xddaa42,0xa2b3c9,0xad7856,0xb79a56,0xda9258,0x8caa9f,0x90614f,0x171b23]};
export function createBallArt(id:number,style='classic'){
 const palette=PALETTES[style]??COLORS,color=(id:number)=>palette[id>8?id-8:id]??palette[0];
 const canvas=document.createElement('canvas');canvas.width=canvas.height=SIZE;
 const ctx=canvas.getContext('2d')!,image=ctx.createImageData(SIZE,SIZE),pixels=image.data;
 const glyph=document.createElement('canvas');glyph.width=glyph.height=32;const gc=glyph.getContext('2d')!;
 gc.fillStyle='#fff';gc.font='bold 22px Arial';gc.textAlign='center';gc.textBaseline='middle';gc.fillText(String(id),16,17);const letters=gc.getImageData(0,0,32,32).data;
 let previous:Quaternion|null=null;
 const paint=(q:Quaternion)=>{
  if(previous&&Math.abs(q.reduce((sum,n,i)=>sum+n*previous![i],0))>.9998)return false;
  previous=[...q];const [a,b,c,d]=q;
  // Inverse orientation maps the visible sphere normal to the painted ball.
  const xx=1-2*(b*b+c*c),xy=2*(a*b+c*d),xz=2*(a*c-b*d);
  const yx=2*(a*b-c*d),yy=1-2*(a*a+c*c),yz=2*(b*c+a*d);
  const zx=2*(a*c+b*d),zy=2*(b*c-a*d),zz=1-2*(a*a+b*b);
  for(const n of normals){
   const ly=yx*n.x+yy*n.y+yz*n.z,lz=zx*n.x+zy*n.y+zz*n.z;
   const lx=xx*n.x+xy*n.y+xz*n.z,latitude=Math.abs(ly),cap=Math.abs(lz);
   const striped=id>8,base=color(id);
   let rgb=striped&&latitude>.46?0xf0ebd9:base,material=1,highlight=n.shine;
   if(style==='jewel'&&id!==0){
    // Faceted enamel beneath a smooth, spherical polished resin surface.
    const longitude=Math.atan2(lx,lz),facet=Math.floor((longitude+Math.PI)*6/Math.PI)+Math.floor((ly+1)*5);
    material=.82+(facet%3)*.10;
    if(striped&&Math.abs(latitude-.46)<.026)rgb=0xf2d295;
    if(cap>.865&&cap<=.895)rgb=0xd4ae62;
    highlight=Math.min(1,n.shine*1.25);
   }else if(style==='pastel'){
    // Pearlescent swirls in the ball's local coordinates, not screen space.
    material=.96+.055*Math.sin(lx*18+Math.sin(ly*12)*2+lz*7);
    if(striped&&Math.abs(latitude-.46)<.018)rgb=0xf8f2e7;
    highlight=n.shine*.65;
   }else if(style==='gold'&&id!==0){
    material=.88+.12*Math.sin(lx*29+ly*13)*Math.sin(lz*23);
    if(striped&&latitude>.46)rgb=0x202935;
    if(striped&&Math.abs(latitude-.46)<.042)rgb=0xeed18b;
    if(cap>.855&&cap<=.895)rgb=0xd5a64f;
    highlight=Math.min(1,n.shine*1.38);
   }
   if(id!==0&&cap>.895){
    rgb=style==='gold'?0xf1d99c:0xf5eedc;material=1;
    const gx=Math.floor(16+lx*36*Math.sign(lz)),gy=Math.floor(16+ly*36);
    if(gx>=0&&gx<32&&gy>=0&&gy<32&&letters[(gy*32+gx)*4+3]>100)rgb=0x202720;
   }
   for(let k=0;k<3;k++){const v=(rgb>>(16-8*k))&255,lit=Math.min(255,v*n.light*material);pixels[n.i+k]=Math.round(lit+(255-lit)*highlight);}
   pixels[n.i+3]=255;
  }
  ctx.putImageData(image,0,0);return true;
 };
 paint([0,0,0,1]);return {canvas,paint};
}
