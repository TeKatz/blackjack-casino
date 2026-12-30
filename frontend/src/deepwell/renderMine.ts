import type {Catalog, Run, Terrain} from './protocol';

const TILE = 48;
const CHUNK = 5;
const colors: Record<string, [string, string, string]> = {
  d: ['#795644', '#443029', '#b58558'],
  s: ['#43535c', '#232d36', '#82949a'],
  h: ['#464354', '#252536', '#877a8c'],
  c: ['#465052', '#272b30', '#141b20'],
  u: ['#494e4b', '#302e32', '#e19a63'],
  i: ['#454758', '#252b39', '#9fd1da'],
  '*': ['#45414d', '#2c2738', '#ffdc82'],
};
const noise = (x: number, y: number, salt: number) => {
  const value = Math.imul(x + 122, 1597334677) ^ Math.imul(y + 17, 3812015801) ^ Math.imul(salt, 1103515245);
  return ((value ^ (value >>> 16)) >>> 0) / 4294967296;
};

function polygon(ctx: CanvasRenderingContext2D, points: readonly (readonly [number, number])[], color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.closePath();
  ctx.fill();
}

export class MineRenderer {
  private ctx: CanvasRenderingContext2D;
  private observer: ResizeObserver;
  private frame = 0;
  private scale = 1;
  private width = 0;
  private height = 0;
  private camera = 0;
  private x = 0;
  private y = 0;
  private run: Run | null = null;
  private lastTerrain: Terrain | null = null;
  private removed = new Set<number>();
  private ropes = new Set<number>();
  private chunks = new Map<number, HTMLCanvasElement>();
  private ratio = 1;
  private dirty = true;
  private particles: {x: number; y: number; start: number; color: string}[] = [];
  private hover: {x: number; y: number} | null = null;
  private lastTime = 0;

  constructor(private canvas: HTMLCanvasElement, private catalog: Catalog, private motion: boolean) {
    this.ctx = canvas.getContext('2d', {alpha: false})!;
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(canvas);
    this.resize();
    this.frame = requestAnimationFrame(this.paint);
  }

  update(run: Run, terrain: Terrain) {
    const first = this.run === null;
    if (first) {
      this.x = run.x;
      this.y = run.y;
      this.camera = this.cameraTarget(run.y);
    }
    if (!this.run || run.x !== this.run.x || run.y !== this.run.y || run.facing !== this.run.facing ||
        run.digX !== this.run.digX || run.digY !== this.run.digY || run.digProgress !== this.run.digProgress ||
        run.solar.some((panel, i) => panel !== this.run?.solar[i]) || run.furnace !== this.run.furnace) this.dirty = true;
    if (terrain !== this.lastTerrain) {
      const removed = new Set(terrain.removed);
      const invalidate = (cell: number) => {
        const y = Math.floor(cell / this.catalog.width) - 1;
        for (const neighbor of [y - 1, y, y + 1]) this.chunks.delete(Math.floor(neighbor / CHUNK));
      };
      for (const cell of this.removed) if (!removed.has(cell)) invalidate(cell);
      for (const cell of removed) {
        if (this.removed.has(cell)) continue;
        invalidate(cell);
        const x = cell % this.catalog.width;
        const y = Math.floor(cell / this.catalog.width) - 1;
        if (!first && this.motion && Math.abs(run.y - y) < 3)
          this.particles.push({x, y, start: performance.now(), color: colors[this.catalog.rows[y]?.[x]]?.[2] ?? '#d6aa73'});
      }
      this.removed = removed;
      this.ropes = new Set(terrain.ropes);
      this.lastTerrain = terrain;
      this.dirty = true;
    }
    this.run = run;
  }

  point(clientX: number, clientY: number) {
    const bounds = this.canvas.getBoundingClientRect();
    const x = Math.floor((clientX - bounds.left) / this.scale / TILE);
    const y = Math.floor(((clientY - bounds.top) / this.scale + this.camera) / TILE);
    return x >= 0 && x < this.catalog.width && y >= 0 && y < this.catalog.height ? {x, y} : null;
  }

  target(point: {x: number; y: number} | null) {
    if (this.hover?.x === point?.x && this.hover?.y === point?.y) return;
    this.hover = point;
    this.dirty = true;
  }

  dispose() {
    this.observer.disconnect();
    cancelAnimationFrame(this.frame);
    this.chunks.clear();
  }

