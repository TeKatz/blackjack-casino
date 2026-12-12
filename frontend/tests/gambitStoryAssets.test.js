import {describe,it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const dir=new URL('../../src/BlackjackCasino.Assets/Gambit/story-art/',import.meta.url);
const credits=JSON.parse(readFileSync(new URL('credits.json',dir),'utf8'));
const mappings=JSON.parse(readFileSync(new URL('../shared-assets.json',import.meta.url),'utf8'));
describe('Licensed story pixel assets',()=>{
 it('packages all selected images with their exact hashes and dimensions',()=>{
  expect(credits.assets.length).toBeGreaterThan(0);
  for(const a of credits.assets){
   const b=readFileSync(new URL(a.file,dir));expect(b.subarray(0,8).toString('hex')).toBe('89504e470d0a1a0a');
   expect(b.readUInt32BE(16)).toBe(a.width);expect(b.readUInt32BE(20)).toBe(a.height);
   expect(createHash('sha256').update(b).digest('hex')).toBe(a.sha256);
   expect(mappings).toContainEqual({source:'src/BlackjackCasino.Assets/Gambit/story-art/'+a.file,target:'frontend/public/gambit/story-art/'+a.file});
   if(a.archive)expect(credits.archives.find(p=>p.file===a.archive)?.license).toBe('CC0-1.0');
  }
 });
});
