import {useEffect, useRef, useState} from 'react';
import type {PointerEvent} from 'react';
import {closeOptionalAudio, resumeOptionalAudio} from '../audio/contextLifecycle';
import {lobbyCommand} from '../lobby/lobbyBridge';
import {DeepwellStation, MaterialIcon} from './DeepwellStation';
import {currentGoal, journalEntry} from './journal';
import type {Site} from './renderMine';
import {MineRenderer} from './renderMine';
import {DEEPWELL_ART, goalIds, readReply} from './protocol';
import type {Catalog, DeepwellCommand, Language, Notice, Snapshot, Terrain} from './protocol';
import {itemName, noticeText} from './strings';
import './deepwell.css';

const controlKeys = new Set(['a', 'd', 'w', 's', 'arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' ', 'e', 'r', 'f', 'b', 'l', 'j', 'escape']);
type Panel = 'settings' | 'credits' | 'overwrite' | 'pause' | 'rescue' | 'station' | 'journal' | null;
type Point = {x: number; y: number};
const emptyTerrain = {removed: [], ropes: []};

function cue(context: AudioContext, notice: Notice) {
  if (context.state !== 'running') return;
  const melody: Record<string, number[]> = {
    mined: [notice.item === 'copper' || notice.item === 'iron' ? 310 : 138],
    repaired: [294, 392, 587], fabricated: [320, 480], 'drill-on': [147, 218],
    sold: [392, 523], bought: [294, 440, 587], produced: [330, 494], discovered: [261, 392, 523, 659],
  };
  const notes = melody[notice.code] ?? [];
  notes.forEach((pitch, index) => {
    const start = context.currentTime + index * .07;
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    oscillator.type = notice.code === 'mined' ? 'triangle' : 'sine';
    oscillator.frequency.setValueAtTime(pitch, start);
    if (notice.code === 'mined') oscillator.frequency.exponentialRampToValueAtTime(pitch * .38, start + .08);
    envelope.gain.setValueAtTime(.001, start);
    envelope.gain.exponentialRampToValueAtTime(notice.code === 'mined' ? .10 : .075, start + .014);
    envelope.gain.exponentialRampToValueAtTime(.001, start + .14);
    oscillator.connect(envelope).connect(context.destination);
    oscillator.start(start);
    oscillator.stop(start + .15);
  });
}

export function DeepwellScreen({language, motionEnabled, onBack}: {language: Language; motionEnabled: boolean; onBack: () => void}) {
  const t = (en: string, de: string) => language === 'de' ? de : en;
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [panel, setPanel] = useState<Panel>(null);
  const [site, setSite] = useState<Site>('shop');
  const [renderError, setRenderError] = useState(false);
  const [connectionLost, setConnectionLost] = useState(false);
  const [goalVisible, setGoalVisible] = useState(true);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [saved, setSaved] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [terrain, setTerrain] = useState<Terrain>(emptyTerrain);

  const host = window.chrome?.webview;
  const transport = useRef({session: '', sequence: 0, pending: false, sentAt: 0, current: null as DeepwellCommand | null});
  const queue = useRef<DeepwellCommand[]>([]);
  const latest = useRef<Snapshot | null>(null);
  const lastNotice = useRef(0);
  const shownNoticeAt = useRef(0);
  const activePanel = useRef<Panel>(null);
  activePanel.current = panel;
  const exitOnMenu = useRef(false);
  const keys = useRef(new Set<string>());
  const pointer = useRef<Point | null>(null);
  const pointerDown = useRef(false);
  const tap = useRef(false);
  const isHidden = useRef(document.hidden || !document.hasFocus());
  const renderer = useRef<MineRenderer | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const context = useRef<AudioContext | null>(null);
  const onBackRef = useRef(onBack);
  onBackRef.current = onBack;

  function soundUnlock() {
    if (!soundEnabled || latest.current?.muted) return;
    try {
      context.current ??= new AudioContext();
      resumeOptionalAudio(context.current);
    } catch { /* The game remains playable without an audio device. */ }
  }

  function post(action: DeepwellCommand) {
    if (!host) return;
    const state = transport.current;
    state.pending = true;
    state.current = action;
    state.sentAt = performance.now();
    const opening = action.command === 'open';
    if (!opening) state.sequence++;
    host.postMessage({type: 'lobby.deepwell', version: 1, session: state.session, sequence: state.sequence, ...action});
  }

  function send(action: DeepwellCommand) {
    setSaved(false);
    if (!transport.current.session) return;
    if (transport.current.pending) {
      if (queue.current.length < 8) queue.current.push(action);
    } else post(action);
  }

  useEffect(() => {
    if (!host) return;
    const receive = (event: MessageEvent) => {
      const result = readReply(event.data);
      if (!result) return;
      const next = result.snapshot;
      const wire = transport.current;
      if (!wire.pending) return;
      const command = wire.current?.command;
      if (command === 'open' ? next.sequence !== 0 : next.session !== wire.session || next.sequence !== wire.sequence) return;
      wire.session = next.session;
      wire.sequence = next.sequence;
      wire.pending = false;
      latest.current = next;
      setConnectionLost(false);
      if (next.catalog) setCatalog(next.catalog);
      if (next.terrain) setTerrain(next.terrain);
      setSoundEnabled(result.soundEnabled);
      setSnapshot(next);
      if (command === 'save' && !next.saveFailed) setSaved(true);
      if (command === 'new' || command === 'continue' || command === 'menu') {
        setPanel(null);
        lastNotice.current = 0;
        setNotice(null);
      }
      if (next.run && next.run.notice.revision > lastNotice.current) {
        const feedback = next.run.notice;
        lastNotice.current = feedback.revision;
        if (feedback.code !== 'no-target' || performance.now() - shownNoticeAt.current > 1400) {
          setNotice(feedback);
          shownNoticeAt.current = performance.now();
        }
        if (result.soundEnabled && !next.muted && context.current) cue(context.current, feedback);
      }
      if (command === 'menu' && exitOnMenu.current && !next.run) onBackRef.current();
      if (command === 'menu') exitOnMenu.current = false;
      const queued = queue.current.shift();
      if (queued) post(queued);
    };
    host.addEventListener('message', receive);
    post({command: 'open'});
    const interval = window.setInterval(() => {
      const wire = transport.current;
      if (wire.pending) {
        if (performance.now() - wire.sentAt > 3500) setConnectionLost(true);
        return;
      }
      if (!latest.current?.run) return;
      const pressed = keys.current;
      const down = (...options: string[]) => options.some(key => pressed.has(key));
      const blocked = isHidden.current || activePanel.current !== null;
      const station = activePanel.current === 'station' && !isHidden.current;
      const point = pointer.current;
      const tile = point ? renderer.current?.point(point.x, point.y) ?? null : null;
      renderer.current?.target(blocked ? null : tile);
      const target = pointerDown.current && tile && tile.y >= 0 ? tile : null;
      post({
        command: 'tick', paused: blocked && !station, station,
        horizontal: blocked ? 0 : Number(down('d', 'arrowright')) - Number(down('a', 'arrowleft')),
        vertical: blocked ? 0 : Number(down('s', 'arrowdown')) - Number(down('w', 'arrowup')),
        jump: !blocked && (tap.current || down(' ')),
        dig: !blocked && (down('e') || target !== null),
        targetX: target?.x, targetY: target?.y,
      });
      tap.current = false;
    }, 50);
    const blur = () => {
      keys.current.clear();
      pointerDown.current = false;
      isHidden.current = true;
    };
    const focus = () => { isHidden.current = document.hidden; };
    const visibility = () => { if (document.hidden) blur(); else focus(); };
    window.addEventListener('blur', blur);
    window.addEventListener('focus', focus);
    document.addEventListener('visibilitychange', visibility);
    return () => {
      host.removeEventListener('message', receive);
      clearInterval(interval);
      window.removeEventListener('blur', blur);
      window.removeEventListener('focus', focus);
      document.removeEventListener('visibilitychange', visibility);
      closeOptionalAudio(context.current);
    };
  }, [host]);

  const playing = Boolean(snapshot?.run);
  const activeGoal = snapshot?.run?.goal;
  useEffect(() => {
    setGoalVisible(true);
    if (activeGoal !== 'complete') return;
    const timer = window.setTimeout(() => setGoalVisible(false), 5200);
    return () => clearTimeout(timer);
  }, [activeGoal]);
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(current => current === notice ? null : current), 3600);
    return () => clearTimeout(timer);
  }, [notice]);
  useEffect(() => {
    if (!catalog || !playing || !canvas.current) return;
    const view = new MineRenderer(canvas.current, catalog, motionEnabled);
    renderer.current = view;
    setRenderError(false);
    let alive = true;
    void view.start().catch(() => { if (alive) setRenderError(true); });
    return () => { alive = false; view.dispose(); renderer.current = null; };
  }, [catalog, playing]);
  useEffect(() => renderer.current?.setMotion(motionEnabled), [motionEnabled, catalog, playing]);
  useEffect(() => {
    if (snapshot?.run) renderer.current?.update(snapshot.run, terrain);
  }, [snapshot, terrain, motionEnabled]);
  useEffect(() => {
    keys.current.clear();
    pointerDown.current = false;
    if (panel === null && playing) canvas.current?.focus();
    if (panel !== null) document.querySelector<HTMLElement>('.deepwell .dw-dialog button:not(:disabled)')?.focus();
  }, [panel, playing]);

  useEffect(() => {
    if (!playing) return;
    const keydown = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      if (!controlKeys.has(key) || event.altKey || event.ctrlKey || event.metaKey) return;
      if (key === 'escape') {
        event.preventDefault();
        if (!event.repeat) setPanel(current => current === null ? 'pause' : null);
        return;
      }
      if (activePanel.current !== null || event.target instanceof HTMLButtonElement) return;
      event.preventDefault();
      soundUnlock();
      keys.current.add(key);
      if (!event.repeat && key === ' ') tap.current = true;
      if (!event.repeat && key === 'r') send({command: 'rope'});
      if (!event.repeat && key === 'l' && latest.current?.run?.expedition.drill) send({command:'tool'});
      if (!event.repeat && key === 'j') setPanel('journal');
      if (!event.repeat && (key === 'f' || key === 'b')) {
        const target = nearbySite(latest.current?.run);
        if (target !== null && (key === 'f' || target === 'shop')) openSite(target);
      }
    };
    const keyup = (event: KeyboardEvent) => keys.current.delete(event.key.toLowerCase());
    window.addEventListener('keydown', keydown);
    window.addEventListener('keyup', keyup);
    return () => {
      window.removeEventListener('keydown', keydown);
      window.removeEventListener('keyup', keyup);
    };
  }, [playing, soundEnabled, host]);

  function nearbySite(run: Snapshot['run'] | undefined): Site | null {
    if (run?.nearShop) return 'shop';
    if (run?.nearFurnace) return 'furnace';
    if (run && run.nearbyDepot >= 0) return `depot${run.nearbyDepot}`;
    if (run?.nearWorkshop) return 'workshop';
    return run && run.nearbySolar >= 0 ? run.nearbySolar : null;
  }

  function openSite(target: Site) {
    setSite(target);
    setPanel('station');
  }

  const recover = () => {
    queue.current = [];
    setConnectionLost(false);
    post({command: 'open'});
  };
  const closePanel = () => setPanel(null);
  const lobby = () => {
    if (!snapshot?.run) { onBack(); return; }
    exitOnMenu.current = true;
    send({command: 'menu'});
  };
  const run = snapshot?.run;
  const batch = catalog?.recipes.find(recipe => recipe.id === run?.job?.recipe);
  const nearby = nearbySite(run);
  const goal = run && catalog ? currentGoal(run, catalog, language) : null;
  function siteText(target: Site) {
    if (typeof target === 'number') return `${t('Solar bay','Solarplatz')} ${target + 1}`;
    if (target === 'shop') return t('Trading post', 'Handelshaus');
    if (target === 'furnace') return itemName('furnace', language);
    if (target === 'workshop') return t('Workshop', 'Werkbank');
    return target === 'depot0' ? t('Old supply station','Alte Versorgungsstation') : t('Lower station','Tiefenstation');
  }
  const equipment = run?.expedition;
  const point = (event: PointerEvent<HTMLCanvasElement>) => {
    pointer.current = {x: event.clientX, y: event.clientY};
    renderer.current?.target(renderer.current.point(event.clientX, event.clientY));
  };

  return <main className="deepwell" data-motion={motionEnabled}>
    {!run || !catalog ? <div className="dw-menu" inert={panel !== null} style={{backgroundImage: `linear-gradient(90deg, #211b12ad 1%, #171c1669 45%, #1418121c 82%), url(${DEEPWELL_ART})`}}>
      <div className="dw-menu-content">
        <h1>Deepwell</h1>
        <p>{t('Follow the veins beneath Lantern Ridge.', 'Folge den Erzadern unter dem Laternenkamm.')}</p>
        <div className="dw-menu-actions">
          <button type="button" data-deepwell-continue className="dw-primary" disabled={snapshot?.status !== 'valid'} onClick={() => { soundUnlock(); send({command: 'continue'}); }}>{t('Continue', 'Fortsetzen')}</button>
          <button type="button" data-deepwell-new disabled={!snapshot || snapshot.status === 'unavailable'} onClick={() => {
            soundUnlock();
            if (snapshot?.status === 'empty') send({command: 'new'});
            else setPanel('overwrite');
          }}>{t('New Game', 'Neues Spiel')}</button>
          <button type="button" onClick={() => setPanel('settings')}>{t('Settings', 'Einstellungen')}</button>
          <button type="button" onClick={() => setPanel('credits')}>{t('Credits', 'Mitwirkende')}</button>
          <button type="button" data-deepwell-menu-lobby onClick={lobby}>{t('Return to Lobby', 'Zurück zur Lobby')}</button>
        </div>
        {!host && <p role="status">{t('Open Deepwell in The Midnight Club desktop app to play.', 'Öffne Deepwell in der Desktop-App von The Midnight Club, um zu spielen.')}</p>}
        {host && !snapshot && !connectionLost && <p role="status">{t('Reading profile…', 'Profil wird gelesen…')}</p>}
        {snapshot?.status === 'invalid' && <p role="status">{t('This profile’s Deepwell save is invalid or from an unsupported version.', 'Der Deepwell-Spielstand ist ungültig oder stammt aus einer nicht unterstützten Version.')}</p>}
        {snapshot?.status === 'unavailable' && <p role="status">{t('The profile save could not be read.', 'Der Profilspielstand konnte nicht gelesen werden.')}</p>}
      </div>
    </div> : <>
      <header className="dw-hud" inert={panel !== null}>
        <div className="dw-hud-title"><strong>Deepwell</strong><small>{t('Lantern Ridge', 'Laternenkamm')}</small></div>
        <div><span>{t('Depth / record', 'Tiefe / Rekord')}</span><strong>{Math.max(0, run.y + 1)} / {run.maxDepth} m</strong></div>
        <div><span>{t('Backpack', 'Rucksack')}</span><strong>{run.packUsed} / {run.packCapacity}</strong></div>
        <div><span>{t('Rope free', 'Freies Seil')}</span><strong>{run.ropeCapacity - run.ropesUsed} m</strong></div>
        <div data-metric="credits"><span>{t('Credits', 'Guthaben')}</span><strong className="dw-balance-value" key={run.credits}>{run.credits} dw</strong></div>
        <div data-metric="power" data-low={Boolean(batch && run.power < batch.power)}>
          {run.solar.some(value => value !== null) ? <>
            <span>{batch ? run.power < batch.power ? t('Smelter paused','Ofen pausiert') : t('Smelting','Schmilzt') : t('Station power', 'Stationsstrom')}</span>
            <strong>{run.power}{batch ? ` / ${batch.power}` : ''} kW</strong>
          </> : <><span>{t('Gear', 'Ausrüstung')}</span><strong>{t('Pickaxe', 'Spitzhacke')} {run.pick + 1}</strong></>}
        </div>
        <button type="button" data-deepwell-pause onClick={() => setPanel('pause')}>{t('Pause', 'Pause')}</button>
      </header>
      <div className="dw-world" inert={panel !== null}>
        <canvas ref={canvas} tabIndex={0} aria-label={t('Mine, use the movement and digging controls below', 'Mine, nutze die Bewegungs- und Grabtasten unten')}
          onPointerMove={point} onPointerDown={event => {
            if (event.button !== 0) return;
            soundUnlock();
            const target = renderer.current?.siteAt(event.clientX, event.clientY);
            if (target !== undefined && target !== null) { openSite(target); return; }
            event.currentTarget.focus();
            event.currentTarget.setPointerCapture(event.pointerId);
            point(event);
            pointerDown.current = true;
          }}
          onPointerUp={() => { pointerDown.current = false; }}
          onPointerCancel={() => { pointerDown.current = false; }}
          onLostPointerCapture={() => { pointerDown.current = false; }}
          onPointerLeave={() => { if (!pointerDown.current) { pointer.current = null; renderer.current?.target(null); } }} />
        {goal && goalVisible && <section key={run.goal} className="dw-objective" aria-label={t('Current journal objective', 'Aktuelles Journalziel')}>
          <div className="dw-journal-steps" aria-hidden="true">{goalIds.slice(0,-1).map((id, i) =>
            <i key={id} data-passed={run.milestones.includes(id)} data-current={i === goal.count} />)}</div>
          <h2>{goal.title}</h2><p>{goal.help}</p>{goal.progress && <strong>{goal.progress}</strong>}
        </section>}
        {renderError && <p className="dw-render-error" role="alert">{t('The painted mine could not load. Return to the menu and reopen it.', 'Die gemalte Mine konnte nicht geladen werden. Öffne sie erneut über das Hauptmenü.')}</p>}
        {nearby !== null && panel === null && <button type="button" className="dw-hover-site" onClick={() => openSite(nearby)}>
          <MaterialIcon id={typeof nearby === 'number' ? 'solar' : nearby === 'workshop' ? 'gear' :
            nearby.startsWith('depot') ? nearby === 'depot0' && (run.expedition.restored & 1) || nearby === 'depot1' && (run.expedition.restored & 2) ? 'depot' : 'ruin' : nearby} />
          {siteText(nearby)} <kbd>F</kbd>
        </button>}
        {run.packUsed > 0 && <div className="dw-cargo" aria-label={t('Carried materials', 'Mitgeführte Materialien')}>
          {Object.entries(run.pack).map(([id, amount]) => <span key={id} title={itemName(id, language)} aria-label={`${amount} × ${itemName(id, language)}`}>
            <MaterialIcon id={id} /><b>{amount}</b></span>)}
        </div>}
      </div>
      <footer className="dw-controls" inert={panel !== null}>
        <div><kbd>A</kbd><kbd>D</kbd> {t('Move', 'Laufen')} <kbd>{t('Space', 'Leertaste')}</kbd> {t('Jump', 'Springen')} <kbd>W</kbd><kbd>S</kbd> {t('Climb', 'Klettern')}
          <kbd>E</kbd> + <kbd>W</kbd>/<kbd>S</kbd> {t('Dig up/down', 'Hoch/runter graben')} · {equipment?.equipped
            ? t(`Hold click to drill within ${equipment.reach} m`, `Klick zum Bohren in bis zu ${equipment.reach} m halten`)
            : t('Hold click to dig an adjacent tile', 'Klick auf Nachbarkachel halten')}</div>
        <div className="dw-tools">
          {equipment?.drill && <button type="button" aria-pressed={equipment.equipped} data-charge={run.charging ? 'charging' : equipment.energy === 0 ? 'empty' : 'ready'}
            onClick={() => { send({command:'tool'}); canvas.current?.focus(); }}>
            {equipment.equipped ? itemName('drill',language) : itemName('pick',language)} <kbd>L</kbd> · {equipment.energy}/{equipment.capacity}
          </button>}
          <button type="button" aria-pressed={run.autoRope} onClick={() => { send({command: 'rope'}); canvas.current?.focus(); }}>{t('Winch', 'Seilwinde')} <kbd>R</kbd></button>
          <button type="button" onClick={() => setPanel('rescue')}>{t('Emergency return', 'Notfall-Rückkehr')}</button>
        </div>
      </footer>
    </>}
    {panel && <div className="dw-backdrop">
      {panel === 'station' && run && catalog ? <DeepwellStation catalog={catalog} run={run} language={language} send={send} close={closePanel} site={site} /> :
        <section className={`dw-dialog dw-small ${panel === 'journal' ? 'dw-journal' : ''}`} role="dialog" aria-modal="true" aria-labelledby="dw-dialog-title">
          {panel === 'pause' && <>
            <h2 id="dw-dialog-title">{t('Paused', 'Pausiert')}</h2>
            <button type="button" onClick={closePanel}>{t('Resume', 'Weiterspielen')}</button>
            <button type="button" onClick={() => setPanel('journal')}>{t('Expedition journal','Expeditionsjournal')}</button>
            <button type="button" onClick={() => send({command: 'save'})}>{t('Save now', 'Jetzt speichern')}</button>
            <button type="button" onClick={() => send({command: 'menu'})}>{t('Save & main menu', 'Speichern & Hauptmenü')}</button>
            <button type="button" data-deepwell-save-lobby onClick={lobby}>{t('Save & return to Lobby', 'Speichern & zur Lobby')}</button>
          </>}
          {panel === 'journal' && run && goal && <>
            <h2 id="dw-dialog-title">{t('Expedition journal','Expeditionsjournal')}</h2>
            <p>{run.maxDepth} m · {run.milestones.length} / {goalIds.length - 1} {t('milestones','Meilensteine')}</p>
            <div className="dw-current-goal"><strong>{goal.title}</strong><p>{goal.help}</p></div>
            <ol>{goalIds.slice(0,-1).map(id => <li key={id} data-done={run.milestones.includes(id)} data-current={id === run.goal}>
              {id === run.goal || run.milestones.includes(id) ? journalEntry(id,language)[0] : t('Uncharted','Unerkundet')}
            </li>)}</ol>
            <button type="button" onClick={() => setPanel('pause')}>{t('Back','Zurück')}</button>
          </>}
          {panel === 'settings' && <>
            <h2 id="dw-dialog-title">{t('Settings', 'Einstellungen')}</h2>
            <p>{t('Deepwell uses the app language and motion preferences.', 'Deepwell übernimmt Sprache und Bewegungseinstellungen der App.')}</p>
            <button type="button" disabled={!snapshot || !soundEnabled || snapshot.status === 'invalid' || snapshot.status === 'unavailable'}
              aria-pressed={Boolean(snapshot?.muted)} onClick={() => send({command: 'mute'})}>
              {!soundEnabled ? t('Effects disabled globally', 'Effekte global ausgeschaltet') :
                snapshot?.muted ? t('Enable Deepwell effects', 'Deepwell-Effekte einschalten') : t('Mute Deepwell effects', 'Deepwell-Effekte ausschalten')}
            </button>
            <button type="button" onClick={() => lobbyCommand('lobby.settings.fullscreen')}>{t('Toggle fullscreen (F11)', 'Vollbild umschalten (F11)')}</button>
            <button type="button" onClick={closePanel}>{t('Back', 'Zurück')}</button>
          </>}
          {panel === 'credits' && <>
            <h2 id="dw-dialog-title">{t('Credits', 'Mitwirkende')}</h2>
            <p>{t('A mining game by The Midnight Club contributors. Original painted environment, objects and miner by OpenAI ImageGen. Synthesized sound effects.', 'Ein Bergbauspiel der Mitwirkenden von The Midnight Club. Eigenständige gemalte Umgebung, Objekte und Bergarbeiter aus OpenAI ImageGen. Synthetisierte Klangeffekte.')}</p>
            <button type="button" onClick={closePanel}>{t('Back', 'Zurück')}</button>
          </>}
          {panel === 'overwrite' && <>
            <h2 id="dw-dialog-title">{t('Replace this profile’s mine?', 'Mine dieses Profils ersetzen?')}</h2>
            <p>{t('Starting a new game replaces the existing Deepwell save for this profile.', 'Ein neues Spiel ersetzt den vorhandenen Deepwell-Spielstand dieses Profils.')}</p>
            <button type="button" onClick={closePanel}>{t('Cancel', 'Abbrechen')}</button>
            <button type="button" onClick={() => send({command: 'new', confirmed: true})}>{t('Replace save and start', 'Spielstand ersetzen und starten')}</button>
          </>}
          {panel === 'rescue' && <>
            <h2 id="dw-dialog-title">{t('Emergency return', 'Notfall-Rückkehr')}</h2>
            <p>{t('The station winch brings you up with your cargo. Use installed ropes for regular trips.', 'Die Stationswinde holt dich samt Fracht hoch. Nutze ausgelegte Seile für reguläre Fahrten.')}</p>
            <button type="button" onClick={closePanel}>{t('Keep exploring', 'Weiter erkunden')}</button>
            {run && run.rescueDepot >= 0 && <button type="button" className="dw-primary" onClick={() => { send({command:'rescue'}); closePanel(); }}>
              {t('Return to repaired station','Zur reparierten Station')}</button>}
            <button type="button" onClick={() => { send({command: 'rescue-surface'}); closePanel(); }}>{t('Return to surface', 'Zur Oberfläche')}</button>
          </>}
        </section>}
    </div>}
    <div className="dw-status" role="status">
      {connectionLost ? <><span>{t('Connection to the local game timed out.', 'Zeitüberschreitung beim lokalen Spiel.')}</span> <button type="button" onClick={recover}>{t('Reconnect', 'Neu verbinden')}</button></> :
        snapshot?.saveFailed ? t('Unable to save. Check the profile drive and retry.', 'Speichern fehlgeschlagen. Prüfe das Profil-Laufwerk und versuche es erneut.') :
        saved ? t('Mine saved.', 'Mine gespeichert.') : notice ? noticeText(notice, language) : ''}
    </div>
  </main>;
}
