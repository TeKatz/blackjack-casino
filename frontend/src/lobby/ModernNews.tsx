import type {CSSProperties} from 'react';
import {Modal} from './Modal';
import type {LobbyNewsItem} from './lobbyBridge';
import './news.css';

type Props={
  entries:LobbyNewsItem[];
  installedVersion:string;
  releaseSpecific:boolean;
  language:'de'|'en';
  motionEnabled:boolean;
  onClose:()=>void;
};
const groups=[
  {id:'feature',en:'New features',de:'Neue Inhalte',icon:'✦'},
  {id:'improvement',en:'Improvements',de:'Verbesserungen',icon:'↑'},
  {id:'fix',en:'Bug fixes',de:'Fehlerbehebungen',icon:'✓'},
  {id:'performance',en:'Performance & stability',de:'Leistung & Stabilität',icon:'↗'},
  {id:'maintenance',en:'Maintenance',de:'Wartung',icon:'◇'},
] as const;

export function ModernNews({entries,installedVersion,releaseSpecific,language,
  motionEnabled,onClose}:Props){
  const de=language==='de';
  const sections=groups.map(group=>({...group,items:entries.filter(note=>
    (note.category??'improvement')===group.id)})).filter(group=>group.items.length>0);
  return <Modal className="casino-news casino-news-editorial"
    label={de?'Neuigkeiten im Casino':'Casino news'} onClose={onClose}>
    <div className="news-editorial-shell" data-motion={motionEnabled?'on':'off'}
      data-release-specific={releaseSpecific} data-version={installedVersion}>
      <div className="news-editorial-glow" aria-hidden="true"/>
      <header className="news-editorial-head">
        <div className="news-editorial-heading">
          <span className="news-editorial-eyebrow">
            THE MIDNIGHT CLUB <span aria-hidden="true">◆</span>
            {releaseSpecific?(de?'NEU IN DIESEM UPDATE':'LATEST UPDATE'):
              (de?'HIGHLIGHTS IM CASINO':'CASINO HIGHLIGHTS')}
          </span>
          <h2>{de?'Neu im Casino':'What’s new'}</h2>
          <p>{releaseSpecific
            ?de?'Die Änderungen deiner installierten Version auf einen Blick.':
              'The changes in your installed version at a glance.'
            :de?'Für diese Version liegen keine passenden Patchnotes vor. Hier findest du allgemeine Casino-Highlights.':
              'No matching patchnotes are available for this version. Here are general casino highlights.'}</p>
          <div className="news-editorial-meta"><span className="news-editorial-version">
            VERSION · {installedVersion}</span>
            <span>{entries.length} {de?'Einträge':'entries'}</span>
          </div>
        </div>
        <button type="button" className="news-editorial-close" onClick={onClose}
          aria-label={de?'Neuigkeiten schließen':'Close news'}>×</button>
      </header>
      <section className="news-editorial-body" aria-label={de?'Neuerungen':'What changed'}
        tabIndex={0}>
        <aside className="news-editorial-milestone" aria-label={de?'Entwicklungsmeilenstein':'Development milestone'}>
          <span className="news-milestone-number">{de?'3.143':'3,143'}</span>
          <div><strong>{de?'Commits in 40 Tagen':'Commits in 40 days'}</strong>
            <p>{de?'Entwicklungsmeilenstein · 28.10.–07.12.2026 · Beide Branches, ohne doppelte Commits.':
              'Development milestone · Oct 28–Dec 7, 2026 · Both branches, without duplicate commits.'}</p>
          </div>
        </aside>
        {sections.length>0?sections.map(group=>
          <section className="news-editorial-group" key={group.id} data-category={group.id}>
            <h3 className="news-editorial-group-title"><span aria-hidden="true">{group.icon}</span>
              {de?group.de:group.en}<small>{group.items.length}</small></h3>
            <div className="news-editorial-list">
              {group.items.map((note,index)=><article className="news-editorial-item"
                key={note.title+'-'+index} style={{'--news-accent':note.accent} as CSSProperties}>
                <span className="news-editorial-twinkle" aria-hidden="true">{group.icon}</span>
                <div className="news-editorial-copy">
                  <h4>{de?(note.titleDe??note.title):note.title}</h4>
                  <p>{de?(note.descriptionDe??note.description):note.description}</p>
                </div>
              </article>)}
            </div>
          </section>)
          :<p className="news-editorial-empty">
            {de?'Für diese Version sind momentan keine Neuigkeiten hinterlegt.':
              'There are no news items for this version yet.'}
          </p>}
      </section>
      <footer className="news-editorial-footer">
        <span>{de?'Viel Spaß im Midnight Club!':'Enjoy your stay at the Midnight Club!'}</span>
        <button type="button" className="news-editorial-enter" onClick={onClose}>
          {de?'ZUM CASINO':'ENTER CASINO'} <span aria-hidden="true">›</span>
        </button>
      </footer>
    </div>
  </Modal>;
}
