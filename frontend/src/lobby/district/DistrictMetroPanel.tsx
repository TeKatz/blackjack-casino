import {useMemo,useEffect,useRef,useState} from 'react';
import {METRO_SPECS,cellKey,BUILDINGS} from './districtModel';
import type {Kind,MetroId,MetroSpec} from './districtModel';
import {metroSites,metroConnected,metroProgress,metroStage,metroTargets,METRO_STAGE_NAMES} from './districtMetro';
import {GOODS,stock} from './districtMarket';
import {GOOD_INFO} from './districtFlow';
import type {World,Metrics} from './districtEconomy';
import {DistrictPreview} from './DistrictPreview';
import {UiIcon} from './districtInterface';
import type {PreviewPart} from './districtPreviewRender';

type Language='en'|'de';
type Base={world:World;language:Language;motion?:boolean};
const art=new Map<MetroId,readonly PreviewPart[]>(METRO_SPECS.map(p=>{
 const model=BUILDINGS.find(b=>b.id===p.kind)!;
 const accessory=BUILDINGS.find(b=>b.id===(p.service?'avenue-oak':p.id==='water'?'water-tower':'tank'))!;
 return [p.id,[{model,scale:2.6},{model:accessory,x:-1.55,z:1.35,scale:.4},{model:accessory,x:1.55,z:1.35,scale:.4}]] as const;
}));
const number=(n:number,language:Language)=>n.toLocaleString(language==='de'?'de-DE':'en-US',{maximumFractionDigits:0});
const nominal=(p:MetroSpec)=>p.power||p.water||p.capacity;
const unit=(p:MetroSpec,language:Language)=>p.power?(language==='de'?'Stromeinheiten':'power units'):p.water?(language==='de'?'Wassereinheiten':'water units'):(language==='de'?'Einwohner':'residents');
export function MetroProjectCards({world,language,onOpen,motion=false}:Base&{onOpen:(id:MetroId)=>void}){
 const t=(en:string,de:string)=>language==='de'?de:en,fmt=(n:number)=>number(n,language);
 const sites=metroSites(world),built=useMemo(()=>world.city.filter(l=>METRO_SPECS.some(s=>s.kind===l.kind)),[world.city]);
 return <><div className="district-dashboard-section-head"><h3>{t('Metropolitan infrastructure','Metropolinfrastruktur')}</h3><span>{t('Phase XI · repeatable construction','Phase XI · wiederholbare Großbauten')}</span></div>
 <div className="district-mega-grid district-metro-grid">{METRO_SPECS.map(p=>{
  const site=sites.find(l=>l.kind===p.site),count=built.filter(l=>l.kind===p.kind).length,progress=site?metroProgress(p,world.metro?.[cellKey(site)]??stock()):count?100:0;
  return <button type="button" className="district-mega-tile" key={p.id} onClick={()=>onOpen(p.id)}>
   <div className="district-mega-art" data-construction={!!site}><DistrictPreview parts={art.get(p.id)} size="medium" interactive={motion} effect={p.service?'city':'utility'} progress={site?progress:undefined}/><span>{p.size} × {p.size} · {p.service?t('PUBLIC SERVICE','STADTVERSORGUNG'):t('UTILITY','VERSORGUNG')}</span></div>
   <div className="district-mega-copy"><div className="district-dashboard-status" data-tone={site?'active':count?'positive':'neutral'}>{site?t('Under construction','Im Bau'):count?fmt(count)+' '+t('built','fertiggestellt'):t('Available','Verfügbar')}</div><h3>{p[language]}</h3><p>{fmt(nominal(p))} {unit(p,language)} · {fmt(p.jobs)} {t('jobs','Arbeitsplätze')}</p><div className="district-market-stock"><span>{t('Construction','Bau')}</span><b>{Math.floor(progress)}%</b></div><div className="district-market-track"><i style={{width:progress+'%'}}/></div><div className="district-mega-bottom"><span>{world.mode==='sandbox'?t('Free site','Kostenlose Baufläche'):'$'+fmt(p.cost)}</span><strong>{t('Open project','Projekt öffnen')} →</strong></div></div>
  </button>;
 })}</div></>;
}
export function MetroProjectDetail({world,metrics,language,id,onPlace,motion=false}:Base&{metrics:Metrics;id:MetroId;onPlace?:(kind:Kind)=>void}){
 const p=METRO_SPECS.find(s=>s.id===id)!,t=(en:string,de:string)=>language==='de'?de:en,fmt=(n:number)=>number(n,language),site=metroSites(world).find(l=>l.kind===p.site);
 const built=useMemo(()=>world.city.filter(l=>l.kind===p.kind),[world.city,p.kind]);
 const delivered=site?world.metro?.[cellKey(site)]??stock():stock(),stage=metroStage(p,delivered),progress=metroProgress(p,delivered),targets=metroTargets(p);
 const actual=(key:string)=>p.service?metrics.services.facilities.get(key)?.capacity??0:p.power?metrics.utilities.facilities.get(key)?.capacity.power??0:metrics.utilities.facilities.get(key)?.capacity.water??0;
 const connected=site&&metroConnected(world,site),affordable=world.mode==='sandbox'||world.cash>=p.cost;
 return <div className="district-market-body district-metro-detail">
  <div className="district-metro-hero"><div className="district-mega-art district-metro-showcase" data-construction={!!site}><DistrictPreview parts={art.get(p.id)} size="medium" priority interactive={motion} effect={p.service?'city':'utility'} progress={site?progress:undefined}/>{site&&<div className="district-metro-art-progress"><b>{Math.floor(progress)}%</b><small>{METRO_STAGE_NAMES[Math.min(2,stage)][language]}</small></div>}<span>{p.size} × {p.size} · {t('METROPOLITAN FACILITY','METROPOLANLAGE')}</span></div><div className="district-mega-copy"><small>{t('PHASE XI · MUNICIPAL INVESTMENT','PHASE XI · KOMMUNALE INVESTITION')}</small><h3>{p[language]}</h3><p>{t('A high-capacity facility for large cities. Reserve a site, connect its perimeter to a street and deliver the required goods by local trucks. Operation begins only after all three stages.','Eine Großanlage für Metropolen. Reserviere die Baufläche, schließe ihren Rand an eine Straße an und liefere die benötigten Waren per lokalen LKW. Erst nach allen drei Bauabschnitten beginnt der Betrieb.')}</p><div className="district-market-stock"><span>{t('Construction cost','Investition')}</span><b>{world.mode==='sandbox'?t('Free','Gratis'):'$'+fmt(p.cost)}</b></div><button type="button" disabled={!!site||!affordable||!onPlace} onClick={()=>onPlace?.(p.site)}>{site?t('One site of this type is already under construction','Eine Anlage dieses Typs ist bereits im Bau'):!affordable?t('Insufficient funds','Nicht genügend Geld'):t('Place new construction site','Neue Baufläche platzieren')+' →'}</button></div></div>
  <div className="district-growth-grid"><article><small>{t('Nominal capacity','Nennkapazität')}</small><strong>{fmt(nominal(p))}</strong><span>{unit(p,language)} / {t('facility','Anlage')}</span></article><article><small>{t('Priority jobs','Priorisierte Arbeitsplätze')}</small><strong>{fmt(p.jobs)}</strong></article><article><small>{t('Maintenance / min','Unterhalt / Min.')}</small><strong>{'$'+fmt(p.maintenance)}</strong></article></div>
  {site&&<MetroDeliveryFeedback key={p.id+':'+cellKey(site)} delivered={delivered} language={language} connected={!!connected} motion={motion}/>}
  <p className="district-market-explain">{p.service?t('Service capacity depends on actual staff, power, water and reachable residential areas.','Die Dienstkapazität hängt von Personal, Strom, Wasser und erreichbaren Wohngebieten ab.'):t('Actual utility output depends on staffing and the connected road network. A disconnected or unstaffed facility produces nothing.','Die tatsächliche Leistung hängt vom Personal und dem verbundenen Straßennetz ab. Ohne Anbindung oder Personal erzeugt die Anlage nichts.')}</p>
  <div className="district-dashboard-section-head"><h3>{t('Construction stages','Bauabschnitte')}</h3><span>{site?Math.floor(progress)+'% · '+(connected?t('Receiving freight','Empfängt Fracht'):t('Road connection required','Straßenanschluss erforderlich')):t('No active site','Keine aktive Baustelle')}</span></div>
  {targets.map((target,i)=>{
   const prior=i?targets[i-1]:stock(),required=GOODS.reduce((n,g)=>n+target[g]-prior[g],0),done=GOODS.reduce((n,g)=>n+Math.max(0,Math.min(target[g],delivered[g])-prior[g]),0);
   return <article className="district-metro-stage" key={i} data-complete={!!site&&stage>i} data-current={!!site&&stage===i}><header><strong><span className="district-stage-token">{site&&stage>i?<UiIcon name="check"/>:i+1}</span> {METRO_STAGE_NAMES[i][language]}</strong><span>{Math.floor(100*done/required)}%</span></header><div className="district-market-track"><i style={{width:100*done/required+'%'}}/></div>{GOODS.filter(g=>target[g]>prior[g]).map(g=><div key={g} className="district-market-stock"><span>{GOOD_INFO[g][language]}</span><b>{fmt(Math.max(0,Math.min(target[g],delivered[g])-prior[g]))} / {fmt(target[g]-prior[g])}</b></div>)}</article>;
  })}
  <div className="district-dashboard-section-head"><h3>{t('Completed facilities','Fertiggestellte Anlagen')}</h3><span>{built.length} · {fmt(built.reduce((n,l)=>n+actual(cellKey(l)),0))} / {fmt(built.length*nominal(p))} {unit(p,language)}</span></div>
  {!built.length&&<div className="district-dashboard-empty">{t('No completed facility yet.','Noch keine fertiggestellte Anlage.')}</div>}
  {built.map(l=>{const key=cellKey(l),capacity=actual(key),staff=metrics.population.workplaces.get(key)?.filled??0,service=p.service?metrics.services.facilities.get(key):undefined,road=metroConnected(world,l);
   return <article className="district-metro-facility" key={key}><div className="district-market-stock"><strong>{p[language]} · {l.x}, {l.z}</strong><b data-tone={road&&capacity>0?'positive':'warning'}>{!road?t('Disconnected','Nicht angeschlossen'):capacity>0?t('Operational','In Betrieb'):t('Awaiting staff / supply','Wartet auf Personal / Versorgung')}</b></div><div className="district-market-stock"><span>{t('Actual capacity','Tatsächliche Kapazität')}</span><b>{fmt(capacity)} / {fmt(nominal(p))}</b></div><div className="district-market-track"><i style={{width:100*capacity/nominal(p)+'%'}}/></div><div className="district-market-stock"><span>{t('Staff','Personal')}</span><b>{fmt(staff)} / {fmt(p.jobs)}</b></div>{service&&<div className="district-market-stock"><span>{t('Residents served','Versorgte Einwohner')}</span><b>{fmt(service.served)}</b></div>}</article>;
  })}
 </div>;
}

