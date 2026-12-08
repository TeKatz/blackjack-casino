import {describe,it,expect} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {CARD_GLYPHS,RELIC_GLYPHS,STATUS_GLYPHS,CardIllustration,Health,Energy,RelicGlyph,PotionSprite,POTION_SPRITES,potionSpritePosition,StatusGlyph,healthPercent,EnemyTargetZone} from '../src/lobby/GambitHud';
import {CARD_ABILITY_IDS,abilityPosition} from '../src/lobby/gambitPixelAssets';
import {DUELYST_RELIC_ART,DUELYST_STATUS_ART,duelystIconStyle} from '../src/lobby/gambitDuelystIcons';
describe('Gambit polished HUD',()=>{
 it('renders eight distinct dedicated potion sprites and never a generic status glyph',()=>{
  expect(POTION_SPRITES).toHaveLength(8);const positions=new Set<string>();
  POTION_SPRITES.forEach((slug,id)=>{const html=renderToStaticMarkup(<PotionSprite id={id}/>);expect(html).toContain('data-potion="'+slug+'"');expect(html).toContain(potionSpritePosition(id));expect(html).not.toContain('gambit-status-pixel');positions.add(potionSpritePosition(id));});
  expect(positions.size).toBe(8);expect(renderToStaticMarkup(<PotionSprite id={-1}/>)).toBe('');
 });
 it('never applies an ornate button skin to the sprite targeting region',()=>{
  const active=renderToStaticMarkup(<EnemyTargetZone enabled onSelect={()=>{}}/>);
  expect(active).toBe('<div class="gambit-target-hitbox" aria-hidden="true" data-enabled="true"></div>');
  const pending=renderToStaticMarkup(<EnemyTargetZone enabled={false} onSelect={()=>{}}/>);
  expect(pending).toContain('data-enabled="false"');expect(pending).not.toContain('<button');
 });
 it('uses 80 distinct card motifs and preserves upgraded identity',()=>{
  expect(CARD_GLYPHS).toHaveLength(80);expect(new Set(CARD_GLYPHS).size).toBe(80);
  expect(new Set(CARD_ABILITY_IDS).size).toBe(80);
  const base=renderToStaticMarkup(<CardIllustration id={18}/>);
  expect(base).toContain('ability-atlas.png');expect(base).toContain('data-gambit-card-art="18"');expect(base).toContain(abilityPosition(CARD_ABILITY_IDS[18]));
  expect(renderToStaticMarkup(<CardIllustration id={98}/>)).toBe(base);
  const positions=new Set<string>();
  for(let id=0;id<80;id++){
   const html=renderToStaticMarkup(<CardIllustration id={id}/>);
   expect(html).toContain('ability-atlas.png');
   expect(html).toContain('data-gambit-card-art="'+id+'"');
   expect(html).toContain('gambit-card-pixel-art');
   expect(html).toContain(abilityPosition(CARD_ABILITY_IDS[id]));
   expect(html).not.toMatch(/<img|<svg|\/gambit\/external\/|mask-image|card-item-art/);
   expect((html.match(/ability-atlas\.png/g)??[]).length).toBe(1);
   expect(renderToStaticMarkup(<CardIllustration id={id+80}/>)).toBe(html);
   positions.add(abilityPosition(CARD_ABILITY_IDS[id]));
  }
  expect(positions.size).toBe(80);
 });
 it('keeps alchemy motifs explicitly allocated in the shared atlas',()=>{
  // Flask, tonic, catalyst, antidote, elixir and toxic flask were previously mixed-pack images.
  expect([60,63,64,67,70,74].map(id=>CARD_ABILITY_IDS[id])).toEqual([38,2,79,25,21,5]);
 });
 it('clamps health and renders the full track accurately',()=>{
  expect(healthPercent(50,50)).toBe(100);expect(healthPercent(25,50)).toBe(50);expect(healthPercent(0,50)).toBe(0);
  expect(healthPercent(90,50)).toBe(100);expect(healthPercent(-1,50)).toBe(0);expect(healthPercent(10,0)).toBe(0);
  expect(renderToStaticMarkup(<Health value={50} max={50} enemy/>)).toContain('width:100%');
 });
 it('renders actual HP and a separate non-mutating projection segment',()=>{
  const html=renderToStaticMarkup(<Health value={40} max={80} projected={25} enemy/>);expect(html).toContain('aria-valuenow="40"');expect(html).toContain('gambit-health-projection loss');expect(html).toContain('40 / 80 HP');expect(html).toContain('-15');
 });
 it('previews energy without changing the displayed actual value',()=>{const html=renderToStaticMarkup(<Energy value={3} projected={1} language="en"/>);expect(html).toContain('3 Energy');expect((html.match(/forecast-spend/g)??[]).length).toBe(2);});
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
