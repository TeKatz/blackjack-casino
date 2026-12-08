import {describe,it,expect} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {Figure,CardArt,Backdrop,GambitTileArt} from '../src/lobby/GambitArt';
import {getImpact} from '../src/lobby/GambitScreen';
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
  expect(cards.every((s,i)=>s.includes('data-gambit-card-art="'+i+'"')&&s.includes('ability-atlas.png')&&!s.includes('<svg'))).toBe(true);
  expect(renderToStaticMarkup(<Backdrop act={2} room="shop"/>)).toContain('<svg');
  expect(renderToStaticMarkup(<GambitTileArt/>)).toContain('gambit-backdrop');
 });
});
describe('Confirmed combat feedback',()=>{
 const run={hero:0,difficulty:0,starter:0,seed:42,act:1,room:1,health:84,maxHealth:84,gold:35,energy:3,block:0,strength:0,weak:0,turn:1,enemy:2,enemyHealth:38,enemyMaxHealth:38,enemyBlock:0,enemyPoison:0,enemyWeak:0,enemyVulnerable:0,event:-1,victories:0,played:0,phase:'battle',elite:false,deck:[0,1],hand:[0],draw:[1],discard:[],relics:[],offers:[],routes:[],path:['battle'],log:[]};
 it('only reports state changes within the same encounter',()=>{
  expect(getImpact(null,run,1)).toBeNull();
  expect(getImpact(run,run,2)).toBeNull();
  expect(getImpact(run,{...run,enemyHealth:31,played:1},2)).toEqual({revision:2,enemy:7,player:0,heal:0,block:0});
  expect(getImpact(run,{...run,health:78,turn:2},3)?.player).toBe(6);
  expect(getImpact(run,{...run,enemyHealth:0,phase:'reward',played:1},4)?.enemy).toBe(38);
  expect(getImpact(run,{...run,room:2,enemyHealth:4},4)).toBeNull();
 });
});
