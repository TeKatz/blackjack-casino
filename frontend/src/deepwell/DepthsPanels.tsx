import {DeepwellIcon, Parts, partsAvailable} from './DeepwellWorkshop';
import {itemName} from './strings';
import {finaleArt} from './depthArt';
import type {Goal, Language, Run} from './protocol';
import type {StationPageProps} from './DeepwellStock';

const local = (language:Language) => (en:string,de:string) => language === 'de' ? de : en;
const icons:Partial<Record<Goal,string>> = {
  walk:'pick',dig:'pick',rope:'winch',trade:'shop',gear:'pack',ore:'copper',solar:'solar',furnace:'furnace',
  power:'solar',load:'copper',smelt:'copperBar',ingot:'copperBar',depth:'winch',heart:'heart',
  'find-depot':'depot0','restore-depot':'depot0ready',wire:'wire',cell:'cell',drill:'drill',bind:'heart',
  'lower-depot':'depot1ready',relic:'survey',survey:'survey','find-works':'works','find-quartz':'quartz',
  'find-nickel':'nickelOre','build-separator':'separator','build-furnace':'industrialFurnace',
  'make-alloy':'alloyPlate','make-cable':'insulatedCable','repair-works':'works','repair-oil-depot':'depot2ready',
  'find-oil':'crudeOil','refine-fuel':'refinery','run-generator':'generator','ride-lift':'lift',
  'focus-ii':'focusII','deep-crystal':'deepCrystal','refine-crystal':'refinedCrystal','repair-lab':'depot3ready',
  'thermal-ore':'thermalOre','thermal-lens':'thermalLens','core-distributor':'energyDistributor',
  'core-resonance':'resonanceFocus','core-cooling':'coolingModule','core-start':'core',complete:'coreOnline',
};
export const goalIcon = (goal:Goal) => icons[goal] ?? 'survey';

export function GoalChecklist({run,language}: {run:Run;language:Language}) {
  if (!run.goalMaterials.length) return null;
  const t = local(language);
  return <ul className="dw-goal-checklist" aria-label={t('Objective requirements','Zielanforderungen')}>
    {run.goalMaterials.map(part=><li key={part.item} data-enough={part.have >= part.count} data-goal-item={part.item}>
      <DeepwellIcon id={part.item}/><span>{itemName(part.item,language)}</span>
      <strong>{part.have}/{part.count}</strong><b aria-label={part.have >= part.count ? t('Ready','Erfüllt') : t('Missing','Fehlt')}>
        {part.have >= part.count ? '✓' : '!'}</b>
    </li>)}
  </ul>;
}

export function GoalBadge({run,id,language}: {run:Run;id:string;language:Language}) {
  if (!run.goalMaterials.some(part=>part.item === id)) return null;
  return <small className="dw-goal-badge"><span aria-hidden="true">◆</span> {language === 'de' ? 'Für aktuelles Ziel' : 'For current objective'}</small>;
}

export function NewBadge({run,ids,language}: {run:Run;ids:string[];language:Language}) {
  return ids.some(id=>run.unseenUnlocks.includes(id)) ? <small className="dw-new-badge">{language === 'de' ? 'Neu' : 'New'}</small> : null;
}

export function UnlockCard({id,language}: {id:string;language:Language}) {
  const t = local(language);
  const cards:Record<string,[string,string,string]> = {
    gear:['pick',t('Equipment available','Ausrüstung verfügbar'),t('Open Equipment at the trading post.','Öffne Ausrüstung im Handelshaus.')],
    infrastructure:['solar',t('Infrastructure available','Infrastruktur verfügbar'),t('Build solar in the trading post.','Baue Solarmodule im Handelshaus.')],
    furnace:['furnace',t('Smelter available','Schmelzofen verfügbar'),t('Visit the furnace east of the winch. Two copper ore make one ingot.','Geh zum Ofen östlich der Winde. Zwei Kupfererz ergeben einen Barren.')],
    workshop:['workshop',t('Workshop available','Werkbank verfügbar'),t('Visit the shopside bench or a repaired station.','Nutze die Werkbank neben dem Handelshaus oder an einer reparierten Station.')],
    industry:['works',t('Industrial seam open','Industriestollen offen'),t('Follow the shaft down from the survey chamber.','Folge dem Schacht unter der Vermessungskammer.')],
    works:['lift',t('Lift and equipment available','Lift und Ausrüstung verfügbar'),t('Find a terminal in the haulage works.','Suche ein Terminal im Förderwerk.')],
    oil:['refinery',t('Oil equipment available','Ölanlagen verfügbar'),t('Inspect the local refinery and generator pads.','Suche die Plätze von Raffinerie und Generator auf.')],
    focus:['focusII',t('Laser Focus II available','Laserfokus II verfügbar'),t('Open a workshop at a restored station.','Öffne die Werkbank einer reparierten Station.')],
    depths:['deepCrystal',t('Crystal ravine accessible','Kristallschlucht erreichbar'),t('The reinforced oil-depot anchor adds 48 m of rope.','Der verstärkte Anker der Ölstation ergänzt 48 m Seil.')],
    lab:['depot3ready',t('Laboratory services and core projects','Labordienste und Kernprojekte verfügbar'),t('Use the local lift and workshop or descend into the Thermal Zone.','Nutze Lift und Werkbank vor Ort oder steige in die Thermalzone ab.')],
  };
  const row = cards[id];
  return row ? <aside className="dw-unlock-card" role="status" data-unlock={id}>
    <DeepwellIcon id={row[0]}/><div><small>{t('Unlocked','Freigeschaltet')}</small><strong>{row[1]}</strong><p>{row[2]}</p></div>
  </aside> : null;
}

