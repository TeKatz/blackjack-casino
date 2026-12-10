import {describe,it,expect} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {LoungePreview} from '../src/lounge/LoungePreview';
import {MemoryIllustration} from '../src/lounge/MemoryIllustration';
import {BackroomItemIcon} from '../src/lounge/BackroomItemIcon';
import {loungeIds} from '../src/lounge/bridge';
import {CabinetOrnaments} from '../src/nineLives/CabinetOrnaments';
import {Die,DiceCube} from '../src/dice/DiceCube';
import {DICE_SET_SKINS,diceSkin} from '../src/dice/diceSkins';
import {createExpansionTwoRun,rotateCircuit} from '../src/lobby/arcadeExpansionTwoEngine';

const palette={top:'#e0b38b',bottom:'#87503b',pips:'#302a29',
 edge:'#f2ce9e',glow:null,engraved:true};
describe('Quality package 3 visual contracts',()=>{
 it('gives every Lounge activity its own layered vector illustration in all card formats',()=>{
  const motifs: Record<typeof loungeIds[number]|'chess',string> = {
   sudoku:'art-flash',solitaire:'art-fan-left','word-search':'art-trace',memory:'art-pair',
   jigsaw:'art-jigsaw','tales-backroom':'art-dice','tower-defense':'art-turret',
   minesweeper:'art-flash',nonograms:'art-pixel',mahjong:'art-pair',chess:'art-knight',jewels:'art-jewel',
  };
  const ids=loungeIds;
  expect(loungeIds).toHaveLength(12);
  for(const format of ['featured','standard','compact'] as const){
   const scenes=ids.map(id=>{
    const html=renderToStaticMarkup(<LoungePreview id={id} format={format}/>);
    expect(html).toContain('data-art="'+id+'"');
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('<svg');
    expect(html).not.toContain('<img');
    expect(html).toContain(format==='compact'?'viewBox="0 0 320 120"':'viewBox="0 0 320 180"');
    expect(html).toContain('preserveAspectRatio="xMidYMid meet"');
    const scene=html.slice(html.indexOf('class="art-scene"'),html.lastIndexOf('</svg>'));
    expect(scene).toContain(motifs[id]);
    expect(scene).toMatch(/<(rect|path|circle|ellipse)\b/);
    if(id==='tower-defense')expect(scene).toContain('art-projectile');
    if(id==='chess')expect(scene).toContain('art-trace');
    if(id==='jewels'){expect(scene).toContain('/jewels/royal-diamond.svg');expect(scene).toContain('/jewels/royal-emerald.svg');expect(scene).toContain('/jewels/royal-ruby.svg');}
    return scene;
   });
   expect(new Set(scenes).size).toBe(12);
  }
 });
 it('renders SVG material illustrations rather than platform emoji on both Memory decks',()=>{
  for(const [deck,names] of [
   ['animals',['Cat','Dog','Rabbit','Butterfly','Whale','Snake','Penguin','Crab']],
   ['fruits',['Apple','Banana','Grapes','Strawberry','Pineapple','Cupcake','Coffee','Cheese']]
  ] as const){
   for(const name of names){
    const html=renderToStaticMarkup(<MemoryIllustration deck={deck} name={name} accent="#bd8459"/>);
    expect(html).toContain('class="memo-illustration"');
    expect(html).toContain('aria-label="'+name+'"');
    expect(html).toContain('<path');
   }
  }
 });
 it('links all thirteen cosmetic D6 sets to recognizable material styling',()=>{
  expect(Object.keys(DICE_SET_SKINS)).toHaveLength(13);
  const htmls=Object.keys(DICE_SET_SKINS).map(variant=>{
   const html=renderToStaticMarkup(<DiceCube value={6} previousValue={6} palette={palette}
    rolling={false} index={0} variant={variant}/>);
   expect(html).toContain('data-skin="'+variant+'"');
   expect(html).toContain('data-material="'+diceSkin(variant).surface+'"');
   expect(html).toContain('md-die-flat-face');
   expect(html).toContain('class="md-die-roll-3d" style="visibility:hidden"');
   expect(html).toContain('class="md-die-flat-face" style="visibility:visible"');
   expect(html).not.toContain('data-testid="dice-rolling-3d"');
   expect((html.match(/data-material="/g)??[])).toHaveLength(8);
   return html;
  });
  expect(new Set(htmls).size).toBe(13);
  expect(renderToStaticMarkup(<Die value={5} palette={palette} variant="dice-copper"/>))
   .toContain('data-skin="dice-copper"');
 });
 it('keeps Nine Lives celestial engraving on the stationary cabinet',()=>{
  const html=renderToStaticMarkup(<CabinetOrnaments/>);
  expect(html).toContain('class="nine-cabinet-ornaments"');
  expect(html).toContain('aria-hidden="true"');
  expect(html.match(/<svg/g)).toHaveLength(2);
  expect(html).not.toContain('nine-reel-tile');
 });
 it('provides usable miniature inventory icons for all native item kinds',()=>{
  for(const kind of ['Quest','Consumable','Utility','Relic']){
   const html=renderToStaticMarkup(<BackroomItemIcon kind={kind} name="Example"/>);
   expect(html).toContain('class="backroom-inventory-icon"');
   expect(html).toContain('<path');
  }
 });
 it('starts a visually eased Circuit Rush tile turn without changing puzzle mechanics',()=>{
  const run=createExpansionTwoRun('circuit-rush',731);
  if(run.kind!=='circuit-rush')throw new Error('Expected Circuit Rush');
  const tile=run.tiles[0];
  rotateCircuit(run,tile.c,tile.r);
  expect(run.turnClock).toBe(.32);
  expect(run.turnCell).toEqual({c:tile.c,r:tile.r});
 });
});
