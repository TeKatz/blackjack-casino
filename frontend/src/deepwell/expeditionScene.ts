import {Container, Graphics, ImageSource, Rectangle, Sprite, Texture} from 'pixi.js';
import type {Frame} from './art';
import {birdFrames, climbFrames, drillEffects, drillFrames, stationFrames, vegetationFrames} from './expeditionArt';
import type {Catalog, Run} from './protocol';

export const MINE_CELL = 48;
type Point = {x: number; y: number};
type Plant = {sprite: Sprite; x: number; phase: number; height: number; species: number};

export function cropTexture(source: ImageSource, [x,y,width,height]: Frame) {
  return new Texture({source, frame: new Rectangle(x,y,width,height)});
}

export class ExpeditionScene {
  readonly weather = new Container();
  readonly stations = new Container();
  readonly foreground = new Container();
  readonly working = new Container();
  readonly pylon: Sprite;
  readonly workshop: Sprite;
  private depotSprites: Sprite[] = [];
  private depotPylons: Sprite[] = [];
  private ruined: Texture;
  private restored: Texture;
  private grass: Texture[];
  private bird: Sprite;
  private birds: Texture[];
  private mist: Sprite[];
  private plants: Plant[] = [];
  private climb: Texture[];
  private miners: Texture[];
  private effects: Texture[];
  private beam: Sprite;
  private impact: Sprite;
  private pulse: Sprite;
  private gauge = new Graphics();
  private sparks = new Graphics();

  constructor(private catalog: Catalog, sources: ImageSource[]) {
    const [bird, climb, drill, plant, station] = sources;
    this.birds = birdFrames.map(frame => cropTexture(bird, frame));
    this.bird = new Sprite(this.birds[0]);
    this.bird.anchor.set(.63,.62);
    this.bird.alpha = .72;
    this.weather.addChild(this.bird);
    this.climb = climbFrames.map(([frame]) => cropTexture(climb,frame));
    this.miners = drillFrames.map(({frame}) => cropTexture(drill,frame));
    this.effects = drillEffects.map(frame => cropTexture(drill,frame));
    const vegetation = vegetationFrames.map(frame => cropTexture(plant,frame));
    this.grass = vegetation.slice(0,4);
    this.mist = [-130,-177].map((y,index) => {
      const cloud = new Sprite(vegetation[11]);
      cloud.anchor.set(.5);
      cloud.position.set(index ? 1140 : 465,y);
      cloud.width = index ? 810 : 700;
      cloud.height = 80;
      cloud.alpha = .09;
      this.weather.addChild(cloud);
      return cloud;
    });
    for (const [index,x] of [65,265,525,1090,1435].entries()) {
      const crown = this.sprite(vegetation[8], x, -1, 121 - index % 3 * 15, this.weather);
      crown.alpha = .47;
      crown.tint = 0xb0b8a4;
      this.plants.push({sprite:crown,x,phase:index,height:crown.height,species:8});
    }
    for (let x = 18; x < catalog.width * MINE_CELL; x += 37 + Math.abs(Math.sin(x * 1.27)) * 18) {
      if (Math.abs(x - 15.5 * MINE_CELL) < 27) continue;
      const species = Math.floor(x * .19) % 7 < 4 ? 0 : 4 + Math.floor(x) % 4;
      const height = 15 + Math.abs(Math.sin(x * .83)) * 18;
      const sprite = this.sprite(vegetation[species], x, .5, height, this.foreground);
      sprite.alpha = .87 + .08 * Math.sin(x);
      sprite.tint = 0xd6caa2;
      this.plants.push({sprite,x,phase:x * .04,height,species});
    }
    this.ruined = cropTexture(station,stationFrames.ruin);
    this.restored = cropTexture(station,stationFrames.depot);
    const charger = cropTexture(station,stationFrames.pylon);
    this.workshop = this.sprite(this.restored,(catalog.workshopX + .5) * MINE_CELL,0,86,this.stations);
    this.pylon = this.sprite(charger,17.1 * MINE_CELL,0,67,this.stations);
    for (const depot of catalog.depots) {
      const x = (depot.x - 1) * MINE_CELL;
      const y = (depot.y + 1) * MINE_CELL;
      const deck = new Graphics().roundRect(x + 1,y - 2,3 * MINE_CELL - 2,7,2).fill(0x4d3b2b)
        .moveTo(x + 3,y - 1).lineTo(x + 3 * MINE_CELL - 3,y - 1).stroke({color:0x8a6e4f,width:1});
      for (const offset of [10,38,74,106,134])
        deck.circle(x + offset,y + 1.5,1).fill(0x28211b);
      this.stations.addChild(deck);
      this.depotSprites.push(this.sprite(this.ruined,(depot.x + .5) * MINE_CELL,(depot.y + 1) * MINE_CELL,86,this.stations));
      this.depotPylons.push(this.sprite(charger,(depot.x + 1.65) * MINE_CELL,(depot.y + 1) * MINE_CELL,62,this.stations));
    }

    this.beam = new Sprite(this.effects[1]);
    this.beam.anchor.set(.015,.5);
    this.impact = new Sprite(this.effects[2]);
    this.impact.anchor.set(.5);
    this.pulse = new Sprite(this.effects[3]);
    this.pulse.anchor.set(.5);
    this.working.addChild(this.beam,this.impact,this.pulse,this.gauge,this.sparks);
  }

