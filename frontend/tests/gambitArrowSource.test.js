import {describe,it,expect} from 'vitest';
import {readFileSync} from 'node:fs';

// Node-only source assertions stay outside the browser TypeScript compilation.
const read=(name)=>readFileSync(new URL('../src/lobby/'+name,import.meta.url),'utf8');
describe('Gambit arrow source and skin contract',()=>{
 it('routes all four pagination surfaces through the shared control',()=>{
  for(const [file,count] of [['GambitScreen.tsx',2],['GambitMenu.tsx',2],['GambitLegacyPanel.tsx',4]]){
   const source=read(file);expect(source.match(/<GambitArrowButton\b/g)).toHaveLength(count);
   expect(source).not.toMatch(/aria-label=\{[^}]*\}>[‹›]<\/button>/);
  }
  expect(read('gambit-battle-stable.css')).not.toContain('gambit-page-chevron');
 });
 it('isolates the SVG and button box from text-button skins',()=>{
  const css=read('gambit-arrow-button.css');
  for(const rule of ['border-image:none!important','padding:0!important','box-sizing:border-box!important','inset:0!important','margin:auto!important','transform:none!important'])expect(css).toContain(rule);
 });
 it('excludes the shared arrow from broad ornamental and showcase button skins',()=>{
  for(const name of ['gambit.css','gambit-showcase.css']){
   const css=read(name);
   const selectors=[...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(m=>m[2].includes('border-image')&&m[1].includes('button:not(.gambit-card)'));
   expect(selectors.length).toBeGreaterThan(0);
   for(const match of selectors)for(const selector of match[1].split(',')){
    if(selector.includes('button:not(.gambit-card)'))expect(selector).toContain(':not(.gambit-arrow-button)');
   }
  }
 });
});
