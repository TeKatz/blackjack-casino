import {Texture} from 'pixi.js';
import type {Piece} from './protocol';
import {materialSurface} from './workMotion';

// Build a small surface variant once per condition change. The original alpha
// channel remains the edge of the object, even when the piece is lifted.
export function patina(source:Texture,piece:Piece,resolution=192):Texture|null {
  const image=source.source.resource;
  if(!(image instanceof HTMLImageElement || image instanceof ImageBitmap))return null;
  const canvas=document.createElement('canvas');
  canvas.width=resolution;
  canvas.height=Math.round(canvas.width*source.height/source.width);
  const ctx=canvas.getContext('2d')!;
  const w=canvas.width,h=canvas.height;
  ctx.drawImage(image,0,0,w,h);
  ctx.globalCompositeOperation='source-atop';
  const soil=piece.wear/65;
  const damage=(100-(piece.condition??64))/100;
  const surface=materialSurface(piece.kind);
  for(const [index,[u,v]] of surface.clean.entries()){
    const r=surface.width*(index%2?.82:1);
    const x=u*w,y=v*h,radius=r*w;
    const wash=ctx.createRadialGradient(x,y,1,x,y,radius);
    wash.addColorStop(0,'rgba(63,45,27,'+(.51*soil)+')');
    wash.addColorStop(1,'rgba(63,45,27,0)');
    ctx.fillStyle=wash;
    ctx.fillRect(x-radius,y-radius,radius*2,radius*2);
  }
  ctx.strokeStyle='rgba(231,206,160,'+(.45*damage)+')';
  ctx.lineWidth=Math.max(1,w/490);
  for(const [index,[x,y]] of surface.repair.entries()){
    const angle=index%2?-.67:.23;
    ctx.beginPath();
    ctx.moveTo(x*w,y*h);
    ctx.lineTo((x+.045)*w,(y+angle*.045)*h);
    ctx.stroke();
  }
  return Texture.from(canvas);
}