export function CorePanel({catalog,run,language,send}: StationPageProps) {
  const t = local(language), depths = run.depths;
  const powered = depths.activated || run.corePowered;
  return <>
    <div className="dw-core-status" data-active={powered}>
      <DeepwellIcon id={depths.activated ? 'coreOnline' : 'core'}/>
      <div><h3>{depths.activated ? t('Geothermal grid online','Geothermienetz aktiv')
        : depths.starting ? run.corePowered ? t('Stabilizing the core','Der Kern stabilisiert sich') : t('Waiting for surplus power','Wartet auf Stromüberschuss')
        : t('Geothermal assembly','Geothermieanlage')}</h3>
        <p>{depths.activated ? t('Supplying 24 kW. Solar, fuel and all stations remain available.',
          'Liefert 24 kW. Solar, Brennstoff und alle Stationen bleiben verfügbar.')
          : t('Fit all three modules and keep 6 kW free for three seconds. Other consumers can be paused on site.',
          'Setze alle drei Module ein und halte drei Sekunden lang 6 kW frei. Andere Verbraucher lassen sich vor Ort pausieren.')}</p>
        {depths.starting && <progress value={depths.activationTicks} max={catalog.coreDuration} aria-label={t('Core activation','Kernaktivierung')}/>}
      </div>
    </div>
    <div className="dw-gear">{catalog.coreModules.map(module=>{
      const installed = (depths.modules & module.bit) !== 0;
      const lens = module.bit === 2;
      const ready = partsAvailable(run,module.cost) && (!lens || depths.lens);
      const activeGoal = ({1:'core-distributor',2:'core-resonance',4:'core-cooling'} as Record<number,Goal>)[module.bit] === run.goal;
      return <article className="dw-upgrade dw-core-module" data-installed={installed} key={module.id}>
        <div className="dw-part-title"><DeepwellIcon id={module.id}/><h3>{itemName(module.id,language)}</h3></div>
        {activeGoal && <small className="dw-goal-badge">{t('For current objective','Für aktuelles Ziel')}</small>}
        {installed ? <strong className="dw-module-light">{t('Installed','Installiert')}</strong> : <>
          <Parts run={run} cost={module.cost} language={language}/>
          {lens && <p data-enough={depths.lens}>{depths.lens ? '✓' : '!'} {itemName('thermalLens',language)} {depths.lens ? '1/1' : '0/1'}</p>}
          <button type="button" disabled={!ready} onClick={()=>send({command:'core-module',item:module.id})}>{t('Install module','Modul einsetzen')}</button>
        </>}
      </article>;
    })}</div>
    {!depths.activated && <div className="dw-core-action">
      <span>{t('Surplus','Überschuss')} <strong>{run.estimatedSurplus}/{catalog.corePower} kW</strong></span>
      <button type="button" className="dw-primary" disabled={depths.modules !== 7 || run.estimatedSurplus < catalog.corePower || depths.starting}
        onClick={()=>send({command:'core-start'})}>{t('Activate core','Kern aktivieren')}</button>
    </div>}
  </>;
}

export function Finale({run,language,close}: {run:Run;language:Language;close:()=>void}) {
  const t = local(language);
  const stats = [
    [t('Maximum depth','Maximale Tiefe'),`${run.maxDepth} m`],
    [t('Recorded excavations','Gespeicherte Abbaukacheln'),run.excavated],
    [t('Restored stations','Reparierte Stationen'),run.restoredStations],
    [t('Relics found','Gefundene Relikte'),run.relics],
    [t('Active expedition time','Aktive Expeditionszeit'),`${Math.floor(run.depths.activeTicks/1200)} min`],
    [t('Powered batches completed','Abgeschlossene Produktionschargen'),run.depths.production],
  ];
  return <section className="dw-dialog dw-finale" role="dialog" aria-modal="true" aria-labelledby="dw-finale-title"
    style={{backgroundImage:`linear-gradient(90deg,#111b19f0 5%,#192421d5 48%,#111b1940),url(${finaleArt})`}}>
    <div className="dw-finale-content">
      <small>{t('Lantern Ridge · Expedition complete','Laternenkamm · Expedition abgeschlossen')}</small>
      <h2 id="dw-finale-title">{t('The ridge is alive','Der Laternenkamm lebt')}</h2>
      <p>{t('The geothermal core feeds 24 kW into the grid. Your stations and excavated routes stay open.',
        'Der Geothermiekern speist 24 kW ins Netz ein. Du kannst in dieselbe Mine und auf deine erschlossenen Routen zurückkehren.')}</p>
      <dl>{stats.map(([key,value])=><div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl>
      {run.depths.migrated && <p className="dw-finale-note">{t('Time and powered batches are recorded since this save’s Depths upgrade.',
        'Spielzeit und Produktionschargen werden für diesen Spielstand seit dem Depths-Update erfasst.')}</p>}
      <button type="button" className="dw-primary" onClick={close}>{t('Keep playing','Weiterspielen')}</button>
    </div>
  </section>;
}