  private resize() {
    const bounds = this.canvas.getBoundingClientRect();
    this.ratio = Math.min(1.75, window.devicePixelRatio || 1);
    this.scale = Math.max(.001, bounds.width / (TILE * this.catalog.width));
    this.width = TILE * this.catalog.width;
    this.height = Math.max(1, bounds.height / this.scale);
    this.canvas.width = Math.max(1, Math.round(bounds.width * this.ratio));
    this.canvas.height = Math.max(1, Math.round(bounds.height * this.ratio));
    this.dirty = true;
  }

  private tile(x: number, y: number) {
    if (this.removed.has((y + 1) * this.catalog.width + x)) return '.';
    return this.catalog.rows[y]?.[x] ?? '.';
  }

  private chunk(index: number) {
    const cached = this.chunks.get(index);
    if (cached) return cached;
    const image = document.createElement('canvas');
    image.width = this.width;
    image.height = TILE * CHUNK;
    const ctx = image.getContext('2d')!;
    for (let row = 0; row < CHUNK; row++) {
      const y = index * CHUNK + row;
      for (let x = 0; x < this.catalog.width; x++) this.rock(ctx, x, y, row);
    }
    this.chunks.set(index, image);
    return image;
  }

  private rock(ctx: CanvasRenderingContext2D, x: number, y: number, row: number) {
    const tile = this.tile(x, y);
    const palette = colors[tile];
    if (!palette) return;
    const px = x * TILE, py = row * TILE;
    const top = this.tile(x, y - 1) === '.';
    const bottom = this.tile(x, y + 1) === '.';
    const left = this.tile(x - 1, y) === '.';
    const right = this.tile(x + 1, y) === '.';
    const shape = new Path2D();
    const inset = (edge: boolean, salt: number) => edge ? 2 + noise(x, y, salt) * 6 : 0;
    const a = inset(top, 1), b = inset(right, 2), c = inset(bottom, 3), d = inset(left, 4);
    shape.moveTo(px + d, py + a);
    shape.lineTo(px + 18, py + a * .38);
    shape.lineTo(px + TILE - b, py + a * .72);
    shape.lineTo(px + TILE - b * .38, py + 30);
    shape.lineTo(px + TILE - b, py + TILE - c);
    shape.lineTo(px + 21, py + TILE - c * .35);
    shape.lineTo(px + d, py + TILE - c * .75);
    shape.lineTo(px + d * .45, py + 22);
    shape.closePath();
    ctx.save();
    ctx.clip(shape);
    ctx.fillStyle = palette[0];
    ctx.fillRect(px, py, TILE, TILE);
    for (let i = 0; i < 10; i++) {
      const sx = px + noise(x, y, i + 19) * 60 - 7;
      const sy = py + noise(x, y, i + 43) * 54;
      const size = 5 + noise(x, y, i + 61) * 20;
      ctx.globalAlpha = .12 + noise(x, y, i + 85) * .28;
      polygon(ctx, [[sx, sy], [sx + size, sy - 5], [sx + size * 1.4, sy + 3], [sx + 3, sy + 8]], i % 3 ? palette[1] : palette[2]);
    }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = palette[1];
    ctx.lineWidth = 2;
    ctx.beginPath();
    const seam = (offset: number) => py + 22 + Math.sin((x + offset) * .63 + y * .31) * 9;
    ctx.moveTo(px, seam(0));
    ctx.lineTo(px + 17, seam(.35) + 4);
    ctx.lineTo(px + 33, seam(.7) - 2);
    ctx.lineTo(px + TILE, seam(1));
    ctx.stroke();
    if ('cui*'.includes(tile)) {
      ctx.shadowColor = palette[2];
      ctx.shadowBlur = tile === '*' ? 14 : tile === 'c' ? 0 : 5;
      for (let i = 0; i < 4; i++) {
        const cx = px + 9 + noise(x, y, i + 141) * 29;
        const cy = py + 9 + noise(x, y, i + 157) * 29;
        const radius = tile === '*' ? 9 : 3 + noise(x, y, i + 171) * 5;
        polygon(ctx, [[cx - radius, cy + 2], [cx, cy - radius], [cx + radius, cy - 1], [cx + 4, cy + radius]], palette[2]);
        polygon(ctx, [[cx - radius, cy + 2], [cx, cy - radius], [cx + 4, cy + radius]], tile === 'c' ? '#30363a' : '#f1ca94');
      }
    }
    ctx.restore();
    if (top) this.rim(ctx, palette[2], [[px + d, py + a], [px + 18, py + a * .38], [px + TILE - b, py + a * .72]]);
    if (right) this.rim(ctx, palette[1], [[px + TILE - b, py + a * .72], [px + TILE - b * .38, py + 30], [px + TILE - b, py + TILE - c]]);
    if (bottom) this.rim(ctx, palette[1], [[px + TILE - b, py + TILE - c], [px + 21, py + TILE - c * .35], [px + d, py + TILE - c * .75]]);
    if (left) this.rim(ctx, palette[2], [[px + d, py + TILE - c * .75], [px + d * .45, py + 22], [px + d, py + a]]);
  }

