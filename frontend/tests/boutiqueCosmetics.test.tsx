import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {describe,expect,it} from 'vitest';
import {BannerArt,MemberCardArt,ChessPiece,ChessBoardPreview,boutiqueTheme,boardStyle,boutiqueDesignName} from '../src/lobby/BoutiqueCosmetics';
import {isShopSnapshot,previewShop,filterShop} from '../src/lobby/shopBridge';
import {ShopShowcase} from '../src/lobby/ShopShowcase';
import type {ShopKind} from '../src/lobby/shopBridge';
describe('Boutique expansion',()=>{
 it('accepts and filters all new native catalogue kinds',()=>{
  const kinds:ShopKind[]=['ProfileBanner','ChessPieceSet','ChessBoard','MemberCard'];
  const items=kinds.map((kind,i)=>({...previewShop.items[0],id:'boutique-'+i,kind}));
  const shop={...previewShop,items,total:items.length};
  expect(isShopSnapshot(shop)).toBe(true);
  for(const kind of kinds)expect(filterShop(items,kind,'all','','recommended')).toHaveLength(1);
 });
 it('uses the same bounded vector variants for previews and gameplay',()=>{
  expect(boutiqueTheme('chess-board-jade')).toBe('jade');
  expect(boutiqueTheme('unrecognized')).toBe('classic');
  expect(boardStyle('chess-board-jade')).not.toEqual(boardStyle('chess-board-neon'));
  expect(renderToStaticMarkup(createElement(ChessPiece,{piece:'K',variant:'chess-pieces-jade'}))).toContain('data-piece-set="jade"');
  expect(renderToStaticMarkup(createElement(ChessBoardPreview,{variant:'chess-board-jade'}))).toContain('boutique-board-preview');
  expect(renderToStaticMarkup(createElement(MemberCardArt,{variant:'member-card-neon',name:'Player'}))).toContain('data-card-finish="neon"');
 });
 it('only animates premium banners when explicitly enabled',()=>{
  expect(renderToStaticMarkup(createElement(BannerArt,{variant:'banner-celestial'}))).toContain('data-animation="off"');
  expect(renderToStaticMarkup(createElement(BannerArt,{variant:'banner-celestial',motion:true}))).toContain('data-animation="on"');
  expect(renderToStaticMarkup(createElement(BannerArt,{variant:'banner-jade',motion:true}))).toContain('data-animation="off"');
  for(const variant of ['amethyst','sakura','neon','aurora','moon','manor']){
   expect(renderToStaticMarkup(createElement(BannerArt,{variant:'banner-'+variant,motion:true}))).toContain('data-animation="on"');
  }
  expect(boutiqueDesignName('banner-manor')).toBe('The Hollow Manor');
  const item={...previewShop.items[0],kind:'ProfileBanner' as const,visualVariant:'banner-solar'};
  expect(renderToStaticMarkup(createElement(ShopShowcase,{item}))).toContain('data-animation="off"');
  expect(renderToStaticMarkup(createElement(ShopShowcase,{item,motionEnabled:true}))).toContain('data-animation="on"');
 });
 it('draws individual scene identities in banners and personalized club cards',()=>{
  for(const theme of ['classic','linen','walnut','marble','jade','velvet','sapphire','obsidian','amethyst','sakura','neon','celestial','aurora','solar','moon','manor']){
   const banner=renderToStaticMarkup(createElement(BannerArt,{variant:'banner-'+theme}));
   expect(banner).toContain('data-scene="'+theme+'"');
   expect(banner).toContain('data-animation="off"');
   if(['celestial','aurora','solar','moon','manor'].includes(theme))continue;
   const card=renderToStaticMarkup(createElement(MemberCardArt,{variant:'member-card-'+theme,name:'Timo',level:42,prestige:3}));
   expect(card).toContain('data-scene="'+theme+'"');
   expect(card).toContain('Timo');
   expect(card).toContain('LV 42 · P3');
  }
 });
});
