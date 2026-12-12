import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, copyFileSync, writeFileSync, readFileSync, rmSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

test('materializes exact browser bytes, is idempotent and fails closed on stale or invalid files', () => {
  const root = mkdtempSync(join(tmpdir(), 'casino-asset-test-'));
  const script = join(root, 'frontend/scripts/sync-assets.mjs');
  const source = 'src/BlackjackCasino.Assets/CollectionArt/manifest.json';
  const targets = ['frontend/src/lobby/albumArtManifest.json', 'frontend/public/album/atlas/example.png'];
  const write = (p, bytes) => {
    mkdirSync(dirname(join(root, p)), { recursive: true });
    writeFileSync(join(root, p), bytes);
  };
  const manifest = pairs => write('frontend/shared-assets.json', JSON.stringify(pairs));
  const run = (...args) => spawnSync(process.execPath, [script, ...args], { encoding: 'utf8' });
  try {
    mkdirSync(dirname(script), { recursive: true });
    copyFileSync(fileURLToPath(new URL('./sync-assets.mjs', import.meta.url)), script);
    const bytes = Buffer.from([0, 1, 2, 255, 65, 10]);
    write(source, bytes);
    manifest(targets.map(target => ({ source, target })));
    const retired = 'frontend/public/lobby/art/old.png';
    const removedSource = 'src/BlackjackCasino.Assets/Jewels/ding.ogg';
    const removedTarget = 'frontend/public/jewels/ding.ogg';
    write('frontend/retired-artwork.json', JSON.stringify([{ source, target: retired }, {source:removedSource,target:removedTarget,removedSource:true}]));
    write(retired, bytes);
    write(removedTarget, bytes);
    assert.notEqual(run('--check').status, 0);
    const first = run();
    assert.equal(first.status, 0, first.stderr);
    assert.match(first.stdout, /2 refreshed/);
    assert.equal(existsSync(join(root, retired)), false);
    assert.equal(existsSync(join(root, removedTarget)), false);
    for (const target of targets) assert.deepEqual(readFileSync(join(root, target)), bytes);
    const second = run();
    assert.equal(second.status, 0, second.stderr);
    assert.match(second.stdout, /0 refreshed/);
    assert.equal(run('--check').status, 0);
    write(retired, bytes);
    assert.notEqual(run('--check').status, 0);
    assert.equal(run().status, 0);
    assert.equal(existsSync(join(root, retired)), false);
    write(targets[0], 'stale');
    assert.notEqual(run('--check').status, 0);
    assert.equal(run().status, 0);
    assert.deepEqual(readFileSync(join(root, targets[0])), bytes);
    manifest([{ source, target: 'frontend/public/../../escaped.png' }]);
    assert.notEqual(run().status, 0);
    assert.equal(existsSync(join(root, 'escaped.png')), false);
    manifest([{ source: source + '.missing', target: targets[0] }]);
    assert.notEqual(run().status, 0);
    manifest([{ source, target: targets[0] }, { source, target: targets[0] }]);
    assert.notEqual(run().status, 0);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

// File-level checks run in Node, not the browser-only TypeScript project.
test('all registered lobby modes ship offline artwork in their declared format', () => {
  const frontend = fileURLToPath(new URL('../', import.meta.url));
  const registry = readFileSync(join(frontend, 'src/lobby/LobbyModeArt.tsx'), 'utf8');
  const declared = registry.match(/export const LOBBY_ART_IDS\s*=\s*(\[[^\n]+\])\s*as const/);
  assert.ok(declared, 'Artwork registry must declare its mode IDs');
  const ids = JSON.parse(declared[1]);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(ids.length, 17);
  assert.ok(ids.includes('midnight-district'));
  for (const id of ids) {
    if (id === 'midnight-district') {
      const root = join(frontend, 'public/district');
      const png = Buffer.from([137,80,78,71,13,10,26,10]);
      for (const [pack, models] of [['suburban',['building-type-a','building-type-b','building-type-c','tree-small']],['roads',['road-straight']]]) {
        assert.match(readFileSync(join(root,pack,'License.txt'),'utf8'), /Creative Commons Zero|CC0/i);
        assert.deepEqual(readFileSync(join(root,pack,'Textures/colormap.png')).subarray(0,8),png);
        for (const model of models) {
          const obj=readFileSync(join(root,pack,model+'.obj'),'utf8');
          assert.match(obj,/^v\s/m); assert.match(obj,/^vt\s/m); assert.match(obj,/^f\s/m);
          assert.match(readFileSync(join(root,pack,model+'.mtl'),'utf8'),/map_Kd\s+Textures\/colormap\.png/);
          assert.deepEqual(readFileSync(join(root,pack,'previews',model+'.png')).subarray(0,8),png);
        }
      }
      assert.notDeepEqual(readFileSync(join(root,'suburban/previews/building-type-a.png')),readFileSync(join(root,'suburban/previews/building-type-b.png')));
      continue;
    }
    const tile = readFileSync(join(frontend, 'public/lobby/keyart-formats', id + '-tile.svg'), 'utf8');
    const wide = readFileSync(join(frontend, 'public/lobby/keyart-formats', id + '-wide.svg'), 'utf8');
    assert.match(tile, /viewBox="0 0 640 480"/, id + ' compact dimensions');
    assert.match(wide, /viewBox="0 0 1440 440"/, id + ' wide dimensions');
    assert.notEqual(tile, wide, id + ' must have distinct artwork');
  }
});
