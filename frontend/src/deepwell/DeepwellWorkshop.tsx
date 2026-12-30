import {objectStyle, objectFrames} from './art';
import {atlasStyle, batteryFrames, deepRock, expeditionArt, stationFrames} from './expeditionArt';
import {itemName} from './strings';
import type {Catalog, Cost, DeepwellCommand, Language, Run} from './protocol';

export function DeepwellIcon({id}: {id: string}) {
  const rock = {basalt:'b', granite:'g', obsidian:'o', bedrock:'n', jade:'j', violet:'v'} as const;
  const tile = rock[id as keyof typeof rock];
  const index = tile ? deepRock.indexOf(tile) : -1;
  const style = id in objectFrames ? objectStyle(id as keyof typeof objectFrames)
    : id in stationFrames ? atlasStyle(expeditionArt.station, 1448, 1086, stationFrames[id as keyof typeof stationFrames])
    : index >= 0 ? atlasStyle(expeditionArt.rock, 1774, 887, [index % 4 * 443 + 118, Math.floor(index / 4) * 443 + 118, 207, 207])
    : atlasStyle(expeditionArt.drill, 1448, 1086, batteryFrames[3]);
  return <span className={`dw-material-icon ${index >= 0 ? 'dw-stone-icon' : ''}`} style={style} aria-hidden="true" />;
}

export function partsAvailable(run: Run, cost: Cost[]) {
  return cost.every(part => (run.pack[part.item] ?? 0) + (run.warehouse[part.item] ?? 0) >= part.count);
}

export function Parts({run, cost, language}: {run: Run; cost: Cost[]; language: Language}) {
  return <ul className="dw-parts">{cost.map(part => {
    const available = (run.pack[part.item] ?? 0) + (run.warehouse[part.item] ?? 0);
    return <li key={part.item} data-missing={available < part.count}><DeepwellIcon id={part.item} />
      <span>{itemName(part.item, language)} <strong>{available} / {part.count}</strong></span>
    </li>;
  })}</ul>;
}

type Props = {catalog: Catalog; run: Run; language: Language; send: (command: DeepwellCommand) => void};

export function Workshop({catalog, run, language, send}: Props) {
  const t = (en: string, de: string) => language === 'de' ? de : en;
  const ex = run.expedition;
  const charge = ex.energy / ex.capacity;
  const status = run.charging ? t('Charging','Lädt') : run.canCharge ? t('Power available','Strom verfügbar') : t('Visit a powered charger','Aktive Ladestation aufsuchen');
  const options = catalog.orders.filter(order => {
    if (order.id === 'drill') return !ex.drill;
    if (order.id === 'heart') return ex.drill && run.discovery;
    if (order.id === 'survey') return ex.relic;
    return order.id === 'wire' || order.id === 'cell' || ex.drill;
  });
  return <div className="dw-station-body">
    {ex.drill && <div className="dw-drill-summary">
      <span className="dw-material-icon" aria-hidden="true" style={atlasStyle(expeditionArt.drill, 1448, 1086,
        batteryFrames[charge < .10 ? 0 : charge < .35 ? 1 : charge < .72 ? 2 : 3])} />
      <div><strong>{itemName('drill', language)} · {ex.energy} / {ex.capacity}</strong><p>{status}</p></div>
      <span>{ex.reach} m · {ex.drain} {t('charge / tick','Ladung / Takt')}</span>
    </div>}
    <p className="dw-workshop-help">{t('The bench uses cargo and warehouse stock. Unused parts stay in your warehouse.', 'Die Werkbank nutzt Fracht und Lagerbestand. Fertige Teile bleiben im Lager.')}</p>
    <div className="dw-gear">{options.map(order => {
      const level = order.id === 'range' || order.id === 'battery' || order.id === 'efficiency' || order.id === 'speed' ? ex[order.id] : null;
      const complete = level !== null && level >= order.levels || order.id === 'heart' && ex.heartBound || order.id === 'survey' && ex.calibrated;
      const locked = order.id === 'survey' && (ex.restored & 2) === 0;
      const art = order.id === 'range' || order.id === 'survey' ? 'lens' : order.id === 'battery' ? 'cell'
        : order.id === 'efficiency' || order.id === 'speed' ? 'gear' : order.id;
      return <article className="dw-upgrade" key={order.id}>
        <div className="dw-part-title"><DeepwellIcon id={art} /><h3>{itemName(order.id, language)}{level !== null ? ` · ${level}/${order.levels}` : ''}</h3></div>
        {order.id === 'heart' && <p>{t('A unique core that extends charge and reduces draw.', 'Ein einmaliger Kern für mehr Ladung und weniger Verbrauch.')}</p>}
        {!complete && order.cost.length > 0 && <Parts run={run} cost={order.cost} language={language} />}
        {locked && <p>{t('Restore the lower station first.', 'Repariere zuerst die Tiefenstation.')}</p>}
        {complete ? <small>{t('Installed', 'Installiert')}</small> :
          <button type="button" disabled={locked || !partsAvailable(run, order.cost)}
            aria-label={`${t('Build', 'Baue')} ${itemName(order.id, language)}`}
            onClick={() => send({command:'workshop', item:order.id})}>{t('Build', 'Bauen')}</button>}
      </article>;
    })}</div>
  </div>;
}
