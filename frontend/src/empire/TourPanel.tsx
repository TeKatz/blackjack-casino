import {useState} from 'react';
import {fmt, type Command, type Economy, type Tour} from './empireBridge';

export type Page = 0|1|2|3|4;
type Props = {tour:Tour;page:Page;de:boolean};

export function TourTabs({tour:t,page,select,de}:Props & {select:(p:Page)=>void}){
  const labels=de?['Ausbau','Tour','Aktion','Team','Plan']:['Build','Tour','Power','Staff','Floor'];
  return <nav className="ce-tour-tabs" aria-label={de?'Casino verwalten':'Manage casino'}>
    {labels.map((label,i)=><button type="button" key={i} aria-pressed={page===i}
      onClick={()=>select(i as Page)}>{label}
      <small>{[t.permits?'−25%·'+t.permits:'♠',t.ready?'✓':t.circuit?'◆ '+t.circuit:(t.tourStep+1)+'/36',
        'ϟ '+t.charge,'★ '+t.stars,t.extraStar?'★ +1':'◇ '+t.links][i]}</small></button>)}
  </nav>;
}

function Meter({label,value,target,format=String}:{label:string;value:number;target:number;format?:(n:number)=>string}){
  return <div className="ce-tour-meter" data-done={value>=target}>
    <span>{label}</span><b>{value>=target?'✓ ':''}{format(value)} / {format(target)}</b>
    <progress value={Math.min(target,value)} max={target}/>
  </div>;
}

