import {describe,it,expect} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {Figure,CardArt,Backdrop,GambitTileArt} from '../src/lobby/GambitArt';
describe('Gambit visual catalog',()=>{
 it('renders all four heroes and thirty enemy variants',()=>{
  const heroes=Array.from({length:4},(_,i)=>renderToStaticMarkup(<Figure hero={i}/>));
  const foes=Array.from({length:30},(_,i)=>renderToStaticMarkup(<Figure enemy={i}/>));
  expect(heroes.every((s,i)=>s.includes('data-figure="hero-'+i+'"')&&s.includes('<path'))).toBe(true);
  expect(foes.every((s,i)=>s.includes('data-figure="enemy-'+i+'"')&&s.includes('<path'))).toBe(true);
  expect(new Set(foes).size).toBe(30);
 });
 it('renders art for each native card ID and scene',()=>{
  const cards=Array.from({length:80},(_,i)=>renderToStaticMarkup(<CardArt id={i} hero={Math.floor(i/20)}/>));
  expect(cards.every((s,i)=>s.includes('data-card-art="'+i+'"')&&s.includes('<path'))).toBe(true);
  expect(renderToStaticMarkup(<Backdrop act={2} room="shop"/>)).toContain('<svg');
  expect(renderToStaticMarkup(<GambitTileArt/>)).toContain('gambit-backdrop');
 });
});