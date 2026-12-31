import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {DeepwellIcon, Parts, partsAvailable, Workshop} from './DeepwellWorkshop';
import {FurnaceMode,IndustrialPanel,Processor,depotIcons} from './IndustrialPanel';
import {CorePanel,GoalBadge,NewBadge} from './DepthsPanels';
import {Equipment, Storage, Trade} from './DeepwellStock';
import type {StationPageProps} from './DeepwellStock';
import type {Site} from './renderMine';
import {itemName} from './strings';

type StationProps = StationPageProps & {site: Site; close: () => void};
type Tab = 'trade' | 'storage' | 'equipment' | 'workshop' | 'infrastructure' | 'supply';

export const MaterialIcon = DeepwellIcon;

export function DeepwellStation({catalog, run, language, send, close, site}: StationProps) {
  const t = (en: string, de: string) => language === 'de' ? de : en;
  const depot = typeof site === 'string' && site.startsWith('depot') ? Number(site.slice(5)) : -1;
  const plant = typeof site === 'string' && site.startsWith('plant:') ? site.slice(6) : site === 'lift' ? 'lift' : null;
  const restored = depot >= 0 && (run.expedition.restored & (1 << depot)) !== 0;
  const name = site === 'core' ? itemName('core',language) : plant ? itemName(plant,language) : site === 'shop' ? t('Trading post', 'Handelshaus') : site === 'furnace' ? itemName('furnace', language)
    : site === 'workshop' ? t('Workshop', 'Werkbank')
    : depot >= 0 ? depot === 0 ? t('Old supply station', 'Alte Versorgungsstation') : depot === 1 ? t('Lower station', 'Tiefenstation') : depot === 2 ? itemName('oilDepot',language) : itemName('lab',language)
    : `${t('Solar bay', 'Solarplatz')} ${Number(site) + 1}`;
  const art = plant ?? (typeof site === 'number' ? 'solar' : depot >= 0 ? depotIcons(depot,restored) : site);
  const status = site === 'shop' ? `${run.credits} dw` : depot >= 0
    ? restored ? t('Local charging active', 'Ladesäule vor Ort aktiv') : t('Repairs needed', 'Reparatur erforderlich')
    :  `${run.power + run.geothermalPower} kW ${t('on grid', 'im Netz')}`;
  const [selection,setSelection] = useState<Tab>('trade');
  const services = site === 'shop' || restored;
  const gear = !['walk','dig','rope','trade'].includes(run.goal) || run.pick + run.winch + run.packLevel + run.storageLevel > 0;
  const tabs: {id:Tab; label:string; icon:string}[] = [
    {id:'trade',label:t('Local supplies','Versorgung'),icon:'shop'},
    {id:'storage',label:t('Storage','Lager'),icon:'storage'},
  ];
  if (gear) tabs.push({id:'equipment',label:t('Equipment','Ausrüstung'),icon:'pick'});
  if (restored && run.workshopUnlocked) tabs.push({id:'workshop',label:t('Workshop','Werkbank'),icon:'gear'});
  if (site === 'shop' && (run.solarUnlocked || run.furnaceUnlocked))
    tabs.push({id:'infrastructure',label:t('Infrastructure','Infrastruktur'),icon:'solar'});
  if (run.workshopUnlocked) tabs.push({id:'supply',label:t('Material orders','Materialbestellungen'),icon:'copper'});

  const activeTab = tabs.some(tab => tab.id === selection) ? selection : 'trade';
  const scroll = useRef<HTMLDivElement>(null);
  const offsets = useRef<Record<string,number>>({});
  const pageKey = services ? activeTab : String(site);
  const tabNotices:Partial<Record<Tab,string[]>> = {equipment:['gear','works'],infrastructure:['infrastructure'],workshop:['workshop','focus']};
  useLayoutEffect(()=>{
    if (scroll.current) scroll.current.scrollTop = offsets.current[pageKey] ?? 0;
  },[pageKey]);
  useEffect(()=>{
    const ids = services ? tabNotices[activeTab] ?? []
      : site === 'furnace' ? ['furnace'] : site === 'workshop' ? ['workshop','focus']
      : site === 'depot3' ? ['lab'] : site === 'plant:works' ? ['industry'] : [];
    ids.filter(id=>run.unseenUnlocks.includes(id)).forEach(id=>send({command:'unlock-open',item:id}));
  },[pageKey]);
  const props = {catalog,run,language,send};
  return <section className="dw-dialog dw-station" data-deepwell-site={site} data-wide={Boolean(plant || site==='furnace' || typeof site==='number' || site==='core')} role="dialog" aria-modal="true" aria-labelledby="dw-station-title">
    <header className="dw-station-head">
      <MaterialIcon id={art}/>
      <div><h2 id="dw-station-title">{name}</h2><p>{status}</p></div>
      <button type="button" onClick={close}>{t('Back to mine','Zur Mine')}</button>
    </header>
    <nav className="dw-tabs" aria-label={t('Station services','Stationsangebote')}>
      {services && tabs.map(tab => <button type="button" key={tab.id} aria-pressed={activeTab === tab.id}
        data-station-tab={tab.id} onClick={() => setSelection(tab.id)}><MaterialIcon id={tab.icon}/>{tab.label}<NewBadge run={run} ids={tabNotices[tab.id] ?? []} language={language}/></button>)}
    </nav>
    <div className="dw-scroll" tabIndex={0} ref={scroll} onScroll={event=>{offsets.current[pageKey] = event.currentTarget.scrollTop;}}>
      <div className="dw-tab-page" key={pageKey}>
      {site === 'core' ? <CorePanel {...props}/>
        : plant ? <IndustrialPanel {...props} id={plant} close={close}/>
        : services ? activeTab === 'trade' ? <Trade {...props}/>
        : activeTab === 'storage' ? <Storage {...props}/>
        : activeTab === 'equipment' ? <Equipment {...props}/>
        : activeTab === 'workshop' ? <Workshop {...props}/>
        : activeTab === 'infrastructure' ? <Infrastructure {...props}/> : <OreOrders {...props}/>
      : site === 'workshop' ? <Workshop {...props}/>
      : site === 'furnace' ? <Smelter {...props}/>
      : typeof site === 'number' ? <Solar {...props} slot={site}/>
      : <>
        <p>{t('Bring these materials to restore local charging, supplies, and the rescue point.','Bringe diese Materialien, um Laden, Versorgung und Rückkehr vor Ort wiederherzustellen.')}</p>
        <Parts run={run} cost={catalog.depots[depot].repair} language={language}/>
        {depot === 3 && <p>{t('Restoring the lab opens the Thermal Zone and its workshop projects.',
          'Die Laborreparatur öffnet die Thermalzone und ihre Werkstattprojekte.')}</p>}
        {depot === 2 && !run.industry.works && <p>{t('Repair the haulage works first.','Repariere zuerst das Förderwerk.')}</p>}
        <button type="button" className="dw-primary" disabled={depot === 2 && !run.industry.works || !partsAvailable(run,catalog.depots[depot].repair)}
          onClick={() => send({command:'repair',slot:depot})}>{t('Restore supply station','Versorgungsstation reparieren')}</button>
      </>}
    </div></div>
  </section>;
}