  private rim(ctx: CanvasRenderingContext2D, color: string, points: [number, number][]) {
    ctx.strokeStyle = color;
    ctx.globalAlpha = .68;
    ctx.lineWidth = 2;
    ctx.beginPath();
    points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  private cameraTarget(y: number) {
    const top = this.catalog.surface * TILE;
    const bottom = Math.max(top, this.catalog.height * TILE - this.height);
    return Math.min(bottom, Math.max(top, (y + .5) * TILE - this.height * .43));
  }

  private paint = (time: number) => {
    this.frame = requestAnimationFrame(this.paint);
    const delta = Math.min(50, time - (this.lastTime || time));
    this.lastTime = time;
    const run = this.run;
    if (!run || !this.dirty && this.particles.length === 0) return;
    const move = this.motion ? 1 - Math.exp(-delta / 55) : 1;
    const slide = this.motion ? 1 - Math.exp(-delta / 155) : 1;
    this.x = Math.abs(run.x - this.x) < .008 ? run.x : this.x + (run.x - this.x) * move;
    this.y = Math.abs(run.y - this.y) < .008 ? run.y : this.y + (run.y - this.y) * move;
    const target = this.cameraTarget(run.y);
    this.camera = Math.abs(this.camera - target) < .5 ? target : this.camera + (target - this.camera) * slide;
    const ctx = this.ctx;
    ctx.setTransform(this.canvas.width / this.width, 0, 0, this.canvas.height / this.height, 0, 0);
    this.backdrop(ctx);
    ctx.save();
    ctx.translate(0, -this.camera);
    const first = Math.max(0, Math.floor(this.camera / TILE / CHUNK));
    const last = Math.min(Math.ceil(this.catalog.height / CHUNK) - 1, Math.floor((this.camera + this.height) / TILE / CHUNK));
    for (let n = first; n <= last; n++) ctx.drawImage(this.chunk(n), 0, n * TILE * CHUNK);
    for (const n of this.chunks.keys()) if (n < first - 2 || n > last + 2) this.chunks.delete(n);
    if (this.camera < 0) this.station(ctx, run);

    const ropeTop = Math.max(-1, Math.floor(this.camera / TILE));
    const ropeBottom = Math.min(this.catalog.height - 1, Math.ceil((this.camera + this.height) / TILE));
    for (let y = ropeTop; y <= ropeBottom; y++) {
      for (let x = 0; x < this.catalog.width; x++) {
        if (!this.ropes.has((y + 1) * this.catalog.width + x)) continue;
        const center = (x + .5) * TILE;
        ctx.fillStyle = '#211b19';
        ctx.fillRect(center - 2, y * TILE, 6, TILE);
        ctx.fillStyle = '#cd9b55';
        ctx.fillRect(center - 1, y * TILE, 3, TILE);
        for (let i = 6; i < TILE; i += 9) ctx.fillRect(center - 5, y * TILE + i, 11, 2);
      }
    }
    const px = (this.x + .5) * TILE, py = (this.y + .58) * TILE;
    this.light(ctx, px, py);
    this.miner(ctx, px, py, run);
    if (this.hover && Math.abs(run.x - this.hover.x) + Math.abs(run.y - this.hover.y) === 1 && this.tile(this.hover.x, this.hover.y) !== '.') {
      ctx.strokeStyle = '#f2d38b';
      ctx.lineWidth = 2;
      ctx.strokeRect(this.hover.x * TILE + 3, this.hover.y * TILE + 3, TILE - 6, TILE - 6);
    }
    if (run.digX !== null && run.digY !== null) this.cracks(ctx, run.digX, run.digY, run.digProgress);
    this.particles = this.particles.filter(p => time - p.start < 520);
    for (const p of this.particles) {
      const life = (time - p.start) / 520;
      ctx.fillStyle = p.color;
      ctx.globalAlpha = 1 - life;
      for (let i = 0; i < 10; i++) {
        const dx = (noise(p.x, p.y, i) - .5) * life * 92;
        const dy = (noise(p.y, p.x, i + 4) - .69) * life * 76 + 34 * life * life;
        ctx.fillRect((p.x + .5) * TILE + dx, (p.y + .46) * TILE + dy, 2 + i % 3, 3);
      }
    }
    ctx.globalAlpha = 1;
    ctx.restore();
    this.dirty = this.x !== run.x || this.y !== run.y || this.camera !== target;
  };

  private backdrop(ctx: CanvasRenderingContext2D) {
    const sky = ctx.createLinearGradient(0, 0, 0, this.height);
    sky.addColorStop(0, this.camera < 0 ? '#3d636f' : '#242e36');
    sky.addColorStop(.58, this.camera < 0 ? '#a58a69' : '#1f2831');
    sky.addColorStop(1, '#101720');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, this.width, this.height);
    if (this.camera < 0) {
      for (let layer = 0; layer < 3; layer++) {
        const base = -this.camera - 72 + layer * 29;
        const points: [number, number][] = [[0, -this.camera + 1]];
        for (let x = 0; x <= this.width + 90; x += 68) {
          points.push([x, base - noise(x, layer, 43) * (65 - layer * 12) - Math.sin(x / 175 + layer) * 32]);
        }
        points.push([this.width, -this.camera + 1]);
        polygon(ctx, points, ['#647b7a', '#425d5c', '#233e42'][layer]);
      }
    }
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, Math.max(0, -this.camera), this.width, this.height);
    ctx.clip();
    ctx.fillStyle = '#252c32';
    ctx.fillRect(0, 0, this.width, this.height);
    for (let z = 0; z < 3; z++) {
      const factor = [.36, .56, .86][z];
      const origin = this.camera * factor;
      const start = Math.floor(origin / 83) - 1;
      const stop = start + Math.ceil(this.height / 83) + 3;
      for (let band = start; band < stop; band++) {
        const y = band * 83 - origin;
        polygon(ctx, [[0, y + 7], [this.width * .35, y + noise(z, band, 16) * 34],
          [this.width * .7, y + 14], [this.width, y + 38], [this.width, y + 65],
          [this.width * .52, y + 48], [0, y + 25]], ['#2b3639', '#233136', '#20272f'][z]);
      }
    }
    ctx.restore();
  }

  private station(ctx: CanvasRenderingContext2D, run: Run) {
    const ground = -2;
    for (let i = 0; i < 39; i++) {
      const x = i * 41 - 8;
      if (Math.abs(x - 15.5 * TILE) < 57 || noise(i, 2, 13) < .3) continue;
      const height = 24 + noise(i, 3, 71) * 56;
      ctx.fillStyle = '#283438';
      ctx.fillRect(x - 2, ground - height / 2, 4, height / 2);
      for (let layer = 0; layer < 3; layer++) {
        const branch = ground - height + layer * height * .21;
        const spread = height * (.13 + layer * .045);
        polygon(ctx, [[x, branch], [x - spread, branch + height * .48],
          [x - spread * .12, branch + height * .4], [x + spread, branch + height * .49]],
          layer === 0 ? '#3d5752' : '#294442');
      }
    }
    ctx.fillStyle = '#30292b';
    ctx.fillRect(250, -114, 284, 114);
    ctx.fillStyle = '#6e4b39';
    ctx.fillRect(263, -108, 258, 104);
    polygon(ctx, [[231, -105], [358, -164], [446, -164], [551, -105]], '#273439');
    polygon(ctx, [[231, -105], [358, -168], [446, -168], [551, -105], [532, -101], [442, -153], [364, -153], [251, -101]], '#859395');
    for (let y = -100; y < 0; y += 14) {
      ctx.fillStyle = '#4c3933';
      ctx.fillRect(263, y, 258, 2);
    }
    ctx.fillStyle = '#382c29';
    ctx.fillRect(356, -80, 68, 80);
    ctx.fillStyle = '#4d3832';
    ctx.fillRect(362, -74, 56, 70);
    ctx.strokeStyle = '#977257';
    ctx.lineWidth = 3;
    ctx.strokeRect(362, -74, 56, 70);
    ctx.fillStyle = '#dabc82';
    ctx.fillRect(407, -36, 5, 5);
    ctx.fillStyle = '#e5b868';
    for (const x of [295, 449]) {
      ctx.shadowColor = '#e5b868';
      ctx.shadowBlur = 20;
      ctx.fillRect(x, -69, 31, 31);
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#4e382f';
      ctx.lineWidth = 3.5;
      ctx.strokeRect(x, -69, 31, 31);
      ctx.beginPath();
      ctx.moveTo(x + 15, -69);
      ctx.lineTo(x + 15, -38);
      ctx.moveTo(x, -54);
      ctx.lineTo(x + 31, -54);
      ctx.stroke();
    }
    ctx.font = 'bold 15px system-ui';
    ctx.fillStyle = '#e7cc9d';
    ctx.fillText('DEEPWELL', 353, -88);
    const shaft = 15.5 * TILE;
    ctx.strokeStyle = '#442f29';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(shaft - 33, 0);
    ctx.lineTo(shaft - 22, -86);
    ctx.lineTo(shaft + 22, -86);
    ctx.lineTo(shaft + 33, 0);
    ctx.stroke();
    ctx.fillStyle = '#d6a763';
    ctx.beginPath();
    ctx.arc(shaft, -64, 13, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < run.solar.length; i++) {
      const x = 920 + i * 85;
      ctx.fillStyle = '#34363a';
      ctx.fillRect(x + 27, -32, 5, 28);
      ctx.fillRect(x, -5, 66, 4);
      if (run.solar[i] === null) continue;
      polygon(ctx, [[x, -24], [x + 11, -56], [x + 70, -56], [x + 60, -24]], run.solar[i] ? '#386c82' : '#4d5358');
      ctx.strokeStyle = '#a0b7bc';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 13, -51, 41, 18);
    }
    if (run.furnace) {
      ctx.fillStyle = '#4b4c4a';
      ctx.fillRect(815, -57, 55, 53);
      ctx.fillRect(852, -74, 12, 21);
      ctx.fillStyle = '#242b2e';
      ctx.fillRect(826, -43, 26, 22);
      ctx.fillStyle = run.job ? '#e79e52' : '#7b6a51';
      ctx.fillRect(832, -38, 15, 11);
    }
  }

  private light(ctx: CanvasRenderingContext2D, x: number, y: number) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, this.width, this.catalog.height * TILE);
    ctx.clip();
    const shade = ctx.createRadialGradient(x, y, 18, x, y, 336);
    shade.addColorStop(0, 'rgba(255,209,127,.13)');
    shade.addColorStop(.33, 'rgba(15,18,26,.06)');
    shade.addColorStop(1, 'rgba(9,13,23,.64)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, Math.max(this.camera, 0), this.width, this.height);
    ctx.restore();
  }

  private miner(ctx: CanvasRenderingContext2D, px: number, py: number, run: Run) {
    ctx.save();
    ctx.translate(px, py);
    ctx.scale(run.facing, 1);
    ctx.strokeStyle = '#17262c';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(-5, 6); ctx.lineTo(-8, 17); ctx.moveTo(5, 6); ctx.lineTo(8, 17);
    ctx.stroke();
    ctx.fillStyle = '#40302b';
    ctx.fillRect(-15, -12, 10, 22);
    ctx.fillStyle = '#578082';
    ctx.fillRect(-9, -11, 19, 21);
    ctx.fillStyle = '#e0b786';
    ctx.fillRect(-5, -22, 14, 11);
    ctx.fillStyle = '#e0aa55';
    ctx.fillRect(-8, -27, 21, 7);
    ctx.fillRect(-9, -21, 24, 3);
    ctx.fillStyle = '#fff1bc';
    ctx.shadowColor = '#ffcb79';
    ctx.shadowBlur = 13;
    ctx.fillRect(11, -24, 5, 6);
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#503e2e';
    ctx.lineWidth = 3;
    ctx.translate(13, 0);
    ctx.rotate(run.digProgress > 0 ? Math.sin(run.digProgress * Math.PI * 5) * .55 : -.3);
    ctx.beginPath();
    ctx.moveTo(0, 10);
    ctx.lineTo(4, -12);
    ctx.stroke();
    ctx.strokeStyle = '#b7c2bd';
    ctx.beginPath();
    ctx.moveTo(-5, -12);
    ctx.quadraticCurveTo(6, -19, 13, -9);
    ctx.stroke();
    ctx.restore();
  }

  private cracks(ctx: CanvasRenderingContext2D, x: number, y: number, progress: number) {
    ctx.save();
    ctx.translate(x * TILE, y * TILE);
    ctx.strokeStyle = '#f0d7a1';
    ctx.globalAlpha = .4 + progress * .5;
    for (let i = 0; i < Math.ceil(progress * 7); i++) {
      const angle = i * 2.33;
      ctx.beginPath();
      ctx.moveTo(24, 24);
      ctx.lineTo(24 + Math.cos(angle) * 9, 24 + Math.sin(angle) * 12);
      ctx.lineTo(24 + Math.cos(angle + .15) * 19, 24 + Math.sin(angle + .15) * 20);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#211d21';
    ctx.fillRect(7, 37, 34, 4);
    ctx.fillStyle = '#f2c578';
    ctx.fillRect(7, 37, 34 * progress, 4);
    ctx.restore();
  }
}
