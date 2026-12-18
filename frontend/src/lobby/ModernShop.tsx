import type {ReactNode} from 'react';
import {ShopShowcase} from './ShopShowcase';
import {memo,useCallback,useMemo,useRef,useState} from 'react';
import {filterShop,shopPage} from './shopBridge';
import type {ShopSnapshot,ShopItem,ShopKind,ShopFilter,ShopStatus,ShopSort} from './shopBridge';
import './shop.css';
import './shopCatalog.css';
import {localizedSudokuTitle} from './sudokuTitleLocalization';

type Props={
  players?:ReactNode;
  shop:ShopSnapshot;language:'en'|'de';loaded:boolean;pending:string|null;motionEnabled?:boolean;
  onBack:()=>void;onCosmetic:(id:string)=>void;onPack:(rarity:string)=>void;onAlbum:()=>void;
};
const groups:{id:ShopFilter;en:string;de:string;icon:string}[]=[
  {id:'All',en:'Everything',de:'Alles',icon:'✦'},
  {id:'CardSet',en:'Card Sets',de:'Kartensets',icon:'♠'},
  {id:'DiceSet',en:'Dice Sets',de:'Würfelsets',icon:'⚄'},
  {id:'Portrait',en:'Portraits',de:'Porträts',icon:'◈'},
  {id:'Frame',en:'Frames',de:'Rahmen',icon:'▣'},
  {id:'Title',en:'Titles',de:'Titel',icon:'♛'},
  {id:'ProfileBanner',en:'Banners',de:'Profilbanner',icon:'▰'},
  {id:'ChessPieceSet',en:'Chess Pieces',de:'Schachfiguren',icon:'♞'},
  {id:'ChessBoard',en:'Chess Boards',de:'Schachbretter',icon:'▦'},
  {id:'MemberCard',en:'Club Cards',de:'Clubkarten',icon:'◇'},
];
const labelKind=(kind:ShopKind,de:boolean)=>({
  CardSet:de?'Kartenset':'Card Set',DiceSet:de?'Würfelset':'Dice Set',
  Portrait:de?'Porträt':'Portrait',Frame:de?'Rahmen':'Frame',Title:de?'Titel':'Title',
  ProfileBanner:de?'Profilbanner':'Profile Banner',ChessPieceSet:de?'Schachfiguren':'Chess Pieces',ChessBoard:de?'Schachbrett':'Chess Board',MemberCard:de?'Clubkarte':'Club Card',
}[kind]);
const CosmeticCard=memo(function CosmeticCard({item,de,pending,onPick,onInspect}:{
  item:ShopItem;de:boolean;pending:boolean;onPick:(item:ShopItem)=>void;onInspect:(id:string)=>void;
}){
  const locked=!item.owned&&(!item.shopAvailable||item.requiredPrestige>0&&!item.canBuy);
  const cta=item.equipped?(de?'Ausgerüstet':'Equipped'):item.owned?(de?'Ausrüsten':'Equip'):
    !item.shopAvailable?(item.requiredSudokuLevel?(de?'Sudoku-Karriere':'Sudoku career'):(de?'Belohnung':'Reward only')):
    item.requiredPrestige>0&&!item.canBuy?(de?'Prestige benötigt':'Prestige required'):
    !item.canBuy?(de?'Zu wenig Münzen':'Not enough coins'):(de?'Kaufen & ausrüsten':'Buy & equip');
  const disabled=item.equipped||pending||(!item.owned&&!item.canBuy);
  return <article className={'shop-product '+(item.equipped?'is-equipped ':'')+(locked?'is-locked':'')+
      (item.id==='portrait-secret-guest'?' secret-guest-product':'')}
      data-cosmetic-id={item.id}>
    <div className="shop-product-top">
      <span>{labelKind(item.kind,de)}</span>
      {item.equipped?<b className="shop-tag equipped">✓ {de?'AKTIV':'EQUIPPED'}</b>:
      item.owned?<b className="shop-tag owned">✓ {de?'BESITZ':'OWNED'}</b>:
      !item.shopAvailable?<b className="shop-tag locked">✦ {de?'BELOHNUNG':'REWARD'}</b>:
      item.requiredPrestige>0?<b className="shop-tag locked">P{item.requiredPrestige}</b>:null}
    </div>
    <button className="shop-preview-button" type="button" aria-label={(de?'Details: ':'Details: ')+item.name} onClick={()=>onInspect(item.id)}><ShopShowcase item={item}/><span className="shop-preview-open" aria-hidden="true">{de?'Details':'Details'} ↗</span></button>
    <div className="shop-product-content">
      {item.requiredSudokuLevel?<span className="shop-sudoku-exclusive" data-sudoku-level={item.requiredSudokuLevel}>
        ✦ {de?'SUDOKU-EXKLUSIV':'SUDOKU EXCLUSIVE'} · LV {item.requiredSudokuLevel}
      </span>:null}
      <h3 title={item.name}>{item.name}</h3>
      <p>{item.description}</p>
      <div className="shop-product-footer">
        <span className="shop-price">{item.owned?(de?'In Sammlung':'In collection'):
          !item.shopAvailable?(item.requiredSudokuLevel?(de?`Sudoku-Level ${item.requiredSudokuLevel}`:`Sudoku level ${item.requiredSudokuLevel}`):(de?'Nicht käuflich':'Not for sale')):
          '◆ '+item.price.toLocaleString('en-US')}</span>
        <button className="shop-card-action" type="button" disabled={disabled}
          onClick={()=>onPick(item)}>{pending?'…':cta}</button>
      </div>
    </div>
  </article>;
});
export function ModernShop({players,shop,language,loaded,pending,motionEnabled=false,onBack,onCosmetic,onPack,onAlbum}:Props){
  const de=language==='de';
  const [kind,setKind]=useState<ShopFilter>('All');
  const [status,setStatus]=useState<ShopStatus>('all');
  const [sort,setSort]=useState<ShopSort>('recommended');
  const [query,setQuery]=useState('');
  const [section,setSection]=useState<'cosmetics'|'packs'>('cosmetics');
  const [page,setPage]=useState(0);
  const [inspect,setInspect]=useState<string|null>(null);
  const scroll=useRef<HTMLDivElement>(null);
  const catalog=useRef<HTMLDivElement>(null);
  const inspectItem=useCallback((id:string)=>setInspect(id),[]);
  const resetPage=()=>setPage(0);
  const [confirm,setConfirm]=useState<{id:string;name:string;price:number;pack:boolean}|null>(null);
  const translatedItems=useMemo(()=>shop.items.map(item=>({
    ...item,name:localizedSudokuTitle(item.id,item.name,language),
  })),[shop.items,language]);
  const filtered=useMemo(()=>filterShop(translatedItems,kind,status,query,sort),
    [translatedItems,kind,status,query,sort]);
  const windowed=shopPage(filtered,page);
  const inspected=translatedItems.find(item=>item.id===inspect);
  const pick=useCallback((item:ShopItem)=>{
    setInspect(null);
    if(item.owned){onCosmetic(item.id);return;}
    setConfirm({id:item.id,name:item.name,price:item.price,pack:false});
  },[onCosmetic]);
  const changePage=(next:number)=>{
    setPage(next);
    if(scroll.current&&catalog.current)scroll.current.scrollTop=Math.max(0,catalog.current.offsetTop-8);
  };
  const pager=(position:'top'|'bottom')=><nav className="shop-pagination" aria-label={(de?'Katalogseiten':'Catalog pages')+' '+position}>
    <button type="button" disabled={windowed.page===0} onClick={()=>changePage(windowed.page-1)}>‹ {de?'Zurück':'Previous'}</button>
    <label><span className="sr-only">{de?'Seite wählen':'Choose page'}</span><select value={windowed.page} onChange={e=>changePage(Number(e.target.value))}>
      {Array.from({length:windowed.pages},(_,i)=><option value={i} key={i}>{de?'Seite':'Page'} {i+1} / {windowed.pages}</option>)}
    </select></label>
    <button type="button" disabled={windowed.page>=windowed.pages-1} onClick={()=>changePage(windowed.page+1)}>{de?'Weiter':'Next'} ›</button>
  </nav>;
  const accept=()=>{
    if(!confirm)return;
    if(confirm.pack)onPack(confirm.id);else onCosmetic(confirm.id);
    setConfirm(null);
  };
  return <main className="modern-shop shop-catalog" data-shop-motion="off" aria-label={de?'Kosmetik-Shop':'Cosmetic Shop'} onKeyDown={e=>{if(e.key==='Escape'){if(confirm)setConfirm(null);else if(inspect)setInspect(null);}}}>
    <div className="shop-scroll" ref={scroll}>
      {players}
      <div className="shop-hero">
        <div className="shop-hero-copy">
          <button className="shop-back" type="button" onClick={onBack}>‹ {de?'Zurück zur Lobby':'Back to lobby'}</button>
          <span className="shop-eyebrow">THE MIDNIGHT CLUB / COSMETIC COLLECTION</span>
          <h1>{de?'Die Boutique':'The Boutique'}</h1>
          <p>{de?'Deine Sammlung. Dein Stil. Entdecke Karten, Würfel, Porträts, Rahmen und Titel.':
            'Your collection. Your signature. Discover cards, dice, portraits, frames and titles.'}</p>
        </div>
        <span className="shop-hero-emblem" aria-hidden="true">♠</span>
        <div className="shop-wallet">
          <span>{de?'KOSMETIK-MÜNZEN':'COSMETIC COINS'}</span>
          <strong>◆ {shop.coins}</strong>
          <small>PRESTIGE {shop.prestige} &nbsp; · &nbsp; {shop.owned}/{shop.total} {de?'in Sammlung':'collected'}</small>
        </div>
      </div>
      <div className="shop-departments" role="group" aria-label={de?'Shop-Bereiche':'Shop departments'}>
        <button type="button" aria-pressed={section==='cosmetics'} onClick={()=>{setSection('cosmetics');scroll.current?.scrollTo(0,0);}}>◇ {de?'Kosmetik':'Cosmetics'} <span>{shop.total}</span></button>
        <button type="button" aria-pressed={section==='packs'} onClick={()=>{setSection('packs');scroll.current?.scrollTo(0,0);}}>▤ {de?'Kartenpakete':'Collector packs'} <span>{shop.packs.length}</span></button>
        <button type="button" className="shop-department-album" onClick={onAlbum}>{de?'Sammelalbum':'Collector’s album'} ›</button>
      </div>
      {section==='cosmetics'?<>
      <div className="shop-filter-panel">
        <div className="shop-categories" role="group" aria-label={de?'Kosmetiktyp':'Cosmetic category'}>
          {groups.map(g=><button key={g.id} type="button" data-cosmetic-category={g.id} aria-pressed={kind===g.id}
            className={'shop-category '+(kind===g.id?'active':'')} onClick={()=>{setKind(g.id);resetPage();}}>
            <span aria-hidden="true">{g.icon}</span>{de?g.de:g.en}
          </button>)}
        </div>
        <div className="shop-filter-row">
          <label className="shop-search"><span className="sr-only">{de?'Kosmetik suchen':'Search cosmetics'}</span>
            <span aria-hidden="true">⌕</span><input value={query} onChange={e=>{setQuery(e.target.value);resetPage();}}
              placeholder={de?'Kosmetik durchsuchen…':'Search the collection…'} type="search"/></label>
          <label className="shop-control-label">{de?'Status':'Status'}<select value={status} onChange={e=>{setStatus(e.target.value as ShopStatus);resetPage();}}>
            <option value="all">{de?'Alle':'All items'}</option>
            <option value="forSale">{de?'Im Verkauf':'For sale'}</option>
            <option value="affordable">{de?'Bezahlbar':'Affordable'}</option>
            <option value="owned">{de?'In Besitz':'Owned'}</option>
            <option value="equipped">{de?'Ausgerüstet':'Equipped'}</option>
            <option value="unowned">{de?'Noch nicht im Besitz':'Unowned'}</option>
            <option value="locked">{de?'Gesperrte Belohnungen':'Locked rewards'}</option>
          </select></label>
          <label className="shop-control-label">{de?'Sortierung':'Sort'}<select value={sort} onChange={e=>{setSort(e.target.value as ShopSort);resetPage();}}>
            <option value="recommended">{de?'Empfohlen':'Recommended'}</option>
            <option value="cheap">{de?'Preis: aufsteigend':'Price: low to high'}</option>
            <option value="expensive">{de?'Preis: absteigend':'Price: high to low'}</option>
            <option value="name">{de?'Name':'Name'}</option>
          </select></label>
          <button className="shop-reset" type="button" onClick={()=>{setKind('All');setStatus('all');setSort('recommended');setQuery('');resetPage();}}>
            {de?'Zurücksetzen':'Reset'}</button>
        </div>
      </div>
      <div className="shop-grid-caption" ref={catalog}>
        <div><h2>{de?'Kosmetik-Kollektion':'The Cosmetic Collection'}</h2>
        <span aria-live="polite">{loaded&&filtered.length?windowed.start+1+'–'+windowed.end+' / '+filtered.length:0} {de?'Gegenstände':'items'}</span></div>
        {loaded&&filtered.length>0&&pager('top')}
      </div>
      {!loaded?<div className="shop-loading" role="status">{de?'Sammlung wird geladen…':'Loading your collection…'}</div>:
      filtered.length===0?<div className="shop-empty">{de?'Keine Gegenstände gefunden. Passe die Filter an.':
        'No cosmetics found. Try a different category or search.'}</div>:
      <><section className="shop-product-grid" aria-label={de?'Verfügbare Kosmetik':'Available cosmetics'}>
        {windowed.items.map(item=><CosmeticCard key={item.id} item={item} de={de}
          pending={pending!==null} onPick={pick} onInspect={inspectItem}/>)}
      </section>{pager('bottom')}</>}
      </>:<div className="shop-packs-section">
        <div className="shop-pack-heading"><span className="shop-section-label">COLLECTOR'S CORNER</span>
          <h2>{de?'Kartenpakete':'Collector Card Packs'}</h2>
          <p>{de?'Jedes Paket enthält fünf Sammelkarten. Die Seltenheitsstufe garantiert mindestens eine Karte dieser Stufe.':
            'Five cards per pack, with one guaranteed card of the featured rarity. Open purchased packs in the Album.'}</p></div>
        <div className="shop-pack-grid">
          {shop.packs.map(pack=><article className={'shop-pack pack-'+pack.rarity.toLowerCase()} key={pack.rarity}>
            <div className="pack-art" aria-hidden="true"><span>✦</span><i>♠</i><b>✦</b></div>
            <h3>{pack.rarity}</h3>
            <span className="pack-odds">{de?'Ultra-selten':'Ultra rare'} {(pack.ultraRareChance*100).toFixed(2)}%</span>
            <div className="pack-owned">{de?'Vorhanden':'Owned'}: <strong>{pack.owned}</strong></div>
            <button className="shop-pack-buy" type="button" disabled={!pack.canBuy||pending!==null}
              onClick={()=>setConfirm({id:pack.rarity,name:pack.rarity+' Pack',price:pack.price,pack:true})}>
              ◆ {pack.price.toLocaleString('en-US')} · {de?'Kaufen':'Buy'}</button>
          </article>)}
        </div>
        <button className="shop-album-link" type="button" onClick={onAlbum}>▤ {de?'Zum Sammelalbum':'Open Collector’s Album'} ›</button>
      </div>}
    </div>
    {inspected&&!confirm&&<div className="shop-confirm-overlay" role="presentation" onClick={()=>setInspect(null)}>
      <section className="shop-confirm shop-detail" role="dialog" aria-modal="true" aria-labelledby="shop-detail-heading" onClick={e=>e.stopPropagation()}>
        <span className="shop-section-label">{labelKind(inspected.kind,de)}</span>
        <h2 id="shop-detail-heading">{inspected.name}</h2>
        <ShopShowcase key={inspected.id} item={inspected} motionEnabled={motionEnabled}/>
        <p>{inspected.description}</p>
        <p>{inspected.equipped?(de?'Ausgerüstet':'Equipped'):inspected.owned?(de?'In Sammlung':'In collection'):inspected.shopAvailable?'◆ '+inspected.price.toLocaleString('en-US'):(de?'Exklusive Belohnung':'Exclusive reward')}</p>
        <div className="shop-confirm-actions"><button type="button" autoFocus onClick={()=>setInspect(null)}>{de?'Schließen':'Close'}</button>
          <button type="button" disabled={pending!==null||inspected.equipped||(!inspected.owned&&!inspected.canBuy)} onClick={()=>pick(inspected)}>{inspected.owned?(de?'Ausrüsten':'Equip'):(de?'Kaufen':'Buy')}</button></div>
      </section>
    </div>}
    {confirm&&<div className="shop-confirm-overlay" role="presentation">
      <section className="shop-confirm" role="dialog" aria-modal="true" aria-labelledby="shop-confirm-heading">
        <span className="shop-section-label">THE MIDNIGHT CLUB</span>
        <h2 id="shop-confirm-heading">{de?'Kauf bestätigen':'Confirm purchase'}</h2>
        <p><strong>{confirm.name}</strong></p>
        <p>{de?'Der Kauf wird mit Kosmetik-Münzen aus deinem Spielstand bezahlt.':
          'This purchase uses cosmetic coins from your saved profile.'}</p>
        <div className="shop-confirm-price">◆ {confirm.price.toLocaleString('en-US')}</div>
        <div className="shop-confirm-actions">
          <button type="button" onClick={()=>setConfirm(null)}>{de?'Abbrechen':'Cancel'}</button>
          <button type="button" disabled={pending!==null} onClick={accept}>{de?'Kaufen':'Purchase'}</button>
        </div>
      </section>
    </div>}
  </main>;
}
