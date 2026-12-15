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
const color=(id:number)=>COLORS[id>8?id-8:id]??COLORS[0];
export function createBallArt(id:number){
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
   let rgb=id>8&&Math.abs(ly)>.46?0xf0ebd9:color(id);
   if(id!==0&&Math.abs(lz)>.895){
    rgb=0xf5eedc;const lx=xx*n.x+xy*n.y+xz*n.z;
    const gx=Math.floor(16+lx*36*Math.sign(lz)),gy=Math.floor(16+ly*36);
    if(gx>=0&&gx<32&&gy>=0&&gy<32&&letters[(gy*32+gx)*4+3]>100)rgb=0x202720;
   }
   for(let k=0;k<3;k++){const v=(rgb>>(16-8*k))&255;pixels[n.i+k]=Math.round(v*n.light+(255-v*n.light)*n.shine);}
   pixels[n.i+3]=255;
  }
  ctx.putImageData(image,0,0);return true;
 };
 paint([0,0,0,1]);return {canvas,paint};
}
