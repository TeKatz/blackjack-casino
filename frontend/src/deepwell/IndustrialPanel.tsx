import {GoalBadge} from './DepthsPanels';
import {DeepwellIcon, Parts, partsAvailable} from './DeepwellWorkshop';
import type {StationPageProps} from './DeepwellStock';
import type {Catalog, Language, Machine, Recipe, Run} from './protocol';
import {itemName} from './strings';

export const depotIcons = (slot:number, restored:boolean) => `depot${slot}${restored ? 'ready' : ''}`;
const copy = (language:Language) => (en:string,de:string) => language === 'de' ? de : en;

export function liftLabel(id:string, language:Language) {
  const t = copy(language);
  return ({
    surface:t('Surface','Oberfläche'), upper:t('Old supply station','Alte Versorgungsstation'),
    lower:t('Lower station','Tiefenstation'), works:itemName('works',language), oil:itemName('oilDepot',language), lab:itemName('lab',language),
  } as Record<string,string>)[id] ?? id;
}

function stateLabel(state:string, language:Language) {
  const t = copy(language);
  return ({
    running:t('Running','In Betrieb'), paused:t('Paused','Pausiert'), idle:t('Ready','Bereit'),
    input:t('Waiting for local input','Wartet auf lokale Eingabe'),
    power:t('Waiting for more power','Wartet auf mehr Strom'),
    'output-full':t('Output full','Ausgabe voll'), exhausted:t('Oil reserve exhausted','Ölreserve erschöpft'),
  } as Record<string,string>)[state] ?? t('Ready','Bereit');
}

function Grid({catalog,run,language}: Pick<StationPageProps,'catalog'|'run'|'language'>) {
  const t = copy(language), industry = run.industry;
  return <div className="dw-industrial-stats">
    <div><small>{t('Solar','Solar')}</small><strong>{run.power} kW</strong></div>
    {run.geothermalPower > 0 && <div><small>{t('Geothermal','Geothermie')}</small><strong>{run.geothermalPower} kW</strong></div>}
    <div><small>{t('Generator','Generator')}</small><strong>{industry.generatedPower} kW</strong></div>
    <div><small>{t('Allocated','Verbrauch')}</small><strong>{industry.load} kW</strong></div>
    {industry.installed.includes('buffer') && <div><small>{t('Buffer','Puffer')}</small>
      <strong>{(industry.buffer/catalog.ticksPerSecond).toFixed(1)} / {catalog.bufferLimit/catalog.ticksPerSecond} kW·s</strong></div>}
  </div>;
}

