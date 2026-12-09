import {describe,expect,it} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {ShopShowcase} from './ShopShowcase';
import {PlayerPortrait,portraitPath} from './Cosmetics';
import type {ShopItem} from './shopBridge';

const guest:ShopItem={
 id:'portrait-secret-guest',name:'The Secret Guest',
 description:'She appears before the room remembers.',kind:'Portrait',
 visualVariant:'portrait-secret-guest',price:0,shopAvailable:false,
 requiredPrestige:0,owned:false,equipped:false,canBuy:false,
};
describe('The Secret Guest premium portrait',()=>{
 it('renders the distinct static portrait even when gameplay motion is enabled',()=>{
  const html=renderToStaticMarkup(<ShopShowcase item={guest} motionEnabled/>);
  expect(html).toContain('data-secret-guest="true"');
  expect(html).toContain('catalog-exclusive');
  expect(html).toContain('/shop/portraits/secret-guest.jpg');
  expect(html).not.toContain('/shop/portraits/secret-guest.svg');
 });
 it('keeps the distinct profile finish and still in the player identity view',()=>{
  expect(portraitPath('portrait-secret-guest')).toBe('/shop/portraits/secret-guest.jpg');
  const html=renderToStaticMarkup(<PlayerPortrait portrait="portrait-secret-guest" frame="classic"/>);
  expect(html).toContain('secret-guest-profile');
  expect(html).toContain('/shop/portraits/secret-guest.jpg');
  expect(html).toContain('secret-guest-profile-spark');
 });
 it('does not change other portrait markup or previews',()=>{
  const other={...guest,id:'portrait-midnight-lady',visualVariant:'portrait-midnight-lady'};
  const shop=renderToStaticMarkup(<ShopShowcase item={other}/>);
  expect(shop).not.toContain('data-secret-guest');
  expect(shop).toContain('/shop/portraits/midnight-lady.png');
  expect(renderToStaticMarkup(<PlayerPortrait portrait="portrait-midnight-lady" frame="classic"/>))
   .not.toContain('secret-guest-profile');
 });
});
