import {Container, Graphics, ImageSource, Sprite} from 'pixi.js';
import {cropTexture, MINE_CELL} from './expeditionScene';
import {industrialMachines,industrialRegion} from './industrialArt';
import type {Catalog,Run} from './protocol';

type Point = {x:number;y:number};
type PlantVisual = {body:Sprite; signal:Graphics; id:string; x:number; y:number};

export class IndustryScene {
  readonly layer = new Container();
  private plants:PlantVisual[] = [];
  private terminals = new Map<string,Sprite>();
  private cage:Sprite;
  private tank:Sprite;
  private shaftDecks = new Graphics();

  constructor(catalog:Catalog, buildings:ImageSource, machines:ImageSource) {
    for (const plant of catalog.plants) {
      const body = this.sprite(machines,'industrial-machines.png',industrialMachines[plant.id],
        plant.x,plant.y,plant.id === 'industrialFurnace' ? 119 : 78);
      const signal = new Graphics();
      signal.position.set((plant.x+.5)*MINE_CELL,(plant.y+1)*MINE_CELL);
      this.layer.addChild(signal);
      this.plants.push({body,signal,id:plant.id,x:plant.x,y:plant.y});
    }
    for (const stop of catalog.liftStops) {
      this.terminals.set(stop.id,this.sprite(buildings,'buildings.png','lift_terminal',stop.x,stop.y,64));
    }
    this.tank = this.sprite(machines,'industrial-machines.png','fuel_tank',17.8,175,58);
    this.cage = this.sprite(machines,'industrial-machines.png','lift_cage',0,0,82);
    for (const [x,y,w] of [[21,131,10],[4,176,16]]) {
      this.shaftDecks.roundRect(x*MINE_CELL,y*MINE_CELL-2,w*MINE_CELL,7,2).fill(0x4f4233)
        .moveTo(x*MINE_CELL,y*MINE_CELL).lineTo((x+w)*MINE_CELL,y*MINE_CELL).stroke({width:1,color:0x9e8161});
    }
    this.layer.addChildAt(this.shaftDecks,0);
  }

  private sprite(source:ImageSource,sheet:string,id:string,x:number,y:number,size:number) {
    const {frame,anchor} = industrialRegion(sheet,id);
    const sprite = new Sprite(cropTexture(source,frame));
    sprite.anchor.set(...anchor);
    sprite.scale.set(size/frame[3]);
    sprite.position.set((x+.5)*MINE_CELL,(y+1)*MINE_CELL);
    this.layer.addChild(sprite);
    return sprite;
  }

  siteAt(run:Run,x:number,y:number) {
    const covers = (sprite:Sprite) => sprite.visible
      && x >= sprite.x-sprite.width*sprite.anchor.x && x <= sprite.x+sprite.width*(1-sprite.anchor.x)
      && y >= sprite.y-sprite.height*sprite.anchor.y && y <= sprite.y+sprite.height*(1-sprite.anchor.y);
    if (run.nearbyPlant && this.plants.some(plant => plant.id === run.nearbyPlant && covers(plant.body)))
      return `plant:${run.nearbyPlant}` as const;
    const lift = run.nearbyLift ? this.terminals.get(run.nearbyLift) : undefined;
    return lift && covers(lift) ? 'lift' as const : null;
  }

  update(run:Run,actor:Point,camera:number,height:number,now:number,motion:boolean,suspended:boolean) {
    const industry = run.industry;
    const visible = (sprite:Sprite) => sprite.y + 4 >= camera && sprite.y-sprite.height < camera+height;
    for (const plant of this.plants) {
      const {body,signal,id} = plant;
      const built = industry.installed.includes(id);
      // Until the surface furnace is upgraded, its original body is the visible upgrade point.
      body.visible = visible(body) && industry.plants.includes(id) && (id !== 'industrialFurnace' || built);
      const active = !suspended && (id === 'generator' ? industry.generatedPower > 0
        : id === 'buffer' ? industry.bufferFlow !== 0 : industry.plantStatus[id] === 'running') && built;
      body.alpha = built ? 1 : .73;
      body.tint = run.nearbyPlant === id ? 0xffe9c1 : built ? 0xffffff : 0xada492;
      signal.visible = body.visible && active;
      if (!signal.visible) continue;
      const age = motion ? now : 0;
      signal.clear();
      if (id === 'pump' || id === 'separator' || id === 'generator') {
        const angle = age / 170;
        const x = id === 'pump' ? -16 : 12;
        const y = id === 'pump' ? -34 : -28;
        signal.circle(x,y,7).stroke({width:1.9,color:0xb88e58,alpha:.92});
        for (let spoke = 0; spoke < 4; spoke++) {
          const phase = angle + spoke*Math.PI/2;
          signal.moveTo(x,y).lineTo(x+Math.cos(phase)*6,y+Math.sin(phase)*6).stroke({width:1.5,color:0xf6bb73});
        }
      } else {
        const alpha = motion ? .55 + .2*Math.sin(age/155) : .63;
        signal.circle(0,-26,12).fill({color:0xffa850,alpha:alpha*.28})
          .circle(0,-26,3.5).fill({color:0xffd07d,alpha});
      }
    }
    for (const [id,terminal] of this.terminals) {
      const stop = id === 'upper' ? 0 : id === 'lower' ? 1 : id === 'oil' ? 2 : id === 'lab' ? 3 : -1;
      terminal.visible = industry.works && visible(terminal) && (stop < 0 || (run.expedition.restored & (1<<stop)) !== 0);
      terminal.tint = run.nearbyLift === id ? 0xffe9c1 : 0xceccc0;
    }
    this.tank.visible = visible(this.tank) && industry.installed.includes('generator');
    this.cage.visible = industry.riding;
    this.cage.position.set((actor.x+.5)*MINE_CELL,(actor.y+1)*MINE_CELL);
    this.shaftDecks.visible = run.expedition.calibrated;
  }
}
