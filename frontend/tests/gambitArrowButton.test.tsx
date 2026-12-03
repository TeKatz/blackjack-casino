import {describe,it,expect} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {readFileSync} from 'node:fs';
import {GambitArrowButton} from '../src/lobby/GambitArrowButton';
const read=(name:string)=>readFileSync(new URL('../src/lobby/'+name,import.meta.url),'utf8');
describe('Gambit navigation arrow contract',()=>{
 it('uses explicit SVG geometry for both directions and keeps native disabled semantics',()=>{
  const prev=renderToStaticMarkup(<GambitArrowButton direction="previous" label="Previous" disabled onClick={()=>{}}/>);
  const next=renderToStaticMarkup(<GambitArrowButton direction="next" label="Next" size="compact" onClick={()=>{}}/>);
  expect(prev).toContain('aria-label="Previous"');expect(prev).toContain('disabled=""');expect(prev).toContain('M15 5 8 12 15 19');
  expect(next).toContain('arrow-compact');expect(next).toContain('M9 5 16 12 9 19');expect(next).not.toContain('disabled=""');
  for(const html of [prev,next]){expect(html).toContain('viewBox="0 0 24 24"');expect(html).toContain('aria-hidden="true"');expect(html).not.toMatch(/[‹›]/);}
 });
 it('routes all four pagination surfaces through the shared control',()=>{
  for(const [file,count] of [['GambitScreen.tsx',2],['GambitMenu.tsx',2],['GambitLegacyPanel.tsx',4]] as const){
   const source=read(file);expect(source.match(/<GambitArrowButton\b/g)).toHaveLength(count);
   expect(source).not.toMatch(/aria-label=\{[^}]*\}>[‹›]<\/button>/);
  }
  expect(read('gambit-battle-stable.css')).not.toContain('gambit-page-chevron');
 });
 it('isolates the SVG and button box from text-button skins',()=>{
  const css=read('gambit-arrow-button.css');
  for(const rule of ['border-image:none!important','padding:0!important','box-sizing:border-box!important','inset:0!important','margin:auto!important','transform:none!important'])expect(css).toContain(rule);
 });
});
