import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, copyFileSync, writeFileSync, readFileSync, rmSync, existsSync, readdirSync } from 'node:fs';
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

// The registry describes the resources, not how many games the product may have.
const frontend = fileURLToPath(new URL('../', import.meta.url));
const png = Buffer.from([137,80,78,71,13,10,26,10]);
test('registered lobby artwork exists offline and satisfies its own format contract', () => {
  const registry=JSON.parse(readFileSync(join(frontend,'src/lobby/lobby-art-manifest.json'),'utf8'));
  const ids=Object.keys(registry);
  assert.ok(ids.length>0);
  for(const id of ids){
    assert.match(id,/^[a-z0-9-]+$/);
    for(const format of ['tile','wide']){
      const entry=registry[id],url=entry[format];
      assert.match(url,/^\/(?!\/)[a-zA-Z0-9/_.-]+$/);
      assert.ok(!url.split('/').includes('..'));
      const bytes=readFileSync(join(frontend,'public',url.slice(1)));
      assert.ok(bytes.length>0,id+' '+format);
      if(url.endsWith('.svg')){
        const svg=bytes.toString('utf8');assert.match(svg,/<svg\b/);
        if(entry[format+'ViewBox'])assert.ok(svg.includes('viewBox="'+entry[format+'ViewBox']+'"'),id+' dimensions');
      }else if(url.endsWith('.png'))assert.deepEqual(bytes.subarray(0,8),png);
      else if(url.endsWith('.webp')){assert.equal(bytes.toString('ascii',0,4),'RIFF');assert.equal(bytes.toString('ascii',8,12),'WEBP');}
      else if(/\.jpe?g$/i.test(url))assert.deepEqual(bytes.subarray(0,2),Buffer.from([255,216]));
    }
  }
});
test('District model packs contain licensed geometry, materials and textures',()=>{
 const root=join(frontend,'public/district');
 const checkPack=(dir,materialType,models,projectOwned=false)=>{
  const license=readFileSync(join(dir,'License.txt'),'utf8');
  if(projectOwned){
   assert.match(license,/Original procedurally authored placeholder geometry/);
   assert.match(license,/applicable repository license/);
   assert.match(license,/No downloaded Airport Pack assets or other third-party models/);
   const registry=JSON.parse(readFileSync(join(frontend,'src/lobby/asset-licenses.json'),'utf8'));
   assert.ok(registry.projectArtwork.some(group=>group.paths.includes('frontend/public/district/district-airport/')&&group.generator?.includes('ChatGPT')&&group.rightsNote?.includes('repository license')),dir+' project provenance');
  }else assert.match(license,/Creative Commons Zero|CC0/i);
  assert.ok(['colormap','mtl-colors'].includes(materialType),'Unknown material format: '+dir);
  if(materialType==='colormap')assert.deepEqual(readFileSync(join(dir,'Textures/colormap.png')).subarray(0,8),png);
  const files=readdirSync(dir).filter(name=>name.endsWith('.obj'));
  assert.ok(files.length>0,dir);
  if(models){
   assert.deepEqual(files.sort(),models.map(m=>m.obj).sort(),dir+' manifest geometry');
   assert.equal(new Set(models.map(m=>m.id)).size,models.length,dir+' unique IDs');
  }
  for(const file of files){
   const obj=readFileSync(join(dir,file),'utf8');
   assert.match(obj,/^v\s/m);if(materialType==='colormap')assert.match(obj,/^vt\s/m);else assert.match(obj,/^usemtl\s/m);assert.match(obj,/^f\s/m);
   const name=file.slice(0,-4),mtl=readFileSync(join(dir,name+'.mtl'),'utf8');
   if(materialType==='colormap')assert.match(mtl,/map_Kd\s+Textures\/colormap\.png/i);
   else {
    assert.match(mtl,/^newmtl\s/m);assert.match(mtl,/^Kd\s+[\d.eE+-]+\s+[\d.eE+-]+\s+[\d.eE+-]+/m);
    assert.doesNotMatch(mtl,/^map_Kd\s/m);
   }
   if(models){
    const entry=models.find(m=>m.obj===file);
    assert.equal(entry.id,name);assert.equal(entry.mtl,name+'.mtl');assert.equal(entry.preview,'previews/'+name+'.png');
    assert.deepEqual(readFileSync(join(dir,entry.preview)).subarray(0,8),png);
   }
  }
  if(existsSync(join(dir,'previews')))for(const file of readdirSync(join(dir,'previews'))){const bytes=readFileSync(join(dir,'previews',file));if(file.endsWith('.png'))assert.deepEqual(bytes.subarray(0,8),png);if(file.endsWith('.jpg'))assert.deepEqual([...bytes.subarray(0,3)],[255,216,255]);}
 };
 // Legacy runtime packs retain the original texture contract. The imported library
 // has its own manifest and nested, versioned pack directories.
 for(const pack of readdirSync(root,{withFileTypes:true}).filter(e=>e.isDirectory()&&e.name!=='kenney').map(e=>e.name))
  checkPack(join(root,pack),['city-kit-cc0','quaternius-container','district-airport'].includes(pack)?'mtl-colors':'colormap',undefined,pack==='district-airport');
 const library=join(root,'kenney'),manifest=JSON.parse(readFileSync(join(library,'manifest.json'),'utf8'));
 assert.equal(manifest.format,1);
 assert.ok(Array.isArray(manifest.packs)&&manifest.packs.length>0);
 const packs=readdirSync(library,{withFileTypes:true}).filter(e=>e.isDirectory()).map(e=>e.name).sort();
 assert.deepEqual(packs,manifest.packs.map(p=>p.pack).sort());
 let count=0;
 for(const pack of manifest.packs){
  assert.match(pack.pack,/^[a-z0-9-]+\d+\.\d+$/);
  assert.ok(Array.isArray(pack.models)&&pack.models.length>0);
  checkPack(join(library,pack.pack),pack.material_type,pack.models);
  count+=pack.models.length;
 }
 assert.equal(count,manifest.model_count);
});
