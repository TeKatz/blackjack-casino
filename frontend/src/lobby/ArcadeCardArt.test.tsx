import {describe,expect,it} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {ArcadeCardArt} from './ArcadeCardArt';

const scenes=[
 ['midnight-wings','preview-wings-pipes','preview-wings-scroll'],
 ['cave-escape','preview-cave-ship','preview-cave-glide'],
 ['hexagon-hell','preview-hex-outer','preview-hex-approach'],
 ['perfect-stack','preview-stack-drop','preview-stack-vertical'],
 ['spike-rush','preview-spike-cube','preview-spike-jump'],
 ['blade-timing','preview-blade-throw','preview-blade-launch'],
 ['bullet-storm','arcade-bullet-dodger','au-dodge'],
 ['neon-breaker','arcade-breaker-ball','an-ball'],
 ['death-snake','arcade-snake-face','ad-bite'],
 ['endless-ascent','preview-ascent-player','preview-ascent-bound'],
] as const;

describe('Arcade tile illustrations and motion ownership',()=>{
 it.each(scenes)('%s renders its own gameplay scene', (id)=>{
  const svg=renderToStaticMarkup(<ArcadeCardArt id={id}/>);
  expect(svg).toContain('class="arcade-scene"');
  expect(svg).toContain('data-arcade-scene="'+id+'"');
  expect(svg).toContain('aria-hidden="true"');
 });
 it('keeps generated artwork IDs unique across mounted cards',()=>{
  const all=scenes.map(([id])=>renderToStaticMarkup(<ArcadeCardArt id={id}/>)).join('');
  const ids=Array.from(all.matchAll(/ id="(arcade-[^"]+)"/g),match=>match[1]);
  expect(new Set(ids).size).toBe(ids.length);
 });

});
