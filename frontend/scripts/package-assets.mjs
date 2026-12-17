// Filter only Vite's fresh output. Keep the complete source and dev libraries.
import { readFileSync, statSync, unlinkSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const dist = resolve(root, 'dist');
const json = path => JSON.parse(readFileSync(resolve(root, path), 'utf8'));
const reserve = json('reserve-art.json');
const live = new Set(json('dist/district/kenney/runtime.json'));
const library = json('public/district/kenney/manifest.json');
if (!live.size || library.format !== 1) throw new Error('Invalid district inventory');

const omit = new Set();
for (const { target } of json('shared-assets.json')) {
  if (target.endsWith('.png') && reserve.some(prefix => target.startsWith('frontend/public/' + prefix))) {
    omit.add(target.slice('frontend/public/'.length));
  }
}
for (const { pack, models } of library.packs) {
  for (const model of models) {
    const used = live.delete('kenney/' + pack + '/' + model.id);
    for (const file of [model.obj, model.mtl, model.preview]) {
      const path = 'district/kenney/' + pack + '/' + file;
      if (!used) omit.add(path);
      else if (!statSync(resolve(dist, path)).isFile()) throw new Error('Missing model file: ' + path);
    }
  }
}
if (live.size) throw new Error('Unregistered district models: ' + [...live].join(', '));
for (const path of omit) {
  const file = resolve(dist, path);
  if (!file.startsWith(dist + sep) || !/\.(png|obj|mtl)$/.test(path)) {
    throw new Error('Invalid reserve asset: ' + path);
  }
  unlinkSync(file);
}
console.log('Excluded ' + omit.size + ' reserve assets from dist');
