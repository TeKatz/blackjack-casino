import {useState} from 'react';
import type {CSSProperties} from 'react';
import {defaultJewelCosmetics} from './jewelsBridge';
import type {JewelState,JewelShopItem} from './jewelsBridge';
import {jewelVariantArt,effectPalette} from './jewelCosmeticArt';
import {gemNames} from './royalJewelsArt';
type Language='en'|'de';
export function PrestigeSummary({state:s,language}:{state:JewelState;language:Language}){
 const stars=s.stars.reduce((sum,n)=>sum+n,0),ranks=s.ranks??[],index=ranks.reduce((best,r,i)=>r.stars<=stars?i:best,-1),rank=ranks[index],next=ranks[index+1],de=language==='de';
 return <div className="jewel-prestige" data-prestige-stars={stars}>
  <span className="jewel-prestige-medal" aria-hidden="true">♛</span><div><small>ROYAL PRESTIGE {index>=0?' · '+(index+1):''}</small><strong>{rank?(de?rank.nameDe:rank.name):'Novice'}</strong>
  <div className="jewel-prestige-track"><span style={{width:next&&rank?((stars-rank.stars)/(next.stars-rank.stars)*100)+'%':'100%'}}/></div>
  <small>{next?de?`${next.stars-stars} ★ bis ${next.nameDe}`:`${next.stars-stars} ★ to ${next.name}`:de?'Alle aktuellen Ränge erreicht':'All current ranks earned'}</small></div><b>{stars} ★</b>
 </div>;
}
export function JewelShop({state:s,language,busy,onEquip,onBack,onPreviewSound,error}:{state:JewelState;language:Language;busy:boolean;onEquip:(id:string)=>void;onBack:()=>void;onPreviewSound?:(style:string)=>void;error:string}){
 const de=language==='de',l=(en:string,ger:string)=>de?ger:en,stars=s.stars.reduce((a,b)=>a+b,0),equipped=s.cosmetics??defaultJewelCosmetics,items=s.shop??[];
 const [tab,setTab]=useState<'gem'|'frame'|'effect'|'sound'>('gem'),[color,setColor]=useState(0),[preview,setPreview]=useState<string|null>(null);
 const visible=items.filter(i=>i.kind===tab&&(tab!=='gem'||i.color===color));
 const activeStyle=tab==='gem'?equipped.gems[color]:tab==='frame'?equipped.frame:tab==='effect'?equipped.effect:equipped.sound??'classic';
 const selected=visible.find(i=>i.id===preview)??visible.find(i=>i.style===activeStyle)??visible[0];
 function choose(next:'gem'|'frame'|'effect'|'sound'){setTab(next);setPreview(null);}
 function owned(i:JewelShopItem){return i.stars<=stars;}
 const style=selected?.style??'classic',palette=effectPalette[style]??effectPalette.classic;
 return <div className="jewel-shop" data-jewel-shop data-prestige-stars={stars}>
  <section className="jewel-shop-showcase jewel-panel">
   <div className="jewel-shop-title"><div><small>ROYAL PRESTIGE · ATELIER</small><h2>{l('Royal Atelier','Royal Atelier')}</h2><p>{l('Craft your own collection of jewels, frames and light.','Gestalte deine eigene Kollektion aus Edelsteinen, Rahmen und Licht.')}</p></div><button onClick={onBack} disabled={busy}>{l('← Journey','← Reise')}</button></div>
   <div className="jewel-atelier-balance"><span><small>{l('PERMANENT STARS','DAUERHAFTE STERNE')}</small><strong>{stars} ★</strong></span><span><small>{l('UNLOCKED','FREIGESCHALTET')}</small><strong>{items.filter(owned).length} / {items.length}</strong></span><p>{l('Stars unlock cosmetics permanently. Nothing is spent.','Sterne schalten Kosmetik dauerhaft frei. Nichts wird ausgegeben.')}</p></div>
   <div className="jewel-shop-preview" data-preview-kind={tab} data-frame={tab==='frame'?style:equipped.frame} data-effect={tab==='effect'?style:equipped.effect} style={{'--preview-ray':palette.ray,'--preview-hit':palette.hit} as CSSProperties}>
    <span className="jewel-shop-preview-label">{l('ATELIER PREVIEW','ATELIER-VORSCHAU')}</span>
    {tab==='gem'?<img className="jewel-shop-hero-gem" src={jewelVariantArt(color,style)} alt={gemNames[color][de?1:0]}/>:tab==='sound'?<div className="jewel-shop-sound-preview"><svg viewBox="0 0 160 160" aria-hidden="true"><circle cx="80" cy="80" r="64" fill="#182f25" stroke="#bda06b" strokeWidth="2"/><circle cx="80" cy="80" r="53" fill="none" stroke="#d7b87b" strokeDasharray="2 6"/><path d="M59 108V50L108 38V93M59 61L108 49" fill="none" stroke="#e9c987" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round"/><ellipse cx="47" cy="110" rx="17" ry="12" fill="#d5b275"/><ellipse cx="96" cy="95" rx="17" ry="12" fill="#f2d394"/></svg><button onClick={()=>onPreviewSound?.(style)}>{l('▶ Listen','▶ Anhören')}</button><small>{l('Uses your game sound setting','Beachtet deine Sound-Einstellung')}</small></div>:<div className="jewel-shop-sample-board" data-frame={tab==='frame'?style:equipped.frame}>{Array.from({length:9},(_,i)=><img key={i} src={jewelVariantArt(i%6,equipped.gems[i%6])} alt=""/>)}
     {tab==='effect'&&<svg viewBox="0 0 300 300" className="jewel-shop-light-preview" aria-hidden="true"><path d="M50 150H250M150 50V250M50 50L250 250M50 250L250 50" stroke={palette.ray} strokeWidth="10" strokeOpacity=".25" fill="none"/><path d="M50 150H250M150 50V250M50 50L250 250M50 250L250 50" stroke={palette.ray} strokeWidth="3" fill="none"/>{[50,150,250].flatMap(x=>[50,150,250].map(y=><circle key={x+':'+y} cx={x} cy={y} r="25" fill={palette.hit} stroke={palette.stroke} strokeWidth="2"/>))}</svg>}</div>}
    <div className="jewel-shop-preview-name"><h3>{selected?(de?selected.nameDe:selected.name):'Royal Classic'}</h3><span>{tab==='gem'?gemNames[color][de?1:0]:tab==='frame'?l('Board frame','Brettrahmen'):tab==='effect'?l('Cascade effect','Kaskadeneffekt'):l('Sound set','Klangset')}</span></div>
   </div>
   {selected&&<div className="jewel-shop-unlock"><div><strong>{selected.stars} ★ · {owned(selected)?l('Unlocked','Freigeschaltet'):l('Locked','Gesperrt')}</strong><small>{owned(selected)?l('Permanent unlock · no stars spent','Dauerhaft freigeschaltet · keine Sterne verbraucht'):l('Stars still needed: ','Noch benötigte Sterne: ')+(selected.stars-stars)}</small></div><button className="jewel-primary" data-equip={selected.id} disabled={busy||!owned(selected)||selected.style===activeStyle} onClick={()=>onEquip(selected.id)}>{selected.style===activeStyle?l('Equipped','Ausgerüstet'):l('Equip','Auswählen')}</button></div>}
   <p role="status" className="jewel-shop-status">{error|| (selected?.style===activeStyle?l('Currently equipped','Aktuell ausgerüstet'):selected&&!owned(selected)?l('Preview only until unlocked','Vorschau bis zur Freischaltung'):l('Ready to equip','Bereit zur Ausrüstung'))}</p>
  </section>
  <section className="jewel-shop-catalog jewel-panel">
   <div className="jewel-menu-top"><h2>{l('Cosmetics','Kosmetik')}</h2><span>{items.filter(owned).length}/{items.length}</span></div>
   <div className="jewel-shop-tabs">{(['gem','frame','effect','sound'] as const).map(t=><button key={t} data-shop-tab={t} aria-pressed={tab===t} onClick={()=>choose(t)}>{t==='gem'?l('Jewels','Edelsteine'):t==='frame'?l('Frames','Rahmen'):t==='effect'?l('Effects','Effekte'):l('Sounds','Klänge')}</button>)}</div>
   {tab==='gem'&&<div className="jewel-shop-colors">{gemNames.map((name,i)=><button key={i} data-shop-color={i} aria-pressed={i===color} aria-label={name[de?1:0]} title={name[de?1:0]} onClick={()=>{setColor(i);setPreview(null);}}><img src={jewelVariantArt(i,equipped.gems[i])} alt=""/></button>)}</div>}
   <div className="jewel-shop-items">{visible.map(i=><button type="button" className="jewel-shop-item" key={i.id} data-shop-item={i.id} data-unlocked={owned(i)} data-equipped={i.style===activeStyle} aria-pressed={selected?.id===i.id} onClick={()=>setPreview(i.id)}>
    <div className="jewel-shop-item-art">{i.kind==='gem'?<img src={jewelVariantArt(i.color,i.style)} alt=""/>:i.kind==='frame'?<div className="jewel-frame-swatch" data-frame={i.style}><img src={jewelVariantArt(1,equipped.gems[1])} alt=""/></div>:i.kind==='sound'?<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="41" fill="#1a3428" stroke="#d4b77a" strokeWidth="2"/><path d="M35 64V28L68 20V56M35 36L68 28" stroke="#e8cb8f" strokeWidth="5" fill="none" strokeLinecap="round"/><ellipse cx="28" cy="66" rx="11" ry="8" fill="#c9a56c"/><ellipse cx="61" cy="58" rx="11" ry="8" fill="#f2d394"/></svg>:<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="31" fill={effectPalette[i.style]?.hit} stroke={effectPalette[i.style]?.stroke} strokeWidth="2"/><path d="M9 50H91M50 9V91M21 21L79 79M21 79L79 21" stroke={effectPalette[i.style]?.ray} strokeWidth="4"/><path d="M50 23L57 43 77 50 57 57 50 77 43 57 23 50 43 43Z" fill={effectPalette[i.style]?.projectile}/></svg>}</div>
    <div><strong>{de?i.nameDe:i.name}</strong><small>{i.stars} ★</small><span className="jewel-item-status">{i.style===activeStyle?'✓ '+l('Equipped','Ausgerüstet'):owned(i)?l('Unlocked','Freigeschaltet'):'◇ '+l('Locked','Gesperrt')}</span></div></button>)}</div>
   <div className="jewel-shop-loadout"><h3>{l('Your equipped collection','Deine aktuelle Ausstattung')}</h3><div className="jewel-equipped-strip">{equipped.gems.map((style,i)=><img key={i} src={jewelVariantArt(i,style)} alt={gemNames[i][de?1:0]}/>)}</div>{(['frame','effect','sound'] as const).map(kind=>{const style=equipped[kind]??'classic',item=items.find(i=>i.kind===kind&&i.style===style);return <div key={kind}><small>{kind==='frame'?l('Frame','Rahmen'):kind==='effect'?l('Effect','Effekt'):l('Sound','Klang')}</small><strong>{item?(de?item.nameDe:item.name):'Royal Classic'}</strong></div>;})}</div>
   <p className="jewel-note">{l('Only stars from regular campaign attempts unlock cosmetics. No money or currency is spent.','Nur Sterne aus regulären Kampagnenversuchen schalten Kosmetik frei. Kein Geld oder Guthaben wird ausgegeben.')}</p>
  </section>
 </div>;
}
