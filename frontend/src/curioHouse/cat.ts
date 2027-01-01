import {Container, Graphics, Sprite} from 'pixi.js';
import type {Texture} from 'pixi.js';
import type {RestorationArt} from './effects';

const idle=[0,1,0,2,0];
const idleEnds=[7200,8400,13900,16200,21900];
const petting=[3,4,5,4,3,0];
const petEnds=[240,600,1910,2260,2490,2730];

export function catLayer(parent:Container,frames:Texture[],layout:RestorationArt['cat']) {
  const [x,y]=layout.frontSillAnchorPixels;
  const shadow=new Graphics();
  for(let i=4;i>=0;i--)shadow.ellipse(x-2,y-1,26+i*3,4+i*1.15).fill({color:0x0a0808,alpha:.095});
  parent.addChild(shadow);
  const back=new Sprite(frames[0]),next=new Sprite(frames[0]);
  parent.addChild(back,next);
  let current=0;
  let changed=-1000;
  function set(sprite:Sprite,frame:number) {
    const tex=frames[frame],pose=layout.frames[frame];
    sprite.texture=tex;
    sprite.anchor.set(pose.anchorPixels[0]/tex.width,pose.anchorPixels[1]/tex.height);
    sprite.scale.set(layout.suggestedRenderBodyHeightPixels/pose.referenceBodyHeightPixels);
    sprite.position.set(x,y);
    sprite.tint=0xc2d0dc;
  }
  set(back,0);
  set(next,0);
  return (elapsed:number,now:number,pet:number,motion:boolean) => {
    const age=pet?now-pet:Infinity;
    const petIndex=petEnds.findIndex(end=>age<end);
    const idleIndex=idleEnds.findIndex(end=>(elapsed%21900)<end);
    const pose=petIndex>=0?(motion?petting[petIndex]:5):motion?idle[idleIndex]:0;
    if(pose!==current){set(back,current);set(next,pose);current=pose;changed=now;}
    const mix=Math.min(1,(now-changed)/(motion?165:80));
    back.alpha=1-mix;next.alpha=mix;
  };
}