type ServiceProps = StationPageProps;

function OreOrders({run,language,send}: ServiceProps) {
  const t = (en:string,de:string) => language === 'de' ? de : en;
  const free = run.packCapacity - run.packUsed;
  return <div className="dw-gear">{Object.entries(run.industry.insurance).map(([id,price]) => {
    return <article className="dw-upgrade" key={id}>
      <div className="dw-part-title"><MaterialIcon id={id}/><h3>{itemName(id,language)}</h3></div>
      <GoalBadge run={run} id={id} language={language}/>
      <p>{t('Delivered to the backpack.','Wird in den Rucksack geliefert.')}</p>
      <button type="button" disabled={run.credits < price || free === 0}
        onClick={() => send({command:'supply',item:id})}>{t('Buy one','Ein Stück kaufen')} · {price} dw</button>
    </article>;
  })}</div>;
}

function Infrastructure({catalog,run,language,send}: ServiceProps) {
  const t = (en:string,de:string) => language === 'de' ? de : en;
  return <>
    <div className="dw-build"><MaterialIcon id="solar"/><div><h3>{itemName('solar',language)}</h3>
      <p>{catalog.panelPower} kW · {t('Choose a fixed bay.','Wähle einen festen Platz.')}</p></div></div>
    <div className="dw-bays">{run.solar.map((panel,slot) => <article key={slot}>
      <strong>{t('Bay','Platz')} {slot + 1}</strong>
      {panel !== null ? <><small>{run.panelPower[slot]} kW</small>{run.panelPower[slot] < 5 &&
        <button type="button" disabled={run.credits < catalog.solarUpgradePrice}
          onClick={()=>send({command:'buy',item:'solarUpgrade',slot})}>{t('Upgrade to 5 kW','Auf 5 kW ausbauen')} · {catalog.solarUpgradePrice} dw</button>}</> : <button type="button"
        aria-label={`${t('Install solar in bay','Solar installieren auf Platz')} ${slot + 1}`}
        disabled={!run.solarUnlocked || run.credits < catalog.solarPrice}
        onClick={() => send({command:'buy',item:'solar',slot})}>{t('Install','Installieren')} · {catalog.solarPrice} dw</button>}
    </article>)}</div>
    <div className="dw-build"><MaterialIcon id="furnace"/><div><h3>{itemName('furnace',language)}</h3>
      <p>{t('Operated at its station by the winch.','Wird vor Ort neben der Winde bedient.')}</p></div>
      {run.furnace ? <small>{t('Installed','Installiert')}</small> : <button type="button"
        disabled={!run.furnaceUnlocked || run.credits < catalog.furnacePrice}
        onClick={() => send({command:'buy',item:'furnace'})}>{t('Install smelter','Ofen installieren')} · {catalog.furnacePrice} dw</button>}
    </div>
    {run.canBuyFurnaceUpgrade && <FurnaceMode {...{catalog,run,language,send}}/>}
  </>;
}

