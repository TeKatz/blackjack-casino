import {describe,it,expect} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {RoyalJourney,journeyIndex,journeyPageSize,journeyPoints} from '../src/lounge/RoyalJourney';
import type {JewelLevel,JewelState} from '../src/lounge/jewelsBridge';

function catalog(n:number):JewelLevel[]{
 return Array.from({length:n},(_,i)=>({number:i+1,name:'Level '+(i+1),moves:20,score:1500,emeralds:0,rubies:0,sapphires:0,room:Math.floor(i/10)+1,roomName:'Room '+(Math.floor(i/10)+1),chapter:Math.floor(i/50)+1,chapterName:'Chapter '+(Math.floor(i/50)+1),shape:'classic',mask:Array<boolean>(64).fill(true),layoutName:'Test layout',palette:[0,1,2,3,4,5],frostGoal:0,chainGoal:0,marbleGoal:0,sealGoal:0,treasureGoal:0}));
}
function fixture(n:number,unlocked:number):JewelState{
 return {session:'f3700365-661f-433d-8ae1-f3ebcda2331a',revision:0,screen:'menu',hasSaved:false,unlocked,bestScores:Array<number>(n).fill(0),stars:Array<number>(n).fill(0),levels:catalog(n),run:null};
}
describe('Royal Journey scalable navigation',()=>{
 it('groups a 1000-level catalog without hardcoded chapter or room counts',()=>{
  const chapters=journeyIndex(catalog(1000));
  expect(chapters).toHaveLength(20);expect(chapters[19].rooms).toHaveLength(5);
  expect(chapters[19].rooms[4].levels[9].number).toBe(1000);
  expect(journeyIndex(catalog(53))[1].rooms[0].levels).toHaveLength(3);
  expect(journeyPageSize).toBe(10);
 });
 it('renders only the current path page, keeps locks and current level, and exposes direct navigation',()=>{
  const markup=renderToStaticMarkup(<RoyalJourney state={fixture(1000,537)} language="en" busy={false} onStart={()=>{}} onResume={()=>{}}/>);
  expect((markup.match(/data-map-level="/g)||[]).length).toBe(10);
  expect(markup).toContain('data-map-level="537"');expect(markup).toContain('data-selected-level="537"');
  expect(markup).toContain('data-locked="true"');expect(markup).toContain('data-current="true"');
  expect(markup).toContain('data-journey-view="quick"');expect(markup).toContain('id="journey-level-jump"');
  expect(markup).toContain('max="1000"');expect(markup).toContain('data-journey-room="54"');
 });
 it('keeps path nodes inside the plate for full and partial pages',()=>{
  for(let n=1;n<=10;n++){
   const points=journeyPoints(n);expect(points).toHaveLength(n);
   expect(new Set(points.map(p=>p.x+':'+p.y)).size).toBe(n);
   for(const p of points){expect(p.x).toBeGreaterThanOrEqual(10);expect(p.x).toBeLessThanOrEqual(90);expect(p.y).toBeGreaterThanOrEqual(20);expect(p.y).toBeLessThanOrEqual(80);}
  }
  expect(journeyPoints(10)[4].x).toBe(journeyPoints(10)[5].x);
 });
 it('renders the second chapter with its own theme and new color goals',()=>{
  const state=fixture(100,51);
  state.levels[50]={...state.levels[50],chapterName:'The Lost Dynasty',roomName:'The Sandstone Court',name:'Sandstone Arrival',diamonds:16,topaz:18,garnets:20};
  const markup=renderToStaticMarkup(<RoyalJourney state={state} language="en" busy={false} onStart={()=>{}} onResume={()=>{}}/>);
  expect(markup).toContain('data-campaign-chapter="2"');
  expect(markup).toContain('The Lost Dynasty');expect(markup).toContain('The Sandstone Court');
  expect(markup).toContain('data-map-level="51"');expect(markup).toContain('data-map-level="60"');
  expect(markup).toContain('data-selected-level="51"');expect(markup).toContain('Diamond');expect(markup).toContain('Violet Topaz');expect(markup).toContain('Golden Garnet');
 });
});
