import {useState} from 'react';
import type {DeepwellCommand, Language} from './protocol';

const names = {
  map:['Expedition map','Expeditionskarte'],
  ropeMode:['Rope mode','Seilmodus'], ropeRemove:['Retract marked rope','Markiertes Seil einziehen'],
  left: ['Walk left', 'Nach links laufen'], right: ['Walk right', 'Nach rechts laufen'],
  up: ['Climb up / aim up', 'Hochklettern / nach oben zielen'], down: ['Climb down / aim down', 'Hinabklettern / nach unten zielen'],
  jump: ['Jump', 'Springen'], dig: ['Dig / drill', 'Graben / bohren'], winch: ['Toggle winch feed', 'Seilvorschub umschalten'],
  interact: ['Interact', 'Interagieren'], tool: ['Swap tools', 'Werkzeug wechseln'], journal: ['Journal', 'Journal'], pause: ['Pause / close menu', 'Pause / Menü schließen'],
} as const;
export type Action = keyof typeof names;
export type Bindings = Record<Action, string>;
export const defaults: Bindings = {
  left:'a', right:'d', up:'w', down:'s', jump:'space', dig:'e', winch:'r', interact:'f', tool:'l', journal:'j', pause:'escape', ropeMode:'t', ropeRemove:'g', map:'m',
};
const actions = Object.keys(names) as Action[];
const arrows: Partial<Record<Action, string>> = {left:'arrowleft',right:'arrowright',up:'arrowup',down:'arrowdown'};

export function readBindings(value: unknown): value is Bindings {
  if (typeof value !== 'object' || value === null) return false;
  const entries = actions.map(action => (value as Record<string, unknown>)[action]);
  return entries.every(key => typeof key === 'string' && key.length > 0 && key.length <= 12)
    && new Set(entries).size === actions.length;
}

export function keyName(key: string, language: Language) {
  if (key === 'space') return language === 'de' ? 'Leertaste' : 'Space';
  if (key === 'escape') return 'Esc';
  const glyph = {arrowleft:'←',arrowright:'→',arrowup:'↑',arrowdown:'↓'};
  return glyph[key as keyof typeof glyph] ?? key.toUpperCase();
}
export const normalizeKey = (key: string) => key === ' ' ? 'space' : key.toLowerCase();
export function keyAction(key: string, bindings: Bindings) {
  return actions.find(action => bindings[action] === key)
    ?? actions.find(action => bindings[action] === defaults[action] && arrows[action] === key);
}

export function ControlsEditor({language, bindings, notice, ready, send}: {
  language: Language; bindings: Bindings; notice: string | null; ready: boolean; send: (action: DeepwellCommand) => void;
}) {
  const [capture, setCapture] = useState<Action | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const t = (en: string, de: string) => language === 'de' ? de : en;
  const confirmations: Record<string,string> = {
    'keys-saved': t('Bindings saved for this profile.', 'Tasten für dieses Profil gespeichert.'),
    'invalid-key': t('Choose a letter, number, punctuation, arrow, Space or Esc.', 'Wähle Buchstaben, Zahl, Satzzeichen, Pfeiltaste, Leertaste oder Esc.'),
    'key-conflict': t('This key is already assigned to another action.', 'Diese Taste ist bereits anders belegt.'),
    'keys-write-failed': t('Bindings could not be saved.', 'Tastenbelegung konnte nicht gespeichert werden.'),
  };
  return <section className="dw-controls-editor">
    <h3>{t('Controls', 'Steuerung')}</h3>
    <p>{t('Select an action and press its new key. Hold the left mouse button to aim and dig. Unassigned arrow keys also work with default movement bindings.',
      'Wähle eine Aktion und drücke die neue Taste. Halte die linke Maustaste zum Zielen und Graben. Freie Pfeiltasten funktionieren bei Standard-Bewegungstasten zusätzlich.')}</p>
    <div className="dw-bindings">{actions.map(action => <div className="dw-binding" key={action}>
      <span>{names[action][language === 'de' ? 1 : 0]}</span>
      <button type="button" data-binding={action} aria-pressed={capture === action} disabled={!ready}
        aria-label={names[action][language === 'de' ? 1 : 0]}
        onBlur={() => setCapture(current => current === action ? null : current)}
        onClick={() => {setMessage(null);setCapture(action);}}
        onKeyDown={event => {
          if (capture !== action || event.key === 'Tab' || event.altKey || event.ctrlKey || event.metaKey || event.repeat) return;
          event.preventDefault();
          event.stopPropagation();
          const key = normalizeKey(event.key);
          const conflict = actions.find(other => other !== action && bindings[other] === key);
          if (conflict) {
            setMessage(t(`Already used for ${names[conflict][0]}.`, `Bereits für „${names[conflict][1]}“ belegt.`));
            return;
          }
          send({command:'bind', item:action, key});
          setCapture(null);
        }}>{capture === action ? t('Press a key…','Taste drücken…') : <kbd>{keyName(bindings[action],language)}</kbd>}</button>
    </div>)}</div>
    <div className="dw-control-result">
      <p role="status">{message ?? (notice ? confirmations[notice] : '')}</p>
      <button type="button" disabled={!ready} onClick={() => {setCapture(null);setMessage(null);send({command:'reset-controls'});}}>
        {t('Restore default keys','Standardtasten wiederherstellen')}
      </button>
    </div>
  </section>;
}
