import {describe,it,expect} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {CARD_GLYPHS,RELIC_GLYPHS,STATUS_GLYPHS,CardIllustration,Health,Energy,RelicGlyph,StatusGlyph,healthPercent} from '../src/lobby/GambitHud';
import {CARD_ABILITY_IDS,abilityPosition} from '../src/lobby/gambitPixelAssets';
import {DUELYST_RELIC_ART,DUELYST_STATUS_ART,duelystIconStyle} from '../src/lobby/gambitDuelystIcons';
describe('Gambit polished HUD',()=>{
 it('uses 80 distinct card motifs and preserves upgraded identity',()=>{
  expect(CARD_GLYPHS).toHaveLength(80);expect(new Set(CARD_GLYPHS).size).toBe(80);
  expect(new Set(CARD_ABILITY_IDS).size).toBe(80);
  const base=renderToStaticMarkup(<CardIllustration id={18}/>);
  expect(base).toContain('ability-atlas.png');expect(base).toContain('data-gambit-card-art="18"');expect(base).toContain(abilityPosition(CARD_ABILITY_IDS[18]));
  expect(renderToStaticMarkup(<CardIllustration id={98}/>)).toBe(base);
  expect(renderToStaticMarkup(<CardIllustration id={60}/>)).toContain('potion_a.png');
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
  expect(new Set(RELIC_GLYPHS).size).toBe(10);expect(renderToStaticMarkup(<RelicGlyph id={34} effect={6}/>)).toContain('artifact_f2_unboundedenergyamulet.png');
  expect(renderToStaticMarkup(<RelicGlyph id={34} effect={6}/>)).toContain('tier-4');
  expect(STATUS_GLYPHS.draw).not.toBe(STATUS_GLYPHS.discard);expect(STATUS_GLYPHS.exhaust).toBeTruthy();
  expect(renderToStaticMarkup(<StatusGlyph kind="draw"/>)).toContain(DUELYST_STATUS_ART.draw.name+'.png');
  expect(renderToStaticMarkup(<StatusGlyph kind="discard"/>)).toContain(DUELYST_STATUS_ART.discard.name+'.png');
  expect(new Set(DUELYST_RELIC_ART.map(f=>f.name)).size).toBe(10);
  for(const f of [...DUELYST_RELIC_ART,...Object.values(DUELYST_STATUS_ART)]){expect(f.x+f.w).toBeLessThanOrEqual(f.W);expect(f.y+f.h).toBeLessThanOrEqual(f.H);expect(duelystIconStyle(f).backgroundPosition).not.toContain('NaN');}
 });
});
