import {describe,it,expect} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {createElement} from 'react';
import {LobbyHero} from './LobbyHero';
import {HERO_PLANES} from './heroResolution';

describe('independent high-resolution banner art plates',()=>{
 it('renders four distinct local image sources and preserves the live copy',()=>{
  const html=renderToStaticMarkup(createElement(LobbyHero,{de:false,motionEnabled:true},createElement('button',null,'Find games')));
  for(const plane of HERO_PLANES){
   expect(html).toContain('lobby-hero-layer-'+plane.id);
   expect(html).toContain('/lobby/art/'+plane.file);
  }
  expect(new Set(HERO_PLANES.map(p=>p.file)).size).toBe(4);
  expect(html).toContain('A different kind of night.');
  expect(html).toContain('Find games');
  expect(html).not.toContain('data-art-ready');
  expect(html).not.toContain('hero-parallax.avif');
  expect(html).not.toContain('<canvas');
 });
 it('honors disabled motion and retains localized headline',()=>{
  const html=renderToStaticMarkup(createElement(LobbyHero,{de:true,motionEnabled:false}));
  expect(html).toContain('data-motion="false"');
  expect(html).toContain('Eine Nacht wie keine andere.');
 });
});