  private sprite(texture: Texture, x: number, y: number, height: number, layer: Container) {
    const sprite = new Sprite(texture);
    sprite.anchor.set(.5,1);
    sprite.position.set(x,y);
    sprite.scale.set(height / texture.height);
    layer.addChild(sprite);
    return sprite;
  }

  siteAt(run: Run, x: number, y: number) {
    const hit = (sprite: Sprite) => sprite.visible && Math.abs(sprite.x - x) <= sprite.width * .56
      && y <= sprite.y + 2 && y >= sprite.y - sprite.height;
    if (run.nearbyDepot >= 0 && hit(this.depotSprites[run.nearbyDepot])) return `depot${run.nearbyDepot}` as const;
    if (run.atStation && run.nearWorkshop && hit(this.workshop)) return 'workshop' as const;
    return null;
  }

  update(run: Run, actor: Point, camera: number, height: number, now: number, motion: boolean) {
    const onSurface = camera < 2;
    this.weather.visible = this.foreground.visible = onSurface;
    this.workshop.visible = onSurface && run.workshopUnlocked;
    this.workshop.tint = run.nearWorkshop ? 0xffedbc : 0xd2c3ad;
    this.pylon.visible = onSurface && run.expedition.drill;
    this.pylon.tint = run.power >= 3 ? 0xffffff : 0x736f65;
    for (const [slot,sprite] of this.depotSprites.entries()) {
      const repaired = (run.expedition.restored & (1 << slot)) !== 0;
      sprite.visible = sprite.y >= camera && sprite.y - sprite.height < camera + height;
      sprite.texture = repaired ? this.restored : this.ruined;
      sprite.tint = run.nearbyDepot === slot ? 0xffe4b6 : repaired ? 0xe8d7b8 : 0x9c9990;
      this.depotPylons[slot].visible = sprite.visible && repaired;
      this.depotPylons[slot].tint = 0xffe1ab;
    }
    if (!onSurface) return;
    const minerX = (actor.x + .5) * MINE_CELL;
    for (const plant of this.plants) {
      const wind = motion ? Math.sin(now / 1150 + plant.phase) : 0;
      const distance = Math.abs(plant.x - minerX);
      const bend = motion && actor.y > -1.45 && actor.y < .1 ? Math.max(0,1 - distance / 64) : 0;
      plant.sprite.rotation = wind * (plant.species === 8 ? .015 : .045) + bend * .12 * run.facing;
      if (plant.species === 0) {
        const frame = bend > .55 ? 2 : bend > .22 ? 1 : wind > .72 ? 3 : 0;
        plant.sprite.texture = this.grass[frame];
        plant.sprite.scale.set(plant.height / plant.sprite.texture.height);
      }
    }
    this.mist.forEach((cloud,i) => { cloud.x = (i ? 1140 : 465) + (motion ? Math.sin(now / 8800 + i * 2) * 150 : 0); });
    const flight = (now / 1000 + 2) % 34;
    this.bird.visible = motion && flight < 9;
    if (this.bird.visible) {
      const reverse = Math.floor((now / 1000 + 2) / 34) % 2 === 1;
      this.bird.texture = this.birds[flight < 1.5 || flight > 6.8 ? 7 : Math.floor(flight * 9) % 7];
      this.bird.scale.set(reverse ? -.105 : .105,.105);
      const distance = flight / 9 * 1700 - 85;
      this.bird.position.set(reverse ? 1536 - distance : distance,-158 + Math.sin(flight * .53) * 19);
    }
  }

