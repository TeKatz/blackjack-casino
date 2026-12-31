import {useState} from 'react';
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

export function furnaceRecipe(recipe:Recipe, fast:boolean):Recipe {
  return fast && (recipe.id === 'copper' || recipe.id === 'iron')
    ? {...recipe,ticks:recipe.ticks/2,power:recipe.power+6} : recipe;
}

export function FurnaceMode({catalog,run,language,send}:StationPageProps) {
  const t = copy(language);
  if (!run.qol.furnaceUpgrade && !run.canBuyFurnaceUpgrade) return null;
  return <div className="dw-industry-controls">
    <strong>{t('High-output smelter','Hochleistungsofen')}</strong>
    <small>{t('Next batches: half the time, copper 10 kW / iron 11 kW. The current batch keeps its mode.',
      'Für neue Chargen: halbe Laufzeit, Kupfer 10 kW / Eisen 11 kW. Die laufende Charge behält ihren Modus.')}</small>
    {run.qol.furnaceUpgrade ? <button type="button" aria-pressed={run.qol.fastMode} onClick={()=>send({command:'furnace-mode'})}>
      {run.qol.fastMode ? t('Fast mode · switch to standard','Schnellmodus · zu Standard wechseln') : t('Standard mode · switch to fast','Standardmodus · zu Schnell wechseln')}</button> :
      <button type="button" disabled={run.credits < catalog.furnaceUpgradePrice} onClick={()=>send({command:'buy',item:'furnaceSpeed'})}>
        {t('Buy speed upgrade','Tempo-Upgrade kaufen')} · {catalog.furnaceUpgradePrice} dw</button>}
  </div>;
}

