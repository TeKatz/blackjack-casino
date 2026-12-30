import {useState} from 'react';
import {objectStyle} from './art';
import type {ObjectArt} from './art';
import {itemName} from './strings';
import type {Catalog, DeepwellCommand, Language, Run} from './protocol';

type Props = {catalog: Catalog; run: Run; language: Language; send: (action: DeepwellCommand) => void; close: () => void};
type StationProps = Props & {site: 'shop' | 'furnace' | number};

export function MaterialIcon({id}: {id: string}) {
  return <span className="dw-material-icon" style={objectStyle(id as ObjectArt)} aria-hidden="true" />;
}

export function DeepwellStation({catalog, run, language, send, close, site}: StationProps) {
  const t = (en: string, de: string) => language === 'de' ? de : en;
  const name = site === 'shop' ? t('Trading post', 'Handelshaus') : site === 'furnace'
    ? itemName('furnace', language) : `${t('Solar bay', 'Solarplatz')} ${site + 1}`;
  const art = typeof site === 'number' ? 'solar' : site;

  return <section className="dw-dialog dw-station" data-deepwell-site={site} role="dialog" aria-modal="true" aria-labelledby="dw-station-title">
    <header className="dw-station-head">
      <MaterialIcon id={art} />
      <div><h2 id="dw-station-title">{name}</h2>
        <p>{site === 'shop' ? `${run.credits} dw` : `${run.power} kW ${t('on grid', 'im Netz')}`}</p></div>
      <button type="button" onClick={close}>{t('Back to mine', 'Zur Mine')}</button>
    </header>
    {site === 'shop' ? <Shop catalog={catalog} run={run} language={language} send={send} />
      : site === 'furnace' ? <Smelter catalog={catalog} run={run} language={language} send={send} />
      : <Solar catalog={catalog} run={run} language={language} send={send} slot={site} />}
  </section>;
}

type ServiceProps = Omit<Props, 'close'>;

