import {memo} from 'react';
import type {CSSProperties} from 'react';
import {ProfileFrame,DicePreview,CosmeticTitle,portraitPath} from './Cosmetics';
import {resolveCardSkin} from '../blackjack/cardSkins';
import {shopMaterial,shopVisualTier} from './ShopVisualModel';
import type {ShopItem} from './shopBridge';
import {BannerArt,MemberCardArt,ChessSetPreview,ChessBoardPreview} from './BoutiqueCosmetics';

export const ShopShowcase=memo(function ShopShowcase({item,motionEnabled=false}:{item:ShopItem;motionEnabled?:boolean}){
 const skin=item.kind==='CardSet'?resolveCardSkin(item.visualVariant):null;
 const secret=item.id==='portrait-secret-guest';
 return <div className={'shop-catalog-art catalog-'+item.kind.toLowerCase()}
   data-shop-kind={item.kind} data-material={shopMaterial(item.kind,item.visualVariant)}
   data-quality={shopVisualTier(item)} data-secret-guest={secret?'true':undefined}>
   {skin?<div className="catalog-card-pair" style={{'--card-back-a':skin.backA,'--card-back-b':skin.backB,
       '--card-accent':skin.accent,'--card-face-a':skin.faceA,'--card-face-b':skin.faceB,'--card-border':skin.border,'--card-ink':skin.black} as CSSProperties}>
     <div className="catalog-card-back"><span>✦</span><strong>{skin.mark}</strong><span>✦</span></div>
     <div className="catalog-card-face"><span>A ♠</span><strong>♠</strong><span>♠ A</span></div>
   </div>:item.kind==='DiceSet'?<DicePreview variant={item.visualVariant}/>:item.kind==='Frame'?
      <ProfileFrame variant={item.visualVariant} large><span className="catalog-frame-crest" aria-hidden="true">♠</span></ProfileFrame>:
      item.kind==='Portrait'?<img src={portraitPath(item.visualVariant)} alt={item.name} loading="lazy" decoding="async" width={160} height={160}/>:
      item.kind==='ProfileBanner'?<BannerArt variant={item.visualVariant} motion={motionEnabled}/>:item.kind==='MemberCard'?<MemberCardArt variant={item.visualVariant} name="CLUB MEMBER"/>:item.kind==='ChessPieceSet'?<ChessSetPreview variant={item.visualVariant}/>:item.kind==='ChessBoard'?<ChessBoardPreview variant={item.visualVariant}/>:<div className="catalog-title"><small>THE MIDNIGHT CLUB</small><strong><CosmeticTitle variant={item.visualVariant}>{item.name}</CosmeticTitle></strong><span aria-hidden="true">✦</span></div>}
   {secret&&<span className="catalog-exclusive">✦ EXCLUSIVE</span>}
 </div>;
});
