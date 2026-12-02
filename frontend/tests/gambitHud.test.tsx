import {describe,it,expect} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {CARD_GLYPHS,RELIC_GLYPHS,STATUS_GLYPHS,CardIllustration,Health,Energy,RelicGlyph,healthPercent} from '../src/lobby/GambitHud';
describe('Gambit polished HUD',()=>{
 it('uses 80 distinct card motifs and preserves upgraded identity',()=>{
  expect(CARD_GLYPHS).toHaveLength(80);expect(new Set(CARD_GLYPHS).size).toBe(80);
  expect(renderToStaticMarkup(<CardIllustration id={18}/>)).toContain('gear-hammer.svg');
  expect(renderToStaticMarkup(<CardIllustration id={98}/>)).toContain('gear-hammer.svg');
 });
 it('clamps health and renders the full track accurately',()=>{
  expect(healthPercent(50,50)).toBe(100);expect(healthPercent(25,50)).toBe(50);expect(healthPercent(0,50)).toBe(0);
  expect(healthPercent(90,50)).toBe(100);expect(healthPercent(-1,50)).toBe(0);expect(healthPercent(10,0)).toBe(0);
  expect(renderToStaticMarkup(<Health value={50} max={50} enemy/>)).toContain('width:100%');
 });
 it('shows all current energy including extra charges',()=>{
  const html=renderToStaticMarkup(<Energy value={8} language="de"/>);expect(html).toContain('+2');expect(html).toContain('8 Energie');
  expect(renderToStaticMarkup(<Energy value={0} language="en"/>)).not.toContain('class="charged"');
 });
 it('uses ten relic families, five material levels and dedicated statuses',()=>{
  expect(new Set(RELIC_GLYPHS).size).toBe(10);expect(renderToStaticMarkup(<RelicGlyph id={34} effect={6}/>)).toContain('empty-hourglass.svg');
  expect(renderToStaticMarkup(<RelicGlyph id={34} effect={6}/>)).toContain('tier-4');
  expect(STATUS_GLYPHS.draw).not.toBe(STATUS_GLYPHS.discard);expect(STATUS_GLYPHS.exhaust).toBeTruthy();
 });
});
