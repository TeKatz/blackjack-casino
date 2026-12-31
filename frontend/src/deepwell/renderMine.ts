import {MineLighting,type Light} from './mineLighting';
import {qolRegion} from './qolArt';
import {Application, CanvasSource, Container, Graphics, ImageSource, Rectangle, Sprite, Texture} from 'pixi.js';
import {art, minerFrames, objectFrames} from './art';
import {ExpeditionScene, MINE_CELL} from './expeditionScene';
import {deepRock, expeditionArt} from './expeditionArt';
import type {Frame, MinerPose, ObjectArt} from './art';
import {DepthsScene} from './depthsScene';
import {depthRegion,depthsFolder,depthTerrain} from './depthArt';
import {IndustryScene} from './industryScene';
import {industrialBuildings,industrialFolder,industrialRegion,industrialTerrain} from './industrialArt';
import type {Catalog, Run, Terrain} from './protocol';

export type Site = 'shop' | 'furnace' | 'workshop' | `depot${number}` | `plant:${string}` | 'lift' | 'core' | number;
type Point = {x: number; y: number};
const CELL = MINE_CELL;
const CHUNK = 5;
const ROCKS = ['d', 's', 'h', 'c', 'u', 'i', '*', 'm', ...deepRock, ...Object.keys(industrialTerrain), ...Object.keys(depthTerrain)];
const rockDust: Record<string, number> = {d: 0xc59264, m: 0xa4a370, s: 0xaaa393, h: 0x9c92a8, c: 0x8c8078, u: 0xea9d68, i: 0xbec5c7, '*': 0xffd27d};

