import {describe,it,expect} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {jewelVariantArt,jewelVariantSvg,effectPalette} from '../src/lounge/jewelCosmeticArt';
import {jewelTones} from '../src/lounge/royalJewelsSound';
import {JewelGem} from '../src/lounge/jewels';
import {JewelEffects,jewelVisualBudget,jewelEffectGeometry} from '../src/lounge/jewelMechanics';
import {JewelMenuNavigation,RoyalPrestigePage} from '../src/lounge/JewelMenu';
import {retainJewelSnapshot} from '../src/lounge/jewelsBridge';
import {JewelShop,PrestigeSummary} from '../src/lounge/JewelShop';
import {RoyalJourney} from '../src/lounge/RoyalJourney';
import {defaultJewelCosmetics,isJewelState,completedLevel} from '../src/lounge/jewelsBridge';
import type {JewelState,JewelLevel,JewelShopItem} from '../src/lounge/jewelsBridge';

const levels:JewelLevel[]=Array.from({length:3},(_,i)=>({number:i+1,name:'Level '+(i+1),moves:16,score:1400,emeralds:0,rubies:0,sapphires:0,room:1,roomName:'Test',chapter:1,chapterName:'Royal Collection',shape:'classic',mask:Array<boolean>(64).fill(true),layoutName:'Test',palette:[0,1,2,3,4,5],frostGoal:0,chainGoal:0,marbleGoal:0,sealGoal:0,treasureGoal:0}));
const items:JewelShopItem[]=[
 {id:'gem-0-classic',kind:'gem',color:0,style:'classic',stars:0,name:'Royal Classic',nameDe:'Royal Classic'},
 {id:'gem-0-silver',kind:'gem',color:0,style:'silver',stars:10,name:'Imperial Silver',nameDe:'Imperiales Silber'},
 {id:'gem-0-obsidian',kind:'gem',color:0,style:'obsidian',stars:50,name:'Obsidian Luxury',nameDe:'Obsidian-Luxus'}
];
const state:JewelState={session:'f3700365-661f-433d-8ae1-f3ebcda2331a',revision:0,screen:'menu',hasSaved:false,unlocked:3,bestScores:[0,1000,0],stars:[0,2,0],levels,run:null,cozyCompleted:[true,false,false],cosmetics:defaultJewelCosmetics,shop:items,ranks:[{stars:0,name:'Novice',nameDe:'Novize'},{stars:10,name:'Apprentice',nameDe:'Lehrling'}]};
describe('Royal Atelier',()=>{
 it('has eighteen distinct self-contained vector designs and retains the original asset aliases',()=>{
  const variants=[];
  for(let color=0;color<6;color++)for(const style of ['silver','obsidian','celestial']){
   const svg=jewelVariantSvg(color,style),uri=jewelVariantArt(color,style);
   expect(svg).toContain('viewBox="0 0 100 100"');expect(svg).toContain('<linearGradient');expect(svg).toContain('<polygon');
   expect(uri.startsWith('data:image/svg+xml,')).toBe(true);
   expect(decodeURIComponent(uri.slice('data:image/svg+xml,'.length))).toBe(svg);
   expect(renderToStaticMarkup(<JewelGem color={color} variant={style}/>)).toContain('data-variant="'+style+'"');
   variants.push(uri);
  }
  expect(new Set(variants).size).toBe(18);
  expect(jewelVariantArt(0,'invalid')).toBe('/jewels/royal-diamond.svg');
 });
 it('keeps bounded effects for every cosmetic palette',()=>{
  const effects=Array.from({length:128},(_,i)=>({kind:'crown',origin:i%64,targets:Array.from({length:64},(_,i)=>i)}));
  for(const style of Object.keys(effectPalette)){
   const g=jewelEffectGeometry(effects,style);
   expect(g.rays.length).toBeLessThanOrEqual(6);
   expect(g.rays.reduce((n,r)=>n+(r.d.match(/M/g)||[]).length,0)).toBeLessThanOrEqual(jewelVisualBudget.raySegments);
   expect(renderToStaticMarkup(<JewelEffects effects={effects} styleName={style}/>)).toContain(effectPalette[style].stroke);
  }
 });
 it('provides three distinct sound sets with bounded voices and pitch',()=>{
  const base=jewelTones('match',4);
  for(const style of ['velvet','crystal','celestial']){
   const tones=jewelTones('match',4,style);expect(tones).not.toEqual(base);expect(tones.length).toBe(base.length);
   for(const tone of tones){expect(tone.hz).toBeLessThan(4000);expect(tone.volume).toBeLessThan(.1);}
  }
 });
 it('shows locked previews, equipped item and rank from lifetime stars',()=>{
  const markup=renderToStaticMarkup(<JewelShop state={state} language="en" busy={false} onEquip={()=>{}} onBack={()=>{}} error=""/>);
  expect(markup).toContain('data-shop-item="gem-0-silver" data-unlocked="false"');
  expect(markup).toContain('data-shop-item="gem-0-classic" data-unlocked="true" data-equipped="true"');
  expect(markup).toContain('Imperial Silver');expect(markup).toContain('data-prestige-stars="2"');
  expect(renderToStaticMarkup(<PrestigeSummary state={state} language="en"/>)).toContain('8 ★ to Apprentice');
 });
 it('marks Cozy-only levels without counting them as stars and validates the extended bridge',()=>{
  expect(completedLevel(state,1)).toBe(true);expect(completedLevel(state,2)).toBe(true);expect(completedLevel(state,3)).toBe(false);
  const markup=renderToStaticMarkup(<RoyalJourney state={state} language="en" busy={false} onStart={()=>{}} onResume={()=>{}}/>);
  expect(markup).toContain('data-cozy-toggle');expect(markup).toContain('data-cozy-completed="true"');expect(markup).toContain('✓ ∞');
  expect(isJewelState(state)).toBe(true);
  expect(isJewelState({...state,cozyCompleted:[true,false]})).toBe(false);
  expect(isJewelState({...state,cosmetics:{gems:['unknown','classic','classic','classic','classic','classic'],frame:'classic',effect:'classic'}})).toBe(false);
  expect(isJewelState({...state,ranks:[{stars:5,name:'X',nameDe:'X'}]})).toBe(false);
 });
 it('separates journey, prestige and atelier into three stable menu destinations',()=>{
  const html=renderToStaticMarkup(<JewelMenuNavigation page="prestige" onChange={()=>{}} language="de" busy={false} state={state}/>);
  for(const name of ['journey','prestige','atelier'])expect(html).toContain('data-jewel-page="'+name+'"');
  expect(html).toContain('data-jewel-page="prestige" aria-current="page"');
  const progress=renderToStaticMarkup(<RoyalPrestigePage state={state} language="en" onShop={()=>{}}/>);
  expect(progress).toContain('data-rank-stars="0" data-achieved="true" data-current="true"');
  expect(progress).toContain('Next cosmetic unlocks');expect(progress).toContain('Imperial Silver');expect(progress).toContain('Cozy only');
 });
 it('keeps unchanged revision objects and accepts newer or new-session snapshots',()=>{
  const repeated=JSON.parse(JSON.stringify(state)) as JewelState;
  expect(retainJewelSnapshot(state,repeated)).toBe(state);
  const next={...state,revision:1};expect(retainJewelSnapshot(state,next)).toBe(next);
  expect(retainJewelSnapshot(next,state)).toBe(next);
  const session={...state,session:'new'};expect(retainJewelSnapshot(next,session)).toBe(session);
  expect(retainJewelSnapshot(state,null)).toBeNull();
 });
});
