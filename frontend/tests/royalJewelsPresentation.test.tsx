import {describe,it,expect} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {JewelGem} from '../src/lounge/jewels';
import {gemArt,gemColors,gemNames} from '../src/lounge/royalJewelsArt';
import {jewelTones} from '../src/lounge/royalJewelsSound';
import type {JewelSoundCue} from '../src/lounge/royalJewelsSound';

describe('Royal Jewels presentation',()=>{
 it('preserves the six native color IDs and renders one distinct local vector cut per stone',()=>{
  expect(gemArt).toEqual(['diamond','emerald','ruby','sapphire','topaz','garnet'].map(n=>'/jewels/royal-'+n+'.svg'));
  expect(new Set(gemColors).size).toBe(6);
  expect(gemNames[1][0]).toBe('Emerald');expect(gemNames[2][0]).toBe('Ruby');expect(gemNames[3][0]).toBe('Sapphire');
  for(let id=0;id<6;id++){
   const markup=renderToStaticMarkup(<JewelGem color={id}/>);
   expect(markup).toContain('src="'+gemArt[id]+'"');
   expect(markup).not.toContain('jewel-glint');
   expect(renderToStaticMarkup(<JewelGem color={id} glint/>)).toContain('jewel-glint');
  }
 });
 it('uses short bounded synthesized cues and raises cascade pitch without changing the engine',()=>{
  const cues:JewelSoundCue[]=['select','swap','invalid','match','victory','defeat'];
  for(const cue of cues){
   const tones=jewelTones(cue,1);expect(tones.length).toBeGreaterThan(0);expect(tones.length).toBeLessThanOrEqual(10);
   for(const tone of tones){expect(tone.hz).toBeGreaterThan(0);expect(tone.hz).toBeLessThan(4000);expect(tone.at).toBeGreaterThanOrEqual(0);expect(tone.duration).toBeGreaterThan(.012);expect(tone.volume).toBeGreaterThan(0);expect(tone.volume).toBeLessThan(.1);}
  }
  expect(jewelTones('match',3)[0].hz).toBeGreaterThan(jewelTones('match',1)[0].hz);
  expect(jewelTones('match',64)).toEqual(jewelTones('match',6));
  expect(jewelTones('victory')).not.toEqual(jewelTones('defeat'));
 });
});