function MetroDeliveryFeedback({delivered,language,connected,motion}:{delivered:ReturnType<typeof stock>;language:Language;connected:boolean;motion:boolean}){
 const previous=useRef(delivered),[arrival,setArrival]=useState<{good:typeof GOODS[number];amount:number;serial:number}[]>([]),serial=useRef(0);
 useEffect(()=>{
  const before=previous.current;previous.current=delivered;
  const next=GOODS.flatMap(g=>delivered[g]>before[g]?[{good:g,amount:delivered[g]-before[g],serial:++serial.current}]:[]);
  if(!next.length)return;setArrival(next);
 },[delivered]);
 useEffect(()=>{if(!arrival.length)return;const timer=window.setTimeout(()=>setArrival([]),2200);return()=>window.clearTimeout(timer);},[arrival]);
 const t=(en:string,de:string)=>language==='de'?de:en;
 return <section className="district-metro-delivery" data-connected={connected}><div><UiIcon name="materials"/><strong>{connected?t('Construction logistics','Baustellenlogistik'):t('Road connection required','Straßenanschluss erforderlich')}</strong></div><div className="district-metro-delivery-events">{arrival.length?arrival.map(a=><span key={a.serial} data-arrival={motion}><UiIcon name={a.good==='industrial'?'industrialGoods':a.good}/><b>+{number(a.amount,language)}</b> {GOOD_INFO[a.good][language]}</span>):<small>{connected?t('Waiting for next delivery','Wartet auf nächste Lieferung'):t('Connect the construction site to receive freight','Baustelle anschließen, um Fracht zu empfangen')}</small>}</div></section>;
}
