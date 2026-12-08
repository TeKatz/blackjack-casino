import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {describe,expect,it} from 'vitest';
import {PuzzleCompletion} from '../src/lounge/PuzzleCompletion';
import {DiceCube} from '../src/dice/DiceCube';
import type {DicePalette} from '../src/dice/bridge';

const palette:DicePalette={top:'#f5ece0',bottom:'#aa9781',pips:'#1c2930',edge:'#3c3934',glow:null,engraved:true};
describe('Lounge completion screens',()=>{
 const dialog=()=>renderToStaticMarkup(createElement(PuzzleCompletion,{
  testId:'word-search-completion',kind:'words',title:'RÄTSEL GELÖST',
  subtitle:'Alle Wörter gefunden.',metrics:[
   {label:'WÖRTER',value:12},{label:'ZEIT',value:'02:34'},{label:'HINWEISE',value:0},
  ],
  rewardXp:50,seasonXp:25,rewardNotice:'Saved',xpLabel:'SPIELER-XP',
  seasonLabel:'SAISON-XP',viewLabel:'SPIELFELD ANSEHEN',backLabel:'ZUR AUSWAHL',
  onView:()=>{},onBack:()=>{},animated:false,
 }));
 it('displays a prominent bilingual-ready modal instead of a footer box',()=>{
  const markup=dialog();
  expect(markup).toContain('data-testid="word-search-completion"');
  expect(markup).toContain('role="dialog"');
  expect(markup).toContain('aria-modal="true"');
  expect(markup).toContain('RÄTSEL GELÖST');
  expect(markup).toContain('SPIELFELD ANSEHEN');
  expect(markup).toContain('ZUR AUSWAHL');
  expect(markup).toContain('+50');
  expect(markup).toContain('+25');
  expect(markup).toContain('02:34');
  expect(markup).toContain('is-static');
 });
});
// A retained six-face layer is intentional: it avoids SVG mount churn.
 // Check actual visibility and the exact pip count on the flat surface.
 const flat=(markup:string)=>markup.match(/<span class="md-die-flat-face"[^>]*>[\s\S]*?<\/span>/)?.[0]??'';
 const cube=(markup:string)=>markup.match(/<span class="md-die-roll-3d"[^>]*>/)?.[0]??'';
 describe('Midnight Dice: flat idle → retained 3D throw → flat result',()=>{
 it('shows one flat face at rest while retaining six invisible rolling faces',()=>{
  for(let value=1;value<=6;value++){
   const markup=renderToStaticMarkup(createElement(DiceCube,{
    value,previousValue:value,palette,rolling:false,index:0,
   }));
   expect(markup).toContain('data-testid="dice-flat-face"');
   expect(markup).not.toContain('dice-rolling-3d');
   expect(flat(markup)).toContain('style="visibility:visible"');
   expect(cube(markup)).toContain('style="visibility:hidden"');
   expect((markup.match(/class="md-cube-face md-face-/g)??[])).toHaveLength(6);
   expect(flat(markup).match(/<svg /g)??[]).toHaveLength(1);
   expect(flat(markup).match(/r="8.2"/g)??[]).toHaveLength(value);
  }
 });
 it('reveals the retained six-sided cube exclusively during an active roll',()=>{
  const markup=renderToStaticMarkup(createElement(DiceCube,{
   value:6,previousValue:1,palette,rolling:true,index:2,
  }));
  expect(markup).toContain('data-testid="dice-flat-face"');
  expect(markup).toContain('data-testid="dice-rolling-3d"');
  expect(markup.match(/class="md-cube-face md-face-/g)??[]).toHaveLength(6);
  expect(markup).toContain('md-face-front');
  expect(markup).toContain('md-face-back');
  expect(markup).toContain('md-face-right');
  expect(markup).toContain('md-face-left');
  expect(markup).toContain('md-face-top');
  expect(markup).toContain('md-face-bottom');
  expect(flat(markup)).toContain('style="visibility:hidden"');
  expect(cube(markup)).toContain('style="visibility:visible"');
  expect(markup).toContain('--die-start-y:0deg');
  expect(markup).toContain('--die-spin-y:540deg');
  expect(markup).toContain('--die-duration:620ms');
  expect(markup.match(/class="md-die-image"/g)??[]).toHaveLength(7);
  expect(markup).toContain('is-rolling');
 });
 it('shows the correct flat result after animation, including held dice',()=>{
  const result=renderToStaticMarkup(createElement(DiceCube,{
   value:3,previousValue:3,palette,rolling:false,index:0,
  }));
  expect(result).toContain('data-testid="dice-flat-face"');
  expect(result).not.toContain('is-rolling');
  expect(flat(result)).toContain('style="visibility:visible"');
  expect(cube(result)).toContain('style="visibility:hidden"');
  expect(flat(result).match(/r="8.2"/g)??[]).toHaveLength(3);
  expect(result).toContain('#1c2930');
 });
});
