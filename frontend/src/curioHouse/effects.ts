import {Container, Graphics, Sprite, Texture} from 'pixi.js';
import {HEIGHT, WIDTH, surface, toPlacement} from './sceneLayout';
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

export function rainLayer(parent:Container, view:View, manifest:Manifest, frames:Texture[], walk:Refinement['passerby']) {
  const mask = new Graphics();
  const windows:Rect[] = view==='front' ? manifest.layout.front.window_glass_bottom_rows :
    [[1642,200,1670,345],[1636,358,1670,465],[1636,479,1670,539]];
  for (const [x,y,right,bottom] of windows) mask.rect(x+3,y+3,right-x-6,bottom-y-6).fill(0xffffff);
  const layer = new Container({mask});
  const walker = new Sprite(frames[0]);
  walker.tint = 0x6b767c;
  walker.alpha = .44;
  const streams = new Graphics();
  layer.addChild(walker,streams);
  parent.addChild(mask,layer);

  const random = (n:number) => {
    const p = Math.sin(n*93.731+5.846)*18453.2;
    return p-Math.floor(p);
  };
  const paths = windows.flatMap(([x,top,right,bottom],pane)=>
    Array.from({length:view==='front'?7:4},(_,i)=>{
      const branch=i===1;
      const seed=pane*97+(branch?0:i*13);
      const sink=x+13+random(seed)*(right-x-25);
      const lane=sink+(i===0?-4:branch?5:(random(seed+7)-.5)*4);
      const head=top+random(seed+1)*(bottom-top-20)+(branch?-4:0);
      return {lane,sink,head,bottom,branch,confluence:i<2,phase:random(seed+2)*9000,cycle:5700+random(seed+3)*6900,
        reach:Math.min(bottom-head-3,22+random(seed+4)*51),width:.6+random(seed+5)*1.4};
    }));
  return (time:number, motion:boolean) => {
    const crossing = time % 79400 - 21100;
    const speed = .036;
    const distance = crossing*speed;
    const scale = .124;
    walker.visible = motion && view==='front' && distance>=0 && distance<425;
    if (walker.visible) {
      const index = Math.floor(crossing/walk.frame_duration_ms)%frames.length;
      const pose = walk.frames[index];
      walker.texture = frames[index];
      walker.anchor.set(...pose.suggested_anchor);
      walker.scale.set(scale);
      walker.position.set(477+distance,507);
    }
    streams.clear();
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
      if(progress<1 && !(drop.branch && progress>=.62)){
        const joined=drop.confluence && progress>=.62?1.29:1;
        streams.ellipse(tailX,y,drop.width*.59*joined,drop.width*(1.25+progress*.8)*joined)
          .fill({color:0xc7dbe0,alpha:.47*opacity});
      }
    }
  };
}

export type Caster = {x:number;y:number;width:number;height:number;lift:number};
type Lamp = Point & {baseY:number; strength:number};
const TABLE_MASK:Record<View,number[]> = {
  bench:[148,631,1487,631,1638,789,28,789],
  front:[115,611,1543,611,1652,789,25,789],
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
  const half=object.width*.29;
  const a=project(object.x-half,object.y-3);
  const b=project(object.x+half,object.y+3);
  const distance=Math.hypot(object.x-base.x,(object.y-base.y)*2.2);
  const opacity=Math.max(0,1-distance/700)*lamp.strength;
  ctx.filter='blur(1px)';
  ctx.fillStyle='rgba(14,10,7,'+(.32*opacity)+')';
  ctx.beginPath();
  ctx.moveTo(object.x-half,object.y-3);
  ctx.lineTo(a.x,a.y);
  ctx.lineTo(b.x,b.y);
  ctx.lineTo(object.x+half,object.y+3);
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
      for(const obj of objects) {
        castOnTable(ctx,lamp,obj,view);
        ctx.filter='none';
        const rx=Math.max(3,obj.width*.37)+obj.lift*.22;
        const ry=Math.max(2,obj.width*.065)+obj.lift*.15;
        const gradient=ctx.createRadialGradient(0,0,.08,0,0,1);
        gradient.addColorStop(0,'rgba(15,10,8,'+(.44-obj.lift*.012)+')');
        gradient.addColorStop(1,'rgba(15,10,8,0)');
        ctx.save();
        ctx.translate(obj.x,obj.y+2);
        ctx.scale(rx,ry);
        ctx.fillStyle=gradient;
        ctx.fillRect(-1,-1,2,2);
        ctx.restore();
      }
      ctx.restore();
      texture.source.update();
    },
  };
}

export function flame(time:number, darkness:number, x:number, y:number, baseY:number):Lamp {
  const drift = Math.sin(time/390)*.72+Math.sin(time/257)*.32;
  return {x:x+drift,y:y+Math.sin(time/530)*.65,baseY,
    strength:(.91+Math.sin(time/416)*.035+Math.sin(time/313)*.022)*(1-darkness)};
}