function Shop({catalog, run, language, send}: ServiceProps) {
  const t = (en: string, de: string) => language === 'de' ? de : en;
  const [tab, select] = useState<'trade' | 'gear' | 'build'>('trade');
  const inStock = (id: string) => (run.pack[id] ?? 0) + (run.warehouse[id] ?? 0);
  const total = catalog.materials.reduce((sum, item) => sum + inStock(item.id) * item.price, 0);
  const gear = !['dig', 'trade'].includes(run.goal) || run.pick + run.winch + run.packLevel > 0;
  const build = run.solarUnlocked || run.furnaceUnlocked;
  const visible = catalog.materials.filter(item => item.hardness > 0 ? inStock(item.id) > 0 || run.goal !== 'dig' && run.goal !== 'trade'
    : run.furnace || inStock(item.id) > 0);
  return <>
    <nav className="dw-tabs" aria-label={t('Trading post services', 'Angebote des Handelshauses')}>
      <button type="button" aria-pressed={tab === 'trade'} onClick={() => select('trade')}>{t('Cargo & trade', 'Fracht & Handel')}</button>
      {gear && <button type="button" aria-pressed={tab === 'gear'} onClick={() => select('gear')}>{t('Equipment', 'Ausrüstung')}</button>}
      {build && <button type="button" aria-pressed={tab === 'build'} onClick={() => select('build')}>{t('Infrastructure', 'Infrastruktur')}</button>}
    </nav>
    <div className="dw-station-body">
      {tab === 'trade' && <>
        <div className="dw-cards">{visible.map(item => <article className="dw-stock-card" key={item.id}>
          <MaterialIcon id={item.id} />
          <div><h3>{itemName(item.id, language)}</h3>
            <small>{t('Pack', 'Rucksack')} {run.pack[item.id] ?? 0} · {t('Storage', 'Lager')} {run.warehouse[item.id] ?? 0}</small>
            <span className="dw-price">{item.price} dw / {t('unit', 'Stück')}</span></div>
          <button type="button" disabled={!inStock(item.id)} onClick={() => send({command: 'sell', item: item.id})}
            aria-label={`${t('Sell', 'Verkaufe')} ${itemName(item.id, language)}`}>{t('Sell', 'Verkaufen')} · {inStock(item.id) * item.price} dw</button>
        </article>)}</div>
        {visible.length === 0 && <p>{t('Bring your first haul from the starter shaft.', 'Bring deine erste Fracht aus dem Startschacht.')}</p>}
        <div className="dw-actions">
          <button type="button" disabled={!run.packUsed} onClick={() => send({command: 'unload'})}>{t('Unload backpack', 'Rucksack entladen')}</button>
          <button type="button" className="dw-primary" disabled={!total} onClick={() => send({command: 'sell-all'})}>{t('Sell all', 'Alles verkaufen')} · {total} dw</button>
        </div>
      </>}
      {tab === 'gear' && <div className="dw-gear">{([
        ['pick', run.pick, catalog.pickPrices, t('More work on each swing', 'Mehr Leistung mit jedem Schlag')],
        ['pack', run.packLevel, catalog.packPrices, `${run.packCapacity} ${t('slots', 'Plätze')} · +5`],
        ['winch', run.winch, catalog.ropePrices, `${run.ropeCapacity} m · +19 m`],
      ] as const).map(([id, level, prices, property]) => <article className="dw-upgrade" key={id}>
        <div className="dw-level" aria-label={`${t('Level', 'Stufe')} ${level + 1}`}>{Array.from({length: prices.length + 1}, (_, i) => <i key={i} data-filled={i <= level} />)}</div>
        <h3>{itemName(id, language)}</h3><p>{property}</p>
        {prices[level] === undefined ? <span>{t('Max level', 'Höchststufe')}</span> :
          <button type="button" aria-label={`${t('Upgrade', 'Verbessere')} ${itemName(id, language)}`}
            disabled={run.credits < prices[level]} onClick={() => send({command: 'buy', item: id})}>{prices[level]} dw</button>}
      </article>)}</div>}
      {tab === 'build' && <>
        <div className="dw-build"><MaterialIcon id="solar" /><div>
          <h3>{itemName('solar', language)}</h3>
          <p>{catalog.panelPower} kW · {t('Fixed bays east of the winch. Controls are at each panel.', 'Feste Plätze östlich der Winde. Die Schalter sitzen an den Modulen.')}</p>
        </div></div>
        <div className="dw-bays">{run.solar.map((panel, slot) => <article key={slot}>
          <strong>{t('Bay', 'Platz')} {slot + 1}</strong>
          {panel !== null ? <small>{t('Installed', 'Installiert')}</small> : <button type="button" aria-label={`${t('Install solar in bay', 'Solar installieren auf Platz')} ${slot + 1}`}
            disabled={!run.solarUnlocked || run.credits < catalog.solarPrice}
            onClick={() => send({command: 'buy', item: 'solar', slot})}>{t('Install', 'Installieren')} · {catalog.solarPrice} dw</button>}
        </article>)}</div>
        {run.furnaceUnlocked && <div className="dw-build"><MaterialIcon id="furnace" /><div>
          <h3>{itemName('furnace', language)}</h3>
          <p>{t('Fixed pad just east of the winch. Go there to load ore.', 'Fester Platz direkt östlich der Winde. Belade den Ofen vor Ort.')}</p></div>
          {run.furnace ? <small>{t('Installed', 'Installiert')}</small> :
            <button type="button" disabled={run.credits < catalog.furnacePrice}
              onClick={() => send({command: 'buy', item: 'furnace'})}>{t('Install smelter', 'Ofen installieren')} · {catalog.furnacePrice} dw</button>}
        </div>}
        {!run.furnaceUnlocked && <p>{t('Install your first panel to unlock the smelter.', 'Installiere das erste Modul, um den Ofen freizuschalten.')}</p>}
      </>}
    </div>
  </>;
}

