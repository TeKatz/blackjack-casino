import {describe,expect,it} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {ShopShowcase} from './ShopShowcase';
import type {ShopItem} from './shopBridge';

const secret:ShopItem={
  id:'portrait-secret-guest',
  kind:'Portrait',
  name:'The Secret Guest',
  description:'She appears before the room remembers.',
  visualVariant:'portrait-secret-guest',
  price:0,
  shopAvailable:false,
  requiredPrestige:0,
  owned:false,
  equipped:false,
  canBuy:false,
};

describe('Static exclusive portrait catalogue preview',()=>{
  it('uses the approved still regardless of motion settings, without loading animated assets',()=>{
    for(const motionEnabled of [true,false]){
      const html=renderToStaticMarkup(<ShopShowcase item={secret} motionEnabled={motionEnabled}/>);
      expect(html).toContain('data-secret-guest="true"');
      expect(html).toContain('src="/shop/portraits/secret-guest.jpg"');
      expect(html).toContain('loading="lazy"');
      expect(html).toContain('decoding="async"');
      expect(html).toContain('catalog-exclusive');
      expect(html).not.toContain('secret-guest.svg');
      expect(html).not.toContain('data-shop-fx');
    }
  });
});
