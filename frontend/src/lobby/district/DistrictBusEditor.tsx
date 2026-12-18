import {BUS_COLORS,MAX_BUS_LINES,MAX_BUS_STOPS,resolveBusRoute} from './districtBus';
import type {BusDefinition,BusLine,ResolvedBusRoute,busTopology} from './districtBus';
import type {World} from './districtEconomy';
import {cellKey,roadElevation} from './districtModel';
import {foundation,roadHeight} from './districtTerrain';
import {projectCell} from './districtMotion';
import type {View} from './districtMotion';
import type {Cell} from './districtModel';

type Topology=ReturnType<typeof busTopology>;
type Language='en'|'de';
type EditorProps={language:Language;mode:'auto'|'manual';definitions:readonly BusDefinition[];active:readonly BusLine[];assignedRiders:number;topology:Topology;draft:BusDefinition|null;selected:string|null;onDraft:(d:BusDefinition|null)=>void;onNew:()=>void;onEdit:(d:BusDefinition)=>void;onSave:()=>void;onDelete:(id:string)=>void;onMode:(mode:'auto'|'manual')=>void;onClose:()=>void;onFocus:(key:string)=>void;error:string};
export function DistrictBusEditor({language,mode,definitions,active,assignedRiders,topology,draft,selected,onDraft,onNew,onEdit,onSave,onDelete,onMode,onClose,onFocus,error}:EditorProps){
 const t=(en:string,de:string)=>language==='de'?de:en,route=draft?resolveBusRoute(topology,draft.stops):null;
 const reason=(r:ResolvedBusRoute)=>r.reason==='missing'?t('A stop is missing','Eine Haltestelle fehlt'):r.reason==='access'?t('A stop has no road access','Eine Haltestelle hat keinen Straßenanschluss'):r.reason==='disconnected'?t('No continuous road route','Keine durchgängige Straßenverbindung'):r.reason==='length'?t('Route is too long','Strecke ist zu lang'):t('Select at least two stops','Mindestens zwei Haltestellen wählen');
 const name=(key:string)=>{const s=topology.stops.get(key);return (s?.lot.kind==='landmark-bus-exchange'?t('Central Bus Exchange','Zentraler Busbahnhof'):s?t('Stop','Haltestelle'):t('Missing stop','Fehlende Haltestelle'))+' · '+key.replace(':',' / ');};
 const move=(i:number,dir:number)=>{if(!draft||i+dir<0||i+dir>=draft.stops.length)return;const stops=[...draft.stops];[stops[i],stops[i+dir]]=[stops[i+dir],stops[i]];onDraft({...draft,stops});};
 const hasDuplicate=!!draft&&definitions.some(d=>d.id!==draft.id&&(d.stops.join('>')===draft.stops.join('>')||[...d.stops].reverse().join('>')===draft.stops.join('>')));
 return <aside className="district-bus-editor" aria-label={t('Public transport editor','ÖPNV-Linienplaner')}>
  <header><div><small>{t('PUBLIC TRANSPORT','ÖFFENTLICHER NAHVERKEHR')}</small><h2>{t('Bus network','Busnetz')}</h2></div><button type="button" className="district-bus-close" aria-label={t('Close bus editor','Linienplaner schließen')} onClick={onClose}>×</button></header>
  <div className="district-bus-summary"><div><small>{t('Active lines','Aktive Linien')}</small><strong>{active.length}</strong></div><div><small>{t('Stops','Haltestellen')}</small><strong>{topology.stops.size}</strong></div><div><small>{t('Assigned riders','Zugewiesene Fahrgäste')}</small><strong>{assignedRiders}</strong></div></div>
  <div className="district-bus-mode" role="group" aria-label={t('Dispatch mode','Linienmodus')}><button type="button" aria-pressed={mode==='auto'} onClick={()=>onMode('auto')}>{t('Automatic','Automatisch')}</button><button type="button" aria-pressed={mode==='manual'} onClick={()=>onMode('manual')}>{t('Manual','Manuell')}</button></div>
  <p className="district-bus-hint">{mode==='auto'?t('Automatic routes remain active until you switch to manual operation or save a route. Existing routes can be adopted.','Automatische Linien bleiben aktiv, bis du auf manuell umstellst oder eine Linie speicherst. Bestehende Linien können übernommen werden.'):t('Your saved routes run in both directions and automatically revalidate after road changes.','Deine gespeicherten Linien fahren in beide Richtungen und werden nach Straßenänderungen erneut geprüft.')}</p>
  {!draft?<><div className="district-bus-section"><strong>{t('Lines','Linien')} · {definitions.length}/{MAX_BUS_LINES}</strong><button type="button" className="district-bus-primary" disabled={definitions.length>=MAX_BUS_LINES||topology.stops.size<2} onClick={onNew}>+ {t('New line','Neue Linie')}</button></div>
   {selected&&<p className="district-bus-selection">{name(selected)}</p>}
   <div className="district-bus-list">{definitions.length===0?<p className="district-bus-hint">{t('Select a stop on the map and create your first line.','Wähle eine Haltestelle auf der Karte und erstelle deine erste Linie.')}</p>:definitions.map(d=>{const r=resolveBusRoute(topology,d.stops),running=mode==='manual'?active.find(l=>l.key===d.id):active.find(l=>(l.stops??[l.from,l.to]).map(cellKey).join('>')===d.stops.join('>'));return <button type="button" className="district-bus-line" key={d.id} onClick={()=>onEdit(d)} data-invalid={!r.valid}><i style={{background:d.color}}/><span><b>{d.name}</b><small>{d.stops.length} {t('stops','Haltestellen')} · {!r.valid?reason(r):!d.enabled?t('Paused','Pausiert'):running?t('Active','Aktiv'):mode==='manual'?t('Waiting for vehicle budget','Wartet auf Fahrzeugbudget'):t('Saved / automatic','Gespeichert / automatisch')}</small></span><b>→</b></button>;})}</div>
  </>:<><div className="district-bus-section"><strong>{t('Edit line','Linie bearbeiten')}</strong><button type="button" onClick={()=>onDraft(null)}>{t('Cancel','Abbrechen')}</button></div>
   <label className="district-bus-field">{t('Line name','Linienname')}<input maxLength={32} value={draft.name} onChange={e=>onDraft({...draft,name:e.target.value})}/></label>
   <div className="district-bus-colors" role="group" aria-label={t('Line color','Linienfarbe')}>{BUS_COLORS.map(color=><button type="button" key={color} style={{background:color}} aria-label={color} aria-pressed={draft.color===color} onClick={()=>onDraft({...draft,color})}/>)}</div>
   <label className="district-bus-toggle"><input type="checkbox" checked={draft.enabled} onChange={e=>onDraft({...draft,enabled:e.target.checked})}/>{t('Line enabled','Linie in Betrieb')}</label>
   <div className="district-bus-section"><strong>{t('Stop order','Haltestellenfolge')} · {draft.stops.length}/{MAX_BUS_STOPS}</strong><button type="button" disabled={draft.stops.length===0} onClick={()=>onDraft({...draft,stops:[]})}>{t('Clear','Leeren')}</button></div>
   <p className="district-bus-hint">{t('Click highlighted stops on the map to add them in order. The dashed path follows the actual streets.','Klicke hervorgehobene Haltestellen auf der Karte in der gewünschten Reihenfolge an. Die gestrichelte Strecke folgt den tatsächlichen Straßen.')}</p>
   <div className="district-bus-stops">{draft.stops.map((k,i)=><div key={k} data-invalid={!topology.stops.get(k)?.roads.length}><span className="district-bus-number" style={{background:draft.color}}>{i+1}</span><button type="button" className="district-bus-stop-name" onClick={()=>onFocus(k)}>{name(k)}</button><button type="button" disabled={i===0} aria-label={t('Move up','Nach oben')} onClick={()=>move(i,-1)}>↑</button><button type="button" disabled={i===draft.stops.length-1} aria-label={t('Move down','Nach unten')} onClick={()=>move(i,1)}>↓</button><button type="button" aria-label={t('Remove stop','Haltestelle entfernen')} onClick={()=>onDraft({...draft,stops:draft.stops.filter(s=>s!==k)})}>×</button></div>)}</div>
   <div className="district-bus-validity" data-valid={route?.valid&&!hasDuplicate}>{hasDuplicate?t('This route already exists','Diese Strecke existiert bereits'):route?.valid?t('Valid route · ','Gültige Strecke · ')+(route.route.length-1)+' '+t('road tiles','Straßenfelder'):route?reason(route):''}</div>
   {error&&<p role="alert" className="district-bus-error">{error}</p>}
   <div className="district-bus-actions">{definitions.some(d=>d.id===draft.id)&&<button type="button" className="district-bus-danger" onClick={()=>onDelete(draft.id)}>{t('Delete line','Linie löschen')}</button>}<button type="button" className="district-bus-primary" disabled={!route?.valid||hasDuplicate||!draft.name.trim()} onClick={onSave}>{t('Save route','Linie speichern')}</button></div>
  </>}
  <footer><span><i/> {t('Connected stop','Angebundene Haltestelle')}</span><span><i data-invalid="true"/> {t('No connection','Keine Verbindung')}</span></footer>
 </aside>;
}
export type BusMapHit={key:string;x:number;y:number};
const mapFrames=new WeakMap<HTMLCanvasElement,{key:string;topology:Topology;active:readonly BusLine[];draft:BusDefinition|null;selected:string|null;hits:BusMapHit[]}>();
export function drawBusMap(canvas:HTMLCanvasElement,w:World,view:View,width:number,height:number,scale:number,topology:Topology,active:readonly BusLine[],draft:BusDefinition|null,selected:string|null):BusMapHit[]{
 const ratio=Math.min(2,window.devicePixelRatio||1),cw=Math.round(width*ratio),ch=Math.round(height*ratio);
 const key=[w.seed,w.size,w.legacySize,width,height,ratio,view.turn,view.zoom,view.panX,view.panY].join(':');
 const old=mapFrames.get(canvas);if(canvas.width===cw&&canvas.height===ch&&old?.key===key&&old.topology===topology&&old.active===active&&old.draft===draft&&old.selected===selected)return old.hits;
 if(canvas.width!==cw||canvas.height!==ch){canvas.width=cw;canvas.height=ch;}
 const ctx=canvas.getContext('2d');if(!ctx)return [];
 ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,width,height);ctx.fillStyle='rgba(8,19,29,.19)';ctx.fillRect(0,0,width,height);
 const point=(cell:Cell,h:number)=>{const p=projectCell(cell,w.size,width,height,scale,view);return {x:p.x,y:p.y-h*.866*scale};};
 const points=new Map<string,{x:number;y:number}>();
 const roadPoint=(key:string)=>{const previous=points.get(key);if(previous)return previous;const r=topology.graph.roads.get(key);if(!r)return null;const p=point(r.cell,roadHeight(w,r.cell.x,r.cell.z)+roadElevation(r.cell)+.085);points.set(key,p);return p;};
 const drawRoute=(path:readonly string[],color:string,selected=false)=>{
  if(path.length<2)return;ctx.beginPath();let started=false;for(const k of path){const p=roadPoint(k);if(!p){started=false;continue;}if(started)ctx.lineTo(p.x,p.y);else{ctx.moveTo(p.x,p.y);started=true;}}
  ctx.lineJoin='round';ctx.lineCap='round';ctx.setLineDash([]);ctx.strokeStyle=selected?'rgba(5,15,23,.9)':'rgba(5,15,23,.55)';ctx.lineWidth=selected?7:4;ctx.stroke();
  ctx.strokeStyle=color;ctx.globalAlpha=selected?1:.75;ctx.lineWidth=selected?3.5:2.4;ctx.setLineDash(selected?[9,6]:[6,5]);ctx.stroke();ctx.setLineDash([]);ctx.globalAlpha=1;
 };
 active.forEach((l,i)=>drawRoute(l.route,l.color??BUS_COLORS[i%BUS_COLORS.length]));
 if(draft){for(let n=draft.stops.length;n>=2;n--){const r=resolveBusRoute(topology,draft.stops.slice(0,n));if(r.valid){drawRoute(r.route,draft.color,true);break;}}}
 const last=draft?.stops[draft.stops.length-1],prev=last?topology.stops.get(last):null,components=new Set(prev?.roads.map(k=>topology.graph.roads.get(k)?.component)??[]),indices=new Map(draft?.stops.map((k,i)=>[k,i+1])??[]);
 const hits:BusMapHit[]=[];
 for(const [key,stop] of topology.stops){const p=point(stop.lot,foundation(w,stop.lot.x,stop.lot.z)+.09);if(p.x< -20||p.y< -20||p.x>width+20||p.y>height+20)continue;
  const index=indices.get(key),highlight=key===selected||index!==undefined,connected=stop.roads.length>0&&(!prev||stop.roads.some(k=>components.has(topology.graph.roads.get(k)?.component))),color=highlight?draft?.color??'#6ee7d9':connected?'#5ad8d0':'#ee837c',radius=highlight?12:9;
  ctx.beginPath();ctx.arc(p.x,p.y,radius+2,0,Math.PI*2);ctx.fillStyle='rgba(6,19,28,.91)';ctx.fill();
  ctx.beginPath();ctx.arc(p.x,p.y,radius,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();ctx.strokeStyle='#e2f6f7';ctx.lineWidth=highlight?2:1;ctx.stroke();
  ctx.fillStyle='#10242e';ctx.font='bold '+(highlight?12:10)+'px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(index!==undefined?String(index):stop.lot.kind==='landmark-bus-exchange'?'H':'B',p.x,p.y+.5);
  hits.push({key,x:p.x,y:p.y});
 }
 mapFrames.set(canvas,{key,topology,active,draft,selected,hits});return hits;
}
