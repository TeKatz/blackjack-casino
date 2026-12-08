import {useEffect,useState} from 'react';
import {areaSizes,type AreaId} from './valleyMaps';
import {validateCutscenes,type Cutscene,type SceneAction,type SceneTrigger} from './valleyCutscenes';
import type {Workspace} from './valleyAssets';
import type {WorkspaceChange} from './valleyAssetTools';

const defaultAction=(kind:SceneAction['kind'],tile:{x:number;z:number}):SceneAction=>{
 switch(kind){
  case 'text':return {kind,speaker:'Mara',en:'Hello!',de:'Hallo!'};
  case 'wait':return {kind,ms:1000};
  case 'camera':return {kind,...tile,ms:1200};
  case 'fade':return {kind,opacity:100,ms:500};
  case 'actor':return {kind,actor:'mara',...tile,ms:1000};
 }
};
export function ValleyCutsceneEditor({language,workspace,change,area,tile,preview,playing}:{language:'de'|'en';workspace:Workspace;change:WorkspaceChange;area:AreaId;tile:{x:number;z:number};preview:(s:Cutscene)=>void;playing:boolean}){
 const tr=(en:string,de:string)=>language==='de'?de:en;
 const scenes=workspace.cutscenes??[];
 const [selected,setSelected]=useState(''),[draft,setDraft]=useState<Cutscene|null>(null),[error,setError]=useState('');
 const source=scenes.find(s=>s.id===selected);
 useEffect(()=>{setDraft(source?structuredClone(source):null);setError('');},[selected,source]);
 function choose(id:string){setSelected(id);setDraft(scenes.find(s=>s.id===id)??null);setError('');}
 function create(){
  const s:Cutscene={id:'scene-'+crypto.randomUUID().slice(0,8),name:tr('New cutscene','Neue Cutscene'),area,enabled:false,once:true,trigger:{kind:'tile',...tile},actions:[defaultAction('text',tile)]};
  if(change(w=>({...w,cutscenes:[...(w.cutscenes??[]),s]})))choose(s.id);
 }
 function patch(p:Partial<Cutscene>){setDraft(d=>d?{...d,...p}:d);}
 function action(i:number,a:SceneAction){if(draft)patch({actions:draft.actions.map((old,j)=>j===i?a:old)});}
 function move(i:number,to:number){if(!draft||to<0||to>=draft.actions.length)return;const next=[...draft.actions];next.splice(to,0,next.splice(i,1)[0]);patch({actions:next});}
 function checked(){try{const s=validateCutscenes([draft])[0];setError('');return s;}catch(e){setError(e instanceof Error?e.message:String(e));return null;}}
 function save(){const s=checked();if(s&&change(w=>({...w,cutscenes:(w.cutscenes??[]).map(old=>old.id===s.id?s:old)})))setDraft(s);}
 function remove(){if(!draft)return;if(change(w=>({...w,cutscenes:(w.cutscenes??[]).filter(s=>s.id!==draft.id)})))choose('');}
 const labels:Record<SceneAction['kind'],string>={text:tr('Text / dialogue','Text / Dialog'),wait:tr('Wait','Warten'),camera:tr('Camera move','Kamerafahrt'),fade:tr('Fade','Überblendung'),actor:tr('NPC move (visual)','NPC bewegen (visuell)')};
 const [width,height]=areaSizes[draft?.area??area];
 const coordinate=(n:number,max:number)=>Math.max(0,Math.min(max-1,Math.trunc(n)||0));
 const numberField=(label:string,value:number,max:number,onChange:(n:number)=>void)=><label>{label}<input type="number" min={0} max={max} value={value} onChange={e=>onChange(Math.max(0,Math.min(max,Math.trunc(Number(e.target.value))||0)))}/></label>;
 const sameArea=area===draft?.area;
 return <div className="valley-cutscene-editor" data-valley-cutscene-editor>
  <h3>Cutscenes</h3><p>{tr('Choose a trigger, arrange actions and test in the current area. New scenes are disabled until enabled.','Trigger wählen, Aktionen anordnen und im aktuellen Gebiet testen. Neue Szenen sind zunächst deaktiviert.')}</p>
  <div className="valley-lab-actions"><select aria-label="Cutscene" disabled={playing} value={selected} onChange={e=>choose(e.target.value)}><option value="">{tr('Select scene','Szene auswählen')}</option>{scenes.map(s=><option key={s.id} value={s.id}>{s.name}{s.enabled?'':' · off'}</option>)}</select><button data-valley-new-scene disabled={scenes.length>=32||playing} onClick={create}>+ {tr('New','Neu')}</button></div>
  {draft&&<fieldset disabled={playing}>
   <label>{tr('Name','Name')}<input maxLength={80} value={draft.name} onChange={e=>patch({name:e.target.value})}/></label>
   <label className="valley-lab-check"><input type="checkbox" checked={draft.enabled} onChange={e=>patch({enabled:e.target.checked})}/>{tr('Enabled in game','Im Spiel aktiv')}</label>
   <label className="valley-lab-check"><input type="checkbox" checked={draft.once} onChange={e=>patch({once:e.target.checked})}/>{tr('Once per loaded game session','Einmal pro geladener Spielsitzung')}</label>
   <div className="valley-scene-fields"><label>{tr('Area','Gebiet')}<select value={draft.area} onChange={e=>{const next=e.target.value as AreaId,[w,h]=areaSizes[next];const fix=<T extends {x:number;z:number}>(p:T):T=>({...p,x:coordinate(p.x,w),z:coordinate(p.z,h)});patch({area:next,trigger:draft.trigger.kind==='enter'?draft.trigger:fix(draft.trigger),actions:draft.actions.map(a=>'x'in a?fix(a):a)});}}>{Object.keys(areaSizes).map(a=><option key={a}>{a}</option>)}</select></label>
   <label>Trigger<select value={draft.trigger.kind} onChange={e=>{const kind=e.target.value as SceneTrigger['kind'];patch({trigger:kind==='enter'?{kind}:{kind,x:coordinate(tile.x,width),z:coordinate(tile.z,height)}});}}><option value="enter">{tr('Enter area','Gebiet betreten')}</option><option value="tile">{tr('Step on tile','Feld betreten')}</option><option value="interact">{tr('Interact with tile','Feld ansprechen (E/Klick)')}</option></select></label></div>
   {draft.trigger.kind!=='enter'&&<><div className="valley-scene-fields">{numberField('X',draft.trigger.x,width-1,x=>patch({trigger:{...draft.trigger,x} as SceneTrigger}))}{numberField('Z',draft.trigger.z,height-1,z=>patch({trigger:{...draft.trigger,z} as SceneTrigger}))}</div><button disabled={!sameArea} onClick={()=>patch({trigger:{...draft.trigger,...tile} as SceneTrigger})}>{tr('Use current player tile','Aktuelles Spielerfeld übernehmen')}</button></>}
   <h3>{tr('Action sequence','Aktionsfolge')} · {draft.actions.length}/16</h3>
   {draft.actions.map((a,i)=><div className="valley-scene-action" key={i}>
    <div className="valley-lab-actions"><strong>{i+1}.</strong><select aria-label={tr('Action type','Aktionstyp')} value={a.kind} onChange={e=>action(i,defaultAction(e.target.value as SceneAction['kind'],{x:coordinate(tile.x,width),z:coordinate(tile.z,height)}))}>{Object.entries(labels).map(([k,label])=><option key={k} value={k}>{label}</option>)}</select><button disabled={i===0} onClick={()=>move(i,i-1)}>↑</button><button disabled={i===draft.actions.length-1} onClick={()=>move(i,i+1)}>↓</button><button disabled={draft.actions.length===1} onClick={()=>patch({actions:draft.actions.filter((_,j)=>j!==i)})}>×</button></div>
    {a.kind==='text'?<><label>{tr('Speaker','Sprecher')}<input value={a.speaker} maxLength={48} onChange={e=>action(i,{...a,speaker:e.target.value})}/></label><label>DE<textarea maxLength={500} value={a.de} onChange={e=>action(i,{...a,de:e.target.value})}/></label><label>EN<textarea maxLength={500} value={a.en} onChange={e=>action(i,{...a,en:e.target.value})}/></label></>:<>
    {numberField(tr('Duration (ms)','Dauer (ms)'),a.ms,10000,ms=>action(i,{...a,ms}))}
    {a.kind==='fade'&&numberField(tr('Darkness (%)','Abdunklung (%)'),a.opacity,100,opacity=>action(i,{...a,opacity}))}
    {'x'in a&&<div className="valley-scene-fields">{numberField('X',a.x,width-1,x=>action(i,{...a,x}))}{numberField('Z',a.z,height-1,z=>action(i,{...a,z}))}</div>}
    {a.kind==='actor'&&<label>NPC ID<input maxLength={40} value={a.actor} onChange={e=>action(i,{...a,actor:e.target.value})}/></label>}
    </>}
   </div>)}
   <div className="valley-lab-actions"><button disabled={draft.actions.length>=16} onClick={()=>patch({actions:[...draft.actions,defaultAction('text',tile)]})}>+ {tr('Action','Aktion')}</button><button data-valley-save-scene onClick={save}>{tr('Save scene','Szene speichern')}</button><button data-valley-preview-scene disabled={!sameArea} onClick={()=>{const s=checked();if(s)preview(s);}}>{tr('Preview','Vorschau')}</button></div>
   <small>{tr('Preview does not change saves or mark scenes as seen. Camera and NPC poses are restored afterward.','Die Vorschau verändert keine Spielstände und markiert keine Szene als gesehen. Kamera und NPC-Positionen werden danach wiederhergestellt.')}</small>
   <button onClick={remove}>{tr('Delete scene','Szene löschen')}</button>
  </fieldset>}
  {error&&<p role="alert">{error}</p>}
 </div>;
}
