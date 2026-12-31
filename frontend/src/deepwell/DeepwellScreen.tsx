import {useEffect, useRef, useState} from 'react';
import type {PointerEvent} from 'react';
import {closeOptionalAudio, resumeOptionalAudio} from '../audio/contextLifecycle';
import {lobbyCommand} from '../lobby/lobbyBridge';
import {DeepwellStation, MaterialIcon} from './DeepwellStation';
import {currentGoal,journalEntry} from './journal';
import {DeepwellWordmark,MenuPlaque,useMenuPlaques} from './DepthsMenuArt';
import {Finale,GoalChecklist,NewBadge,UnlockCard,goalIcon} from './DepthsPanels';
import {depotIcons,furnaceRecipe} from './IndustrialPanel';
import {ControlsEditor, defaults, keyAction, keyName, normalizeKey} from './controls';
import type {Action} from './controls';
import {ExpeditionJournal} from './ExpeditionJournal';
import type {Site} from './renderMine';
import {MineRenderer} from './renderMine';
import {ExpeditionSlots} from './ExpeditionSlots';
import {SurveyMap} from './SurveyMap';
import {OperationsPanel} from './OperationsPanel';
import {DEEPWELL_ART, readReply} from './protocol';
import type {Catalog, DeepwellCommand, Goal, Language, Notice, Snapshot, Terrain} from './protocol';
import {itemName, noticeText} from './strings';
import './deepwell.css';

type Panel = 'settings' | 'credits' | 'slots' | 'map' | 'operations' | 'pause' | 'rescue' | 'station' | 'journal' | 'finale' | null;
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

function playRelicHint(context:AudioContext,x:number,strength:number,crystal:boolean) {
  if (context.state !== 'running') return;
  const start = context.currentTime;
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  const pan = context.createStereoPanner();
  pan.pan.value = Math.max(-1,Math.min(1,x/6));
  oscillator.frequency.setValueAtTime(crystal ? 628 : 267,start);
  oscillator.frequency.exponentialRampToValueAtTime(crystal ? 797 : 333,start+.27);
  gain.gain.setValueAtTime(.0001,start);
  gain.gain.exponentialRampToValueAtTime(.012*strength+.001,start+.08);
  gain.gain.exponentialRampToValueAtTime(.0001,start+.32);
  oscillator.connect(gain).connect(pan).connect(context.destination);
  oscillator.start(start);
  oscillator.stop(start+.34);
  oscillator.onended = () => {oscillator.disconnect();gain.disconnect();pan.disconnect();};
  return () => {gain.gain.cancelScheduledValues(context.currentTime);gain.gain.setValueAtTime(0,context.currentTime);};
}

