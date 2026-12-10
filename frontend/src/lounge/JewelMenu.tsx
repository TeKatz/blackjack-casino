import type {JewelState} from './jewelsBridge';
import {completedLevel,defaultJewelCosmetics} from './jewelsBridge';
import {PrestigeSummary} from './JewelShop';
import {jewelVariantArt} from './jewelCosmeticArt';
import {gemNames} from './royalJewelsArt';
type Language='en'|'de';
export type JewelMenuPage='journey'|'prestige'|'atelier';
export function JewelMenuNavigation({page,onChange,language,busy,state:s}:{page:JewelMenuPage;onChange:(page:JewelMenuPage)=>void;language:Language;busy:boolean;state:JewelState}){
 const de=language==='de',stars=s.stars.reduce((a,b)=>a+b,0),unlocked=(s.shop??[]).filter(i=>i.stars<=stars).length;
 const entries:{id:JewelMenuPage;icon:string;title:string;subtitle:string}[]=[
 {id:'journey',icon:'◇',title:'Royal Journey',subtitle:de?'Kampagne & Level':'Campaign & levels'},
 {id:'prestige',icon:'♛',title:'Royal Prestige',subtitle:stars+' ★ · '+(de?'Ränge & Fortschritt':'Ranks & progress')},
 {id:'atelier',icon:'✦',title:'Royal Atelier',subtitle:unlocked+'/'+(s.shop?.length??0)+' · '+(de?'Kosmetik-Shop':'Cosmetic shop')}
 ];
 return <nav className="jewel-menu-nav" aria-label={de?'Midnight Jewels Menü':'Midnight Jewels menu'}>{entries.map(e=><button type="button" key={e.id} data-jewel-page={e.id} data-open-shop={e.id==='atelier'?true:undefined} aria-current={page===e.id?'page':undefined} aria-pressed={page===e.id} disabled={busy} onClick={()=>onChange(e.id)}><span className="jewel-nav-icon" aria-hidden="true">{e.icon}</span><span className="jewel-nav-copy"><strong>{e.title}</strong><small>{e.subtitle}</small></span><span className="jewel-nav-marker" aria-hidden="true"/></button>)}</nav>;
}
export function RoyalPrestigePage({state:s,language,onShop}:{state:JewelState;language:Language;onShop:()=>void}){
 const de=language==='de',l=(en:string,ger:string)=>de?ger:en,stars=s.stars.reduce((a,b)=>a+b,0),ranks=s.ranks??[],items=s.shop??[],next=ranks.find(r=>r.stars>stars),active=ranks.reduce((best,r)=>r.stars<=stars?r:best,ranks[0]);
 const completed=s.levels.filter(v=>completedLevel(s,v.number)).length,cozyOnly=s.levels.filter(v=>s.stars[v.number-1]===0&&s.cozyCompleted?.[v.number-1]).length,owned=items.filter(i=>i.stars<=stars).length,cosmetics=s.cosmetics??defaultJewelCosmetics;
 const upcoming=items.filter(i=>i.stars>stars).sort((a,b)=>a.stars-b.stars||a.id.localeCompare(b.id)).slice(0,4);
 return <div className="jewel-prestige-page" data-jewel-prestige-page>
  <section className="jewel-panel jewel-prestige-overview">
   <div className="jewel-page-heading"><small>ROYAL PRESTIGE</small><h2>{l('Your legacy','Dein Vermächtnis')}</h2><p>{l('Every new star adds to your permanent progress.','Jeder neue Stern erhöht deinen dauerhaften Fortschritt.')}</p></div>
   <div className="jewel-prestige-crest"><svg viewBox="0 0 160 170" aria-hidden="true"><path d="M80 5L146 40V119L80 164 14 119V40Z" fill="#152e24" stroke="#dfbd79" strokeWidth="2"/><path d="M80 14L136 46V113L80 152 24 113V46Z" fill="#263e30" stroke="#9e8859"/><path d="M46 63L59 75 80 46 101 75 114 63 105 102H55Z" fill="#dfbd79" stroke="#fff1ba" strokeWidth="2"/><path d="M58 107H102" stroke="#ead19a" strokeWidth="4" strokeLinecap="round"/><circle cx="80" cy="83" r="8" fill="#9ad7b4" stroke="#fff0bd"/></svg><strong>{active?(de?active.nameDe:active.name):'Novice'}</strong><span>{stars} / {s.levels.length*3} ★</span></div>
   <PrestigeSummary state={s} language={language}/>
   <div className="jewel-prestige-metrics"><div><small>{l('Completed levels','Abgeschlossene Level')}</small><strong>{completed} / {s.levels.length}</strong></div><div><small>{l('Cozy only','Nur Cozy')}</small><strong>{cozyOnly}</strong></div><div><small>{l('Cosmetics unlocked','Kosmetik freigeschaltet')}</small><strong>{owned} / {items.length}</strong></div></div>
   <div className="jewel-prestige-explain"><span>∞</span><p>{l('Cozy unlocks the next level. Stars and prestige are earned only in regular attempts. Existing stars are never spent.','Cozy schaltet das nächste Level frei. Sterne und Prestige erhältst du nur in regulären Versuchen. Sterne werden nie verbraucht.')}</p></div>
  </section>
  <section className="jewel-panel jewel-prestige-road">
   <div className="jewel-menu-top"><h2>{l('Rank path','Rangpfad')}</h2><span>{next?next.stars-stars+' ★ '+l('to next','bis zum nächsten'):l('All ranks earned','Alle Ränge erreicht')}</span></div>
   <div className="jewel-rank-list">{ranks.map((r,i)=><div key={r.stars} data-rank-stars={r.stars} data-achieved={stars>=r.stars} data-current={active?.stars===r.stars}><span className="jewel-rank-index">{String(i+1).padStart(2,'0')}</span><span className="jewel-rank-name">{de?r.nameDe:r.name}</span><span className="jewel-rank-threshold">{r.stars} ★</span><span className="jewel-rank-state">{active?.stars===r.stars?l('CURRENT','AKTUELL'):stars>=r.stars?'✓':l('LOCKED','GESPERRT')}</span></div>)}</div>
   <div className="jewel-next-rewards"><h3>{l('Next cosmetic unlocks','Nächste Freischaltungen')}</h3>{upcoming.length?upcoming.map(i=><div key={i.id}>{i.kind==='gem'?<img src={jewelVariantArt(i.color,i.style)} alt=""/>:<span className="jewel-reward-icon" aria-hidden="true">{i.kind==='frame'?'▣':i.kind==='sound'?'♫':'✦'}</span>}<span><strong>{de?i.nameDe:i.name}</strong><small>{i.kind==='gem'?gemNames[i.color][de?1:0]:i.kind==='frame'?l('Frame','Rahmen'):i.kind==='sound'?l('Sound','Klang'):l('Effect','Effekt')}</small></span><b>{i.stars} ★</b></div>):<p>{l('All current cosmetics unlocked.','Alle aktuellen Kosmetikelemente freigeschaltet.')}</p>}</div>
   <div className="jewel-equipped-strip" aria-label={l('Equipped jewel designs','Ausgerüstete Edelsteindesigns')}>{cosmetics.gems.map((style,color)=><img key={color} src={jewelVariantArt(color,style)} alt={gemNames[color][de?1:0]}/>)}</div>
   <button className="jewel-primary" onClick={onShop}>{l('Open Royal Atelier','Royal Atelier öffnen')} →</button>
  </section>
 </div>;
}
