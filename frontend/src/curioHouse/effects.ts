import {Container, Graphics, Sprite, Texture} from 'pixi.js';
import {HEIGHT, WIDTH, counterCorners, surface, toPlacement} from './sceneLayout';
import type {Point, View} from './sceneLayout';

export type Rect = [number, number, number, number];
export type Manifest = {
  art:Record<string,{size:[number,number]; pivot_normalized:[number,number]}>;
  layout:{
    front:{window_glass_bottom_rows:Rect[]; window_top_arch_approx_polygons:number[][][]};
    bench:{window_glass_strip_approx:Rect};
  };
};
export type Refinement = {
  reading:{
    ledger_reading:{path:string; size:[number,number]; safe_text_page_rects_normalized:{left:Rect;right:Rect}};
    inheritance_letter:{path:string; size:[number,number]; safe_text_rect_normalized:Rect};
  };
  passerby:{frame_duration_ms:number;frames:{path:string;foot_y:number; suggested_anchor:[number,number]}[]};
};

export const mirrorGlass=[410,257,426,261,440,274,448,294,451,322,448,351,438,373,424,383,
  408,387,392,382,379,366,370,348,367,322,372,295,381,274,394,262];

export function rainLayer(parent:Container, manifest:Manifest, frames:Texture[], walk:Refinement['passerby'], mirror:Texture) {
  const mask = new Graphics();
  const windows=manifest.layout.front.window_glass_bottom_rows;
  for (const [x,y,right,bottom] of windows) mask.rect(x+3,y+3,right-x-6,bottom-y-6).fill(0xffffff);
  const layer = new Container({mask});
  const walker = new Sprite(frames[0]);
  walker.tint = 0x6b767c;
  walker.alpha = .44;
  const streams = new Graphics();
  layer.addChild(walker,streams);
  parent.addChild(mask,layer);

  const glass=new Graphics().poly(mirrorGlass).fill(0xffffff);
  const reflection=new Container({mask:glass});
  const interior=new Sprite(mirror);
  interior.position.set(363,254);interior.width=91;interior.height=137;
  const mirrorPixel=(x:number,y:number)=>({x:363+x*91/1254,y:254+y*137/1254});
  const reflectedPane=new Graphics();
  // Pane corners measured on the interior plate. The narrow gaps are the mullions.
  const interiors=[
    [[35,149],[71,184],[51,303],[5,272]], [[76,190],[109,221],[111,329],[57,306]],
    [[115,228],[148,261],[153,348],[117,333]], [[3,284],[50,314],[51,455],[12,460]],
    [[58,319],[109,343],[118,453],[63,457]], [[118,348],[151,363],[159,447],[125,452]],
  ];
  for (const pane of interiors) reflectedPane.poly(pane.flatMap(([x,y])=>{
    const p=mirrorPixel(x,y+260);
    return [p.x,p.y];
  })).fill(0xffffff);
  const weather=new Container({mask:reflectedPane});
  const reverseWalker=new Sprite(frames[0]);
  reverseWalker.tint=walker.tint;
  reverseWalker.alpha=.52;
  const mirroredDrops=new Graphics();
  const lampBounce=new Graphics().ellipse(422,321,27,44).fill({color:0xd2a473,alpha:.04});
  weather.addChild(reverseWalker,mirroredDrops);
  reflection.addChild(interior,reflectedPane,weather,lampBounce);
  parent.addChild(glass,reflection);

  // One sample per source event, projected into the narrower curved reflected pane.
  function reflected(x:number,y:number) {
    const u=(x-529)/310,v=(y-235)/293;
    return mirrorPixel(151-u*138+Math.sin(v*Math.PI)*17,429+v*270+(1-u)*45+v*v*14);
  }

  const random = (n:number) => {
    const p = Math.sin(n*93.731+5.846)*18453.2;
    return p-Math.floor(p);
  };
  const paths = windows.flatMap(([x,top,right,bottom],pane)=>
    Array.from({length:7},(_,i)=>{
      const branch=i===1;
      const seed=pane*97+(branch?0:i*13);
      const sink=x+13+random(seed)*(right-x-25);
      const lane=sink+(i===0?-4:branch?5:(random(seed+7)-.5)*4);
      const head=top+random(seed+1)*(bottom-top-20)+(branch?-4:0);
      return {lane,sink,head,bottom,branch,confluence:i<2,phase:random(seed+2)*9000,cycle:5700+random(seed+3)*6900,
        reach:Math.min(bottom-head-3,22+random(seed+4)*51),width:.6+random(seed+5)*1.4};
    }));
  return (time:number, motion:boolean, light:number) => {
    const crossing = time % 79400 - 21100;
    const speed = .036;
    const distance = crossing*speed;
    const scale = .124;
    walker.visible = motion && distance>=0 && distance<425;
    reverseWalker.visible=walker.visible;
    lampBounce.alpha=light;
    if (walker.visible) {
      const index = Math.floor(crossing/walk.frame_duration_ms)%frames.length;
      const pose = walk.frames[index];
      walker.texture = frames[index];
      walker.anchor.set(...pose.suggested_anchor);
      walker.scale.set(scale);
      walker.position.set(477+distance,507);
      const pos=reflected(walker.x,walker.y);
      reverseWalker.texture=frames[index];
      reverseWalker.anchor.set(...pose.suggested_anchor);
      reverseWalker.scale.set(-.020,.020);
      reverseWalker.position.set(pos.x,pos.y);
    }
    streams.clear();
    mirroredDrops.clear();
    for (const drop of paths) {
      const age = (time+drop.phase)%drop.cycle;
      if (age>3900) continue;
      const progress = Math.min(1,age/(1300+drop.width*470));
      const merge=drop.confluence?Math.min(1,progress/.62):1;
      const distance=drop.reach*(drop.branch?Math.min(progress,.62):progress)**1.8;
      const tailX=drop.lane+(drop.sink-drop.lane)*merge+Math.sin(progress*4)*.85;
      const y=Math.min(drop.bottom-3,drop.head+distance);
      const opacity=Math.min(1,age/480,(3900-age)/1300);
      streams.moveTo(drop.lane,drop.head).quadraticCurveTo(drop.lane-1,(drop.head+y)/2,tailX,y)
        .stroke({width:drop.width*.54,color:0xaac5d0,alpha:.21*opacity});
      const from=reflected(drop.lane,drop.head),to=reflected(tailX,y);
      const control=reflected(drop.lane-1,(drop.head+y)/2);
      mirroredDrops.moveTo(from.x,from.y).quadraticCurveTo(control.x,control.y,to.x,to.y)
        .stroke({width:.36,color:0xbcd7e1,alpha:.40*opacity});
      if(progress<1 && !(drop.branch && progress>=.62)){
        const joined=drop.confluence && progress>=.62?1.29:1;
        streams.ellipse(tailX,y,drop.width*.59*joined,drop.width*(1.25+progress*.8)*joined)
          .fill({color:0xc7dbe0,alpha:.47*opacity});
        mirroredDrops.ellipse(to.x,to.y,.32,.49*joined).fill({color:0xd5e7ed,alpha:.57*opacity});
      }
    }
  };
}

