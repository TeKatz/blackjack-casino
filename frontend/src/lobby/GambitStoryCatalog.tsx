import {Icon} from './GambitArt';
import {GambitPortrait} from './GambitPortrait';
import type {Ledger} from './LedgerPanel';
type Copy={en:string;de:string};
type Run={hero:number;act:number;room:number;phase:string};
type Hero={id:number;name:string;nameDe:string};
type Campaign={id:string;title:Copy;description:Copy;chapters:number;art:string};
export const storyCampaigns:readonly Campaign[]=[
 {id:'last-hand-ledger',title:{en:'The Last Hand Ledger',de:'Das Buch der letzten Hand'},description:{en:'A debt with a fading name leads you beyond the velvet gates. Follow the missing names, face the keepers of the ledger and decide what the house must surrender.',de:'Ein Schuldschein mit einem verblassenden Namen führt dich hinter die Samttore. Folge den verschwundenen Namen, stelle dich den Hütern des Buches und entscheide, was das Haus aufgeben muss.'},chapters:3,art:'/gambit/story-art/club-room.png'}
];
export function storyCampaignStatus(ledger:Ledger,run:Run|null){
 if(run&&ledger.page!=='complete')return 'active';
 return ledger.page==='complete'||ledger.career.opened+ledger.career.recorded>0?'completed':'new';
}
export function GambitStoryCatalog({language,ledger,run,heroes,busy,onSelect}:{language:'en'|'de';ledger:Ledger;run:Run|null;heroes:Hero[];busy:boolean;onSelect:(id:string)=>void}){
 const t=(en:string,de:string)=>language==='de'?de:en,local=(copy:Copy)=>copy[language];
 return <section className="gambit-story-catalog" data-gambit-story-catalog>
 <header className="gambit-story-catalog-head"><small>{t('THE MIDNIGHT CLUB · NARRATIVE COLLECTION','THE MIDNIGHT CLUB · GESCHICHTENSAMMLUNG')}</small><h1>{t('Stories','Geschichten')}</h1><p>{t('Choose a story campaign. Each journey has its own progress, characters and decisions.','Wähle eine Story-Kampagne. Jede Reise besitzt ihren eigenen Fortschritt, ihre Charaktere und Entscheidungen.')}</p><span className="gambit-story-catalog-count">{storyCampaigns.length} {t('available campaign','verfügbare Kampagne')}</span></header>
 <div className="gambit-story-catalog-grid">{storyCampaigns.map(c=>{
  const status=c.id==='last-hand-ledger'?storyCampaignStatus(ledger,run):'new';
  const active=status==='active',champion=active?heroes.find(h=>h.id===run?.hero):undefined,chapter=active?Math.min(c.chapters,Math.max(1,run?.act??1)):0;
  return <article key={c.id} className="gambit-story-catalog-card" data-campaign-id={c.id} data-campaign-status={status}>
   <div className="gambit-story-catalog-art" style={{backgroundImage:'url('+c.art+')'}}><div className="gambit-story-catalog-art-shade"/><span className="gambit-story-catalog-index">01 · {t('STORY CAMPAIGN','STORY-KAMPAGNE')}</span><span className={'gambit-story-catalog-status '+status}>{active?t('In progress','In Arbeit'):status==='completed'?t('Completed','Abgeschlossen'):t('New story','Neue Geschichte')}</span><div className="gambit-story-catalog-symbol"><Icon kind="cards"/></div></div>
   <div className="gambit-story-catalog-copy"><h2>{local(c.title)}</h2><p>{local(c.description)}</p><div className="gambit-story-catalog-meta"><span><Icon kind="map"/>{c.chapters} {t('chapters','Kapitel')}</span><span><Icon kind="shield"/>{t('4 playable classes','4 spielbare Klassen')}</span></div>
    {active&&run&&<div className="gambit-story-catalog-progress">{champion&&<div className="gambit-story-catalog-portrait"><GambitPortrait hero={champion.id} portrait/></div>}<div><b>{champion?(language==='de'?champion.nameDe:champion.name):t('Saved campaign','Gespeicherte Kampagne')}</b><small>{t('Chapter','Kapitel')} {chapter}/{c.chapters} · {t('Room','Raum')} {run.room}</small><div className="gambit-story-catalog-chapters" aria-label={t('Chapter progress','Kapitelfortschritt')}>{Array.from({length:c.chapters},(_,i)=><i key={i} className={i+1<chapter?'done':i+1===chapter?'current':''}/>)}</div></div></div>}
    {!active&&status==='completed'&&<div className="gambit-story-catalog-completed">{t('Completed journeys','Abgeschlossene Reisen')} · {ledger.career.opened+ledger.career.recorded}</div>}
    <button type="button" className="gambit-story-catalog-open" disabled={busy} data-gambit-story-campaign={c.id} onClick={()=>onSelect(c.id)}>{t('Open campaign','Kampagne öffnen')}<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 5 16 12 9 19"/></svg></button>
   </div>
  </article>;
 })}</div></section>;
}