  paintClimber(avatar: Sprite, actor: Point, run: Run, motion: boolean) {
    // The upper hand stays on the rope while the lower hand and boots cycle.
    // Indexing by vertical travel naturally reverses the gait on descent.
    const phase = motion ? ((Math.floor(actor.y * 4.4) % 6) + 6) % 6 : 0;
    const [frame, handX, handY] = climbFrames[phase];
    avatar.texture = this.climb[phase];
    avatar.label = `climb-${phase}`;
    avatar.anchor.set((handX - frame[0]) / frame[2], (handY - frame[1]) / frame[3]);
    avatar.position.set((actor.x + .5) * MINE_CELL,(actor.y + .09) * MINE_CELL);
    avatar.scale.set(run.facing * .105,.105);
  }

  paintDrill(avatar: Sprite, actor: Point, run: Run, now: number, motion: boolean) {
    const target = run.drilling && run.beamX !== null && run.beamY !== null ? {x:run.beamX,y:run.beamY} : null;
    const pose = target ? target.y > run.y ? 2 : target.y < run.y ? 3 : 1 : 0;
    const layout = drillFrames[pose];
    const [x,y,w,h] = layout.frame;
    const facing = target && target.x !== run.x ? Math.sign(target.x - run.x) : run.facing;
    const scale = .117;
    const foot = {x:(actor.x + .5) * MINE_CELL,y:(actor.y + 1) * MINE_CELL - 1};
    const point = ([x,y]: readonly [number,number]) => ({
      x:foot.x + (x - layout.foot[0]) * scale * facing,
      y:foot.y + (y - layout.foot[1]) * scale,
    });
    avatar.texture = this.miners[pose];
    avatar.label = `drill-${pose}`;
    avatar.anchor.set((layout.foot[0] - x) / w,(layout.foot[1] - y) / h);
    avatar.scale.set(scale * facing,scale);
    avatar.position.set(foot.x,foot.y);

    const meter = point(layout.gauge);
    this.gauge.position.set(meter.x,meter.y);
    this.gauge.rotation = layout.angle * facing;
    const fraction = run.expedition.energy / run.expedition.capacity;
    const active = Math.ceil(fraction * 4);
    this.gauge.roundRect(-9, -3.4, 18, 6.8, 1.35).fill(0x2b241e).stroke({width:.6,color:0xa67b42});
    for (let index = 0; index < 4; index++) {
      const isLive = index < active;
      const color = isLive ? run.charging ? 0xa3f4d7 : fraction < .22 ? 0xff9470 : 0xffcb72 : 0x514236;
      this.gauge.roundRect(-8 + index * 4.1,-2.4,3.05,4.8,.55).fill(color);
    }
    if (!target) return;
    const emitter = point(layout.emitter);
    const tx = (target.x + .5) * MINE_CELL, ty = (target.y + .5) * MINE_CELL;
    const dx = tx - emitter.x, dy = ty - emitter.y;
    const distance = Math.hypot(dx,dy);
    this.beam.visible = this.impact.visible = true;
    this.beam.texture = this.effects[distance < 52 ? 0 : 1];
    this.beam.position.set(emitter.x,emitter.y);
    this.beam.rotation = Math.atan2(dy,dx);
    this.beam.width = distance;
    this.beam.height = motion ? 8 + Math.sin(now / 40) * 2.3 : 8;
    this.impact.position.set(tx,ty);
    this.impact.scale.set(motion ? .105 + Math.sin(now / 57) * .02 : .105);
    this.impact.alpha = .84;
  }

  beginEffects(run: Run, actor: Point, now: number, motion: boolean) {
    this.beam.visible = this.impact.visible = false;
    this.gauge.clear();
    this.sparks.clear();
    this.pulse.visible = run.charging;
    if (run.charging) {
      this.pulse.position.set((actor.x + .5) * MINE_CELL,(actor.y + .57) * MINE_CELL);
      this.pulse.scale.set(motion ? .28 + Math.sin(now / 187) * .045 : .27);
      this.pulse.alpha = .44;
    }
  }

  glint(x: number, y: number, strength: number) {
    this.sparks.moveTo(x - 3,y).lineTo(x + 3,y).moveTo(x,y - 2.5).lineTo(x,y + 2.5)
      .stroke({width:1,color:0xd0d3ea,alpha:strength});
  }
}
