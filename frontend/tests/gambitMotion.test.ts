import {describe,it,expect} from 'vitest';
import motionCss from '../src/lobby/gambit-motion.css?raw';

describe('Gambit card deal and affordability',()=>{
 it('does not pin card opacity to full visibility after the deal animation',()=>{
  expect(motionCss).toMatch(/animation:gambit-card-deal[^;{}]*backwards\}/);
  const deal=motionCss.match(/@keyframes gambit-card-deal\{from\{[^}]*\}to\{([^}]*)\}\}/);
  expect(deal).not.toBeNull();
  expect(deal?.[1]).not.toMatch(/opacity\s*:/);
 });
 it('dims only genuinely unavailable hand cards independently of the animation lock',()=>{
  expect(motionCss).toMatch(/\.gambit-hand \.gambit-card\.unavailable:disabled\{opacity:\.48;filter:saturate\(\.35\)\}/);
 });
});