export function DeepwellScreen({language, motionEnabled, onBack}: {language: Language; motionEnabled: boolean; onBack: () => void}) {
  const t = (en: string, de: string) => language === 'de' ? de : en;
  const plaques = useMenuPlaques();
  const [unlock,setUnlock] = useState<string | null>(null);
  const notified = useRef<string | null>(null);
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [panel, setPanel] = useState<Panel>(null);
  const [startingSlot,setStartingSlot] = useState(false);
  const [site, setSite] = useState<Site>('shop');
  const [renderError, setRenderError] = useState(false);
  const [connectionLost, setConnectionLost] = useState(false);
  const previousGoal = useRef<Goal | null>(null);
  const [completedGoal,setCompletedGoal] = useState<Goal | null>(null);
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
  const bindings = snapshot?.controls ?? defaults;
  const label = (action: Action) => keyName(bindings[action], language);
  const pointer = useRef<Point | null>(null);
  const pointerDown = useRef(false);
  const tap = useRef(false);
  const isHidden = useRef(document.hidden || !document.hasFocus());
  const renderer = useRef<MineRenderer | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const context = useRef<AudioContext | null>(null);
  const lastRelicCue = useRef({id:'',time:-Infinity});
  const stopRelicCue = useRef<(()=>void)|undefined>(undefined);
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
    host.postMessage({type: 'lobby.deepwell', version: 2, session: state.session, sequence: state.sequence, ...action});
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
      const hint = next.run?.relicHints[0];
      if (!hint || next.muted || !result.soundEnabled || activePanel.current || isHidden.current) {
        stopRelicCue.current?.();
        stopRelicCue.current = undefined;
      } else if (next.run && context.current && (hint.id !== lastRelicCue.current.id || performance.now()-lastRelicCue.current.time>3800)) {
        stopRelicCue.current?.();
        stopRelicCue.current = playRelicHint(context.current,hint.x-next.run.x,hint.strength,hint.id==='surveyRelicBlock');
        lastRelicCue.current = {id:hint.id,time:performance.now()};
      }
      if (command === 'save' && !next.saveFailed) setSaved(true);
      if ((command === 'new' || command === 'continue') && next.run || command === 'menu' && !next.run) {
        setPanel(null);
        lastNotice.current = 0;
        lastRelicCue.current = {id:'',time:-Infinity};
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
      const mapping = latest.current.controls;
      const down = (action: Action) => [...pressed].some(key => keyAction(key,mapping) === action);
      const blocked = isHidden.current || activePanel.current !== null || latest.current.intro;
      const station = activePanel.current === 'station' && !isHidden.current;
      const overview = activePanel.current === 'operations' && !isHidden.current;
      const chart = activePanel.current === 'map';
      const point = pointer.current;
      const tile = point ? renderer.current?.point(point.x, point.y) ?? null : null;
      renderer.current?.target(blocked ? null : tile);
      const ropeMode = latest.current.run.ropeMode;
      const target = !blocked && tile && tile.y >= (ropeMode ? -1 : 0) ? tile : null;
      post({
        command: 'tick', paused: blocked && !station && !overview, station, chart, overview,
        horizontal: blocked ? 0 : Number(down('right')) - Number(down('left')),
        vertical: blocked ? 0 : Number(down('down')) - Number(down('up')),
        jump: !blocked && (tap.current || down('jump')),
        dig: !blocked && !ropeMode && (down('dig') || pointerDown.current && target !== null),
        aimOnly:!ropeMode && !pointerDown.current,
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
  const nextUnlock = snapshot?.run?.pendingUnlock;
  useEffect(()=>{
    if (!playing) {setUnlock(null);notified.current = null;return;}
    if (nextUnlock && !unlock && notified.current !== nextUnlock) {
      notified.current = nextUnlock;
      setUnlock(nextUnlock);
      send({command:'unlock-notified',item:nextUnlock});
    }
  },[nextUnlock,unlock,playing]);
  useEffect(()=>{
    if (!unlock) return;
    const timer = window.setTimeout(()=>setUnlock(null),3400);
    return ()=>clearTimeout(timer);
  },[unlock]);
  const finalePending = snapshot?.run?.depths.activated && !snapshot.run.depths.finaleSeen;
  useEffect(()=>{
    if (finalePending) setPanel('finale');
    else setPanel(current=>current === 'finale' ? null : current);
  },[finalePending]);
  const activeGoal = snapshot?.run?.goal;
  useEffect(()=>{
    const old = previousGoal.current;
    previousGoal.current = activeGoal ?? null;
    if (!activeGoal) {setCompletedGoal(null);return;}
    if (old && old !== activeGoal && snapshot?.run?.milestones.includes(old)) setCompletedGoal(old);
  },[activeGoal]);
  useEffect(()=>{
    if (!completedGoal) return;
    const timer = window.setTimeout(()=>setCompletedGoal(null),3200);
    return ()=>clearTimeout(timer);
  },[completedGoal]);
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(current => current === notice ? null : current), 3600);
    return () => clearTimeout(timer);
  }, [notice]);
  useEffect(() => {
    if (!catalog || !playing || !canvas.current) return;
    const view = new MineRenderer(canvas.current, catalog, motionEnabled);
    if (latest.current?.intro) view.playIntro(()=>{if(latest.current?.intro)send({command:'intro-end'});});
    renderer.current = view;
    setRenderError(false);
    let alive = true;
    void view.start().catch(() => { if (alive) setRenderError(true); });
    return () => { alive = false; view.dispose(); renderer.current = null; };
  }, [catalog, playing]);
  useEffect(() => renderer.current?.setMotion(motionEnabled && (panel === null || panel === 'station'), panel !== null && panel !== 'station'), [motionEnabled, catalog, playing, panel]);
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
      const key = normalizeKey(event.key);
      if (event.altKey || event.ctrlKey || event.metaKey || event.defaultPrevented) return;
      const run = latest.current?.run;
      const action = keyAction(key,latest.current?.controls ?? defaults);
      if (latest.current?.intro) {
        if (key === 'space' || key === 'escape') {
          event.preventDefault();
          if(!event.repeat){renderer.current?.skipIntro();send({command:'intro-end'});}
        }
        return;
      }
      if (key==='escape' && activePanel.current==='map'){
        event.preventDefault();
        setPanel(null);
        return;
      }
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement || event.target instanceof HTMLSelectElement) return;
      if (action === 'map' && run?.expedition.calibrated && (activePanel.current === null || activePanel.current === 'map')) {
        event.preventDefault();
        if(!event.repeat)setPanel(current=>current==='map'?null:'map');
        return;
      }
      if ((key === 'escape' || action === 'pause') && run?.ropeMode && activePanel.current === null) {
        event.preventDefault();
        if (!event.repeat) send({command:'rope-mode'});
        return;
      }
      if (!action) return;
      if (action === 'pause') {
        event.preventDefault();
        if (!event.repeat) setPanel(current => current === 'finale' ? current : current === null ? 'pause' : null);
        return;
      }
      if (activePanel.current !== null || event.target instanceof HTMLButtonElement) return;
      event.preventDefault();
      soundUnlock();
      keys.current.add(key);
      if (!event.repeat && action === 'jump') tap.current = true;
      if (!event.repeat && action === 'ropeMode') send({command:'rope-mode'});
      if (!event.repeat && action === 'ropeRemove' && run?.ropeMode && pointer.current)
        editRope('rope-remove',pointer.current.x,pointer.current.y);
      if (!event.repeat && action === 'winch') send({command: 'rope'});
      if (!event.repeat && action === 'tool' && latest.current?.run?.expedition.drill) send({command:'tool'});
      if (!event.repeat && action === 'journal') setPanel('journal');
      if (!event.repeat && action === 'interact' && !run?.ropeMode) {
        const target = nearbySite(latest.current?.run);
        if (target !== null) openSite(target);
      }
    };
    const keyup = (event: KeyboardEvent) => keys.current.delete(normalizeKey(event.key));
    window.addEventListener('keydown', keydown);
    window.addEventListener('keyup', keyup);
    return () => {
      window.removeEventListener('keydown', keydown);
      window.removeEventListener('keyup', keyup);
    };
  }, [playing, soundEnabled, host]);

  function nearbySite(run: Snapshot['run'] | undefined): Site | null {
    if (!run || run.industry.riding) return null;
    if (run.nearCore) return 'core';
    if (run.nearbyPlant) return `plant:${run.nearbyPlant}`;
    if (run.nearbyLift) return 'lift';
    if (run.nearShop) return 'shop';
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
  const baseBatch = catalog?.recipes.find(recipe => recipe.id === run?.job?.recipe);
  const batch = baseBatch ? furnaceRecipe(baseBatch,Boolean(run?.job?.fast)) : null;
  const scan = panel === null && run?.toolAim && !run.ropeMode ? renderer.current?.scan(run.toolAim) : null;
  const nearby = nearbySite(run);
  const goal = run && catalog ? currentGoal(run, catalog, language, bindings) : null;
  function siteText(target: Site) {
    if (typeof target === 'number') return `${t('Solar bay','Solarplatz')} ${target + 1}`;
    if (target === 'shop') return t('Trading post', 'Handelshaus');
    if (target.startsWith('plant:')) return itemName(target.slice(6),language);
    if (target === 'lift') return itemName('lift',language);
    if (target === 'depot2') return itemName('oilDepot',language);
    if (target === 'depot3') return itemName('lab',language);
    if (target === 'core') return itemName('core',language);
    if (target === 'furnace') return itemName('furnace', language);
    if (target === 'workshop') return t('Workshop', 'Werkbank');
    return target === 'depot0' ? t('Old supply station','Alte Versorgungsstation') : t('Lower station','Tiefenstation');
  }
  const equipment = run?.expedition;
  const introPlaying = snapshot?.intro === true;
  const latestSlot = snapshot?.slots?.find(slot=>slot.lastActive);
  const hasSlots = Boolean(snapshot?.slots?.some(slot=>slot.status!=='empty'));
  const livePower = run?.solar.some(value=>value!==null) || run?.industry.installed.includes('generator') || run?.depths.activated;
  const tutorialGoal = run && ['walk','dig','rope','trade','gear'].includes(run.goal);

  function editRope(command: 'rope-place' | 'rope-remove',x:number,y:number) {
    const target = renderer.current?.point(x,y);
    if (target) send({command,targetX:target.x,targetY:target.y});
  }

  const point = (event: PointerEvent<HTMLCanvasElement>) => {
    pointer.current = {x: event.clientX, y: event.clientY};
    renderer.current?.target(renderer.current.point(event.clientX, event.clientY));
  };

  return <main className="deepwell" data-motion={motionEnabled} data-intro={introPlaying}>
    {!run || !catalog ? <div className="dw-menu" inert={panel !== null} style={{backgroundImage: `linear-gradient(90deg, #211b12ad 1%, #171c1669 45%, #1418121c 82%), url(${DEEPWELL_ART})`}}>
      <div className="dw-menu-content">
        <DeepwellWordmark/>
        <p>{t('Follow the veins beneath Lantern Ridge.', 'Folge den Erzadern unter dem Laternenkamm.')}</p>
        <div className="dw-menu-actions">
          <MenuPlaque art={plaques} primary data-deepwell-continue aria-label={t('Continue','Fortsetzen')}
            disabled={!hasSlots} onClick={() => {soundUnlock();setStartingSlot(false);setPanel('slots');}}>
            <strong>{t('Continue','Fortsetzen')}</strong>
            <span className="dw-continue-detail">{latestSlot && <><MaterialIcon id="survey"/>
              <span>{latestSlot.name}</span><small>{latestSlot.maxDepth} m</small>
            </>}</span>
          </MenuPlaque>
          <MenuPlaque art={plaques} primary data-deepwell-new disabled={!snapshot?.slots} onClick={()=>{
            soundUnlock();setStartingSlot(true);setPanel('slots');
          }}>{t('New Game','Neues Spiel')}</MenuPlaque>
          <div className="dw-menu-secondary">
            <MenuPlaque art={plaques} onClick={()=>setPanel('settings')}>{t('Settings','Einstellungen')}</MenuPlaque>
            <MenuPlaque art={plaques} onClick={()=>setPanel('credits')}>{t('Credits','Mitwirkende')}</MenuPlaque>
            <MenuPlaque art={plaques} data-deepwell-menu-lobby onClick={lobby}>{t('Return to Lobby','Zurück zur Lobby')}</MenuPlaque>
          </div>
        </div>
        {!host && <p role="status">{t('Open Deepwell in The Midnight Club desktop app to play.', 'Öffne Deepwell in der Desktop-App von The Midnight Club, um zu spielen.')}</p>}
        {host && !snapshot && !connectionLost && <p role="status">{t('Reading profile…', 'Profil wird gelesen…')}</p>}
        {snapshot?.status === 'invalid' && <p role="status">{t('This profile’s Deepwell save is invalid or from an unsupported version.', 'Der Deepwell-Spielstand ist ungültig oder stammt aus einer nicht unterstützten Version.')}</p>}
        {snapshot?.status === 'unavailable' && <p role="status">{t('The profile save could not be read.', 'Der Profilspielstand konnte nicht gelesen werden.')}</p>}
      </div>
    </div> : <>
      <header className="dw-hud" inert={panel !== null || introPlaying}>
        <div className="dw-hud-title"><strong>Deepwell</strong><small>{t('Lantern Ridge', 'Laternenkamm')}</small></div>
        <div><span>{t('Depth / record', 'Tiefe / Rekord')}</span><strong>{Math.max(0, run.y + 1)} / {run.maxDepth} m</strong></div>
        <div data-metric="pack" data-fill={run.packUsed >= run.packCapacity ? 'full' : run.packUsed / run.packCapacity >= .7 ? 'near' : 'room'}>
          <span>{t('Backpack', 'Rucksack')}</span><strong>{run.packUsed} / {run.packCapacity}</strong>
        </div>
        <div><span>{t('Rope free', 'Freies Seil')}</span><strong>{run.ropeCapacity - run.ropesUsed} m</strong></div>
        <div data-metric="credits"><span>{t('Credits', 'Guthaben')}</span><strong className="dw-balance-value" key={run.credits}>{run.credits} dw</strong></div>
        <div data-metric="power" data-low={Boolean(batch && run.industry.missingPower.furnace) || run.smelterStorageBlocked}>
          {run.solar.some(value => value !== null) ? <>
            <span>{run.industry.plantStatus.lift === 'running' && run.industry.riding ? t('Lift moving','Lift fährt')
              : run.smelterStorageBlocked ? t('Storage full','Lager voll')
              : batch ? run.industry.missingPower.furnace ? t('Smelter paused','Ofen pausiert') : t('Smelting','Schmilzt')
              : t('Grid / load','Netz / Last')}</span>
            <strong>{run.power + run.geothermalPower + run.industry.generatedPower}{run.expedition.calibrated ? ` / ${run.industry.load}` : batch ? ` / ${batch.power}` : ''} kW</strong>
          </> : <><span>{t('Gear', 'Ausrüstung')}</span><strong>{t('Pickaxe', 'Spitzhacke')} {run.pick + 1}</strong></>}
          {livePower && <button className="dw-grid-open" data-deepwell-operations aria-label={t('Operations overview','Betriebsübersicht')}
            onClick={()=>setPanel('operations')}/>}
        </div>
        <div className="dw-scanner" data-scanned={Boolean(scan)}>
          {run.qol.scanner && <><span>{t('Geoscanner','Geoscanner')}</span>
            <strong><MaterialIcon id={scan?.id ?? 'geoScanner'}/>{scan ? itemName(scan.id,language) : '—'}</strong>
            {scan && <small>{itemName(scan.tool,language)}</small>}</>}
        </div>
        <div className="dw-hud-tools">
          <button type="button" className="dw-hud-tool" data-tool="drill" disabled={!equipment?.drill}
            aria-pressed={Boolean(equipment?.equipped)} data-charge={run.charging ? 'charging' : equipment?.energy === 0 ? 'empty' : 'ready'}
            title={equipment?.drill ? t(`Swap tools (${label('tool')})`,`Werkzeug wechseln (${label('tool')})`) : t('Build a laser drill at the workshop','Baue einen Laserbohrer an der Werkbank')}
            onClick={() => { send({command:'tool'}); canvas.current?.focus(); }}>
            <MaterialIcon id={equipment?.drill && !equipment.equipped ? 'pick' : run.depths.focus ? 'focusII' : 'drill'}/>
            <span>{equipment?.drill ? itemName(equipment.equipped ? run.depths.focus ? 'focusII' : 'drill' : 'pick',language) : itemName('drill',language)}
              <strong>{equipment?.drill ? `${equipment.energy} / ${equipment.capacity}` : t('Locked','Gesperrt')}</strong></span><kbd>{label('tool')}</kbd>
          </button>
          <button type="button" className="dw-hud-tool" data-tool="winch" aria-pressed={run.autoRope}
            title={t(`Toggle rope feed (${label('winch')})`,`Seilvorschub umschalten (${label('winch')})`)}
            onClick={() => { send({command:'rope'}); canvas.current?.focus(); }}>
            <MaterialIcon id="winch"/><span>{t('Winch', 'Seilwinde')}<strong>{run.ropeMode ? t('Paused','Pausiert') : run.autoRope ? t('Feed on','Vorschub an') : t('Feed off','Vorschub aus')}</strong></span><kbd>{label('winch')}</kbd>
          </button>
          <button type="button" className="dw-hud-tool" data-tool="rope" aria-pressed={run.ropeMode}
            onClick={()=>{send({command:'rope-mode'});canvas.current?.focus();}}>
            <MaterialIcon id="winch"/><span>{t('Rope mode','Seilmodus')}</span><kbd>{label('ropeMode')}</kbd>
          </button>
        </div>
        <div className="dw-hud-actions">
        {run.expedition.calibrated && <button type="button" data-deepwell-map onClick={()=>setPanel('map')}>{t('Map','Karte')} <kbd>{label('map')}</kbd></button>}
        <button type="button" title={label('pause')} data-deepwell-pause onClick={() => setPanel('pause')}>{t('Pause', 'Pause')}</button></div>
      </header>
      <div className="dw-world" data-rope-mode={run.ropeMode} inert={panel !== null}>
        <canvas ref={canvas} tabIndex={0} aria-label={t('Mine, use the movement and digging controls below', 'Mine, nutze die Bewegungs- und Grabtasten unten')}
          aria-disabled={introPlaying} onContextMenu={event=>{if(run.ropeMode)event.preventDefault();}}
          onPointerMove={event=>{if(!introPlaying) point(event);}} onPointerDown={event => {
            if(introPlaying) return;
            if (run.ropeMode && (event.button === 0 || event.button === 2)) {
              event.preventDefault();
              event.currentTarget.focus();
              point(event);
              editRope(event.button === 0 ? 'rope-place' : 'rope-remove',event.clientX,event.clientY);
              return;
            }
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
        {goal && !(snapshot?.tutorialHidden && tutorialGoal) && <section className="dw-objective" aria-label={t('Current journal objective','Aktuelles Journalziel')}>
          <div className="dw-objective-head"><MaterialIcon id={goalIcon(run.goal)}/><div><h2>{goal.title}</h2><p>{goal.help}</p></div></div>
          {goal.progress && <div className="dw-goal-numbers"><progress value={goal.fraction} max={1} aria-label={goal.title}/><strong>{goal.progress}</strong></div>}
          <GoalChecklist run={run} language={language}/>
        </section>}
        {run.ropeMode && <aside className="dw-rope-guide" role="status">
          <strong>{t('Rope mode','Seilmodus')}</strong>
          <span>{t('Left click places · right click retracts','Linksklick legt aus · Rechtsklick zieht ein')} <kbd>{label('ropeRemove')}</kbd></span>
          {run.ropeAim && <small data-valid={!run.ropeAim.placeError || !run.ropeAim.removeError}>{run.ropeAim.placeError && run.ropeAim.removeError
            ? noticeText({revision:0,code:run.ropeAim.placeError === 'rope-present' ? run.ropeAim.removeError : run.ropeAim.placeError,item:null,amount:0},language)
            : run.ropeAim.placeError ? t('Can retract','Kann eingezogen werden') : t('Can place','Kann ausgelegt werden')}</small>}
        </aside>}
        {renderError && <p className="dw-render-error" role="alert">{t('The painted mine could not load. Return to the menu and reopen it.', 'Die gemalte Mine konnte nicht geladen werden. Öffne sie erneut über das Hauptmenü.')}</p>}
        {nearby !== null && panel === null && !run.ropeMode && <button type="button" className="dw-hover-site" onClick={() => openSite(nearby)}>
          <MaterialIcon id={typeof nearby === 'number' ? 'solar' : nearby.startsWith('plant:') ? nearby.slice(6)
            : nearby.startsWith('depot') ? depotIcons(Number(nearby.slice(5)),(run.expedition.restored & (1 << Number(nearby.slice(5)))) !== 0) : nearby}/>
          {siteText(nearby)} <NewBadge run={run} ids={nearby === 'furnace' ? ['furnace'] : nearby === 'depot3' ? ['lab'] : nearby === 'workshop' ? ['workshop','focus'] : []} language={language}/> <kbd>{label('interact')}</kbd>
        </button>}
        {run.industry.riding && <aside className="dw-lift-ride" role="status">
          <MaterialIcon id="lift"/>{run.industry.plantStatus.lift === 'power'
            ? t('Lift waiting for 3 kW','Lift wartet auf 3 kW') : t('Shaft lift in transit','Schachtlift unterwegs')}
        </aside>}
        {run.packUsed > 0 && <div className="dw-cargo" aria-label={t('Carried materials', 'Mitgeführte Materialien')}>
          {Object.entries(run.pack).map(([id, amount]) => <span key={id} title={itemName(id, language)} aria-label={`${amount} × ${itemName(id, language)}`}>
            <MaterialIcon id={id} /><b>{amount}</b></span>)}
        </div>}
      </div>
    </>}
    {introPlaying && <div className="dw-intro-tools">
      <button data-deepwell-intro-skip onClick={()=>{renderer.current?.skipIntro();send({command:'intro-end'});}}>
        {t('Skip intro','Intro überspringen')} <kbd>Esc</kbd></button>
    </div>}
    {panel && <div className="dw-backdrop">
      {panel === 'slots' && snapshot?.slots ? <ExpeditionSlots slots={snapshot.slots} language={language} starting={startingSlot} {...{send}} close={closePanel}/> :
        panel === 'map' && run && catalog ? <SurveyMap {...{run,catalog,terrain,language,send}} close={closePanel}/> :
        panel === 'operations' && run && catalog ? <OperationsPanel {...{run,catalog,language}} close={closePanel}/> :
        panel === 'finale' && run ? <Finale run={run} language={language} close={()=>send({command:'finale-seen'})}/> :
        panel === 'station' && run && catalog ? <DeepwellStation key={site} catalog={catalog} run={run} language={language} send={send} close={closePanel} site={site} /> :
        <section className="dw-dialog dw-panel" data-panel={panel} role="dialog" aria-modal="true" aria-labelledby="dw-dialog-title">
          <header className="dw-panel-head"><h2 id="dw-dialog-title">{({
            pause:t('Paused','Pausiert'), journal:t('Expedition journal','Expeditionsjournal'), settings:t('Settings','Einstellungen'),
            credits:t('Credits','Mitwirkende'),
            rescue:t('Emergency return','Notfall-Rückkehr'),
          })[panel === 'station' || panel === 'finale' || panel === 'slots' || panel === 'map' || panel === 'operations' ? 'pause' : panel]}</h2>
          <button type="button" onClick={() => {
            if (run && (panel === 'journal' || panel === 'settings' || panel === 'rescue')) setPanel('pause');
            else closePanel();
          }}>{panel === 'pause' ? t('Resume','Weiterspielen') : t('Back','Zurück')}</button></header>
          <div className="dw-scroll" tabIndex={0}><div className="dw-tab-page" key={panel}>
          {panel === 'pause' && <>
            <div className="dw-pause-actions">
            {run?.expedition.calibrated && <button onClick={()=>setPanel('map')}>{t('Expedition map','Expeditionskarte')} <kbd>{label('map')}</kbd></button>}
            {livePower && <button onClick={()=>setPanel('operations')}>{t('Operations overview','Betriebsübersicht')}</button>}
            <button type="button" onClick={() => setPanel('journal')}>{t('Expedition journal','Expeditionsjournal')} <kbd>{label('journal')}</kbd></button>
            <button type="button" onClick={() => setPanel('settings')}>{t('Settings','Einstellungen')}</button>
            <button type="button" onClick={() => send({command: 'save'})}>{t('Save now', 'Jetzt speichern')}</button>
            <button type="button" onClick={() => send({command: 'menu'})}>{t('Save & main menu', 'Speichern & Hauptmenü')}</button>
            <button type="button" data-deepwell-save-lobby onClick={lobby}>{t('Save & return to Lobby', 'Speichern & zur Lobby')}</button>
            <button type="button" className="dw-danger" onClick={() => setPanel('rescue')}>{t('Emergency return','Notfall-Rückkehr')}</button>
            </div>
          </>}
          {panel === 'journal' && run && catalog && <>
            {run.pin && <p className="dw-journal-pin"><MaterialIcon id="survey"/><strong>{run.pin.name}</strong> · {Math.max(0,run.pin.y+1)} m</p>}
            <ExpeditionJournal run={run} catalog={catalog} language={language} bindings={bindings}/>
          </>}
          {panel === 'settings' && <>
            <button type="button" aria-pressed={snapshot?.tutorialHidden} onClick={()=>send({command:'tutorial'})}>
              {snapshot?.tutorialHidden?t('Show tutorial hints','Tutorialhinweise einblenden'):t('Hide tutorial hints','Tutorialhinweise ausblenden')}</button>
            {run && <button type="button" aria-pressed={run.qol.shaftGuide} onClick={()=>send({command:'shaft-guide'})}>
              {run.qol.shaftGuide ? t('Hide shaft guide','Schachtmarkierung ausblenden') : t('Show shaft guide','Schachtmarkierung einblenden')}</button>}
            <p>{t('Deepwell uses the app language and motion preferences.', 'Deepwell übernimmt Sprache und Bewegungseinstellungen der App.')}</p>
            <button type="button" disabled={!snapshot || !soundEnabled || snapshot.status === 'invalid' || snapshot.status === 'unavailable'}
              aria-pressed={Boolean(snapshot?.muted)} onClick={() => send({command: 'mute'})}>
              {!soundEnabled ? t('Effects disabled globally', 'Effekte global ausgeschaltet') :
                snapshot?.muted ? t('Enable Deepwell effects', 'Deepwell-Effekte einschalten') : t('Mute Deepwell effects', 'Deepwell-Effekte ausschalten')}
            </button>
            <button type="button" onClick={() => lobbyCommand('lobby.settings.fullscreen')}>{t('Toggle fullscreen (F11)', 'Vollbild umschalten (F11)')}</button>
            <ControlsEditor language={language} bindings={bindings} notice={snapshot?.controlsNotice ?? null} ready={Boolean(snapshot)} send={send}/>
          </>}
          {panel === 'credits' && <>
            <p>{t('A mining game by The Midnight Club contributors. Original painted environment, objects and miner by OpenAI ImageGen. Synthesized sound effects.', 'Ein Bergbauspiel der Mitwirkenden von The Midnight Club. Eigenständige gemalte Umgebung, Objekte und Bergarbeiter aus OpenAI ImageGen. Synthetisierte Klangeffekte.')}</p>
          </>}
          {panel === 'rescue' && <>
            <p>{t('The station winch brings you up with your cargo. Use installed ropes for regular trips.', 'Die Stationswinde holt dich samt Fracht hoch. Nutze ausgelegte Seile für reguläre Fahrten.')}</p>
            {run && run.rescueDepot >= 0 && <button type="button" className="dw-primary" onClick={() => { send({command:'rescue'}); closePanel(); }}>
              {t('Return to repaired station','Zur reparierten Station')}</button>}
            <button type="button" onClick={() => { send({command: 'rescue-surface'}); closePanel(); }}>{t('Return to surface', 'Zur Oberfläche')}</button>
          </>}
          </div></div>
        </section>}
    </div>}
    {unlock && panel !== 'finale' && <UnlockCard id={unlock} language={language}/>}
    <div className="dw-toasts" role="status">
      {connectionLost && <div className="dw-status">{t('Connection to the local game timed out.', 'Zeitüberschreitung beim lokalen Spiel.')} <button type="button" onClick={recover}>{t('Reconnect', 'Neu verbinden')}</button></div>}
      {snapshot?.saveFailed && <div className="dw-status">{t('Unable to save. Check the profile drive and retry.', 'Speichern fehlgeschlagen. Prüfe das Profil-Laufwerk und versuche es erneut.')}</div>}
      {saved && <div className="dw-status">{t('Mine saved.', 'Mine gespeichert.')}</div>}
      {completedGoal && <div className="dw-status" key={completedGoal}>{t('Objective complete','Ziel erreicht')} · {journalEntry(completedGoal,language,bindings)[0]}</div>}
      {notice && noticeText(notice, language) && <div className="dw-status" key={notice.revision}>{noticeText(notice, language)}</div>}
    </div>
  </main>;
}