export function TourPanel({tour:t,page,de,economy:e,name,command,disabled}:Props & {
  economy:Economy;name:(id:string)=>string;command:(c:Command)=>boolean;disabled:boolean;
}){
  const [picked,pick]=useState('');
  const tr=(en:string,ger:string)=>de?ger:en;
  const money=(n:number|string)=>fmt(n,de?'de':'en');
  const level=(id:string)=>e.buildings.find(b=>b.id===id)?.level??0;
  const titles=de?['Eröffnung','Gastspiel','Gala']:['Opening','Residency','Gala'];
  const departments=de?['Croupiers','Betrieb','Architektur','Promotion','Concierge','Finanzen']:
    ['Dealers','Operations','Architects','Promotion','Concierge','Finance'];
  const upgrades=['+10% '+tr('tap value','Klickwert'),'+6% '+tr('production','Ertrag'),
    '−3% '+tr('build costs','Baukosten'),'+5 '+tr('rush taps','Rausch-Klicks'),
    '+1 '+tr('discounted upgrade','vergünstigter Ausbau'),'+15 s '+tr('advance','Vorschuss')];
  const signatures=(n:number)=>['+'+n+'× '+tr('critical multiplier','Krit-Multiplikator'),
    '+'+12*n+'% '+tr('production','Ertrag'),'−'+7*n+'% '+tr('build costs','Baukosten'),
    '×'+(2+n)+' '+tr('during rush','im Rausch'),'+'+n+' '+tr('energy per tap','Energie pro Klick'),
    '+'+30*n+' s '+tr('advance','Vorschuss')];
  const actions=[
    ['rush',tr('Chip rush','Chiprausch'),tr('Multiply the next','Verstärke die nächsten')+
      ' '+t.rushLength+' '+tr('taps','Klicks')+' ×'+(t.residency==='promoters'?(t.tourStep>=30?4:3):2),0,t.rush],
    ['permit',tr('Building permit','Baugenehmigung'),'−25% · '+t.permitCount+' '+tr('upgrades','Ausbauten'),7,t.permits],
    ['settlement',tr('Income advance','Vorschuss'),t.settlementSeconds+' s · +'+money(Number(e.rate)*t.settlementSeconds)+' cr',12,0],
    ['refill',tr('Second wind','Zweite Luft'),tr('Refill an empty meter','Leere Energie vollständig auffüllen'),0,0],
  ] as const;
  const partner=t.index%6;
  return <div className="ce-building-scroll ce-tour" tabIndex={0} role="region"
    aria-label={[ '',tr('World tour','Welttour'),tr('Actions','Aktionen'),tr('Staff','Team'),tr('Floor','Plan')][page]}>
    {page===4&&<>
      <h2>{tr('Casino floor','Casinoplan')} · +{t.links*2.5}%</h2>
      <p>{tr('Choose a room and then a square. Rooms on the board swap places. Each horizontal or vertical link between different groups adds 2.5% to base production.',
        'Wähle einen Raum und dann ein Feld. Räume im Plan tauschen Plätze. Jede waagerechte oder senkrechte Verbindung verschiedener Gruppen erhöht den Grundertrag um 2,5 %.')}</p>
      <section data-active={t.extraStar}>
        <h3>{t.extraStar?'✓ ':''}{tr('Bonus star','Bonus-Stern')} · +1 ★</h3>
        <p>{name(t.anchor)} + {name(t.guest)} {tr('side by side','nebeneinander')}</p>
        <Meter label={tr('Links','Verbindungen')} value={t.links} target={t.requiredLinks}/>
      </section>
      <p>{tr('◇ Service · ♠ Gaming · ♫ Leisure','◇ Service · ♠ Spiel · ♫ Freizeit')}</p>
      <div className="ce-floor-grid">
        {t.floor.map((id,i)=><button key={i} data-group={t.groups[id]} data-dormant={!!id&&!level(id)}
          disabled={disabled||!level(picked)||picked===id} aria-label={(i+1)+' · '+(id?name(id):tr('Empty','Frei'))}
          onClick={()=>{if(command({action:'tour.place',id:i+':'+picked}))pick('');}}>
          {id?<><b>{['◇','♠','♫'][t.groups[id]]}</b>{name(id)}{!level(id)&&' · 💤'}</>:'+'}
        </button>)}
      </div>
      <h3>{tr('Open rooms','Geöffnete Räume')}</h3>
      {!e.totalLevels&&<p>{tr('Open the cashier first.','Eröffne zuerst die Casino-Kasse.')}</p>}
      <div className="ce-floor-list">
        {e.buildings.filter(b=>b.level>0).map(b=><button key={b.id} aria-pressed={picked===b.id}
          onClick={()=>pick(b.id)}>{['◇','♠','♫'][t.groups[b.id]]} {name(b.id)} {t.floor.includes(b.id)?'✓':''}</button>)}
      </div>
      <p>{tr('The plan survives prestige. Reopen rooms to restore their links.',
        'Der Plan bleibt bei Prestige erhalten. Wiedereröffnete Räume werden erneut verbunden.')}</p>
    </>}
    {page===1&&<>
      <div className="ce-tour-cover">
        <small>{t.circuit?'◆ '+tr('Circuit','Runde')+' '+t.circuit:tr('WORLD TOUR','WELTTOUR')} · {titles[t.phase]}</small>
        <h2>{t.name}</h2>
        <div className="ce-tour-stops">{t.venues.map((v,i)=>
          <i key={v} title={v} data-current={i===t.index} data-done={t.tourStep>=(i+1)*3}/>)}</div>
        <span>+{t.tourBonus}% {tr('permanent production','dauerhafter Ertrag')}</span>
      </div>
      <section>
        <h3>{tr('Venue requirements','Standortziele')}</h3>
        <Meter label={name(t.anchor)} value={level(t.anchor)} target={t.anchorLevel}/>
        <Meter label={name(t.partner)} value={level(t.partner)} target={t.partnerLevel}/>
        <Meter label={tr('Total levels','Gesamtstufen')} value={e.totalLevels} target={t.levels}/>
        {t.prestige>0&&<Meter label="Prestige" value={e.prestige} target={t.prestige}/>}
      </section>
      <section>
        <h3>{tr('Meet either target this stage','Pro Etappe reicht ein Ziel')}</h3>
        <Meter label={tr('New taps','Neue Klicks')} value={t.tourTaps} target={t.taps}/>
        <Meter label={tr('Passive credits','Passiver Ertrag')} value={Number(t.tourIncome)} target={Number(t.passive)} format={money}/>
      </section>
      <section>
        <p>{t.extraStar?tr('✓ Floor bonus included','✓ Planbonus enthalten'):tr('Optional floor bonus','Optionaler Planbonus')} · +1 ★</p>
        <Meter label={tr('Investment','Investition')} value={Number(e.credits)} target={Number(t.price)} format={money}/>
        <button disabled={disabled||!t.ready} onClick={()=>command({action:'tour.invest'})}>
          {money(t.price)} cr {tr('· Invest','investieren')} · +{t.reward} ★</button>
        <p>{tr('Gala reward','Gala-Bonus')} · {t.tourBonus<100?'+2% · ':''}
          {t.circuit?tr('Repeatable tour','Wiederholbare Tour'):departments[partner]+' · '+signatures(t.index>=6?2:1)[partner]}</p>
      </section>
      <details><summary>{tr('Destinations','Reiseziele')}</summary>
        {t.venues.map((v,i)=><p key={v}>{t.tourStep>=(i+1)*3?'✓':i+1} · {v} — {departments[i%6]}</p>)}
      </details>
    </>}
    {page===2&&<>
      <h2>{tr('House actions','Casino-Aktionen')}</h2>
      <Meter label={tr('Energy','Energie')} value={t.charge} target={150}/>
      <p>{tr('Tap to charge. Effects last until used, even after prestige.',
        'Klicken lädt Energie auf. Effekte bleiben bis zum Verbrauch, auch bei Prestige.')}</p>
      {actions.map(([id,title,detail,min,remaining])=>id==='refill'&&t.tourStep<36?null:
        <section key={id}><h3>{title}</h3><p>{detail}</p>
          <button disabled={disabled||!t.powers.includes(id)} onClick={()=>command({action:'tour.power',id})}>
            {remaining?remaining+' '+tr('left','übrig'):e.totalLevels<min?min+' '+tr('levels required','Stufen benötigt'):
              tr('Activate','Aktivieren')+(id==='refill'?' · 2 ★':' · 50 ϟ')}</button>
        </section>)}
    </>}
    {page===3&&<>
      <h2>{tr('Permanent staff','Stammteam')} · {t.stars} ★</h2>
      <p>{tr('Earn stars on tour. Training stacks permanently. Each gala unlocks or improves a specialty. Only one can be active. Switching is free.',
        'Sterne verdienst du auf Tour. Jede Schulung wirkt dauerhaft. Galas schalten Spezialisierungen frei oder verbessern sie. Eine ist aktiv, Wechsel sind kostenlos.')}</p>
      {t.departments.map(({id,rank},i)=>{
        const unlocked=t.tourStep>=(i+1)*3,active=t.residency===id;
        return <section key={id} data-active={active}>
          <h3>{departments[i]} · {rank}/5</h3>
          <p>{upgrades[i]} {tr('per rank','pro Rang')}</p>
          <button disabled={disabled||rank>=5||t.stars<=rank} onClick={()=>command({action:'tour.train',id})}>
            {rank===5?'MAX':tr('Train','Schulen')+' · '+(rank+1)+' ★'}</button>
          <p>{t.venues[i]} · {signatures(t.tourStep>=(i+7)*3?2:1)[i]}</p>
          <button disabled={disabled||!unlocked||active} onClick={()=>command({action:'tour.book',id})}>
            {active?tr('✓ Active','✓ Aktiv'):unlocked?tr('Use specialty','Spezialisierung wählen'):tr('Gala required','Gala benötigt')}</button>
        </section>;
      })}
    </>}
  </div>;
}
