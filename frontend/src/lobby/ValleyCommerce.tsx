import {useState} from 'react';
import {ItemIcon} from './ValleyInventory';
import {ValleyUiIcon,ValleyCoinCounter} from './valleyVisual';
import type {FarmState,ItemDef,FarmIntent} from './valleyFarmBridge';
import type {Workspace} from './valleyAssets';
import type {Commerce} from './valleyMaps';

export const valleyCoins=(value:number,language:'de'|'en')=>value.toLocaleString(language==='de'?'de-DE':'en-US')+' M';
export function ValleyCommerce({kind,state,catalog,workspace,language,pending,notice,send,motionEnabled,onClose}:{kind:Commerce;state:FarmState;catalog:readonly ItemDef[];workspace:Workspace;language:'de'|'en';pending:boolean;notice:string;send:(intent:FarmIntent)=>boolean;motionEnabled:boolean;onClose:()=>void}){
 const tr=(en:string,de:string)=>language==='de'?de:en,coin=(n:number)=>valleyCoins(n,language);
 const [mode,setMode]=useState<'buy'|'sell'|'ship'|'unship'>(kind==='shop'?'buy':'ship');
 const [chosen,setChosen]=useState(''),[quantity,setQuantity]=useState(1);
 const owned=(id:string)=>state.inventory.filter(s=>s.id===id).reduce((n,s)=>n+s.count,0);
 const stored=(id:string)=>state.shipping.filter(s=>s.id===id).reduce((n,s)=>n+s.count,0);
 const rows=catalog.filter(i=>mode==='buy'?i.buyPrice>0:mode==='unship'?stored(i.id)>0:i.sellPrice>0&&owned(i.id)>0);
 const active=rows.find(i=>i.id===chosen)??rows[0];
 const max=active?Math.min(999,mode==='buy'?Math.floor(state.coins/active.buyPrice):mode==='unship'?stored(active.id):owned(active.id)):0;
 const count=Math.max(1,Math.min(max||1,quantity));
 const price=active?(mode==='buy'?active.buyPrice:active.sellPrice):0;
 const closed=kind==='shop'&&(state.minute<480||state.minute>=1080);
 const action=mode==='buy'?tr('Buy','Kaufen'):mode==='sell'?tr('Sell','Verkaufen'):mode==='ship'?tr('Put in sale bin','In Verkaufskiste legen'):tr('Take back','Zurücknehmen');
 const changeMode=(next:typeof mode)=>{setMode(next);setChosen('');setQuantity(1);};
 return <div className="valley-inventory-overlay valley-commerce" role="dialog" aria-modal="true" aria-busy={pending} aria-label={kind==='shop'?tr('General store','Dorfladen'):tr('Shipping bin','Verkaufskiste')}>
  <div className="valley-inventory-head"><div><h2>{kind==='shop'?tr('Moonbrook general store','Mondbacher Dorfladen'):tr('Shipping bin','Verkaufskiste')}</h2><small>{kind==='shop'?tr('08:00–18:00 · Fixed prices','08:00–18:00 · Feste Preise'):tr('Open all day · Paid at midnight','Immer geöffnet · Auszahlung um Mitternacht')}</small></div><button data-valley-commerce-close onClick={onClose}>{tr('Close (Esc)','Schließen (Esc)')}</button></div>
  <div className="valley-commerce-summary"><strong data-valley-commerce-coins><ValleyUiIcon name="gold"/> <ValleyCoinCounter value={state.coins} language={language} motion={motionEnabled}/></strong><span>{tr('Backpack','Rucksack')}: {state.inventory.length}/{state.capacity}</span><span data-valley-pending-shipment={state.pendingShipment}>{tr('Pending sales','Ausstehender Verkauf')}: {coin(state.pendingShipment)}</span></div>
  {closed&&<p role="status">{tr('The store is closed. You can leave at any time.','Der Laden ist geschlossen. Du kannst jederzeit hinausgehen.')}</p>}
  <div className="valley-commerce-tabs">{(kind==='shop'?(['buy','sell'] as const):(['ship','unship'] as const)).map(t=><button key={t} aria-pressed={mode===t} onClick={()=>changeMode(t)}>{t==='buy'?tr('Buy','Kaufen'):t==='sell'?tr('Sell','Verkaufen'):t==='ship'?tr('Ship','Einlegen'):tr('Retrieve','Entnehmen')}</button>)}</div>
  <div className="valley-commerce-body">
   <div className="valley-commerce-list">{rows.map(i=><button key={i.id} type="button" data-valley-trade-item={i.id} aria-pressed={active?.id===i.id} onClick={()=>{setChosen(i.id);setQuantity(1);}}><ItemIcon id={i.id} workspace={workspace}/><span><strong>{language==='de'?i.de:i.en}</strong><small>{tr('Owned','Besitz')}: {mode==='unship'?stored(i.id):owned(i.id)}{i.growthDays>0&&i.id.startsWith('seed-')?' · '+i.growthDays+' '+tr('watered days','Gießtage'):''}</small></span><b>{coin(mode==='buy'?i.buyPrice:i.sellPrice)}</b></button>)}{!rows.length&&<p>{tr('No eligible items.','Keine passenden Gegenstände.')}</p>}</div>
   <div className="valley-commerce-detail">{active?<><h3>{language==='de'?active.de:active.en}</h3><div className="valley-commerce-quantity"><button aria-label={tr('Decrease amount','Menge verringern')} disabled={count<=1} onClick={()=>setQuantity(count-1)}>−</button><input aria-label={tr('Amount','Menge')} type="number" min={1} max={Math.max(1,max)} value={count} onChange={e=>setQuantity(Math.max(1,Math.min(999,Math.floor(Number(e.target.value)||1))))}/><button aria-label={tr('Increase amount','Menge erhöhen')} disabled={count>=max} onClick={()=>setQuantity(count+1)}>+</button><button disabled={max<1} onClick={()=>setQuantity(max)}>{tr('Max','Max')}</button></div><p>{tr('Unit value','Stückwert')}: {coin(price)}</p><strong>{tr('Total','Gesamt')}: {coin(price*count)}</strong><button data-valley-trade-confirm disabled={closed||max<1} aria-disabled={pending||closed||max<1} onClick={()=>{if(!pending)send({action:mode,item:active.id,count});}}>{action}</button></>:<p>{tr('Select an item.','Wähle einen Gegenstand.')}</p>}
    {kind==='shop'&&<div className="valley-commerce-upgrade"><h3>{tr('Backpack upgrade','Rucksackausbau')}</h3><button disabled={closed||state.capacity>=48||state.coins<300*(state.capacity/12)} aria-disabled={pending||closed||state.capacity>=48||state.coins<300*(state.capacity/12)} onClick={()=>{if(!pending)send({action:'buy-upgrade'});}}>{state.capacity>=48?tr('Fully upgraded','Vollständig ausgebaut'):(state.capacity+12)+' '+tr('slots','Plätze')+' · '+coin(300*(state.capacity/12))}</button></div>}
    {kind==='shipping'&&state.lastShipmentDay>0&&<p>{tr('Last shipment','Letzte Lieferung')} · {tr('Day','Tag')} {state.lastShipmentDay}: {coin(state.lastShipment)}</p>}
    {kind==='shipping'&&<p>{tr('The bin has 24 stack slots. Items can be taken back until midnight.','Die Kiste hat 24 Stapelplätze. Bis Mitternacht kannst du Gegenstände zurücknehmen.')} ({state.shipping.length}/24)</p>}
   </div>
  </div>
  <p role="status" className="valley-commerce-status">{notice}</p>
 </div>;
}