export type Caster = {x:number;y:number;width:number;height:number;lift:number;opacity?:number;shelf?:boolean};
type Lamp = Point & {baseY:number; strength:number};
const TABLE_MASK:Record<View,number[]> = {
  bench:[145,632,1521,632,1671,760,1671,807,0,807,0,751],
  front:counterCorners.flatMap(({x,y})=>[x,y]),
};
const WALL_MASK:Record<View,number[]> = {
  bench:[1197,195,1551,195,1551,629,1197,629],
  front:[874,138,1311,138,1311,606,874,606],
};

function clip(ctx:CanvasRenderingContext2D, points:number[]) {
  ctx.beginPath();
  ctx.moveTo(points[0],points[1]);
  for(let i=2;i<points.length;i+=2) ctx.lineTo(points[i],points[i+1]);
  ctx.closePath();
  ctx.clip();
}

function castOnTable(ctx:CanvasRenderingContext2D, lamp:Lamp, object:Caster, view:View) {
  const lampHeight = lamp.baseY-lamp.y;
  const altitude = Math.min(lampHeight*.79,object.height+object.lift);
  const base = {x:lamp.x,y:lamp.baseY};
  const spread = altitude/Math.max(1,lampHeight-altitude);
  const project = (x:number,y:number):Point => {
    if (view==='front') return {x:x+(x-base.x)*spread,y:y+(y-base.y)*spread};
    const here=toPlacement({x,y}), origin=toPlacement(base);
    return surface({u:here.u+(here.u-origin.u)*spread,v:here.v+(here.v-origin.v)*spread});
  };
  const dx=object.x-base.x,dy=(object.y-base.y)*2.2;
  const distance=Math.hypot(dx,dy);
  const half=Math.max(6,object.width*.36);
  // The width of the occluder lies across the ray. A horizontal edge would
  // collapse into a nearly invisible line for objects beside the flame.
  const sideX=-dy/Math.max(1,distance)*half;
  const sideY=dx/Math.max(1,distance)*half/2.2;
  const nearA={x:object.x+sideX,y:object.y+sideY};
  const nearB={x:object.x-sideX,y:object.y-sideY};
  const a=project(nearA.x,nearA.y);
  const b=project(nearB.x,nearB.y);
  const opacity=Math.max(.30,1-distance/1270)*lamp.strength*(object.opacity??1);
  ctx.filter='blur('+(2.4+distance*.0032+object.lift*.10)+'px)';
  const shade=ctx.createLinearGradient(object.x,object.y,(a.x+b.x)*.5+1,(a.y+b.y)*.5+1);
  shade.addColorStop(0,'rgba(8,5,4,'+(.87*opacity)+')');
  shade.addColorStop(.66,'rgba(10,7,5,'+(.73*opacity)+')');
  shade.addColorStop(1,'rgba(16,11,8,'+(.24*opacity)+')');
  ctx.fillStyle=shade;
  ctx.beginPath();
  ctx.moveTo(nearA.x,nearA.y);
  ctx.lineTo(a.x,a.y);
  ctx.lineTo(b.x,b.y);
  ctx.lineTo(nearB.x,nearB.y);
  ctx.fill();
}

