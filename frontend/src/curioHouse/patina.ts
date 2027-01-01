import {Texture} from 'pixi.js';
import type {Piece} from './protocol';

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
  for(const [u,v,r] of [[.34,.54,.27],[.62,.36,.19],[.58,.67,.23]]){
    const x=u*w,y=v*h,radius=r*w;
    const wash=ctx.createRadialGradient(x,y,1,x,y,radius);
    wash.addColorStop(0,'rgba(63,45,27,'+(.67*soil)+')');
    wash.addColorStop(1,'rgba(63,45,27,0)');
    ctx.fillStyle=wash;
    ctx.fillRect(x-radius,y-radius,radius*2,radius*2);
  }
  ctx.strokeStyle='rgba(231,206,160,'+(.45*damage)+')';
  ctx.lineWidth=1;
  for(const [x,y] of [[.36,.55],[.48,.38],[.63,.58]]){
    ctx.beginPath();
    ctx.moveTo(x*w,y*h);
    ctx.lineTo(x*w+11,y*h-6);
    ctx.stroke();
  }
  return Texture.from(canvas);
}
