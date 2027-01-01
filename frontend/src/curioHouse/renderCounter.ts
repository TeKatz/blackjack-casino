import {Container, Sprite} from 'pixi.js';
import type {Texture} from 'pixi.js';
import type {Caster, flame} from './effects';
import {marketPiece} from './sceneLayout';

export type CounterPiece = ReturnType<typeof marketPiece>;
type Display = {object:CounterPiece; sprite:Sprite; light:Sprite; since:number; removed:number|null};

export function counterLayer(parent:Container,texture:(file:string)=>Texture) {
  const sprites=new Map<number,Display>();
  let previous:readonly CounterPiece[]|undefined;
  return (pieces:readonly CounterPiece[],lamp:ReturnType<typeof flame>,now:number,motion:boolean):Caster[]=>{
    if(previous!==pieces) {
      const active=new Set(pieces.map(piece=>piece.piece!.id));
      for(const [id,entry] of sprites) if(!active.has(id))entry.removed??=now;
      for(const object of pieces){
        const id=object.piece!.id;
        const entry=sprites.get(id);
        if(entry){entry.object=object;entry.removed=null;continue;}
        const sprite=new Sprite(texture(object.file)),light=new Sprite(sprite.texture);
        light.blendMode='add';
        light.tint=0xf5bd84;
        for(const image of [sprite,light]) {
          image.anchor.set(...object.anchor);
          parent.addChild(image);
        }
        sprites.set(id,{object,sprite,light,since:now,removed:null});
      }
      previous=pieces;
    }
    const casters:Caster[]=[];
    for(const [id,{object,sprite,light,since,removed}] of sprites) {
      const departure=removed===null?0:motion?Math.min(1,(now-removed)/255):1;
      if(departure>=1){sprite.destroy();light.destroy();sprites.delete(id);continue;}
      const entry=motion?Math.min(1,Math.max(0,(now-since-(object.placement.v-300)*.17)/300)):1;
      const x=object.x,y=object.y;
      const lift=31*(1-entry)**2+28*departure;
      const opacity=entry*(1-departure);
      const warmth=Math.max(0,1-Math.hypot(x-lamp.x,(y-lamp.baseY)*1.65)/800);
      for(const [index,img] of [sprite,light].entries()) {
        img.position.set(x,y-lift);
        img.width=object.width;img.height=object.height;
        img.zIndex=y+.1*index;
        img.alpha=opacity*(index?warmth*lamp.strength*.41:1);
      }
      casters.push({x,y,width:object.width,height:object.heightCm*object.width/object.cm*.7,lift,opacity});
    }
    return casters;
  };
}
