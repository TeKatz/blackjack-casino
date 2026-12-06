import {useState} from 'react';
import type {Dispatch} from 'react';
import {categoryLabels,incidents,searchIncidents,local,getIncident,getCase} from './hotlineContent';
import type {Category,Language,Localized} from './hotlineContent';
import {activeCase,canSelectDiagnosis} from './hotlineStory';
import type {StoryAction,StoryState} from './hotlineStory';
type Props={language:Language;story:StoryState};
export function IncidentCatalogue({language,story,dispatch,onSubmitted}:Props&{dispatch:Dispatch<StoryAction>;onSubmitted:()=>void}){
 const de=language==='de';
 const [query,setQuery]=useState(''),[category,setCategory]=useState<Category|'all'>('all'),[id,setId]=useState<string|null>(null);
 const results=searchIncidents(query,category,language);
 const selected=getIncident(id??undefined);
 const c=activeCase(story),selecting=!!c&&story.selectingCase===c.id&&canSelectDiagnosis(story);
 const chooseRelated=(next:string)=>{setQuery('');setCategory('all');setId(next);};
 return <div className="mh-catalog-app">
  <div className="mh-app-menu">ASTER Incident Catalogue 4.1 <span>REV. 09/2004</span></div>
  <div className="mh-db-toolbar"><label>{de?'Suchen':'Search'}<input value={query} onChange={e=>setQuery(e.target.value)} placeholder={de?'Stichwort, Name, Aktenzeichen':'Keyword, name, reference'}/></label>
   <label>{de?'Kategorie':'Category'}<select value={category} onChange={e=>setCategory(e.target.value as Category|'all')}><option value="all">{de?'Alle Kategorien':'All categories'}</option>{(Object.keys(categoryLabels) as Category[]).map(k=><option key={k} value={k}>{local(categoryLabels[k],language)}</option>)}</select></label>
   <button type="button" onClick={()=>{setQuery('');setCategory('all');}}>{de?'Zurücksetzen':'Reset'}</button>
  </div>
  <div className="mh-db-layout">
   <nav className="mh-db-list" aria-label={de?'Katalogeinträge':'Catalogue entries'}><header>{de?'Einträge':'Entries'} ({results.length})</header>{results.map(e=><button type="button" key={e.id} className={id===e.id?'mh-db-selected':''} onClick={()=>setId(e.id)}><small>{e.id}</small><strong>{local(e.name,language)}</strong></button>)}{!results.length&&<p>{de?'Keine Treffer.':'No results.'}</p>}</nav>
   <article className="mh-db-detail mh-content-enter" key={selected?.id??"empty"}>{selected?<><small className="mh-db-reference">{selected.id} · {local(categoryLabels[selected.category],language)}</small><h2>{local(selected.name,language)}</h2><h3>{de?'Beschreibung':'Description'}</h3><p>{local(selected.description,language)}</p><h3>{de?'Erkennungsmerkmale':'Common indicators'}</h3><ul>{local(selected.indicators,language).split('; ').map((line,i)=><li key={i}>{line}</li>)}</ul><h3>{de?'Standardverfahren':'Standard procedure'}</h3><p>{local(selected.procedure,language)}</p><h3>{de?'Querverweise':'Related entries'}</h3><div className="mh-db-related">{selected.related.map(r=><button type="button" key={r} onClick={()=>chooseRelated(r)}>{r} · {getIncident(r)?local(getIncident(r)!.name,language):r}</button>)}</div></>:<p>{de?'Wählen Sie einen Eintrag aus der Liste.':'Select an entry from the list.'}</p>}</article>
  </div>
  <footer className="mh-db-footer"><span>{selecting?(de?'Diagnoseauswahl · Fall ':'Diagnosis selection · Case ')+c.id:de?'Nachschlagemodus · '+incidents.length+' freigegebene Einträge':'Reference mode · '+incidents.length+' approved entries'}</span>{selecting&&<button type="button" disabled={!selected} onClick={()=>{if(!selected)return;dispatch({type:'diagnose',id:selected.id,caseId:c.id,now:Date.now()});onSubmitted();}}>{de?'Diagnose bestätigen':'Confirm diagnosis'}</button>}</footer>
 </div>;
}
export function CaseFiles({language,story}:Props){
 const de=language==='de',[selected,setSelected]=useState<string|null>(null);
 const record=story.records.find(r=>r.id===selected),c=getCase(record?.id),incident=getIncident(record?.diagnosis);
 return <div className="mh-catalog-app mh-record-app"><div className="mh-app-menu">ASTER Case Registry 2.4 <span>OP-017</span></div>
 <div className="mh-db-layout"><nav className="mh-db-list" aria-label={de?'Fallakten':'Case files'}><header>{de?'Abgeschlossene Vorgänge':'Closed cases'} ({story.records.length})</header>{[...story.records].reverse().map(r=><button type="button" key={r.id} className={selected===r.id?'mh-db-selected':''} onClick={()=>setSelected(r.id)}><small>#{r.id}</small><strong>{getCase(r.id)?.caller??r.id}</strong></button>)}{!story.records.length&&<p>{de?'Keine abgeschlossenen Fälle.':'No closed cases.'}</p>}</nav>
 <article className="mh-db-detail mh-content-enter" key={record?.id??"empty"}>{record&&c&&incident?<><small className="mh-db-reference">ASTER / #{record.id}</small><h2>{c.caller}</h2><p>{c.address} · {c.number}</p><h3>{de?'Gesprächsprotokoll':'Call transcript'}</h3>{c.lines.map((l,i)=><p key={i}>{local(l,language)}</p>)}<h3>{de?'Übermittelte Diagnose':'Submitted diagnosis'}</h3><p>{incident.id} · {local(incident.name,language)}</p><h3>{de?'Übermitteltes Verfahren':'Submitted procedure'}</h3><p>{local(incident.procedure,language)}</p><h3>{de?'Vorgangsstatus':'Case status'}</h3><p>{de?'Abgeschlossen · Weiterleitung erfolgt':'Closed · Referral submitted'}</p></>:<p>{de?'Wählen Sie eine Fallakte aus.':'Select a case file.'}</p>}</article></div>
 <footer className="mh-db-footer">{de?'Interne Aktenverwaltung':'Internal case registry'}</footer></div>;
}
type Article={id:string;title:Localized;body:Localized;date:string};
const everydayNews:Article[]=[
 {id:'market',title:['Wochenmarkt öffnet am Samstag','Saturday market to open'],body:['Der Wochenmarkt am alten Rathaus öffnet am Samstag ab 8 Uhr. Die Stadt bittet Besucher, die ausgeschilderten Parkflächen zu nutzen.','The weekly market outside the old town hall opens at 8 a.m. on Saturday. The council asks visitors to use designated parking areas.'],date:'04.10.2004'},
 {id:'road',title:['Straßenarbeiten in der Innenstadt','Roadworks in town centre'],body:['Wegen Arbeiten an der Wasserleitung wird die Hauptstraße ab Dienstag einspurig geführt. Die Umleitung ist ausgeschildert.','Water main works will reduce Main Street to one lane from Tuesday. Diversion signs are in place.'],date:'04.10.2004'},
 {id:'library',title:['Bibliothek verlängert Öffnungszeiten','Library extends opening hours'],body:['Die Stadtbibliothek bleibt ab kommender Woche dienstags bis 20 Uhr geöffnet. Das Angebot richtet sich insbesondere an Berufstätige.','From next week the town library will remain open until 8 p.m. on Tuesdays. The extended hours are intended to help working residents.'],date:'03.10.2004'},
];
export function newsArticles(story:StoryState):Article[]{
 const reports=story.records.flatMap(r=>{
  const c=getCase(r.id);if(!r.reported||!c||c.channel!=='news')return [];
  const correct=r.diagnosis===c.answer;
  const title:Localized=c.id==='006'?(correct?['Wohnhaus vorübergehend geräumt','Home temporarily evacuated']:['Polizei sucht vermisste Bewohnerin','Police search for missing resident']):['Einsatz an der Orchard Road','Response at Orchard Road'];
  return [{id:'news-'+r.id,title,body:correct?c.good:c.bad,date:'05.10.2004'}];
 });
 return [...reports.reverse(),...everydayNews];
}
export function NewsBrowser({language,story}:Props){
 const de=language==='de',[id,setId]=useState<string|null>(null);
 const articles=newsArticles(story),selected=articles.find(a=>a.id===id);
 return <div className="mh-news-app"><div className="mh-app-menu">ASTER News Browser 1.8 <span>{de?'Lokales Intranet':'Local intranet'}</span></div>
 <div className="mh-news-address"><button type="button" onClick={()=>setId(null)} disabled={!id}>← {de?'Startseite':'Home'}</button><span>{de?'Adresse':'Address'}</span><div>http://herald.local/{id??'index.htm'}</div></div>
 <div className="mh-news-paper"><header><span>EST. 1964 · LOCAL EDITION</span><h2>The Local Herald</h2><small>{de?'Nachrichten aus Stadt und Umgebung':'News from town and surrounding areas'}</small></header>
 <div className="mh-news-nav">{de?'LOKALES  /  STADTLEBEN  /  VERKEHR':'LOCAL  /  COMMUNITY  /  TRAFFIC'}</div>
 {selected?<article className="mh-content-enter" key={selected.id}><small>{selected.date} · {de?'Redaktion':'News desk'}</small><h3>{local(selected.title,language)}</h3><p>{local(selected.body,language)}</p><button type="button" className="mh-news-link" onClick={()=>setId(null)}>← {de?'Weitere Nachrichten':'More news'}</button></article>:<section key="news-index" className="mh-content-enter">{articles.map(a=><article key={a.id}><small>{a.date} · {de?'Lokales':'Local'}</small><button type="button" className="mh-news-link mh-news-headline" onClick={()=>setId(a.id)}>{local(a.title,language)}</button><p>{local(a.body,language).split('. ')[0]}.</p><button type="button" className="mh-news-link" onClick={()=>setId(a.id)}>{de?'Weiterlesen':'Read more'} »</button></article>)}</section>}
 </div><div className="mh-app-status">{de?'Seite geladen':'Page loaded'}</div></div>;
}
