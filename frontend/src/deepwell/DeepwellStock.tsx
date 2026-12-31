import {GoalBadge} from './DepthsPanels';
import {DeepwellIcon, UpgradeChange} from './DeepwellWorkshop';
import {itemName, itemPurpose} from './strings';
import type {Catalog, DeepwellCommand, Language, Run} from './protocol';

export type StationPageProps = {catalog: Catalog; run: Run; language: Language; send: (action: DeepwellCommand) => void};

export function Trade({catalog, run, language, send}: StationPageProps) {
  const t = (en:string,de:string) => language === 'de' ? de : en;
  const cargo = catalog.materials.filter(item => (run.pack[item.id] ?? 0) > 0);
  const stock = catalog.materials.filter(item => (run.warehouse[item.id] ?? 0) > 0);
  const protectedCount = (id:string) => Math.max(0,(run.goalNeeds.find(cost => cost.item === id)?.count ?? 0) - (run.warehouse[id] ?? 0));
  const value = cargo.reduce((sum,item) => sum + item.price * Math.max(0,run.pack[item.id] - (item.hardness ? protectedCount(item.id) : 0)),0);
  return <>
    <section className="dw-stock-section">
      <h3>{t('Backpack cargo', 'Rucksackfracht')}</h3>
      {run.goalNeeds.length > 0 && <aside className="dw-goal-stock"><strong>{t('Pinned objective needs','Bedarf für das angeheftete Ziel')}</strong>
        <span>{run.goalNeeds.map(part => `${part.count} × ${itemName(part.item,language)}`).join(' · ')}</span>
        <small>{t('Bulk sale reserves these raw materials. Individual sales remain available.',
          'Der Sammelverkauf hält diese Rohstoffe zurück. Einzelverkäufe bleiben möglich.')}</small></aside>}
      {!cargo.length && <p>{t('Your backpack is empty.', 'Dein Rucksack ist leer.')}</p>}
      <div className="dw-cards">{cargo.map(item => <article className="dw-stock-card" key={item.id}>
        <DeepwellIcon id={item.id}/><div><h4>{itemName(item.id,language)}</h4><small>{run.pack[item.id]} · {item.price} dw / {t('unit','Stück')}</small></div>
        <GoalBadge run={run} id={item.id} language={language}/>
        <small>{itemPurpose(item.id,language)}</small>
        <button type="button" aria-label={`${t('Sell backpack stock', 'Rucksackbestand verkaufen')} · ${itemName(item.id,language)}`}
          onClick={() => send({command:'sell',item:item.id,amount:run.pack[item.id]})}>{t('Sell','Verkaufen')} · {item.price * run.pack[item.id]} dw</button>
      </article>)}</div>
      <div className="dw-actions"><button type="button" className="dw-primary" disabled={!value}
        onClick={() => send({command:'sell-all'})}>{t('Sell backpack cargo','Rucksackfracht verkaufen')} · {value} dw</button></div>
    </section>
    {stock.length > 0 && <section className="dw-stock-section">
      <h3>{t('Sell from storage', 'Aus dem Lager verkaufen')}</h3>
      <p>{t('Sell units individually to keep the rest for crafting.', 'Verkaufe einzelne Stücke. Der Rest bleibt für die Werkbank verfügbar.')}</p>
      <div className="dw-cards">{stock.map(item => <article className="dw-stock-card" key={item.id}>
        <DeepwellIcon id={item.id}/><div><h4>{itemName(item.id,language)}</h4><small>{run.warehouse[item.id]} {t('in storage','im Lager')}</small></div>
        <GoalBadge run={run} id={item.id} language={language}/>
        <small>{itemPurpose(item.id,language)}</small>
        <button type="button" aria-label={`${t('Sell one from storage','Ein Stück aus dem Lager verkaufen')} · ${itemName(item.id,language)}`}
          onClick={() => send({command:'sell-stock',item:item.id})}>{t('Sell one','Ein Stück verkaufen')} · {item.price} dw</button>
      </article>)}</div>
    </section>}
  </>;
}

