import {Container, Graphics, ImageSource, Rectangle, Sprite, Texture} from 'pixi.js';
import type {Frame} from './art';
import {birdFrames, climbFrames, drillEffects, drillFrames, stationFrames, vegetationFrames} from './expeditionArt';
import {depthRegion} from './depthArt';
import {industrialBuildings,industrialRegion} from './industrialArt';
import type {Catalog, Run} from './protocol';

export const MINE_CELL = 48;
type Point = {x: number; y: number};
type Plant = {sprite:Sprite; x:number; phase:number; species:number; bend:number};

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
  private depotArt: [Texture,Texture][] = [];
  private depotAnchors: [readonly [number,number],readonly [number,number]][] = [];
  private grass: {texture:Texture;anchor:readonly [number,number]}[];
  private lastWeather = 0;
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
    const [bird, climb, drill, plant, station, buildings, newPlants, depthStructures] = sources;
    this.birds = birdFrames.map(frame => cropTexture(bird, frame));
    this.bird = new Sprite(this.birds[0]);
    this.bird.anchor.set(.63,.62);
    this.bird.alpha = .72;
    this.weather.addChild(this.bird);
    this.climb = climbFrames.map(([frame]) => cropTexture(climb,frame));
    this.miners = drillFrames.map(({frame}) => cropTexture(drill,frame));
    this.effects = drillEffects.map(frame => cropTexture(drill,frame));
    const vegetation = vegetationFrames.map(frame => cropTexture(plant,frame));
    const flora = (id:string) => {
      const {frame,anchor} = industrialRegion('vegetation-v3.png',id);
      return {texture:cropTexture(newPlants,frame),anchor};
    };
    this.grass = ['grass_idle','grass_bend_right','grass_bend_right_max','grass_bend_left'].map(flora);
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
    const trunk = flora('spruce_trunk'), crown = flora('spruce_crown'), branch = flora('spruce_upper_branch');
    const flowers = flora('wildflowers');
    for (const [index,x] of [54,249,555,1120,1453].entries()) {
      const scale = .24 + index % 3*.021;
      const tree = this.sprite(trunk.texture,x,0,trunk.texture.height*scale,this.weather);
      tree.anchor.set(...trunk.anchor);
      const leaves = this.sprite(crown.texture,x,-26,crown.texture.height*scale,this.weather);
      leaves.anchor.set(...crown.anchor);
      const tip = this.sprite(branch.texture,x + 6,-51,branch.texture.height*scale*.74,this.weather);
      tip.anchor.set(...branch.anchor);
      for (const [offset,sprite] of [leaves,tip].entries()) {
        sprite.tint = 0xc6c7af;
        this.plants.push({sprite,x,phase:index+offset*1.96,species:8,bend:0});
      }
    }
    for (let x = 18; x < catalog.width * MINE_CELL; x += 37 + Math.abs(Math.sin(x * 1.27)) * 18) {
      if (Math.abs(x - 15.5 * MINE_CELL) < 27) continue;
      const species = Math.floor(x * .19) % 7 < 5 ? 0 : 4;
      const height = 15 + Math.abs(Math.sin(x * .83)) * 18;
      const asset = species === 0 ? this.grass[0] : flowers;
      const sprite = this.sprite(asset.texture,x,.5,height,this.foreground);
      sprite.anchor.set(...asset.anchor);
      sprite.alpha = .93;
      sprite.tint = 0xe2d6b0;
      this.plants.push({sprite,x,phase:x*.04,species,bend:0});
    }
    const charger = cropTexture(station,stationFrames.pylon);
    const studio = industrialRegion('buildings.png','workshop');
    this.workshop = this.sprite(cropTexture(buildings,studio.frame),(catalog.workshopX+.5)*MINE_CELL,0,101,this.stations);
    this.workshop.anchor.set(...studio.anchor);
    this.pylon = this.sprite(charger,17.1*MINE_CELL,0,67,this.stations);
    for (const [slot,depot] of catalog.depots.entries()) {
      const base = slot === 3 ? depthRegion('depths-structures.png','lab_ruined') : industrialRegion('buildings.png',industrialBuildings[`depot${slot}`]);
      const fixed = slot === 3 ? depthRegion('depths-structures.png','lab_repaired') : industrialRegion('buildings.png',industrialBuildings[`depot${slot}ready`]);
      const source = slot === 3 ? depthStructures : buildings;
      const ruined = cropTexture(source,base.frame), restored = cropTexture(source,fixed.frame);
      this.depotArt.push([ruined,restored]);
      this.depotAnchors.push([base.anchor,fixed.anchor]);
      const x = (depot.x-1)*MINE_CELL, y = (depot.y+1)*MINE_CELL;
      const deck = new Graphics().roundRect(x+1,y-2,3*MINE_CELL-2,7,2).fill(0x4d3b2b)
        .moveTo(x+3,y-1).lineTo(x+3*MINE_CELL-3,y-1).stroke({color:0x8a6e4f,width:1});
      this.stations.addChild(deck);
      const stationBody = this.sprite(ruined,(depot.x+.5)*MINE_CELL,y,96,this.stations);
      stationBody.anchor.set(...base.anchor);
      this.depotSprites.push(stationBody);
      const thermal = depthRegion('depths-structures.png','thermal_charger');
      const pylon = this.sprite(slot === 3 ? cropTexture(depthStructures,thermal.frame) : charger,(depot.x+1.65)*MINE_CELL,y,62,this.stations);
      if (slot === 3) pylon.anchor.set(...thermal.anchor);
      this.depotPylons.push(pylon);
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
      const stage = Number(repaired);
      sprite.texture = this.depotArt[slot][stage];
      sprite.anchor.set(...this.depotAnchors[slot][stage]);
      sprite.scale.set(96/sprite.texture.height);
      sprite.tint = run.nearbyDepot === slot ? 0xffe4b6 : repaired ? 0xe8d7b8 : 0x9c9990;
      this.depotPylons[slot].visible = sprite.visible && repaired;
      this.depotPylons[slot].tint = 0xffe1ab;
    }
    if (!onSurface) return;
    const minerX = (actor.x+.5)*MINE_CELL;
    const dt = Math.min(66,now-(this.lastWeather || now));
    this.lastWeather = now;
    for (const plant of this.plants) {
      const wind = motion ? Math.sin(now/1150+plant.phase) : 0;
      const distance = Math.abs(plant.x-minerX);
      const bend = motion && actor.y > -1.45 && actor.y < .1 ? Math.max(0,1-distance/64)*run.facing : 0;
      plant.bend = motion ? plant.bend+(bend-plant.bend)*(1-Math.exp(-dt/(bend ? 74 : 160))) : 0;
      plant.sprite.rotation = plant.species === 8 ? wind*.015 : plant.species === 4 ? wind*.042+plant.bend*.16 : 0;
      if (plant.species === 0) {
        const index = plant.bend < -.22 ? 3 : plant.bend > .62 ? 2 : plant.bend > .22 ? 1 : 0;
        const frame = this.grass[index];
        plant.sprite.texture = frame.texture;
        plant.sprite.anchor.set(...frame.anchor);
        plant.sprite.skew.x = wind*.024 + plant.bend*.12;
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
    this.beam.tint = run.depths.focus ? 0x92fff3 : 0xffffff;
    this.impact.tint = run.depths.focus ? 0xaaffdf : 0xffffff;
    this.beam.height = (run.depths.focus ? 11 : 8) + (motion ? Math.sin(now/40)*2.3 : 0);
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
