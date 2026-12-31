import {CanvasSource, Sprite, Texture} from 'pixi.js';

type Point = {x:number; y:number};
export type Light = Point & {radius:number; strength:number; warmth:number; facing?:number; throughRock?:boolean};
const rays = 128;
const width = 160;
const tau = Math.PI*2;
const angles = Array.from({length:rays},(_,i)=>[Math.cos(i*tau/rays),Math.sin(i*tau/rays)]);

export class MineLighting {
  private bitmap = document.createElement('canvas');
  private context = this.bitmap.getContext('2d', {alpha:false})!;
  private source = new CanvasSource({resource:this.bitmap});
  readonly sprite = new Sprite(new Texture({source:this.source}));
  private distances = new Map<string,Float32Array>();
  private pixels!:ImageData;
  private previous = '';
  private revision = 0;

  constructor(private cell:number,private columns:number,private solid:(x:number,y:number)=>boolean) {
    this.sprite.blendMode = 'multiply';
  }

  invalidate() { this.distances.clear(); this.revision++; }

  update(camera:number,height:number,lights:Light[]) {
    const worldWidth = this.columns*this.cell;
    const vertical = Math.ceil(height/worldWidth*width)+6;
    const step = worldWidth/width;
    const top = Math.floor(camera/step)*step - 2*step;
    const visible = lights.filter(light=>light.y+light.radius>=top && light.y-light.radius<=top+vertical*step);
    const quantized = visible.map(light=>({...light,x:Math.round(light.x/4)*4,y:Math.round(light.y/4)*4,
      strength:Math.round(light.strength*40)/40}));
    const key = JSON.stringify([this.revision,top,vertical,quantized]);
    if (key === this.previous) return;
    this.previous = key;
    if (this.bitmap.width!==width || this.bitmap.height!==vertical || !this.pixels) {
      this.bitmap.width = width;
      this.bitmap.height = vertical;
      this.source.resize(width,vertical);
      this.pixels = this.context.createImageData(width,vertical);
    }
    const surfaces = quantized.map(light=>({light,visibility:light.throughRock ? undefined : this.visibility(light)}));
    const pixels = this.pixels.data;
    for (let y = 0; y < vertical; y++) {
      const wy = top+(y+.5)*step;
      const underground = Math.min(1,Math.max(0,wy/this.cell*1.7));
      const ambient = 1-underground*(.60+Math.min(.21,Math.max(0,wy/(this.cell*1000))));
      for (let x = 0; x < width; x++) {
        const wx = (x+.5)*step;
        let red = ambient, green = ambient, blue = ambient;
        for (const {light,visibility} of surfaces) {
          const dx = wx-light.x, dy = wy-light.y;
          const square = dx*dx + dy*dy;
          if (square >= light.radius*light.radius) continue;
          const distance = Math.sqrt(square);
          let reached = 1;
          if (visibility) {
            const angle = ((Math.atan2(dy,dx)+tau)%tau)*rays/tau;
            const lower = Math.floor(angle);
            const edge = Math.min(visibility[lower],visibility[(lower+1)%rays]);
            reached = Math.min(1,Math.max(0,(edge-distance)/step));
          }
          const aimed = light.facing ? .26 + .74*Math.max(0,(dx*light.facing + .10*dy)/Math.max(1,distance))**1.5 : 1;
          const intensity = Math.max(0,1-distance/light.radius)**1.42 * light.strength * reached * aimed;
          red += intensity*(1+.16*light.warmth);
          green += intensity*(1-.04*Math.abs(light.warmth));
          blue += intensity*(1-.32*light.warmth);
        }
        const offset = (y*width+x)*4;
        pixels[offset] = Math.min(255,red*255);
        pixels[offset+1] = Math.min(255,green*255);
        pixels[offset+2] = Math.min(255,blue*255);
        pixels[offset+3] = 255;
      }
    }
    this.context.putImageData(this.pixels,0,0);
    this.source.update();
    this.sprite.position.set(0,top);
    this.sprite.width = worldWidth;
    this.sprite.height = vertical*step;
  }

  private visibility(light:Light) {
    const key = `${light.x}:${light.y}:${light.radius}`;
    const cached = this.distances.get(key);
    if (cached) return cached;
    const distance = new Float32Array(rays);
    for (let i = 0; i < rays; i++) {
      const [dx,dy] = angles[i];
      let travelled = 0;
      let x = Math.floor(light.x/this.cell), y = Math.floor(light.y/this.cell);
      const sx = dx >= 0 ? 1 : -1, sy = dy >= 0 ? 1 : -1;
      let tx = ((x+Number(sx>0))*this.cell-light.x)/dx || 0;
      let ty = ((y+Number(sy>0))*this.cell-light.y)/dy || 0;
      if (!Number.isFinite(tx)) tx = Infinity;
      if (!Number.isFinite(ty)) ty = Infinity;
      const dtx = this.cell/Math.abs(dx), dty = this.cell/Math.abs(dy);
      while (travelled < light.radius) {
        if (Math.abs(tx-ty)<.0001 && (this.solid(x+sx,y) || this.solid(x,y+sy))) {
          travelled = Math.min(tx,ty);
          break;
        }
        if (tx < ty) { travelled = tx; tx += dtx; x += sx; }
        else { travelled = ty; ty += dty; y += sy; }
        if (this.solid(x,y)) {
          travelled += this.cell*.32;
          break;
        }
      }
      distance[i] = Math.min(light.radius,travelled);
    }
    if (this.distances.size >= 96) this.distances.clear();
    this.distances.set(key,distance);
    return distance;
  }
}