export function lighting(parent:Container, view:View) {
  const canvas=document.createElement('canvas');
  canvas.width=836;canvas.height=471;
  const ctx=canvas.getContext('2d')!;
  const texture=Texture.from(canvas);
  const sprite=new Sprite(texture);
  sprite.width=WIDTH;sprite.height=HEIGHT;
  parent.addChild(sprite);
  return {
    destroy:()=>texture.destroy(true),
    render(lamp:Lamp, objects:Caster[], figure:{sprite:Sprite; image:CanvasImageSource}|null) {
      ctx.setTransform(canvas.width/WIDTH,0,0,canvas.height/HEIGHT,0,0);
      ctx.clearRect(0,0,WIDTH,HEIGHT);
      const pool=(radius:number, opacity:number)=>{
        const gradient=ctx.createRadialGradient(lamp.x,lamp.y,1,lamp.x,lamp.y,radius);
        gradient.addColorStop(0,'rgba(243,203,147,'+opacity*lamp.strength+')');
        gradient.addColorStop(.55,'rgba(204,155,103,'+opacity*.35*lamp.strength+')');
        gradient.addColorStop(1,'rgba(204,155,103,0)');
        ctx.fillStyle=gradient;
        ctx.fillRect(lamp.x-radius,lamp.y-radius,radius*2,radius*2);
      };
      ctx.save();
      clip(ctx,WALL_MASK[view]);
      pool(410,.075);
      if (figure) {
        // Projection of a planar silhouette from the flame through the actor to the rear wall.
        const {sprite:actor,image}=figure;
        const lampDepth=670, actorDepth=94;
        const scale=lampDepth/(lampDepth-actorDepth);
        const px=lamp.x+(actor.x-lamp.x)*scale;
        const py=lamp.y+(actor.y-lamp.y)*scale-92;
        ctx.globalAlpha=.24*lamp.strength;
        ctx.filter='brightness(0) blur(2px)';
        ctx.drawImage(image,px-actor.width*actor.anchor.x*scale,py-actor.height*actor.anchor.y*scale,
          actor.width*scale,actor.height*scale);
      }
      ctx.restore();
      ctx.save();
      clip(ctx,TABLE_MASK[view]);
      pool(345,.115);
      for(const obj of objects.filter(object=>!object.shelf)) {
        castOnTable(ctx,lamp,obj,view);
        ctx.filter='none';
        const rx=Math.max(6,obj.width*.47)+obj.lift*.22;
        const ry=Math.max(4,obj.width*.115)+obj.lift*.15;
        const gradient=ctx.createRadialGradient(0,0,.08,0,0,1);
        gradient.addColorStop(0,'rgba(15,10,8,'+Math.max(0,(.67-obj.lift*.015)*(obj.opacity??1))+')');
        gradient.addColorStop(1,'rgba(15,10,8,0)');
        ctx.save();
        ctx.translate(obj.x,obj.y+4);
        ctx.scale(rx,ry);
        ctx.fillStyle=gradient;
        ctx.fillRect(-1,-1,2,2);
        ctx.restore();
      }
      ctx.restore();
      for(const obj of objects.filter(object=>object.shelf)){
        ctx.save();
        ctx.translate(obj.x,obj.y+1);
        ctx.scale(obj.width*.52,6);
        const shadow=ctx.createRadialGradient(0,0,0,0,0,1);
        shadow.addColorStop(0,'rgba(8,5,3,.79)');
        shadow.addColorStop(1,'rgba(8,5,3,0)');
        ctx.fillStyle=shadow;
        ctx.fillRect(-1,-1,2,2);
        ctx.restore();
      }
      texture.source.update();
    },
  };
}

export function flame(time:number, darkness:number, x:number, y:number, baseY:number):Lamp {
  const drift = Math.sin(time/390)*.72+Math.sin(time/257)*.32;
  return {x:x+drift,y:y+Math.sin(time/530)*.65,baseY,
    strength:(.91+Math.sin(time/416)*.035+Math.sin(time/313)*.022)*(1-darkness)};
}
