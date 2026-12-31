import {Container, Graphics, ImageSource, Sprite} from 'pixi.js';
import {cropTexture, MINE_CELL} from './expeditionScene';
import {industrialMachines,industrialRegion} from './industrialArt';
import {qolRegion} from './qolArt';
import type {Catalog,Run} from './protocol';

type Point = {x:number;y:number};
type PlantVisual = {body:Sprite; signal:Graphics; id:string; x:number; y:number};

export class IndustryScene {
  readonly layer = new Container();
  private plants:PlantVisual[] = [];
  private terminals = new Map<string,Sprite>();
  private cage:Sprite;
  private tower:Sprite;
  private restoredTower:Sprite;
  private rails = new Graphics();
  private railKey = '';
  private tank:Sprite;
  private shaftDecks = new Graphics();

  constructor(private catalog:Catalog, lift:ImageSource, machines:ImageSource) {
    this.layer.addChild(this.rails);
    this.tower = this.liftSprite(lift,'liftBroken',catalog.shaftX,-1,112);
    this.restoredTower = this.liftSprite(lift,'liftRestored',catalog.shaftX,-1,112);
    for (const plant of catalog.plants) {
      const body = this.sprite(machines,'industrial-machines.png',industrialMachines[plant.id],
        plant.x,plant.y,plant.id === 'industrialFurnace' ? 119 : 78);
      const signal = new Graphics();
      signal.position.set((plant.x+.5)*MINE_CELL,(plant.y+1)*MINE_CELL);
      this.layer.addChild(signal);
      this.plants.push({body,signal,id:plant.id,x:plant.x,y:plant.y});
    }
    for (const stop of catalog.liftStops.filter(stop=>stop.y>=0)) {
      this.terminals.set(stop.id,this.liftSprite(lift,'liftLanding',stop.x,stop.y,46));
    }
    this.tank = this.sprite(machines,'industrial-machines.png','fuel_tank',17.8,175,58);
    this.cage = this.liftSprite(lift,'liftCabin',catalog.shaftX,0,76);
    for (const [x,y,w] of [[21,131,10],[4,176,16]]) {
      this.shaftDecks.roundRect(x*MINE_CELL,y*MINE_CELL-2,w*MINE_CELL,7,2).fill(0x4f4233)
        .moveTo(x*MINE_CELL,y*MINE_CELL).lineTo((x+w)*MINE_CELL,y*MINE_CELL).stroke({width:1,color:0x9e8161});
    }
    this.layer.addChildAt(this.shaftDecks,0);
  }

  private liftSprite(source:ImageSource,id:string,x:number,y:number,height:number) {
    const {frame,anchor} = qolRegion('lift-structures.png',id);
    const sprite = new Sprite(cropTexture(source,frame));
    sprite.anchor.set(...anchor);
    sprite.scale.set(height/frame[3]);
    sprite.position.set((x+.5)*MINE_CELL,(y+1)*MINE_CELL);
    this.layer.addChild(sprite);
    return sprite;
  }

  shaft(run:Run,camera:number,height:number,open:(y:number)=>boolean) {
    const first = Math.max(0,Math.floor(camera/MINE_CELL));
    const last = Math.min(Math.ceil((camera+height)/MINE_CELL),run.unlockedLiftStops.at(-1)?.y ?? -1);
    const cells = Array.from({length:Math.max(0,last-first+1)},(_,i)=>open(first+i));
    const key = [first,last,run.qol.shaftGuide,run.industry.works,cells.map(Number).join('')].join(':');
    if (key === this.railKey) return;
    this.railKey = key;
    this.rails.clear();
    const x = this.catalog.shaftX*MINE_CELL;
    cells.forEach((clear,index)=>{
      const y = (first+index)*MINE_CELL;
      if (clear) {
        this.rails.moveTo(x+13,y).lineTo(x+13,y+MINE_CELL).moveTo(x+35,y).lineTo(x+35,y+MINE_CELL)
          .stroke({color:0x877966,width:2,alpha:.78});
        this.rails.moveTo(x+12,y+24).lineTo(x+36,y+24).stroke({color:0x997e60,width:3,alpha:.72});
      } else if (run.qol.shaftGuide) {
        this.rails.roundRect(x+3,y+3,MINE_CELL-6,MINE_CELL-6,4).stroke({color:0x8cd2a2,width:1.6,alpha:.74});
      }
    });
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
    const lift = run.nearbyLift === 'surface' ? this.restoredTower : run.nearbyLift ? this.terminals.get(run.nearbyLift) : undefined;
    return lift && covers(lift) ? 'lift' as const : null;
  }

  update(run:Run,actor:Point,camera:number,height:number,now:number,motion:boolean,suspended:boolean,open:(y:number)=>boolean) {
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
    this.tower.visible = !industry.works && visible(this.tower);
    this.restoredTower.visible = industry.works && visible(this.restoredTower);
    for (const [id,terminal] of this.terminals) {
      terminal.visible = visible(terminal) && run.unlockedLiftStops.some(stop=>stop.id===id && open(stop.y));
      terminal.tint = run.nearbyLift === id ? 0xffe9c1 : 0xceccc0;
    }
    this.shaft(run,camera,height,open);
    this.tank.visible = visible(this.tank) && industry.installed.includes('generator');
    this.cage.visible = industry.riding;
    this.cage.position.set((actor.x+.5)*MINE_CELL,(actor.y+1)*MINE_CELL);
    this.shaftDecks.visible = run.expedition.calibrated;
  }
}
