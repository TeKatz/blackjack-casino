import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {describe,expect,it} from 'vitest';
import {BannerArt,MemberCardArt,ChessPiece,ChessBoardPreview,boutiqueTheme,boardStyle} from '../src/lobby/BoutiqueCosmetics';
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
 it('only animates the equipped premium banner when explicitly enabled',()=>{
  expect(renderToStaticMarkup(createElement(BannerArt,{variant:'banner-celestial'}))).toContain('data-animation="off"');
  expect(renderToStaticMarkup(createElement(BannerArt,{variant:'banner-celestial',motion:true}))).toContain('data-animation="on"');
  expect(renderToStaticMarkup(createElement(BannerArt,{variant:'banner-jade',motion:true}))).toContain('data-animation="off"');
  const item={...previewShop.items[0],kind:'ProfileBanner' as const,visualVariant:'banner-solar'};
  expect(renderToStaticMarkup(createElement(ShopShowcase,{item}))).toContain('data-animation="off"');
  expect(renderToStaticMarkup(createElement(ShopShowcase,{item,motionEnabled:true}))).toContain('data-animation="on"');
 });
});
