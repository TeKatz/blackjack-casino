import {Container, Graphics, Sprite, Texture} from 'pixi.js';
import {HEIGHT, WIDTH} from './sceneLayout';
import type {Point, Prop, View} from './sceneLayout';

type Polygon = number[][];
type Rect = [number, number, number, number];
type RoomLayout = {
  window_glass_bottom_rows:Rect[];
  window_top_arch_approx_polygons:Polygon[];
};
export type Manifest = {
  art:Record<string,{size:[number,number]; pivot_normalized:[number,number]}>;
  animations:Record<string,{frames:string[]; durations_ms?:number[]}>;
  layout:{front:RoomLayout; bench:{window_glass_strip_approx:Rect}};
};

export function heldFrame(manifest:Manifest, name:string, elapsed:number) {
  const {frames, durations_ms:durations} = manifest.animations[name];
  if (!durations) return frames[0];
  let progress = elapsed % durations.reduce((sum, duration)=>sum+duration,0);
  for (let i=0; i<durations.length; i++) {
    if (progress < durations[i]) return frames[i];
    progress -= durations[i];
  }
  return frames[0];
}

export function rainLayer(parent:Container, view:View, manifest:Manifest, silhouette:Texture) {
  const mask = new Graphics();
  const bounds = view === 'front' ? [524,108,844,528] : manifest.layout.bench.window_glass_strip_approx;
  const windows = view === 'front' ? manifest.layout.front.window_glass_bottom_rows :
    [[1647,18,1670,189],[1635,204,1670,343],[1635,358,1670,467],[1635,481,1670,541]];
  for (const [x,y,right,bottom] of windows) mask.rect(x+2,y+2,right-x-4,bottom-y-4).fill(0xffffff);
  if (view === 'front') for (const pane of manifest.layout.front.window_top_arch_approx_polygons) {
    mask.poly(pane.flat()).fill(0xffffff);
  }
  const layer = new Container({mask});
  const walker = new Sprite(silhouette);
  walker.anchor.set(.5,1);
  walker.tint = 0x141c24;
  walker.width = 37;
  walker.height = 84;
  const streams = new Graphics();
  layer.addChild(walker,streams);
  parent.addChild(mask,layer);
  const [left,top,right,bottom] = bounds;
  const drops = Array.from({length:view === 'front' ? 85 : 16}, (_,index)=>({
    x:left+((index*79.42)%(right-left)), y:index*47.73, speed:.038+(index%8)*.015, length:5+(index%9)*3,
  }));
  return (time:number) => {
    const crossing = time % 24700 / 4900;
    walker.visible = crossing < 1;
    walker.position.set(left-40+crossing*(right-left+80), bottom-39);
    walker.alpha = .56;
    streams.clear();
    for (const drop of drops) {
      const y = top + (drop.y+time*drop.speed)%(bottom-top);
      const x = drop.x + Math.sin(y*.08)*.6;
      streams.moveTo(x-.9,y-drop.length).quadraticCurveTo(x,y-5,x,y);
    }
    streams.stroke({width:1.15,color:0xbad8e9,alpha:.36});
    for (const drop of drops.filter((_,i)=>i%5===0)) {
      const y = top + (drop.y+time*drop.speed)%(bottom-top);
      streams.ellipse(drop.x,y,1.3,2.4);
    }
    streams.fill({color:0xc2dce6,alpha:.42});
  };
}

const CASTERS:Record<View, [Point,Point][]> = {
  front: [
    [{x:318,y:722},{x:421,y:593}],
    [{x:1391,y:648},{x:1488,y:759}],
    [{x:1049,y:602},{x:1425,y:615}],
  ],
  bench: [
    [{x:1114,y:559},{x:1131,y:630}],
    [{x:1207,y:493},{x:1219,y:621}],
    [{x:131,y:641},{x:237,y:630}],
  ],
};

function ray(ctx:CanvasRenderingContext2D, light:Point, a:Point, b:Point, length:number, strength:number) {
  const project = (point:Point) => {
    const dx = point.x-light.x;
    const dy = point.y-light.y;
    const norm = Math.hypot(dx,dy) || 1;
    return {x:point.x+dx*length/norm,y:point.y+dy*length/norm};
  };
  const farA = project(a);
  const farB = project(b);
  ctx.fillStyle = 'rgba(0,0,0,'+strength+')';
  ctx.beginPath();
  ctx.moveTo(a.x,a.y);
  ctx.lineTo(b.x,b.y);
  ctx.lineTo(farB.x,farB.y);
  ctx.lineTo(farA.x,farA.y);
  ctx.fill();
}

// A low-resolution light buffer keeps penumbrae soft. Occluders remove light
// before composition, so each beam follows the flame and the painted geometry.
export function candleLight(parent:Container, view:View) {
  const canvas = document.createElement('canvas');
  canvas.width = 418;
  canvas.height = 236;
  const ctx = canvas.getContext('2d')!;
  const texture = Texture.from(canvas);
  const sprite = new Sprite(texture);
  sprite.width = WIDTH;
  sprite.height = HEIGHT;
  sprite.blendMode = 'add';
  parent.addChild(sprite);
  return {
    destroy:()=>texture.destroy(true),
    render(time:number, props:Prop[], visitor:{sprite:Sprite; image:CanvasImageSource}|null) {
      const light = {
        x:(view === 'front' ? 244 : 1429) + Math.sin(time*.023)*7 + Math.sin(time*.004)*4,
        y:(view === 'front' ? 561 : 567) + Math.sin(time*.017)*5,
      };
      const flicker = .93 + Math.sin(time*.011)*.05 + Math.sin(time*.043)*.035;
      ctx.setTransform(canvas.width/WIDTH,0,0,canvas.height/HEIGHT,0,0);
      ctx.clearRect(0,0,WIDTH,HEIGHT);
      ctx.globalCompositeOperation = 'source-over';
      const glow = ctx.createRadialGradient(light.x,light.y,0,light.x,light.y,view==='front'?990:890);
      glow.addColorStop(0,'rgba(250,148,63,'+(.35*flicker)+')');
      glow.addColorStop(.24,'rgba(216,112,47,'+(.25*flicker)+')');
      glow.addColorStop(.61,'rgba(185,100,51,'+(.13*flicker)+')');
      glow.addColorStop(1,'rgba(111,63,38,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0,0,WIDTH,HEIGHT);
      ctx.globalCompositeOperation = 'destination-out';
      ctx.filter = 'blur(1.3px)';
      for (const [a,b] of CASTERS[view]) ray(ctx,light,a,b,410,.78);
      for (const prop of props) {
        const half = prop.width*.31;
        const y = prop.y+prop.height*.22;
        ray(ctx,light,{x:prop.x-half,y},{x:prop.x+half,y:y+4},130,.69);
      }
      if (visitor) {
        const {sprite:figure,image} = visitor;
        const stretch = (figure.x-light.x)/535;
        // Project the same alpha silhouette, using the feet as the ground pivot.
        ctx.save();
        ctx.translate(figure.x,figure.y-100);
        ctx.transform(.9, .12, -stretch, .47, 0, 0);
        ctx.globalAlpha = .9;
        ctx.drawImage(image,-figure.width*.5,-figure.height,figure.width,figure.height);
        ctx.restore();
      }
      ctx.filter = 'none';
      texture.source.update();
    },
  };
}