function Smelter({catalog, run, language, send}: ServiceProps) {
  const t = (en:string,de:string) => language === 'de' ? de : en;
  const machine = {running:true,job:run.job,input:run.qol.furnaceInput,queue:[]};
  if (run.power < 6 && !run.job && !run.milestones.includes('power'))
    return <p>{t('Connect two solar panels (6 kW) for the first recipes.','Schließe zwei Solarmodule (6 kW) für die ersten Rezepte an.')}</p>;
  return <>
    <div className="dw-furnace-mode-reserve"><FurnaceMode {...{catalog,run,language,send}}/></div>
    <Processor {...{catalog,run,language,machine}} id="furnace"
      state={run.smelterStorageBlocked ? 'output-full' : run.industry.missingPower.furnace ? 'power' : run.job ? 'running' : 'idle'}
      dispatch={(command,extra)=>send({command,item:extra?.part,amount:extra?.amount})}/>
  </>;
}

function Solar({catalog, run, language, send, slot}: ServiceProps & {slot: number}) {
  const t = (en: string, de: string) => language === 'de' ? de : en;
  const connected = run.solar[slot] === true;
  return <div className="dw-solar-inspect">
    <strong className="dw-power-summary" data-low={!connected}>
      <span>{connected ? t('Connected', 'Zugeschaltet') : t('Disconnected', 'Abgeschaltet')}</span>
      <span>{connected ? run.panelPower[slot] : 0} / {run.panelPower[slot]} kW</span>
    </strong>
    <MaterialIcon id={run.panelPower[slot]===5 ? 'solarUpgraded' : 'solar'}/>
    {run.panelPower[slot]===3 && <button type="button" disabled={run.credits < catalog.solarUpgradePrice}
      onClick={()=>send({command:'buy',item:'solarUpgrade',slot})}>{t('Upgrade to 5 kW','Auf 5 kW ausbauen')} · {catalog.solarUpgradePrice} dw</button>}
    <p>{t('The panel feeds the station grid when connected.', 'Das Modul speist Strom ins Stationsnetz, sobald es zugeschaltet ist.')}</p>
    <button type="button" className="dw-primary" disabled={run.solar[slot] === null}
      onClick={() => send({command: 'solar', slot})}>{connected ? t('Disconnect panel', 'Modul abschalten') : t('Connect panel', 'Modul zuschalten')}</button>
  </div>;
}