export function IndustrialPanel({id,catalog,run,language,send,close}: StationPageProps & {id:string; close:()=>void}) {
  const t = copy(language);
  const industry = run.industry;
  if (id === 'lift') return <>
    <p>{t('The cabin moves vertically in the left shaft. It needs 3 kW while moving.',
      'Die Kabine fährt senkrecht durch den linken Schacht und braucht dabei 3 kW.')}</p>
    <div className="dw-gear">{run.unlockedLiftStops.filter(stop => stop.id !== run.nearbyLift)
      .map(stop => {
        const linked = run.reachableLiftStops.includes(stop.id);
        return <article className="dw-upgrade" key={stop.id}>
          <div className="dw-part-title"><DeepwellIcon id={stop.depot < 0 ? 'lift' : depotIcons(stop.depot,true)}/><h3>{liftLabel(stop.id,language)}</h3></div>
          <small>{stop.y+1} m{!linked && ` · ${run.liftBlocks[stop.id] ?? 0} ${t('blocks left','Blöcke übrig')}`}</small>
          <button type="button" disabled={!linked} onClick={()=>{send({command:'ride',item:stop.id});close();}}>
            {linked ? t('Ride to this landing','Zu dieser Landung fahren') : t('Shaft not cleared','Schacht nicht freigelegt')}</button>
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
  if (machine) return <>
    {id === 'industrialFurnace' && <div className="dw-furnace-mode-reserve"><FurnaceMode {...{catalog,run,language,send}}/></div>}
    <Processor {...{catalog,run,machine,id,state,language,dispatch}}/>
  </>;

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

export function Processor({catalog,run,machine,id,state,language,dispatch}: {
  catalog:Catalog; run:Run; machine:Machine; id:string; state:string; language:Language; dispatch:Dispatch;
}) {
  const t = copy(language), industry = run.industry;
  const localCount = Object.values(machine.input).reduce((a,b)=>a+b,0);
  const queuedCount = machine.queue.length + Number(machine.job !== null);
  const standard = id === 'furnace';
  const limit = standard ? 1 : catalog.queueLimit;
  const recipes = catalog.recipes.filter(recipe => recipe.device === (standard ? 'industrialFurnace' : id)
    && (standard ? recipe.id === 'copper' || recipe.id === 'iron' : industry.recipes.includes(recipe.id)));
  const byId = (name:string, fast = run.qol.fastMode) => {
    const recipe = recipes.find(recipe=>recipe.id === name);
    return recipe ? furnaceRecipe(recipe,fast) : null;
  };
  const active = machine.job && byId(machine.job.recipe,machine.job.fast);
  const next = active ?? (machine.queue.length > 0 ? byId(machine.queue[0]) : null);
  const remaining = machine.job?.remaining ?? 0;
  return <div className="dw-processor">
    <section className="dw-processor-status">
      <Grid catalog={catalog} run={run} language={language}/>
      <div className="dw-industry-controls">
        <strong>{stateLabel(state,language)}</strong>
        {!standard && <button type="button" aria-pressed={machine.running} onClick={()=>dispatch('plant-toggle')}>
          {machine.running ? t('Pause machine','Maschine anhalten') : t('Start machine','Maschine starten')}</button>}
        <span>{t('Local input','Lokale Eingabe')} {localCount}/{catalog.inputLimit} · {t('Orders','Aufträge')} {queuedCount}/{limit}</span>
      </div>
      <p className="dw-machine-reason">
        {state === 'power' && next ? `${t('Required','Benötigt')} ${next.power} kW · ${t('Available','Verfügbar')} ${Math.max(0,next.power-(industry.missingPower[id] ?? next.power))} kW`
          : state === 'input' && next ? `${t('Missing','Fehlt')} ${Math.max(0,next.quantity-(machine.input[next.input] ?? 0))} × ${itemName(next.input,language)}`
          : state === 'output-full' ? t('Free a crafting storage slot. Inputs are reserved.','Mach einen Werkstofflagerplatz frei. Eingabe ist reserviert.') : ' '}
      </p>
    </section>
    <div className="dw-processor-body">
      <div className="dw-process-jobs">
        <section className="dw-active-region" data-active-region>
          <h3>{t('Active batch','Laufende Charge')}</h3>
          <div className="dw-batch">
            <DeepwellIcon id={active?.output ?? id}/><div><strong>{active?`${itemName(active.output,language)} · ${(remaining/catalog.ticksPerSecond).toFixed(1)} s`:t('No batch running','Keine laufende Charge')}</strong>
            <progress aria-label={t('Active batch','Laufende Charge')} value={active?active.ticks-remaining:0} max={active?.ticks??1}/></div>
          </div>
        </section>
        <section className="dw-queue-region" data-queue-region>
          <h3>{t('Queue','Warteschlange')} <small>{machine.queue.length}/{standard?0:limit}</small></h3>
          <div className="dw-scroll dw-queue-scroll" tabIndex={0}>
            {!machine.queue.length && <p>{t('No waiting orders','Keine wartenden Aufträge')}</p>}
            <ol className="dw-machine-queue">{machine.queue.map((order,index)=>{
              const recipe=byId(order);
              return recipe && <li key={`${order}:${index}`}><span>{itemName(recipe.output,language)} · {recipe.ticks/catalog.ticksPerSecond} s</span>
                <button type="button" onClick={()=>dispatch('plant-cancel',{part:order,slot:index})}>{t('Remove','Entfernen')}</button></li>;
            })}</ol>
          </div>
        </section>
      </div>
      <section className="dw-processor-recipes" data-recipe-region>
        <h3>{t('Recipes','Rezepte')}</h3>
        <div className="dw-gear">{recipes.map(recipe=><RecipeCard key={recipe.id} recipe={furnaceRecipe(recipe,run.qol.fastMode)} catalog={catalog}
          run={run} localCount={localCount} slots={limit-queuedCount} machine={machine} language={language} dispatch={dispatch} standard={standard}/>)}</div>
      </section>
    </div>
  </div>;
}

function RecipeCard({recipe,catalog,run,localCount,slots,machine,language,dispatch,standard}: {
  recipe:Recipe; catalog:Catalog; run:Run; localCount:number; slots:number; machine:Machine; language:Language; dispatch:Dispatch; standard:boolean;
}) {
  const t = copy(language);
  const [requested,setRequested] = useState(1);
  const carried = run.pack[recipe.input] ?? 0;
  const buffered = machine.input[recipe.input] ?? 0;
  const reserved = machine.queue.filter(id=>id===recipe.id).length * recipe.quantity;
  const legacy = standard ? run.warehouse[recipe.input] ?? 0 : 0;
  const free = catalog.inputLimit-localCount;
  const deposit = Math.min(carried,free);
  const take = Math.max(0,Math.min(buffered-reserved,run.packCapacity-run.packUsed));
  const available = Math.max(0,buffered+carried+legacy-reserved);
  const supported = standard ? available : Math.max(0,buffered+Math.min(carried,free)-reserved);
  const max = Math.min(slots,Math.floor(supported/recipe.quantity));
  const amount = Math.min(requested,Math.max(1,max));
  return <article className="dw-recipe">
    <div className="dw-recipe-flow"><DeepwellIcon id={recipe.input}/><span>→</span><DeepwellIcon id={recipe.output}/></div>
    <h3>{itemName(recipe.input,language)} → {itemName(recipe.output,language)}</h3>
    <GoalBadge run={run} id={recipe.input} language={language}/><GoalBadge run={run} id={recipe.output} language={language}/>
    <small>{available}/{recipe.quantity*amount} {itemName(recipe.input,language)} · {recipe.ticks/catalog.ticksPerSecond} s · {recipe.power} kW · {amount} × {itemName(recipe.output,language)}</small>
    <small>{t('Backpack','Rucksack')} {carried} · {t('Input buffer','Eingabepuffer')} {buffered}</small>
    <div className="dw-transfer">
      {!standard && <label>{t('Batches','Chargen')} <select disabled={max<2} value={amount} onChange={event=>setRequested(Number(event.target.value))}>
        {Array.from({length:Math.max(1,max)},(_,index)=><option key={index}>{index+1}</option>)}</select></label>}
      <button type="button" className="dw-primary" disabled={max<1} onClick={()=>dispatch(standard?'smelt':'plant-start',{part:recipe.id,amount})}>
        {standard || !machine.job && machine.queue.length === 0 && machine.running ? t('Start batch','Charge starten') : t('Queue batches','Chargen einreihen')}</button>
    </div>
    <small className="dw-recipe-reason">{max>=1 ? ' ' : slots<=0 ? t('All order slots used','Alle Auftragsplätze belegt') : available<recipe.quantity
      ? t('Missing','Fehlt')+' '+(recipe.quantity-available)+' × '+itemName(recipe.input,language)
      : t('Make room in the input buffer','Mach Platz im Eingabepuffer')}</small>
    <small className="dw-recipe-reason">{run.estimatedSurplus<recipe.power ? `${t('Pauses if the grid cannot supply','Pausiert bei weniger als')} ${recipe.power} kW` : ' '}</small>
    <details><summary>{t('Manage input manually','Eingabe manuell verwalten')}</summary><div className="dw-transfer">
      <button type="button" disabled={deposit === 0} onClick={()=>dispatch(standard?'furnace-load':'plant-load',{part:recipe.id,amount:deposit})}>
        {t('Load','Einlegen')} {deposit || '—'}</button>
      <button type="button" disabled={take === 0} onClick={()=>dispatch(standard?'furnace-unload':'plant-unload',{part:recipe.id,amount:take})}>
        {t('Take back','Entnehmen')} {take || '—'}</button>
    </div></details>
  </article>;
}
