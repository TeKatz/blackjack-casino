import {Container, Graphics, Sprite} from 'pixi.js';
import type {Texture} from 'pixi.js';
import type {Rect} from './effects';

export type DiegeticArt = {
  cat:{frames:{file:string;anchorPixels:[number,number];referenceBodyHeightPixels:number}[]};
  props:{file:string;labelRectPixels:Rect;size:[number,number]}[];
};

const idle = [0,1,2,0,3,4,5,0];
const idleEnds = [7400,7580,7800,15100,15370,15820,16100,23900];
const petting = [6,7,8,7,6,0];
const petEnds = [210,590,1920,2260,2470,2700];

export function catLayer(parent:Container,frames:Texture[],spec:DiegeticArt['cat']) {
  const x=745,y=556;
  const shadow=new Graphics();
  for(let i=4;i>=0;i--)shadow.ellipse(x-2,y-1,26+i*3,4+i*1.15).fill({color:0x0a0808,alpha:.095});
  const cat=new Sprite(frames[0]);
  cat.position.set(x,y);
  cat.tint=0xc2d0dc;
  parent.addChild(shadow,cat);
  let current=-1;
  return (elapsed:number,now:number,pet:number,motion:boolean) => {
    const petIndex=petEnds.findIndex(end=>pet>0 && now-pet<end);
    const idleIndex=idleEnds.findIndex(end=>(elapsed%23900)<end);
    const pose=petIndex>=0?(motion?petting[petIndex]:8):motion?idle[idleIndex]:0;
    if(pose===current)return;
    current=pose;
    const frame=frames[pose],layout=spec.frames[pose];
    cat.texture=frame;
    cat.anchor.set(layout.anchorPixels[0]/frame.width,layout.anchorPixels[1]/frame.height);
    cat.scale.set(120/layout.referenceBodyHeightPixels);
  };
}
