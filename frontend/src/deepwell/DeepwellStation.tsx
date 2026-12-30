import {useState} from 'react';
import {itemName} from './strings';
import type {Catalog, DeepwellCommand, Language, Run} from './protocol';

type Props = {catalog: Catalog; run: Run; language: Language; send: (action: DeepwellCommand) => void; close: () => void};

export function DeepwellStation({catalog, run, language, send, close}: Props) {
  const [tab, select] = useState<'trade' | 'gear' | 'power'>('trade');
  const t = (en: string, de: string) => language === 'de' ? de : en;
  const batch = catalog.recipes.find(recipe => recipe.id === run.job?.recipe);
  const inStock = (id: string) => (run.pack[id] ?? 0) + (run.warehouse[id] ?? 0);
  const total = catalog.materials.reduce((sum, item) => sum + inStock(item.id) * item.price, 0);
  return <section className="dw-dialog dw-station" role="dialog" aria-modal="true" aria-labelledby="dw-station-title">
    <header>
      <div><h2 id="dw-station-title">{t('Surface station', 'Bergbaustation')}</h2><p>{run.credits} dw</p></div>
      <button type="button" onClick={close}>{t('Back to mine', 'Zur Mine')}</button>
    </header>
    <div className="dw-tabs" aria-label={t('Station services', 'Stationsdienste')}>
      <button type="button" aria-pressed={tab === 'trade'} onClick={() => select('trade')}>{t('Trade & storage', 'Handel & Lager')}</button>
      <button type="button" aria-pressed={tab === 'gear'} onClick={() => select('gear')}>{t('Equipment', 'Ausrüstung')}</button>
      <button type="button" aria-pressed={tab === 'power'} onClick={() => select('power')}>{t('Power & smelting', 'Strom & Schmelzen')}</button>
    </div>
    <div className="dw-station-body">
      {tab === 'trade' && <>
        <table className="dw-stock">
          <thead><tr><th>{t('Material', 'Material')}</th><th>{t('Pack', 'Rucksack')}</th><th>{t('Storage', 'Lager')}</th><th>{t('Price each', 'Stückpreis')}</th><th>{t('Sell stock', 'Verkaufen')}</th></tr></thead>
          <tbody>{catalog.materials.map(item => <tr key={item.id}>
            <th scope="row">{itemName(item.id, language)}</th><td>{run.pack[item.id] ?? 0}</td>
            <td>{run.warehouse[item.id] ?? 0}</td><td>{item.price} dw</td>
            <td><button type="button" disabled={!inStock(item.id)} onClick={() => send({command: 'sell', item: item.id})}
              aria-label={`${t('Sell', 'Verkaufe')} ${itemName(item.id, language)}`}>{inStock(item.id) * item.price} dw</button></td>
          </tr>)}</tbody>
        </table>
        <div className="dw-actions">
          <button type="button" disabled={!run.packUsed} onClick={() => send({command: 'unload'})}>{t('Unload backpack', 'Rucksack entladen')}</button>
          <button type="button" disabled={!total} onClick={() => send({command: 'sell-all'})}>{t('Sell all', 'Alles verkaufen')} · {total} dw</button>
        </div>
      </>}
      {tab === 'gear' && <ul className="dw-list">{([
        ['pick', run.pick, catalog.pickPrices, t('The first upgrade reduces dig time by about a third.', 'Das erste Upgrade verkürzt die Grabzeit um etwa ein Drittel.'), t('Higher digging speed at each level', 'Höheres Grabtempo pro Stufe')],
        ['pack', run.packLevel, catalog.packPrices, t('+5 item slots per upgrade.', '+5 Plätze pro Upgrade.'), `${run.packCapacity} ${t('slots', 'Plätze')}`],
        ['winch', run.winch, catalog.ropePrices, t('+19 rope segments per upgrade.', '+19 Seilsegmente pro Upgrade.'), `${run.ropeCapacity} m`],
      ] as const).map(([id, level, prices, description, capacity]) => <li key={id}>
        <div><strong>{itemName(id, language)} · {t('Level', 'Stufe')} {level + 1}</strong><p>{capacity}. {description}</p></div>
        {prices[level] === undefined ? <span>{t('Max level', 'Höchststufe')}</span> :
          <button type="button" aria-label={`${t('Upgrade', 'Verbessere')} ${itemName(id, language)}`}
            disabled={run.credits < prices[level]} onClick={() => send({command: 'buy', item: id})}>{prices[level]} dw</button>}
      </li>)}</ul>}
      {tab === 'power' && <>
        <div className="dw-power-summary"><strong>{run.power} kW {t('supply', 'Erzeugung')}</strong><span>{batch?.power ?? 0} kW {t('demand', 'Bedarf')}</span></div>
        <div className="dw-panel-bays">{run.solar.map((panel, slot) => <div key={slot}>
          <div className={panel === true ? 'dw-panel on' : 'dw-panel'} aria-hidden="true" />
          <strong>{t('Solar bay', 'Solarplatz')} {slot + 1}</strong>
          <button type="button" disabled={panel === null && run.credits < catalog.solarPrice}
            onClick={() => send(panel === null ? {command: 'buy', item: 'solar', slot} : {command: 'solar', slot})}>
            {panel === null ? `${t('Install', 'Installieren')} · ${catalog.solarPrice} dw` : panel ? t('Disconnect', 'Abschalten') : t('Connect', 'Anschließen')}
          </button>
          <small>{panel ? catalog.panelPower : 0} kW</small>
        </div>)}</div>
        <div className="dw-smelter">
          <h3>{itemName('furnace', language)}</h3>
          {!run.furnace ? <button type="button" disabled={run.credits < catalog.furnacePrice} onClick={() => send({command: 'buy', item: 'furnace'})}>
            {t('Install smelter', 'Ofen installieren')} · {catalog.furnacePrice} dw</button> : <>
            {batch && run.job ? <div className="dw-batch">
              <strong>{itemName(batch.output, language)} · {run.power < batch.power ? t('Paused · insufficient power', 'Pausiert · zu wenig Strom') : t('Smelting', 'Schmilzt')}</strong>
              <progress max={batch.ticks} value={batch.ticks - run.job.remaining} aria-label={t('Smelting progress', 'Schmelzfortschritt')} />
              <small>{(run.job.remaining / catalog.ticksPerSecond).toFixed(1)} s</small>
            </div> : <p>{t('Ready. Ingots go to the warehouse.', 'Bereit. Barren gehen ins Lager.')}</p>}
            {catalog.recipes.map(recipe => <div className="dw-recipe" key={recipe.id}>
              <span><strong>{recipe.quantity} × {itemName(recipe.input, language)} → {itemName(recipe.output, language)}</strong>
                <small>{recipe.power} kW · {recipe.ticks / catalog.ticksPerSecond} s · {inStock(recipe.input)} {t('in stock', 'im Bestand')}</small></span>
              <button type="button" disabled={run.job !== null || inStock(recipe.input) < recipe.quantity}
                onClick={() => send({command: 'smelt', item: recipe.id})}>{t('Load batch', 'Charge laden')}</button>
            </div>)}
          </>}
        </div>
      </>}
    </div>
  </section>;
}
