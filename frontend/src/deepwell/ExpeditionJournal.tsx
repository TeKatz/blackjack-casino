import {DeepwellIcon} from './DeepwellWorkshop';
import {GoalChecklist,goalIcon} from './DepthsPanels';
import {currentGoal, journalEntry} from './journal';
import {goalIds} from './protocol';
import type {Catalog, Goal, Language, Run} from './protocol';
import type {Bindings} from './controls';

const phases = [
  {en:'First shifts', de:'Erste Schichten', icon:'pick', goals:goalIds.slice(0,6)},
  {en:'Light and industry', de:'Licht und Industrie', icon:'furnace', goals:goalIds.slice(6,12)},
  {en:'The old galleries', de:'Die alten Stollen', icon:'heart', goals:goalIds.slice(12,16)},
  {en:'Into bedrock', de:'Bis ins Grundgestein', icon:'survey', goals:goalIds.slice(16,23)},
  {en:'The haulage works',de:'Das Förderwerk',icon:'works',goals:goalIds.slice(23,31)},
  {en:'The oil field',de:'Das Ölfeld',icon:'depot2ready',goals:goalIds.slice(31,36)},
  {en:'The crystal ravine',de:'Die Kristallschlucht',icon:'deepCrystal',goals:goalIds.slice(36,40)},
  {en:'The geothermal chamber',de:'Die Geothermiekammer',icon:'core',goals:goalIds.slice(40,-1)},
] as const;

export function ExpeditionJournal({run,catalog,language,bindings}: {
  run: Run; catalog: Catalog; language: Language; bindings: Bindings;
}) {
  const t = (en:string,de:string) => language === 'de' ? de : en;
  const task = currentGoal(run,catalog,language,bindings);
  const activePhase = phases.find(phase => phase.goals.includes(run.goal));
  const remaining = activePhase?.goals.filter(id => id !== run.goal && !run.milestones.includes(id)) ?? [];
  const completed = new Set<Goal>(run.milestones);
  return <div className="dw-book">
    <article className="dw-book-hero">
      <div>
        <small>{t('Current objective','Aktuelles Ziel')}</small>
        <h3>{task.title}</h3><p>{task.help}</p><GoalChecklist run={run} language={language}/>
        {task.progress && <div className="dw-book-progress"><progress value={task.fraction} max={1} aria-label={task.title}/><strong>{task.progress}</strong></div>}
      </div>
      <DeepwellIcon id={goalIcon(run.goal)} />
    </article>
    {remaining.length > 0 && <section className="dw-next">
      <h3>{t('Next on the route','Als Nächstes auf der Route')}</h3>
      <ol>{remaining.slice(0,2).map(id => <li key={id}>{journalEntry(id,language,bindings)[0]}</li>)}</ol>
    </section>}
    <section className="dw-chronicle">
      <h3>{t('Expedition record','Expeditionsbericht')}</h3>
      <p>{run.maxDepth} m · {completed.size} / {goalIds.length - 1} {t('milestones','Meilensteine')}</p>
      <progress value={completed.size} max={goalIds.length - 1} aria-label={t('Completed milestones','Abgeschlossene Meilensteine')}/>
      {phases.filter(phase => phase === activePhase || phase.goals.some(id => completed.has(id))).map(phase => <article className="dw-chapter" key={phase.en}>
        <header><DeepwellIcon id={phase.icon}/><h4>{t(phase.en,phase.de)}</h4>
          <small>{phase.goals.filter(id => completed.has(id)).length} / {phase.goals.length}</small></header>
        <ul>{phase.goals.filter(id => completed.has(id)).map(id => <li key={id} data-done="true">✓ {journalEntry(id,language,bindings)[0]}</li>)}</ul>
      </article>)}
    </section>
  </div>;
}