export function IndustrialPanel({id,catalog,run,language,send,close}: StationPageProps & {id:string; close:()=>void}) {
  const t = copy(language);
  const industry = run.industry;
  if (id === 'lift') return <>
    <p>{t('The cage follows a continuous excavated route. It needs 3 kW while moving.',
      'Der Korb fährt durch einen durchgehend erschlossenen Stollen und braucht dabei 3 kW.')}</p>
    <div className="dw-gear">{catalog.liftStops.filter(stop => stop.id !== run.nearbyLift && (stop.depot < 0 || (run.expedition.restored & (1 << stop.depot)) !== 0))
      .map(stop => {
        const linked = run.reachableLiftStops.includes(stop.id);
        return <article className="dw-upgrade" key={stop.id}>
          <div className="dw-part-title"><DeepwellIcon id={stop.depot < 0 ? 'lift' : depotIcons(stop.depot,true)}/><h3>{liftLabel(stop.id,language)}</h3></div>
          <small>{stop.y+1} m</small>
          <button type="button" disabled={!linked} onClick={()=>{send({command:'ride',item:stop.id});close();}}>
            {linked ? t('Call lift','Lift rufen') : t('Shaft disconnected','Schacht unterbrochen')}</button>
        </article>;
      })}</div>
  </>;

  const plant = catalog.plants.find(plant => plant.id === id);
  if (!plant) return null;
  if (!industry.installed.includes(id)) return <>
    {id === 'industrialFurnace' && run.job && <p>{t('The current batch will carry over with its remaining time.',
      'Die laufende Charge wird mit ihrer Restzeit übernommen.')}</p>}
    <Parts run={run} cost={plant.cost} language={language}/>
    {plant.price > 0 && <p className="dw-price">{plant.price} dw · {t('Balance','Guthaben')} {run.credits} dw</p>}
    <button type="button" className="dw-primary" disabled={run.credits < plant.price || !partsAvailable(run,plant.cost)}
      onClick={()=>send({command:'plant-build',item:id})}>
      {id === 'works' ? t('Repair haulage works','Förderwerk reparieren') : id === 'industrialFurnace'
        ? t('Upgrade furnace','Ofen ausbauen') : t('Install machine','Maschine installieren')}</button>
  </>;

  const machine = industry.machines[id];
  const state = industry.plantStatus[id] ?? 'idle';
  const dispatch = (command:string,extra: {amount?:number; part?:string;slot?:number}={}) => send({command,item:id,...extra});
  if (machine) return <Processor catalog={catalog} run={run} machine={machine} id={id} state={state}
    language={language} dispatch={dispatch}/>;

  const seconds = (ticks:number)=> (ticks/catalog.ticksPerSecond).toFixed(1);
  return <>
    <Grid catalog={catalog} run={run} language={language}/>
    {id === 'works' && <p>{t('The repaired works adds 48 m of rope and enables the connected shaft lift. Power priority is charging, then the lift, then production.',
      'Das reparierte Förderwerk ergänzt 48 m Seil und schaltet den verbundenen Schachtlift frei. Zuerst erhält die Ladestation Strom, dann der Lift und danach die Produktion.')}</p>}
    {id === 'buffer' && <p>{t('The buffer absorbs spare solar and can deliver up to','Der Puffer nimmt Solarüberschuss auf und liefert bis zu')} {catalog.bufferPower} kW.</p>}
    {id === 'pump' && <div className="dw-industry-controls">
      <h3>{stateLabel(state,language)} · 4 kW</h3>
      {industry.missingPower.pump > 0 && <span>{t('Missing','Fehlen')} {industry.missingPower.pump} kW</span>}
      <p>{t('Deposit reserve','Vorkommensreserve')} <strong>{industry.pumpReserve}</strong> · {t('Output tray','Ausgabefach')} <strong>{industry.pumpOutput}/{catalog.pumpTray}</strong></p>
      <progress value={industry.pumpTicks} max={catalog.pumpDuration} aria-label={t('Pump stroke','Pumpenhub')}/>
      <button type="button" aria-pressed={industry.pumpRunning} onClick={()=>dispatch('plant-toggle')}>
        {industry.pumpRunning ? t('Pause pump','Pumpe anhalten') : t('Start pump','Pumpe starten')}</button>
      <button type="button" disabled={industry.pumpOutput === 0 || run.packUsed >= run.packCapacity}
        onClick={()=>dispatch('pump-collect',{amount:industry.pumpOutput})}>{t('Collect oil into backpack','Öl in den Rucksack nehmen')}</button>
    </div>}
    {id === 'generator' && <div className="dw-industry-controls">
      <div className="dw-part-title"><DeepwellIcon id="tank"/><h3>{!industry.generatorOn ? t('Off','Aus')
        : industry.generatedPower > 0 ? t('Under load','Unter Last') : t('On standby','In Bereitschaft')}</h3></div>
      <p>{catalog.generatorPower} kW · {t('Tank','Tank')} <strong>{industry.fuel + Number(industry.fuelTicks > 0)} / {catalog.tankSize}</strong>
        {' · '}{t('Active fuel remaining','Restlaufzeit')} {seconds(industry.fuelTicks)} s</p>
      <p>{t('Load fuel canisters from your backpack or shared crafting storage. Idle time uses no fuel.',
        'Fülle Kanister aus Rucksack oder Werkstofflager nach. Im Leerlauf verbraucht der Generator keinen Brennstoff.')}</p>
      <button type="button" aria-pressed={industry.generatorOn} onClick={()=>dispatch('plant-toggle')}>
        {industry.generatorOn ? t('Switch off','Ausschalten') : t('Switch on','Einschalten')}</button>
      {industry.installed.includes('refinery') && <button type="button" aria-pressed={industry.refineryFeed}
        onClick={()=>dispatch('fuel-feed')}>{industry.refineryFeed ? t('Disconnect refinery feed','Raffineriezufuhr trennen')
          : t('Connect refinery feed','Raffineriezufuhr verbinden')}</button>}
      <button type="button" disabled={industry.fuel + Number(industry.fuelTicks > 0) >= catalog.tankSize
        || (run.warehouse.fuelCanister ?? 0) + (run.pack.fuelCanister ?? 0) === 0}
        onClick={()=>dispatch('fuel-load',{amount:catalog.tankSize})}>{t('Load canisters','Kanister nachfüllen')}</button>
    </div>}
  </>;
}

type Dispatch = (command:string,extra?:{amount?:number;part?:string;slot?:number})=>void;

