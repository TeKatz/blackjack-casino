import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {writeLicenseNotices} from './write-license-notices.mjs';

test('original installed notices and version-pinned upstream fallback; unknown licenses fail closed',()=>{
  const root=mkdtempSync(join(tmpdir(),'casino-license-'));
  try {
    const packages={'':{},'node_modules/@pixi/colord':{version:'2.9.6',license:'MIT'},'node_modules/example':{version:'1.0.0',license:'MIT'},'node_modules/dev-only':{version:'1.0.0',dev:true}};
    for(const path of ['node_modules/@pixi/colord','node_modules/example'])mkdirSync(join(root,path),{recursive:true});
    writeFileSync(join(root,'node_modules/example','LICENSE.md'),'Example original notice');
    const save=()=>writeFileSync(join(root,'package-lock.json'),JSON.stringify({packages}));save();
    writeLicenseNotices(root);
    const output=readFileSync(join(root,'dist/licenses/frontend-dependencies.txt'),'utf8');
    assert.match(output,/Vlad Shilov/);assert.match(output,/Original upstream license:/);assert.match(output,/Example original notice/);assert.doesNotMatch(output,/dev-only/);
    packages['node_modules/@pixi/colord'].version='2.9.7';save();assert.throws(()=>writeLicenseNotices(root),/Missing original license text/);
    packages['node_modules/@pixi/colord'].version='2.9.6';save();
    writeFileSync(join(root,'node_modules/@pixi/colord','LICENSE'),'Installed package license');writeLicenseNotices(root);
    assert.match(readFileSync(join(root,'dist/licenses/frontend-dependencies.txt'),'utf8'),/Installed package license/);
  } finally {rmSync(root,{recursive:true,force:true});}
});
