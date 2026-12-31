import {objectStyle, objectFrames} from './art';
import {atlasStyle, batteryFrames, deepRock, expeditionArt, stationFrames} from './expeditionArt';
import {qolIcon} from './qolArt';
import {depthIcon} from './depthArt';
import {industrialIcon} from './industrialArt';
import {itemName, itemPurpose} from './strings';
import type {Catalog, Cost, DeepwellCommand, Language, Run} from './protocol';

const craftedIcons = ['cell','battery','efficiency','speed','range','drill','heart','survey','pick','pack','winch','storage'];

export function UpgradeChange({label, values, unit}: {label:string; values:[number,number]; unit:string}) {
  return <dl className="dw-upgrade-change"><dt>{label}</dt><dd>
    <span>{values[0]} {unit}</span>{values[0] !== values[1] && <><span aria-hidden="true">→</span><strong>{values[1]} {unit}</strong></>}
  </dd></dl>;
}

export function DeepwellIcon({id}: {id: string}) {
  const rock = {basalt:'b', granite:'g', obsidian:'o', bedrock:'n', jade:'j', violet:'v'} as const;
  const tile = rock[id as keyof typeof rock];
  const index = tile ? deepRock.indexOf(tile) : -1;
  const crafted = craftedIcons.indexOf(id);
  const style = qolIcon(id) ?? depthIcon(id) ?? industrialIcon(id) ?? (crafted >= 0 ? atlasStyle('/deepwell/art/equipment.png',704,528,
    [(crafted % 4) * 176,Math.floor(crafted / 4) * 176,176,176])
    : id in objectFrames ? objectStyle(id as keyof typeof objectFrames)
    : id in stationFrames ? atlasStyle(expeditionArt.station, 1448, 1086, stationFrames[id as keyof typeof stationFrames])
    : index >= 0 ? atlasStyle(expeditionArt.rock, 1774, 887, [index % 4 * 443 + 118, Math.floor(index / 4) * 443 + 118, 207, 207])
    : objectStyle('stone'));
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
    if (order.id === 'focusII') return run.industry.works && run.industry.installed.includes('generator') && (run.expedition.restored & 4) !== 0;
    if (order.id === 'thermalCeramic') return (run.expedition.restored & 8) !== 0 && run.depths.foundThermal;
    if (order.id === 'drill') return !ex.drill && (run.discovery || run.expedition.visited > 0);
    if (order.id === 'alloyPlate') return run.industry.recipes.includes('nickel');
    if (order.id === 'insulatedCable') return run.industry.recipes.includes('quartz');
    if (order.id === 'heart') return ex.drill && run.discovery;
    if (order.id === 'survey') return ex.relic;
    return order.id === 'wire' || order.id === 'cell' || ex.drill;
  });
  return <>
    {ex.drill && <div className="dw-drill-summary">
      <span className="dw-material-icon" aria-hidden="true" style={atlasStyle(expeditionArt.drill, 1448, 1086,
        batteryFrames[charge < .10 ? 0 : charge < .35 ? 1 : charge < .72 ? 2 : 3])} />
      <div><strong>{itemName('drill', language)} · {ex.energy} / {ex.capacity}</strong><p>{status}</p></div>
      <span>{ex.reach} m · {ex.drain} {t('charge / tick','Ladung / Takt')}</span>
    </div>}
    <p className="dw-workshop-help">{t('The bench counts your backpack and storage together. Finished parts go to crafting storage.', 'Die Werkbank zählt Rucksack und Lager zusammen. Fertige Teile kommen ins Werkstofflager.')}</p>
    <div className="dw-gear">{options.map(order => {
      const level = order.id === 'range' || order.id === 'battery' || order.id === 'efficiency' || order.id === 'speed' ? ex[order.id] : null;
      const complete = order.id === 'focusII' && run.depths.focus || level !== null && level >= order.levels || order.id === 'heart' && ex.heartBound || order.id === 'survey' && ex.calibrated;
      const locked = order.id === 'survey' && (ex.restored & 2) === 0;
      const stat = order.id === 'range' || order.id === 'battery' || order.id === 'efficiency' || order.id === 'speed' ? order.id : null;
      const measure = stat === 'range' ? t('Reach','Reichweite') : stat === 'battery' ? t('Capacity','Kapazität')
        : stat === 'efficiency' ? t('Charge per tick','Ladung pro Takt') : t('Rock damage per tick','Abbaukraft pro Takt');
      const toStorage = ['wire','cell','alloyPlate','insulatedCable','thermalCeramic'].includes(order.id);
      const releasesSlot = order.cost.some(part => (run.warehouse[part.item] ?? 0) > 0);
      const storageBlocked = toStorage && !releasesSlot && run.storageUsed >= run.storageCapacity;
      return <article className="dw-upgrade" key={order.id}>
        <div className="dw-part-title"><DeepwellIcon id={order.id} /><h3>{itemName(order.id, language)}</h3></div>
        <p>{itemPurpose(order.id,language)}</p>
        {run.goal === 'focus-ii' && order.id === 'focusII' || run.goal === 'core-cooling' && order.id === 'thermalCeramic' ?
          <small className="dw-goal-badge">{t('For current objective','Für aktuelles Ziel')}</small> : null}
        {level !== null && <small>{t('Level','Stufe')} {level} / {order.levels}</small>}
        {stat && <UpgradeChange label={measure} values={run.upgradeStats[stat]} unit={stat === 'range' ? 'm' : ''}/>}
        {order.id === 'heart' && !complete && <>
          <UpgradeChange label={t('Capacity','Kapazität')} values={[ex.capacity,ex.capacity + 100]} unit=""/>
          <UpgradeChange label={t('Charge per tick','Ladung pro Takt')} values={[ex.drain,ex.drain - 1]} unit=""/>
        </>}
        {order.id === 'drill' && <small>{t('Starting loadout','Startausstattung')} · {ex.reach} m · {ex.capacity} {t('charge','Ladung')} · {ex.drain} {t('charge / tick','Ladung / Takt')}</small>}
        {storageBlocked && <p>{t('Free a crafting storage slot first.','Mach zuerst einen Werkstofflagerplatz frei.')}</p>}
        {!complete && order.cost.length > 0 && <Parts run={run} cost={order.cost} language={language} />}
        {locked && <p>{t('Restore the lower station first.', 'Repariere zuerst die Tiefenstation.')}</p>}
        {complete ? <small>{t('Installed', 'Installiert')}</small> :
          <button type="button" disabled={locked || storageBlocked || !partsAvailable(run, order.cost)}
            aria-label={`${t('Build', 'Baue')} ${itemName(order.id, language)}`}
            onClick={() => send({command:'workshop', item:order.id})}>{t('Build', 'Bauen')}</button>}
      </article>;
    })}</div>
  </>;
}