function Smelter({catalog, run, language, send}: ServiceProps) {
  const t = (en: string, de: string) => language === 'de' ? de : en;
  const batch = catalog.recipes.find(recipe => recipe.id === run.job?.recipe);
  const inStock = (id: string) => (run.pack[id] ?? 0) + (run.warehouse[id] ?? 0);
  const paused = Boolean(batch && run.power < batch.power);
  return <div className="dw-station-body">
    <div className="dw-power-summary" data-low={paused}>
      <strong>{run.power} kW {t('available', 'verfügbar')}</strong><span>{batch?.power ?? 0} kW {t('draw', 'Bedarf')}</span>
    </div>
    {batch && run.job ? <div className="dw-batch" data-low={paused}>
      <MaterialIcon id={batch.output} /><div>
        <strong>{itemName(batch.output, language)} · {paused ? t('Paused · insufficient power', 'Pausiert · zu wenig Strom') : t('Smelting', 'Schmilzt')}</strong>
        <div className="dw-meter" role="progressbar" aria-label={t('Smelting progress', 'Schmelzfortschritt')} aria-valuemin={0}
          aria-valuemax={batch.ticks} aria-valuenow={batch.ticks - run.job.remaining}>
          <span style={{transform: `scaleX(${1 - run.job.remaining / batch.ticks})`}} /></div>
        <small>{(run.job.remaining / catalog.ticksPerSecond).toFixed(1)} s · {paused ? t('Connect another panel.', 'Schalte ein weiteres Modul zu.') : t('Output goes to the warehouse.', 'Der Barren geht ins Lager.')}</small>
      </div>
    </div> : <p className="dw-recipe-help">{t('Load ore from your backpack or warehouse. Ingots go to the warehouse.', 'Erz kommt aus Rucksack oder Lager. Fertige Barren gehen ins Lager.')}</p>}
    <div className="dw-recipes">{catalog.recipes.map(recipe => {
      const stock = inStock(recipe.input);
      const short = stock < recipe.quantity;
      return <article className="dw-recipe" key={recipe.id}>
        <div className="dw-recipe-flow"><MaterialIcon id={recipe.input} /><span>→</span><MaterialIcon id={recipe.output} /></div>
        <h3>{recipe.quantity} × {itemName(recipe.input, language)} → {itemName(recipe.output, language)}</h3>
        <small>{recipe.power} kW · {recipe.ticks / catalog.ticksPerSecond} s · {stock} {t('in stock', 'im Bestand')}</small>
        {short && <p>{t('Missing', 'Fehlt')} {recipe.quantity - stock} × {itemName(recipe.input, language)}</p>}
        {run.power < recipe.power && <p>{t('Needs more power to run.', 'Benötigt mehr Strom zum Schmelzen.')}</p>}
        <button type="button" disabled={short || run.job !== null} onClick={() => send({command: 'smelt', item: recipe.id})}>{t('Load batch', 'Charge laden')}</button>
      </article>;
    })}</div>
  </div>;
}

function Solar({catalog, run, language, send, slot}: ServiceProps & {slot: number}) {
  const t = (en: string, de: string) => language === 'de' ? de : en;
  const connected = run.solar[slot] === true;
  return <div className="dw-station-body dw-solar-inspect">
    <strong className="dw-power-summary" data-low={!connected}>
      <span>{connected ? t('Connected', 'Zugeschaltet') : t('Disconnected', 'Abgeschaltet')}</span>
      <span>{connected ? catalog.panelPower : 0} / {catalog.panelPower} kW</span>
    </strong>
    <p>{t('The panel feeds the station grid when connected.', 'Das Modul speist Strom ins Stationsnetz, sobald es zugeschaltet ist.')}</p>
    <button type="button" className="dw-primary" disabled={run.solar[slot] === null}
      onClick={() => send({command: 'solar', slot})}>{connected ? t('Disconnect panel', 'Modul abschalten') : t('Connect panel', 'Modul zuschalten')}</button>
  </div>;
}