function noise(x: number, y: number, salt: number) {
  let n = Math.imul(x + 17, 374761393) ^ Math.imul(y + 83, 668265263) ^ Math.imul(salt + 31, 2246822519);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function bitmap(url: string) {
  const img = new Image();
  img.src = url;
  return img.decode().then(() => img);
}

function texture(image: ImageSource, [x, y, width, height]: Frame) {
  return new Texture({source: image, frame: new Rectangle(x, y, width, height)});
}

function surface(width: number, height: number) {
  const bitmap = document.createElement('canvas');
  bitmap.width = width;
  bitmap.height = height;
  const context = bitmap.getContext('2d');
  if (!context) throw new Error('Deepwell texture canvas is unavailable');
  return {bitmap, context};
}

function canvasTexture(bitmap: HTMLCanvasElement) {
  return new Texture({source: new CanvasSource({resource: bitmap})});
}

export class MineRenderer {
  private app = new Application();
  private world = new Container();
  private backdrop = new Container();
  private ground = new Container();
  private buildings = new Container();
  private effects = new Graphics();
  private cables = new Graphics();
  private lighting?:MineLighting;
  private relics = new Map<string,Sprite>();
  private improvedPanel?:Texture;
  private furnaceRunning = false;
  private avatar = new Sprite();
  private walls: Sprite[] = [];
  private patterns: HTMLCanvasElement[] = [];
  private objects: Partial<Record<ObjectArt, Texture>> = {};
  private poses: Partial<Record<MinerPose, Texture>> = {};
  private sites = new Map<Site, Sprite>();
  private chunks = new Map<number, Sprite>();
  private images: ImageSource[] = [];
  private expansion?: ExpeditionScene;
  private industry?: IndustryScene;
  private depths?: DepthsScene;
  private ropeEffectAt = 0;
  private wallArt:Texture[] = [];
  private sizeObserver?: ResizeObserver;
  private raf = 0;
  private ready = false;
  private disposed = false;
  private run: Run | null = null;
  private terrain: Terrain | null = null;
  private removed = new Set<number>();
  private ropes = new Set<number>();
  private particles: {x: number; y: number; time: number; color: number}[] = [];
  private viewportWidth = 1;
  private viewportHeight = 1;
  private scale = 1;
  private camera = 0;
  private from = {x: 0, y: 0};
  private actor = {x: 0, y: 0};
  private stepTime = 0;
  private lastFrame = 0;
  private lastStep = {x: 0, y: 0};
  private cursor: Point | null = null;
  private dirty = true;
  private suspended = false;
  private intro?:{started:number;complete:()=>void};
  private cachedRopes = '';

  constructor(private canvas: HTMLCanvasElement, private catalog: Catalog, private motion: boolean) {}

  async start() {
    const [objects, miner, scenery, rock, deep, bird, climb, drill, plants, stations, buildings, machines, strata, flora, depthStructures, depthRocks, depthItems, liftArt, relicArt] = await Promise.all([
      bitmap(art.objects), bitmap(art.miner), bitmap(art.scenery), bitmap(art.terrain), bitmap(expeditionArt.rock),
      bitmap(expeditionArt.birds), bitmap(expeditionArt.climb), bitmap(expeditionArt.drill), bitmap(expeditionArt.plants), bitmap(expeditionArt.station),
      ...['buildings.png','industrial-machines.png','industrial-terrain.png','vegetation-v3.png'].map(name=>bitmap(industrialFolder+name)),
      bitmap(depthsFolder+'depths-structures.png'),bitmap(depthsFolder+'depths-terrain.png'),bitmap(depthsFolder+'depths-items.png'),bitmap('/deepwell/art/lift-structures.png'),bitmap('/deepwell/art/relics-equipment.png'),
    ]);
    const vegetation = await this.matteFlora(flora);
    if (this.disposed) {vegetation.close();return;}
    await this.app.init({
      canvas: this.canvas, preference: 'webgl', autoStart: false,
      antialias: true, background: 0x111817, resolution: Math.min(1.75, devicePixelRatio), autoDensity: false,
    });
    if (this.disposed) { vegetation.close(); this.destroy(); return; }
    this.ready = true;
    const objectSource = new ImageSource({resource: objects});
    const minerSource = new ImageSource({resource: miner});
    const scenerySource = new ImageSource({resource: scenery});
    const expansionSources = [bird,climb,drill,plants,stations].map(resource => new ImageSource({resource}));
    const [buildingSource,machineSource,strataSource,floraSource] = [
      new ImageSource({resource:buildings}),new ImageSource({resource:machines}),new ImageSource({resource:strata}),
      new ImageSource({resource:vegetation}),
    ];
    const depthSource = new ImageSource({resource:depthStructures}), newRockSource = new ImageSource({resource:depthRocks}), depthItemSource = new ImageSource({resource:depthItems});
    const liftSource = new ImageSource({resource:liftArt}), relicSource = new ImageSource({resource:relicArt});
    this.images = [liftSource,relicSource,objectSource,minerSource,scenerySource,...expansionSources,buildingSource,machineSource,strataSource,floraSource,depthSource,newRockSource,depthItemSource];
    this.expansion = new ExpeditionScene(this.catalog,[...expansionSources,buildingSource,floraSource,depthSource]);
    this.depths = new DepthsScene(this.catalog,depthSource,depthItemSource);
    this.industry = new IndustryScene(this.catalog,liftSource,machineSource);
    for (const id of Object.keys(objectFrames) as ObjectArt[]) this.objects[id] = texture(objectSource, objectFrames[id]);
    for (const id of Object.keys(minerFrames) as MinerPose[]) this.poses[id] = texture(minerSource, minerFrames[id][0]);
    this.patterns = ROCKS.map((id,i)=> Object.hasOwn(depthTerrain,id)
      ? this.rockPattern(depthRocks,0,depthRegion('depths-terrain.png',depthTerrain[id]).frame)
      : Object.hasOwn(industrialTerrain,id)
      ? this.rockPattern(strata,0,industrialRegion('industrial-terrain.png',industrialTerrain[id]).frame)
      : this.rockPattern(i<8?rock:deep,i%8));

    const wall = texture(scenerySource, [0, 444, scenery.width, scenery.height - 444]);
    this.wallArt = [wall,...['deep_cave_backdrop','oil_cave_backdrop']
      .map(id=>texture(strataSource,industrialRegion('industrial-terrain.png',id).frame))];
    for (let i = 0; i < 9; i++) {
      const plane = new Sprite(wall);
      plane.width = this.catalog.width * CELL;
      plane.height = 383;
      plane.tint = 0xb1c0b6;
      this.walls.push(plane);
      this.backdrop.addChild(plane);
    }
    this.wallArt.push(...['crystal_cave_backdrop','thermal_cave_backdrop','core_cave_backdrop']
      .map(id=>texture(newRockSource,depthRegion('depths-terrain.png',id).frame)));
    const sky = new Sprite(texture(scenerySource, [0, 0, scenery.width, 443]));
    sky.anchor.set(0, 1);
    sky.width = this.catalog.width * CELL;
    sky.height = 310;
    this.backdrop.addChild(sky, this.expansion.weather);
    this.lighting = new MineLighting(CELL,this.catalog.width,(x,y)=>this.tile(x,y) !== '.');
    this.world.addChild(this.backdrop, this.ground, this.cables, this.buildings, this.expansion.stations, this.industry.layer, this.depths.structures);
    for (const id of ['lanternHeartBlock','surveyRelicBlock']) {
      const sprite = new Sprite(texture(relicSource,qolRegion('relics-equipment.png',id).frame));
      sprite.width = sprite.height = CELL;
      sprite.visible = false;
      this.relics.set(id,sprite);
      this.world.addChild(sprite);
    }
    this.improvedPanel = texture(relicSource,qolRegion('relics-equipment.png','solarUpgraded').frame);
    this.world.addChild(this.lighting.sprite, this.avatar, this.effects, this.expansion.foreground, this.expansion.working, this.depths.light);
    this.app.stage.addChild(this.world);

    const post = industrialRegion('buildings.png',industrialBuildings.shop);
    const shop = new Sprite(texture(buildingSource,post.frame));
    shop.anchor.set(...post.anchor);
    shop.position.set((this.catalog.shopX+.5)*CELL,2);
    shop.scale.set(151/post.frame[3]);
    this.sites.set('shop',shop);
    this.buildings.addChild(shop);
    this.building('winch', null, 15, 130);
    this.building('furnace', 'furnace', this.catalog.furnaceX, 119);
    this.catalog.solarX.forEach((x, slot) => this.building('solar', slot, x, 85));
    this.sizeObserver = new ResizeObserver(this.resize);
    this.sizeObserver.observe(this.canvas);
    this.resize();
    if (this.run) this.camera = this.cameraGoal(this.run.y);
    this.raf = requestAnimationFrame(this.paint);
  }

  private building(id: ObjectArt, site: Site | null, x: number, height: number) {
    const sprite = new Sprite(this.objects[id]);
    sprite.anchor.set(.5, 1);
    sprite.position.set((x + .5) * CELL, 3);
    const frame = objectFrames[id];
    sprite.height = height;
    sprite.width = height * frame[2] / frame[3];
    sprite.label = id;
    this.buildings.addChild(sprite);
    if (site !== null) this.sites.set(site, sprite);
  }

  playIntro(complete:()=>void) { this.intro = {started:0,complete}; this.dirty = true; }
  skipIntro() { this.intro = undefined; this.dirty = true; }

  setMotion(motion:boolean,suspended = false) { this.motion = motion; this.suspended = suspended; this.dirty = true; }

  update(run: Run, terrain: Terrain) {
    const prior = this.run;
    if (prior?.toolAim?.error !== run.toolAim?.error || prior?.toolAim?.x !== run.toolAim?.x || prior?.toolAim?.y !== run.toolAim?.y
      || prior?.qol.shaftGuide !== run.qol.shaftGuide || prior?.qol.solarUpgrades !== run.qol.solarUpgrades) this.dirty = true;
    const now = performance.now();
    if (!prior || Math.abs(prior.x - run.x) + Math.abs(prior.y - run.y) > 3) {
      this.from = this.actor = {x: run.x, y: run.y};
      this.camera = this.cameraGoal(run.y);
      this.lastStep = {x: 0, y: 0};
      this.dirty = true;
    } else if (prior.x !== run.x || prior.y !== run.y) {
      this.from = {...this.actor};
      this.stepTime = now;
      this.lastStep = {x: run.x - prior.x, y: run.y - prior.y};
      this.dirty = true;
    }
    if (prior?.industry.works !== run.industry.works) this.dropChunk(0);
    if (terrain !== this.terrain || prior?.industry.works !== run.industry.works
      || prior?.expedition.calibrated !== run.expedition.calibrated || prior?.depths.focus !== run.depths.focus
      || prior?.expedition.restored !== run.expedition.restored) this.lighting?.invalidate();
    if (terrain !== this.terrain) {
      const removed = new Set(terrain.removed);
      const invalidate = (cell: number) => {
        const y = Math.floor(cell / this.catalog.width) - 1;
        for (const row of [y - 1, y, y + 1]) this.dropChunk(Math.floor(row / CHUNK));
        if (prior && this.motion && removed.has(cell)) {
          const x = cell % this.catalog.width;
          if (Math.abs(run.y - y) < 4)
            this.particles.push({x, y, time: now, color: rockDust[this.catalog.rows[y]?.[x]] ?? 0xd1aa76});
        }
      };
      for (const cell of this.removed) if (!removed.has(cell)) invalidate(cell);
      for (const cell of removed) if (!this.removed.has(cell)) invalidate(cell);
      this.terrain = terrain;
      this.cachedRopes = '';
      this.removed = removed;
      this.ropes = new Set(terrain.ropes);
      this.dirty = true;
    }
    if (prior?.facing !== run.facing || prior?.digProgress !== run.digProgress ||
        prior?.digX !== run.digX || prior?.digY !== run.digY || prior?.furnace !== run.furnace ||
        prior?.power !== run.power || prior?.job?.recipe !== run.job?.recipe ||
        prior?.smelterStorageBlocked !== run.smelterStorageBlocked ||
        prior?.expedition !== run.expedition && (prior?.expedition.energy !== run.expedition.energy ||
          prior?.expedition.equipped !== run.expedition.equipped || prior?.expedition.restored !== run.expedition.restored)
        || prior?.charging !== run.charging || prior?.drilling !== run.drilling ||
        run.solar.some((panel, i) => panel !== prior?.solar[i])) this.dirty = true;
    if (prior?.expedition.calibrated !== run.expedition.calibrated)
      for (const index of this.chunks.keys()) if ((index+1)*CHUNK >= this.catalog.previousHeight) this.dropChunk(index);
    if (JSON.stringify(prior?.industry.installed) !== JSON.stringify(run.industry.installed)
      || JSON.stringify(prior?.industry.plants) !== JSON.stringify(run.industry.plants)
      || JSON.stringify(prior?.industry.plantStatus) !== JSON.stringify(run.industry.plantStatus)
      || prior?.industry.generatedPower !== run.industry.generatedPower || prior?.industry.riding !== run.industry.riding
      || prior?.nearbyPlant !== run.nearbyPlant || prior?.nearbyLift !== run.nearbyLift) this.dirty = true;
    if (prior?.depths.focus !== run.depths.focus || (prior?.expedition.restored ?? 0) !== run.expedition.restored)
      for (const index of this.chunks.keys()) if ((index+1)*CHUNK >= this.catalog.crystalStart) this.dropChunk(index);
    if (prior?.ropeAim?.placeError !== run.ropeAim?.placeError || prior?.ropeAim?.removeError !== run.ropeAim?.removeError
      || prior?.ropeAim?.x !== run.ropeAim?.x || prior?.ropeAim?.y !== run.ropeAim?.y || prior?.ropeMode !== run.ropeMode
      || prior?.depths.activated !== run.depths.activated || prior?.depths.modules !== run.depths.modules
      || prior?.corePowered !== run.corePowered || prior?.depths.activationTicks !== run.depths.activationTicks
      || prior?.goal !== run.goal) this.dirty = true;
    if (run.ropeEffect && run.ropeEffect.revision !== prior?.ropeEffect?.revision) {this.ropeEffectAt = now;this.dirty = true;}
    this.run = run;
  }

  point(clientX: number, clientY: number): Point | null {
    const bounds = this.canvas.getBoundingClientRect();
    const x = Math.floor((clientX - bounds.left) / this.scale / CELL);
    const y = Math.floor(((clientY - bounds.top) / this.scale + this.camera) / CELL);
    if (x < 0 || x >= this.catalog.width || y < this.catalog.surface || y >= this.catalog.height) return null;
    return {x, y};
  }

  scan(point:Point) {
    const run = this.run;
    if (!run?.qol.scanner || point.y < 0 || point.y*CELL >= this.camera + this.viewportHeight/this.scale
      || (point.y+1)*CELL <= this.camera
      || point.y>=this.catalog.previousHeight && !run.expedition.calibrated
      || point.y>=this.catalog.crystalStart && !run.depths.focus
      || point.y>=this.catalog.thermalStart && (run.expedition.restored & 8)===0) return null;
    const tile = this.tile(point.x,point.y);
    const material = this.catalog.materials.find(item=>item.tile===tile);
    if (!material) return null;
    return {id: material.id, tool: 'CDH'.includes(tile) ? 'focusII' : 'bgonjv'.includes(tile) ? 'drill' : 'pick'};
  }

  siteAt(clientX: number, clientY: number): Site | null {
    if (!this.run) return null;
    const bounds = this.canvas.getBoundingClientRect();
    const x = (clientX - bounds.left) / this.scale;
    const y = (clientY - bounds.top) / this.scale + this.camera;
    if (this.depths?.hit(this.run,x,y)) return 'core';
    const industrySite = this.industry?.siteAt(this.run,x,y);
    if (industrySite) return industrySite;
    const expansionSite = this.expansion?.siteAt(this.run,x,y);
    if (expansionSite) return expansionSite;
    if (!this.run.atStation) return null;
    for (const [id, sprite] of this.sites) {
      if (this.isNearby(id, this.run) && Math.abs(x - sprite.x) <= sprite.width / 2 &&
          y <= 1 && y >= -sprite.height) return id === 'furnace' && this.run.nearbyPlant === 'industrialFurnace' ? 'plant:industrialFurnace' : id;
    }
    return null;
  }

  target(point: Point | null) {
    if (this.cursor?.x === point?.x && this.cursor?.y === point?.y) return;
    this.cursor = point;
    this.dirty = true;
  }

  dispose() {
    this.disposed = true;
    this.sizeObserver?.disconnect();
    cancelAnimationFrame(this.raf);
    if (this.ready) this.destroy();
  }

  private destroy() {
    for (const index of this.chunks.keys()) this.dropChunk(index);
    const lightingTexture = this.lighting?.sprite.texture;
    this.app.destroy(false, {children: true});
    lightingTexture?.destroy(true);
    for (const entry of this.images) entry.destroy();
  }

  private resize = () => {
    const bounds = this.canvas.getBoundingClientRect();
    this.viewportWidth = Math.max(1, Math.round(bounds.width));
    this.viewportHeight = Math.max(1, Math.round(bounds.height));
    this.scale = this.viewportWidth / (this.catalog.width * CELL);
    this.app.renderer.resize(this.viewportWidth, this.viewportHeight, Math.min(1.75, devicePixelRatio));
    this.dirty = true;
  };

  private cameraGoal(y: number) {
    const height = this.viewportHeight / this.scale;
    const top = this.catalog.surface * CELL;
    return Math.max(top, Math.min(Math.max(top, this.catalog.height * CELL - height), (y + .55) * CELL - height * .44));
  }

  private async matteFlora(source:HTMLImageElement) {
    const {bitmap,context} = surface(source.width,source.height);
    context.drawImage(source,0,0);
    const image = context.getImageData(0,0,source.width,source.height);
    for (let i=0;i<image.data.length;i+=4) {
      const alpha = image.data[i+3];
      if (alpha > 0 && alpha < 95) image.data[i+3] = Math.round(alpha*Math.max(0,(alpha-20)/75));
    }
    context.putImageData(image,0,0);
    return createImageBitmap(bitmap);
  }

  private rockPattern(sheet: HTMLImageElement, index: number, region?:Frame) {
    const dimension = 304;
    const {bitmap, context} = surface(dimension * 2, dimension * 2);
    const startX = Math.round(index % 4 * sheet.width / 4);
    const [x,y,width,height] = region ?? [startX,index<4?0:444,
      Math.round((index%4+1)*sheet.width/4)-startX,index<4?443:sheet.height-444];
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 2; col++) {
        context.setTransform(col ? -1 : 1, 0, 0, row ? -1 : 1, col ? dimension * 2 : 0, row ? dimension * 2 : 0);
        context.drawImage(sheet, x + 2, y + 2, width - 4, height - 4, 0, 0, dimension, dimension);
      }
    }
    return bitmap;
  }

  private tile(x: number, y: number) {
    if (x === this.catalog.shaftX && y === 0 && this.run?.industry.works) return '.';
    if (x < 0 || x >= this.catalog.width || y < 0 || y >= this.catalog.height) return '.';
    if (y >= this.catalog.crystalStart && (!this.run?.depths.focus || y >= this.catalog.thermalStart && (this.run.expedition.restored & 8) === 0)) return 'C';
    if (y >= this.catalog.previousHeight && !this.run?.expedition.calibrated) return 'n';
    return this.removed.has((y + 1) * this.catalog.width + x) ? '.' : this.catalog.rows[y][x];
  }

  private material(x: number, y: number) {
    const tile = this.tile(x, y);
    return y === 0 && tile === 'd' ? 'm' : tile;
  }

  private dropChunk(index: number) {
    const chunk = this.chunks.get(index);
    if (!chunk) return;
    this.ground.removeChild(chunk);
    chunk.destroy({texture: true, textureSource: true});
    this.chunks.delete(index);
  }

  private chunk(index: number) {
    if (this.chunks.has(index)) return;
    const offset = index * CHUNK * CELL;
    const {bitmap, context} = surface(this.catalog.width * CELL, CHUNK * CELL);
    const base = new Path2D();
    const paths = ROCKS.map(() => new Path2D());
    const rims = new Path2D();
    // Material seams can cross logical row edges. Draw the neighbouring rows into
    // the clipped bitmap so the shared curve keeps its coverage at strip boundaries.
    for (let row = -1; row <= CHUNK; row++) {
      const y = index * CHUNK + row;
      for (let x = 0; x < this.catalog.width; x++) {
        const material = ROCKS.indexOf(this.material(x, y));
        if (material < 0) continue;
        const bounds = this.outline(x, y, row);
        base.addPath(bounds.rock);
        paths[material].addPath(bounds.rock);
        rims.addPath(bounds.rim);
      }
    }
    const shade = context.createLinearGradient(0, -offset, 0, this.catalog.height * CELL - offset);
    shade.addColorStop(0, 'rgba(21,18,17,.10)');
    shade.addColorStop(1, 'rgba(21,18,17,.24)');
    const foundation = context.createPattern(this.patterns[1], 'repeat');
    if (foundation) {
      foundation.setTransform(new DOMMatrix().translate(113, -offset));
      context.fillStyle = foundation;
      context.fill(base);
    }
    paths.forEach((shape, i) => {
      const pattern = context.createPattern(this.patterns[i], 'repeat');
      if (!pattern) return;
      pattern.setTransform(new DOMMatrix().translate(i * 113, -offset + i * 83));
      context.fillStyle = pattern;
      context.fill(shape);
    });
    context.fillStyle = shade;
    context.fill(base);
    context.save();
    context.clip(base);
    context.strokeStyle = 'rgba(9,12,12,.68)';
    context.lineWidth = 8;
    context.stroke(rims);
    context.strokeStyle = 'rgba(217,169,105,.46)';
    context.lineWidth = 2;
    context.stroke(rims);
    context.restore();

    const sprite = new Sprite(canvasTexture(bitmap));
    sprite.y = offset;
    this.ground.addChild(sprite);
    this.chunks.set(index, sprite);
  }

  private outline(x: number, y: number, row: number) {
    const rock = new Path2D(), rim = new Path2D();
    const px = x * CELL, py = row * CELL;
    const neighbors = [this.material(x, y - 1), this.material(x + 1, y), this.material(x, y + 1), this.material(x - 1, y)];
    const center = this.material(x, y);
    const vertices = [[0, 0], [CELL, 0], [CELL, CELL], [0, CELL], [0, 0]];
    for (let edge = 0; edge < 4; edge++) {
      const [x0, y0] = vertices[edge], [x1, y1] = vertices[edge + 1];
      if (edge === 0) rock.moveTo(px + x0, py + y0);
      const exposed = neighbors[edge] === '.';
      if (exposed) rim.moveTo(px + x0, py + y0);
      if (neighbors[edge] !== center) {
        const vertical = edge % 2 === 1;
        const seamX = edge === 1 ? x + 1 : x;
        const seamY = edge === 2 ? y + 1 : y;
        for (let i = 1; i < 5; i++) {
          const u = i / 5;
          const sample = edge >= 2 ? 5 - i : i;
          const waviness = (noise(seamX, seamY, (vertical ? 19 : 3) + sample) - .5) * 29;
          const inset = 2 + noise(x, y, edge * 7 + i) * (y === 0 && edge === 0 ? 5 : 12);
          const offset = edge === 0 && exposed ? 0 : exposed ? (edge === 1 || edge === 2 ? -inset : inset) : waviness;
          const bx = px + x0 + (x1 - x0) * u + (vertical ? offset : 0);
          const by = py + y0 + (y1 - y0) * u + (vertical ? 0 : offset);
          rock.lineTo(bx, by);
          if (exposed) rim.lineTo(bx, by);
        }
      }
      if (exposed) rim.lineTo(px + x1, py + y1);
      rock.lineTo(px + x1, py + y1);
    }
    rock.closePath();
    return {rock, rim};
  }

  private isNearby(id: Site, run: Run) {
    return id === 'shop' ? run.nearShop : id === 'furnace' ? run.nearFurnace : run.nearbySolar === id;
  }

  private pose(run: Run, now: number, stepping: boolean): MinerPose {
    if (run.industry.riding) return 'idle';
    const walking = stepping && this.lastStep.x !== 0;
    if (run.onRope && run.y >= 0 && !walking && run.digProgress === 0)
      return this.motion && stepping && Math.floor(now / 130) % 2 ? 'climb1' : 'climb0';
    if (!run.grounded && !run.onRope) return this.lastStep.y < 0 ? 'jump' : 'fall';
    if (run.digProgress > 0 && (!walking || run.digProgress > .72))
      return !this.motion || run.digProgress < .47 ? 'windup' : run.digProgress < .81 ? 'impact' : 'recovery';
    if (walking && this.motion) return (['walk0', 'walk1', 'walk2', 'walk3'] as const)[Math.floor(now / 94) % 4];
    return 'idle';
  }

  private paint = (now: number) => {
    this.raf = requestAnimationFrame(this.paint);
    const run = this.run;
    if (!run) return;
    const surfaceVisible = this.camera < 1 || run.y < 0;
    const glimmer = !surfaceVisible && Math.floor(now / 100) % 49 < 3;
    const plantAnimation = this.catalog.plants.some(plant => (plant.y+1)*CELL >= this.camera
      && (plant.y-2)*CELL <= this.camera+this.viewportHeight/this.scale
      && (plant.id === 'generator' ? run.industry.generatedPower > 0 : run.industry.plantStatus[plant.id] === 'running'));
    const ambient = this.motion && (surfaceVisible || run.digProgress > 0 || run.drilling || run.charging || glimmer || plantAnimation || run.industry.riding || run.corePowered || run.nearCore && run.depths.activated || run.relicHints.length > 0
      || this.ropeEffectAt > 0 && now-this.ropeEffectAt < 420);
    if (!this.intro && !this.dirty && !ambient && this.particles.length === 0) { this.lastFrame = now; return; }
    const dt = Math.min(50, now - (this.lastFrame || now));
    this.lastFrame = now;
    const duration = run.industry.riding ? 56 : this.lastStep.x ? 155 : 122;
    const blend = this.motion ? Math.min(1, (now - this.stepTime) / duration) : 1;
    this.actor = {x: this.from.x + (run.x - this.from.x) * blend, y: this.from.y + (run.y - this.from.y) * blend};
    const target = this.cameraGoal(this.actor.y);
    this.camera = !this.motion || Math.abs(this.camera - target) < .4 ? target : this.camera + (target - this.camera) * (1 - Math.exp(-dt / 122));
    const height = this.viewportHeight / this.scale;
    let zoom = 1, cinema = 0;
    if (this.intro) {
      if (!this.intro.started) this.intro.started = now;
      const progress = Math.min(1,(now-this.intro.started)/(this.motion ? 5100 : 550));
      const ease = progress*progress*(3-2*progress);
      if (this.motion) {
        zoom += (1-ease)*.19;
        cinema = (1-ease)*48;
      }
      if (progress===1) { const complete=this.intro.complete;this.skipIntro();complete(); }
    }
    this.world.scale.set(this.scale*zoom);
    this.world.x = -(zoom-1)*this.viewportWidth*(.18+.32*(1-cinema/48));
    this.world.y = -(this.camera-cinema)*this.scale*zoom;

    const first = Math.max(0, Math.floor(this.camera / CELL / CHUNK));
    const last = Math.min(Math.ceil(this.catalog.height / CHUNK) - 1, Math.floor((this.camera + height) / CELL / CHUNK));
    for (let i = first; i <= last; i++) this.chunk(i);
    for (const index of this.chunks.keys()) {
      if (index < first - 1 || index > last + 1) this.dropChunk(index);
      else this.chunks.get(index)!.visible = index >= first && index <= last;
    }
    const wallOrigin = Math.max(0, Math.floor(this.camera * .55 / 383) * 383 + this.camera * .45 - 383);
    this.walls.forEach((wall, i) => {
      const row = (wallOrigin+i*383)/CELL;
      wall.texture = this.wallArt[run.expedition.calibrated ? row>=280?5:row>=this.catalog.thermalStart?4:row>=this.catalog.crystalStart?3:row>=155?2:row>=this.catalog.previousHeight?1:0 : 0];
      wall.width = this.catalog.width*CELL;
      wall.anchor.y = i % 2 ? 1 : 0;
      wall.scale.y = (i % 2 ? -1 : 1) * 383 / wall.texture.height;
      wall.y = wallOrigin + i * 383;
    });

    this.drawRopes(first, last);
    this.depths?.update(run,this.camera,height,now,this.motion,this.suspended);
    this.buildings.visible = surfaceVisible;
    this.industry?.update(run,this.actor,this.camera,height,now,this.motion,this.suspended,y=>this.tile(this.catalog.shaftX,y)==='.');
    this.updateLighting(run,now,height);
    this.avatar.visible = true;
    const stepping = now - this.stepTime < duration + 45;
    this.expansion?.update(run,this.actor,this.camera,height,now,this.motion);
    this.expansion?.beginEffects(run,this.actor,now,this.motion);
    if (!run.industry.riding && this.expansion && (run.drilling || run.expedition.equipped && (run.charging || !stepping && run.grounded))) {
      this.expansion.paintDrill(this.avatar,this.actor,run,now,this.motion);
    } else if (!run.industry.riding && this.expansion && run.onRope && run.y >= 0 && run.digProgress === 0 && (!stepping || this.lastStep.x === 0)) {
      this.expansion.paintClimber(this.avatar,this.actor,run,this.motion);
    } else {
      const pose = this.pose(run, now, stepping);
      const [frame, ax, ay] = minerFrames[pose];
      this.avatar.texture = this.poses[pose]!;
      this.avatar.label = pose;
      this.avatar.anchor.set((ax - frame[0]) / frame[2], (ay - frame[1]) / frame[3]);
      this.avatar.scale.set(.135 * run.facing, .135);
      this.avatar.position.set((this.actor.x + .5) * CELL, (this.actor.y + 1) * CELL - 1);
    }
    if (this.motion && glimmer) {
      const cycle = Math.floor(now / 4900);
      for (let dy = -2; dy <= 2; dy++) {
        const y = run.y + dy;
        const x = run.x + Math.floor(noise(y,cycle,93) * 7) - 3;
        if ('uijvDH'.includes(this.tile(x,y))) {
          const opacity = Math.sin((now % 4900) / 300 * Math.PI) * .48;
          if (opacity > 0) this.expansion?.glint((x + .55) * CELL,(y + .38) * CELL,opacity);
        }
      }
    }
    this.drawEffects(run, now);
    this.app.render();
    this.dirty = blend < 1 || this.camera !== target || stepping || glimmer && this.motion;
  };

  private drawRopes(first: number, last: number) {
    const key = `${first}:${last}:${this.ropes.size}`;
    if (key === this.cachedRopes) return;
    this.cachedRopes = key;
    this.cables.clear();
    for (const cell of this.ropes) {
      const y = Math.floor(cell / this.catalog.width) - 1;
      if (y < Math.max(-1, first * CHUNK - 1) || y > (last + 1) * CHUNK) continue;
      const x = (cell % this.catalog.width + .5) * CELL;
      this.cables.rect(x - 3, y * CELL, 7, CELL).fill(0x28231e);
      this.cables.rect(x - 1.5, y * CELL, 3, CELL).fill(0xb79360);
      for (let i = 4; i < CELL; i += 8)
        this.cables.moveTo(x - 2, y * CELL + i).lineTo(x + 2, y * CELL + i + 2).stroke({color: 0xebe0b8, alpha: .55, width: 1.5});
    }
  }

  private updateLighting(run:Run,now:number,height:number) {
    const lights:Light[] = [{x:(this.actor.x+.5)*CELL+run.facing*10,y:(this.actor.y+.24)*CELL,
      facing:run.facing,radius:260,strength:1.36,warmth:.33},
      {x:(this.actor.x+.5)*CELL,y:(this.actor.y+.42)*CELL,radius:89,strength:.34,warmth:.14}];
    const local = (x:number,y:number,radius:number,strength:number,warmth=.35) => {
      if (Math.abs(this.actor.y-y)<12) lights.push({x:(x+.5)*CELL,y:(y+.45)*CELL,radius,strength,warmth});
    };
    this.catalog.depots.forEach((depot,slot)=>{
      if ((run.expedition.restored & (1<<slot)) !== 0) local(depot.x,depot.y,124,.66,-.18);
    });
    for (const plant of this.catalog.plants)
      if (run.industry.plantStatus[plant.id] === 'running') local(plant.x,plant.y,110,.54);
    for (const stop of run.unlockedLiftStops)
      if (this.tile(stop.x,stop.y)==='.') local(stop.x,stop.y,73,.38,-.22);
    if (run.corePowered || run.depths.activated) local(this.catalog.coreX,this.catalog.coreY,150,.75,-.28);
    for (const [id,sprite] of this.relics) {
      const hint = run.relicHints.find(hint=>hint.id===id);
      sprite.visible = Boolean(hint);
      if (!hint) continue;
      sprite.position.set(hint.x*CELL,hint.y*CELL);
      const pulse = this.motion && !this.suspended ? .91 + .09*Math.sin(now/680) : 1;
      lights.push({x:(hint.x+.5)*CELL,y:(hint.y+.5)*CELL,radius:170,
        strength:(.20 + hint.strength*.42)*pulse,warmth:id==='lanternHeartBlock'?.72:-.8,throughRock:true});
    }
    this.lighting?.update(this.camera,height,lights);
    this.furnaceRunning = Boolean(run.furnace && run.job && !run.smelterStorageBlocked && !run.industry.missingPower.furnace);
    const targets = ['shop','furnace',0,1,2] as const;
    for (const id of targets) {
      const site = this.sites.get(id)!;
      if (typeof id === 'number') {
        const improved = run.panelPower[id] > 3;
        site.texture = (improved ? this.improvedPanel : this.objects.solar)!;
        const region = qolRegion('relics-equipment.png','solarUpgraded');
        site.anchor.set(...(improved ? region.anchor : [.5,1] as const));
        site.height = 85;
        site.width = Math.min(113,85*site.texture.width/site.texture.height);
      }
      const installed = id === 'shop' || (id === 'furnace' ? run.furnace : run.solar[id] !== null);
      const live = id === 'shop' || (id === 'furnace' ? this.furnaceRunning : run.solar[id] === true);
      site.visible = installed && !(id === 'furnace' && run.industry.installed.includes('industrialFurnace'));
      site.tint = this.isNearby(id,run) ? 0xffe6bb : live ? 0xffffff : 0x9c9b98;
    }
  }

  private drawEffects(run: Run, now: number) {
    this.effects.clear();
    const target = this.cursor;
    if (run.ropeMode && target && run.ropeAim?.x === target.x && run.ropeAim.y === target.y) {
      const valid = !run.ropeAim.placeError || !run.ropeAim.removeError;
      const color = valid ? 0x90e2a4 : 0xf18978;
      const x=target.x*CELL,y=target.y*CELL;
      this.effects.roundRect(x+3,y+3,CELL-6,CELL-6,6).fill({color,alpha:.15}).stroke({color,width:2.3});
      const middle=x+CELL/2;
      this.effects.moveTo(middle-3,y+7).lineTo(middle-3,y+CELL-7)
        .moveTo(middle+3,y+7).lineTo(middle+3,y+CELL-7).stroke({color,width:1.6,alpha:.85});
      for(let step=9;step<CELL-6;step+=7)
        this.effects.moveTo(middle-5,y+step).lineTo(middle+5,y+step+2).stroke({color,width:1.1});
    }
    const ropeAge = now-this.ropeEffectAt;
    if (this.ropeEffectAt > 0 && run.ropeEffect && ropeAge < 420) {
      const cx=(run.ropeEffect.x+.5)*CELL,cy=(run.ropeEffect.y+.5)*CELL;
      this.effects.circle(cx,cy,this.motion?8+ropeAge*.05:13)
        .stroke({color:run.ropeEffect.removed?0xf4c98b:0x95e9b5,width:2,alpha:Math.max(.1,1-ropeAge/420)});
    }
    const goal = run.goalLocation;
    if (goal && !run.ropeMode && Math.abs(goal.x-run.x)+Math.abs(goal.y-run.y) <= 6) {
      const gx=(goal.x+.5)*CELL,gy=goal.y*CELL-40;
      this.effects.moveTo(gx-5,gy-5).lineTo(gx,gy).lineTo(gx+5,gy-5)
        .stroke({color:0xf3c67d,width:2,alpha:.64});
    }
    if (!run.ropeMode && target && target.y >= 0 && this.tile(target.x, target.y) !== '.') {
      const inReach = run.toolAim?.x === target.x && run.toolAim.y === target.y && !run.toolAim.error;
      const color = inReach ? 0xffd8a1 : 0xc8826c;
      this.effects.roundRect(target.x * CELL + 2, target.y * CELL + 2, CELL - 4, CELL - 4, 7)
        .fill({color, alpha: inReach ? .12 : .03}).stroke({color, alpha: inReach ? .95 : .4, width: inReach ? 2.5 : 1});
    }
    if (run.digX !== null && run.digY !== null && run.digProgress > 0) {
      const cx = (run.digX + .5) * CELL, cy = (run.digY + .5) * CELL;
      for (let i = 0; i < Math.ceil(run.digProgress * 7); i++) {
        const angle = i * 2.34;
        this.effects.moveTo(cx, cy).lineTo(cx + Math.cos(angle) * 10, cy + Math.sin(angle) * 12)
          .lineTo(cx + Math.cos(angle + .21) * 22, cy + Math.sin(angle + .21) * 20)
          .stroke({color: 0xffcf89, alpha: .67, width: 1.7});
      }
    }
    this.particles = this.particles.filter(p => now - p.time < 520);
    for (const p of this.particles) {
      const life = (now - p.time) / 520;
      for (let i = 0; i < 12; i++) {
        const dx = (noise(p.x, p.y, i) - .5) * life * 95;
        const dy = (noise(p.y, p.x, i + 13) - .76) * life * 77 + 40 * life * life;
        this.effects.circle((p.x + .5) * CELL + dx, (p.y + .5) * CELL + dy, 1.2 + i % 3)
          .fill({color: p.color, alpha: (1 - life) * .8});
      }
    }
    const furnace = this.sites.get('furnace')!;
    if (this.motion && this.furnaceRunning && this.camera < 0) {
      for (let i = 0; i < 6; i++) {
        const phase = ((now / 1560 + i * .167) % 1);
        this.effects.circle(furnace.x + 17 + Math.sin(i + phase * 3) * 10 + phase * 17, -119 - 55 * phase, 2 + phase * 9)
          .fill({color: 0xafb5ac, alpha: .18 * (1 - phase)});
      }
    }
    if (run.autoRope && !run.ropeMode && this.camera < 0) {
      const winchX = 15.5 * CELL;
      const angle = this.motion ? now / 220 : 0;
      this.effects.moveTo(winchX + 7, -112)
        .lineTo(winchX + 7 + Math.cos(angle) * 9, -112 + Math.sin(angle) * 9)
        .stroke({color: 0xffda9e, width: 1.6, alpha: .70});
    }
  }
}
