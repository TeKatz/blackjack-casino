// Materialize existing browser URLs from the original artwork, without re-encoding.
import { readFileSync, mkdirSync, writeFileSync, existsSync, unlinkSync } from 'node:fs';
import { dirname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../../', import.meta.url));
const entries = JSON.parse(readFileSync(new URL('../shared-assets.json', import.meta.url), 'utf8'));
const check = process.argv.includes('--check');
const targets = new Set();
let copied = 0;
for (const { source, target } of entries) {
  if (!source.startsWith('src/BlackjackCasino.Assets/') ||
      !(target.startsWith('frontend/public/') || target === 'frontend/src/lobby/albumArtManifest.json') ||
      [source, target].some(p => p.split('/').includes('..') || p.includes('\\')) ||
      targets.has(target)) throw new Error('Invalid shared asset mapping: ' + target);
  targets.add(target);
  const input = resolve(root, source);
  const output = resolve(root, target);
  if (!input.startsWith(resolve(root, 'src/BlackjackCasino.Assets') + sep) ||
      !output.startsWith(resolve(root, 'frontend') + sep)) throw new Error('Asset path escaped root');
  const bytes = readFileSync(input);
  if (!bytes.length) throw new Error('Empty source: ' + source);
  if (existsSync(output) && readFileSync(output).equals(bytes)) continue;
  if (check) throw new Error('Generated asset missing or out of date: ' + target);
  mkdirSync(dirname(output), { recursive: true });
  writeFileSync(output, bytes);
  copied++;
}
// Remove only explicitly retired generated files, never arbitrary public art.
const retired = JSON.parse(readFileSync(new URL('../retired-artwork.json', import.meta.url), 'utf8'));
let removed = 0;
for (const { source, target, removedSource } of retired) {
  const hasSource = entries.some(entry => entry.source === source);
  // Whole-source retirement is deliberately restricted to the two replaced Jewels files.
  const retiredJewels = removedSource === true &&
    ['gemstones_128.png', 'ding.ogg'].some(name =>
      source === 'src/BlackjackCasino.Assets/Jewels/' + name &&
      target === 'frontend/public/jewels/' + name) &&
    !hasSource && !existsSync(resolve(root, source));
  const retiredDuplicate = removedSource !== true &&
    /^frontend\/public\/lobby\/art\/[a-z-]+\.(png|jpg)$/.test(target) && hasSource;
  if (targets.has(target) || !(retiredJewels || retiredDuplicate))
    throw new Error('Invalid retired artwork mapping: ' + target);
  const output = resolve(root, target);
  if (!existsSync(output)) continue;
  if (check) throw new Error('Retired generated artwork still exists: ' + target);
  unlinkSync(output);
  removed++;
}
console.log('Retired artwork: ' + removed + ' aliases removed.');
console.log('Shared artwork: ' + entries.length + ' paths verified, ' + copied + ' refreshed.');
