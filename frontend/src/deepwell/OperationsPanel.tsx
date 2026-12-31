import {DeepwellIcon} from './DeepwellWorkshop';
import {furnaceRecipe,liftLabel} from './IndustrialPanel';
import {itemName} from './strings';
import type {Catalog,Language,Run} from './protocol';

export function OperationsPanel({catalog,run,language,close}:{catalog:Catalog;run:Run;language:Language;close:()=>void}) {
  const t=(en:string,de:string)=>language==='de'?de:en;
  const grid=run.operations, industry=run.industry, live=industry.installed;
  const demand=grid?.gridDemand ?? 0, capacity=grid?.gridAvailable ?? 0;
  const deficit=Math.max(0,demand-capacity);
  const states:Record<string,[string,string]> = {
    running:['Producing','Produziert'], input:['Waiting for input','Wartet auf Eingabe'], 'output-full':['Output storage full','Ausgabelager voll'],
    paused:['Paused','Pausiert'], power:['Power shortage','Strom fehlt'], idle:['Idle','Inaktiv'], exhausted:['Reserve exhausted','Reserve erschöpft'],
  };
  const devices=[
    ...(run.furnace && !live.includes('industrialFurnace')?[{id:'furnace',y:-1}]:[]),
    ...catalog.plants.filter(plant=>live.includes(plant.id) && ['industrialFurnace','separator','pump','refinery'].includes(plant.id)),
    ...(live.includes('works')?[{id:'lift',y:industry.riding ? run.y : -1}]:[]),
    ...(grid?.requested.charger ? [{id:'charger',y:run.y}] : []),
    ...(run.depths.starting || run.depths.activated?[{id:'core',y:catalog.coreY}]:[]),
  ];
  const supply = run.power+industry.generatedPower+run.geothermalPower;
  return <section className="dw-dialog dw-panel dw-wide-panel" role="dialog" aria-modal="true" aria-labelledby="dw-operations-title">
    <header className="dw-panel-head"><h2 id="dw-operations-title">{t('Operations overview','Betriebsübersicht')}</h2><button onClick={close}>{t('Back to mine','Zur Mine')}</button></header>
    <div className="dw-scroll dw-operations" tabIndex={0}>
      <section className="dw-grid-report" data-grid={deficit?'short':industry.load>=capacity && capacity>0?'tight':'ready'}>
        <h3>{t('Power grid','Stromnetz')}</h3>
        <div className="dw-industrial-stats">
          <div><small>{t('Current generation','Aktuelle Erzeugung')}</small><strong>{supply} kW</strong></div>
          <div><small>{t('Allocated / requested','Zugeteilt / angefordert')}</small><strong>{industry.load} / {demand} kW</strong></div>
          <div><small>{t('Available capacity','Verfügbare Kapazität')}</small><strong>{capacity} kW</strong></div>
          <div><small>{deficit?t('Deficit','Fehlbedarf'):t('Reserve','Reserve')}</small><strong>{deficit || grid?.remainingGrid || 0} kW</strong></div>
        </div>
        <progress max={Math.max(1,capacity,demand)} value={industry.load} aria-label={t('Allocated grid load','Zugeteilte Netzlast')}/>
        <div className="dw-grid-sources">
          {run.solar.some(panel=>panel!==null) && <span><DeepwellIcon id="solar"/>{t('Solar','Solar')} {run.power} / {run.panelPower.reduce((sum,power,i)=>sum+(run.solar[i]===null?0:power),0)} kW</span>}
          {live.includes('generator') && <span><DeepwellIcon id="generator"/>{t('Generator','Generator')} {industry.generatedPower} / {catalog.generatorPower} kW ·
            {' '}{t('Tank','Tank')} {industry.fuel+Number(industry.fuelTicks>0)}/{catalog.tankSize} · {industry.refineryFeed?t('Automatic feed','Automatische Zufuhr'):t('Manual feed','Manuelle Zufuhr')}</span>}
          {run.depths.activated && <span><DeepwellIcon id="coreOnline"/>{t('Geothermal','Geothermie')} {run.geothermalPower} kW</span>}
          {live.includes('buffer') && <span><DeepwellIcon id="buffer"/>{t('Buffer','Puffer')} {(industry.buffer/catalog.ticksPerSecond).toFixed(1)} / {catalog.bufferLimit/catalog.ticksPerSecond} kW·s · {industry.bufferFlow>0?'+':''}{industry.bufferFlow} kW</span>}
        </div>
      </section>
      <section><h3>{t('Machines and consumers','Maschinen und Verbraucher')}</h3>
        <div className="dw-operation-list">{devices.map(({id,y})=>{
          const machine=industry.machines[id], job=id==='furnace'?run.job:machine?.job;
          const base = catalog.recipes.find(r=>r.id===(job?.recipe ?? machine?.queue[0]));
          const recipe=base?furnaceRecipe(base,job?.fast ?? (id==='industrialFurnace' && run.qol.fastMode)):null;
          const missing=industry.missingPower[id] ?? 0;
          const used=grid?.powerAllocated[id] ?? 0, needed=grid?.requested[id] ?? (job || machine?.queue.length ? recipe?.power ?? 0 : 0);
          const state=id==='furnace'?(run.smelterStorageBlocked?'output-full':missing?'power':job?'running':'idle')
            : id==='charger'?(used||run.charging?'running':missing?'power':'idle')
            : id==='core'?(run.corePowered?'running':missing?'power':'idle')
            : industry.plantStatus[id]??'idle';
          const progress=id==='pump'?industry.pumpTicks:id==='core' && run.depths.starting?run.depths.activationTicks:job && recipe?recipe.ticks-job.remaining:0;
          const total=id==='pump'?catalog.pumpDuration:id==='core'?catalog.coreDuration:recipe?.ticks??1;
          const showEta=Boolean(job || id==='pump' && industry.pumpRunning || id==='core' && run.depths.starting);
          return <article key={id} data-state={state} className="dw-operation">
            <DeepwellIcon id={id==='charger'?'cell':id}/><div><strong>{id==='charger'?t('Charging point','Ladepunkt'):itemName(id,language)}</strong><small>{Math.max(0,y+1)} m</small></div>
            <div><strong className="dw-operation-status">{t(...(states[state]??states.idle))}</strong><small>{used} / {needed} kW{missing>0 && ` · ${t('Missing','Fehlen')} ${missing} kW`}</small></div>
            <div><small>{recipe?itemName(recipe.output,language):id==='pump'?itemName('crudeOil',language):id==='lift' && run.nearbyLift?liftLabel(run.nearbyLift,language):'—'} · {machine?.queue.length??0} {t('queued','vorgemerkt')}</small>
              <progress max={total} value={progress}/><small>{showEta?`${((total-progress)/catalog.ticksPerSecond).toFixed(1)} s`:'—'}</small>
            </div>
          </article>;
        })}{devices.length===0&&<p>{t('No machines connected yet.','Noch keine Maschinen angeschlossen.')}</p>}</div>
      </section>
      <section><h3>{t('Processed materials','Hergestellte Werkstoffe')}</h3>
        {grid?.production.partialProduction && <p>{t('Material totals are recorded since the Survey update.','Materialzahlen werden seit dem Survey-Update erfasst.')}</p>}
        <div className="dw-production-list">
          {grid?.production.items.map(item=><div key={item.item}><DeepwellIcon id={item.item}/><strong>{itemName(item.item,language)}</strong><span>{item.total} {t('total','gesamt')}</span><small>{item.recent} / 5 {t('active min','aktive Min.')}</small></div>)}
          {!grid?.production.items.length && <p>{t('No recorded outputs yet.','Noch keine Ausgaben erfasst.')}</p>}
        </div>
      </section>
    </div>
  </section>;
}