function Processor({catalog,run,machine,id,state,language,dispatch}: {
  catalog:Catalog; run:Run; machine:Machine; id:string; state:string; language:Language; dispatch:Dispatch;
}) {
  const t = copy(language), industry = run.industry;
  const localCount = Object.values(machine.input).reduce((a,b)=>a+b,0);
  const queuedCount = machine.queue.length + Number(machine.job !== null);
  const recipes = catalog.recipes.filter(recipe => recipe.device === id && industry.recipes.includes(recipe.id));
  const byId = (name:string) => recipes.find(recipe => recipe.id === name);
  const active = machine.job && byId(machine.job.recipe);
  const next = active ?? (machine.queue.length > 0 ? byId(machine.queue[0]) : null);
  const remaining = machine.job?.remaining ?? 0;
  return <>
    <Grid catalog={catalog} run={run} language={language}/>
    <div className="dw-industry-controls">
      <h3>{stateLabel(state,language)}</h3>
      <button type="button" aria-pressed={machine.running} onClick={()=>dispatch('plant-toggle')}>
        {machine.running ? t('Pause machine','Maschine anhalten') : t('Start machine','Maschine starten')}</button>
      <span>{t('Local input','Lokale Eingabe')} {localCount}/{catalog.inputLimit} · {t('Orders','Aufträge')} {queuedCount}/{catalog.queueLimit}</span>
      {state === 'power' && next && <p>{t('Required','Benötigt')} {next.power} kW · {t('Missing after priority loads','Fehlt nach vorrangigem Verbrauch')} {industry.missingPower[id] ?? next.power} kW</p>}
      {state === 'output-full' && <p>{t('Free space in shared crafting storage. Inputs have been reserved.',
        'Mach Platz im Werkstofflager. Die Eingabe ist reserviert.')}</p>}
    </div>
    {active && <div className="dw-batch">
      <DeepwellIcon id={active.output}/><div><strong>{itemName(active.output,language)} · {(remaining/catalog.ticksPerSecond).toFixed(1)} s</strong>
      <progress aria-label={t('Active batch','Laufende Charge')} value={active.ticks-remaining} max={active.ticks}/></div>
    </div>}
    {machine.queue.length > 0 && <ol className="dw-machine-queue">{machine.queue.map((order,index)=>{
      const recipe = byId(order);
      return recipe && <li key={`${order}:${index}`}>
        <span>{itemName(recipe.output,language)} · {recipe.ticks/catalog.ticksPerSecond} s · {recipe.power} kW</span>
        <button type="button" onClick={()=>dispatch('plant-cancel',{part:order,slot:index})}>{t('Remove','Entfernen')}</button>
      </li>;
    })}</ol>}
    <div className="dw-gear">{recipes.map(recipe => <RecipeCard key={recipe.id} recipe={recipe} catalog={catalog}
      run={run} localCount={localCount} queuedCount={queuedCount} machine={machine} language={language} dispatch={dispatch}/>)}</div>
  </>;
}

function RecipeCard({recipe,catalog,run,localCount,queuedCount,machine,language,dispatch}: {
  recipe:Recipe; catalog:Catalog; run:Run; localCount:number; queuedCount:number; machine:Machine; language:Language; dispatch:Dispatch;
}) {
  const t = copy(language);
  const carried = run.pack[recipe.input] ?? 0;
  const buffered = machine.input[recipe.input] ?? 0;
  const deposit = Math.min(carried,catalog.inputLimit-localCount);
  const take = Math.min(buffered,run.packCapacity-run.packUsed);
  return <article className="dw-recipe">
    <div className="dw-recipe-flow"><DeepwellIcon id={recipe.input}/><span>→</span><DeepwellIcon id={recipe.output}/></div>
    <GoalBadge run={run} id={recipe.input} language={language}/><GoalBadge run={run} id={recipe.output} language={language}/>
    <h3>{recipe.quantity} × {itemName(recipe.input,language)} → {itemName(recipe.output,language)}</h3>
    <small>{recipe.ticks/catalog.ticksPerSecond} s · {recipe.power} kW</small>
    <small>{t('Backpack','Rucksack')} {carried} · {t('Input buffer','Eingabepuffer')} {buffered}</small>
    <div className="dw-transfer">
      <button type="button" disabled={deposit === 0} onClick={()=>dispatch('plant-load',{part:recipe.id,amount:deposit})}>
        {t('Load','Einlegen')} {deposit || '—'}</button>
      <button type="button" disabled={take === 0} onClick={()=>dispatch('plant-unload',{part:recipe.id,amount:take})}>
        {t('Take back','Entnehmen')} {take || '—'}</button>
    </div>
    <button type="button" disabled={queuedCount >= catalog.queueLimit} onClick={()=>dispatch('plant-queue',{part:recipe.id})}>
      {t('Queue batch','Charge vormerken')}</button>
  </article>;
}