export function Storage({catalog, run, language, send}: StationPageProps) {
  const t = (en:string,de:string) => language === 'de' ? de : en;
  const free = Math.max(0,run.storageCapacity - run.storageUsed);
  const packFree = run.packCapacity - run.packUsed;
  const allowed = catalog.materials.filter(item => item.hardness === 0 && (['copperBar','ironBar','wire','cell'].includes(item.id) || run.expedition.calibrated && ((run.pack[item.id] ?? 0) + (run.warehouse[item.id] ?? 0) > 0)));
  const legacy = catalog.materials.filter(item => item.hardness > 0 && (run.warehouse[item.id] ?? 0) > 0);
  return <>
    <div className="dw-capacities">
      <article><DeepwellIcon id="pack"/><div><h3>{t('Backpack','Rucksack')}</h3><strong>{run.packUsed} / {run.packCapacity}</strong> · {packFree} {t('free','frei')}</div></article>
      <article data-full={free === 0}><DeepwellIcon id="storage"/><div><h3>{t('Crafting storage','Werkstofflager')}</h3>
        <strong>{run.storageUsed} / {run.storageCapacity}</strong> · {free} {t('free','frei')}</div></article>
    </div>
    <p className="dw-workshop-help">{t('Ingots and crafted parts share this storage between stations. Raw materials stay in your backpack.',
      'Barren und gefertigte Teile teilen sich diesen Lagerbestand an allen Stationen. Rohstoffe bleiben im Rucksack.')}</p>
    {run.storageUsed > run.storageCapacity && <p className="dw-storage-warning">{t('Existing stock is preserved. Withdraw items or upgrade before depositing more.',
      'Der Altbestand bleibt erhalten. Entnimm Teile oder erweitere das Lager, bevor du weiter einlagerst.')}</p>}
    <div className="dw-gear">{[...allowed,...legacy].map(item => {
      const carried = run.pack[item.id] ?? 0;
      const stored = run.warehouse[item.id] ?? 0;
      const deposit = item.hardness === 0 ? Math.min(carried,free) : 0;
      const withdraw = Math.min(stored,packFree);
      return <article className="dw-upgrade" key={item.id}>
        <div className="dw-part-title"><DeepwellIcon id={item.id}/><h3>{itemName(item.id,language)}</h3></div>
        <GoalBadge run={run} id={item.id} language={language}/>
        <p>{itemPurpose(item.id,language)}</p>
        <small>{t('Backpack', 'Rucksack')} <strong>{carried}</strong> · {t('Storage','Lager')} <strong>{stored}</strong></small>
        {item.hardness > 0 ? <small>{t('Legacy stock · withdrawal only','Altbestand · nur Entnahme')}</small> :
          <div className="dw-transfer">
            <button type="button" disabled={!deposit} aria-label={`${t('Deposit one','Ein Stück einlagern')} · ${itemName(item.id,language)}`}
              onClick={() => send({command:'store',item:item.id})}>{t('Deposit one','Einlagern 1')}</button>
            <button type="button" disabled={deposit < 2} aria-label={`${t('Deposit batch','Menge einlagern')} · ${itemName(item.id,language)}`}
              onClick={() => send({command:'store',item:item.id,amount:deposit})}>{t('Deposit','Einlagern')} {deposit || '—'}</button>
          </div>}
        <div className="dw-transfer">
          <button type="button" disabled={!withdraw} aria-label={`${t('Withdraw one','Ein Stück entnehmen')} · ${itemName(item.id,language)}`}
            onClick={() => send({command:'withdraw',item:item.id})}>{t('Withdraw one','Entnehmen 1')}</button>
          <button type="button" disabled={withdraw < 2} aria-label={`${t('Withdraw batch','Menge entnehmen')} · ${itemName(item.id,language)}`}
            onClick={() => send({command:'withdraw',item:item.id,amount:withdraw})}>{t('Withdraw','Entnehmen')} {withdraw || '—'}</button>
        </div>
      </article>;
    })}</div>
  </>;
}

export function Equipment({catalog, run, language, send}: StationPageProps) {
  const t = (en:string,de:string) => language === 'de' ? de : en;
  return <div className="dw-gear">{([
    ['pick',run.pick,catalog.pickPrices,t('Rock damage per tick','Abbaukraft pro Takt')],
    ['pack',run.packLevel,catalog.packPrices.slice(0,(run.expedition.restored & 8) !== 0 ? 6 : run.industry.works ? 5 : 3),t('Backpack slots','Rucksackplätze')],
    ['winch',run.winch,catalog.ropePrices,t('Total rope length','Gesamte Seillänge')],
    ['storage',run.storageLevel,catalog.storagePrices.slice(0,(run.expedition.restored & 8) !== 0 ? 6 : run.industry.works ? 5 : 3),t('Crafting storage slots','Werkstofflagerplätze')],
  ] as const).map(([id,level,prices,attribute]) => <article className="dw-upgrade" key={id}>
    <div className="dw-part-title"><DeepwellIcon id={id === 'pack' && run.industry.works ? 'industrialPack' : id}/><h3>{itemName(id,language)}</h3></div>
    <p>{itemPurpose(id,language)}</p>
    <small>{t('Level','Stufe')} {level} / {prices.length}</small>
    <UpgradeChange label={attribute} values={run.upgradeStats[id]} unit={id === 'winch' ? 'm' : ''}/>
    {prices[level] === undefined ? <strong>{t('Max level','Höchststufe')}</strong> :
      <button type="button" aria-label={`${t('Upgrade','Verbessere')} ${itemName(id,language)}`} disabled={run.credits < prices[level]}
        onClick={() => send({command:'buy',item:id})}>{prices[level]} dw</button>}
  </article>)}
    {(run.expedition.restored & 2) !== 0 && <article className="dw-upgrade">
      <div className="dw-part-title"><DeepwellIcon id="geoScanner"/><h3>{itemName('geoScanner',language)}</h3></div>
      <p>{t('Identifies visible rock when you point at it.','Zeigt den Rohstoff im sichtbaren Fels unter dem Mauszeiger.')}</p>
      {run.qol.scanner ? <strong>{t('Installed','Installiert')}</strong> : <button type="button" disabled={run.credits < catalog.scannerPrice}
        onClick={()=>send({command:'buy',item:'geoScanner'})}>{t('Buy geoscanner','Geoscanner kaufen')} · {catalog.scannerPrice} dw</button>}
    </article>}
  </div>;
}
