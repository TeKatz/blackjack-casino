import {useState} from 'react';
import {Icon} from './GambitArt';

export type JourneyNode={id:number;act:number;room:number;lane:number;kind:string;next:number[]};
export type JourneyMap={nodes:JourneyNode[];trail:number[];reachable:number[];start:number};
type JourneyRun={story?:boolean;act:number;room:number;phase:string;path:string[];routes:string[];worldVersion?:number};
type Language='en'|'de';
const names=[['Velvet Catacombs','Samtkatakomben'],['Gilded Ruins','Goldruinen'],['Astral Court','Astralhof']];
const kinds:Record<string,[string,string,string,string,string]>={battle:['Battle','Kampf','blade','Fight for cards & gold','Kampf um Karten & Gold'],elite:['Elite','Elite','crown','Harder fight · relic','Schwerer Kampf · Relikt'],shop:['Merchant','Händler','coin','Cards, equipment and services','Karten, Ausrüstung und Dienste'],rest:['Campfire','Lagerfeuer','flame','Heal or upgrade','Heilen oder verbessern'],event:['Mystery','Ereignis','eye','An uncertain encounter','Eine ungewisse Begegnung'],boss:['Boss','Boss','crown','Act guardian','Aktwächter'],cache:['Vault','Gewölbe','coin','Gold or relic','Gold oder Relikt'],shrine:['Shrine','Schrein','heart','Healing or blessing','Heilung oder Segen'],forge:['Forge','Schmiede','spark','Upgrade cards','Karten verbessern'],blackmarket:['Black market','Schwarzmarkt','coin','Rare cards and discounted equipment','Seltene Karten und günstige Ausrüstung'],rift:['Rift','Riss','eye','Optional danger','Optionale Gefahr']};
const coords=(n:JourneyNode)=>({x:(n.room-.5)*100,y:(n.lane+.5)*100});

export function journeyStates(map:JourneyMap,act:number){
 const seen=new Set(map.trail),reachable=new Set(map.reachable),possible=new Set<number>();
 const byId=new Map(map.nodes.map(n=>[n.id,n]));
 const last=map.trail.at(-1),seeds=map.reachable.length?map.reachable:last!==undefined?byId.get(last)?.next??[]:map.nodes.filter(n=>Math.floor(n.id/3)===map.start).map(n=>n.id);
 const queue=[...seeds];
 while(queue.length){const id=queue.pop()!;if(possible.has(id))continue;possible.add(id);queue.push(...(byId.get(id)?.next??[]));}
 return new Map(map.nodes.filter(n=>n.act===act).map(n=>[n.id,seen.has(n.id)?'visited':reachable.has(n.id)?'reachable':possible.has(n.id)?'future':'locked']));
}

export function GambitJourney({run,map,language,pending=false,onChoose}:{run:JourneyRun;map?:JourneyMap|null;language:Language;pending?:boolean;onChoose?:(id:number)=>void}){
 const [act,setAct]=useState(run.act),de=language==='de',tr=(en:string,ger:string)=>de?ger:en;
 const label=(k:string)=>kinds[k]?.[de?1:0]??k;
 const nodes=map?.nodes.filter(n=>n.act===act)??[],byId=new Map(nodes.map(n=>[n.id,n]));
 const state=map?journeyStates(map,act):new Map<number,string>();
 const depth=run.story?(act===3?3:4):(run.worldVersion??0)>=1?8:6;
 const visited=map?.trail??[],historic=run.path.slice((act-1)*depth,Math.min(act*depth,map?.start??run.path.length));
 const live=act===run.act&&run.phase==='route'&&!!onChoose;
 return <section className="gambit-journey" aria-label={tr('Journey map','Reisekarte')}>
  <header className="gambit-journey-head"><div><small>{tr('THE JOURNEY','DIE REISE')}</small><h3>{names[act-1][de?1:0]}</h3><p>{live?tr('Choose a connected room. Future branches are visible.','Wähle einen verbundenen Raum. Kommende Abzweigungen sind sichtbar.'):tr('Explore the route and plan ahead.','Erkunde die Route und plane voraus.')}</p></div><nav aria-label={tr('Acts','Akte')}>{names.map((a,i)=><button type="button" key={i} aria-pressed={act===i+1} onClick={()=>setAct(i+1)}>{tr('Act','Akt')} {i+1}{run.act===i+1?' •':''}</button>)}</nav></header>
  {historic.length>0&&<div className="gambit-journey-history"><small>{tr('Previously travelled','Bereits bereist')}</small>{historic.map((k,i)=><span key={i}>{i+1}. {label(k)}</span>)}</div>}
  {nodes.length>0?<div className="gambit-journey-scroll"><div className="gambit-journey-board" data-act={act} data-depth={depth} style={{minWidth:depth===8?900:680}}>
   <div className="gambit-journey-depths" style={{gridTemplateColumns:`repeat(${depth},1fr)`}}>{Array.from({length:depth},(_,i)=><span key={i}>{i===depth-1?tr('GUARDIAN','WÄCHTER'):tr('ROOM','RAUM')+' '+(i+1)}</span>)}</div>
   <div className="gambit-journey-field">
    <svg className="gambit-journey-edges" viewBox={`0 0 ${depth*100} 300`} preserveAspectRatio="none" aria-hidden="true">{nodes.flatMap(n=>n.next.map(id=>{const target=byId.get(id);if(!target)return null;const a=coords(n),b=coords(target),i=visited.indexOf(n.id),used=i>=0&&visited[i+1]===id,active=state.get(id)==='reachable'&&(i===visited.length-1||n.id===visited.at(-1));return <path key={n.id+'-'+id} d={`M${a.x} ${a.y} C${a.x+42} ${a.y},${b.x-42} ${b.y},${b.x} ${b.y}`} className={used?'travelled':active?'available':'branch'}/>;}))}</svg>
    {nodes.map(n=>{const c=coords(n),status=state.get(n.id)??'locked',enabled=live&&status==='reachable'&&!pending,current=visited.at(-1)===n.id&&run.act===act,detail=kinds[n.kind]?.[de?4:3]??'';return <button type="button" key={n.id} data-node-id={n.id} data-node-status={status} className={'gambit-journey-node '+status+' kind-'+n.kind+(current?' current':'')} style={{left:c.x/depth+'%',top:c.y/3+'%'}} disabled={!enabled} aria-current={current?'step':undefined} title={detail} aria-label={tr('Room','Raum')+' '+n.room+' · '+label(n.kind)+' · '+(status==='reachable'?tr('Available','Erreichbar'):status==='visited'?tr('Visited','Besucht'):status==='future'?tr('Future','Später'):tr('Unavailable','Nicht erreichbar'))} onClick={()=>onChoose?.(n.id)}><Icon kind={kinds[n.kind]?.[2]??'map'}/><strong>{label(n.kind)}</strong><small>{detail}</small></button>;})}
   </div>
  </div></div>:<p className="gambit-journey-empty">{historic.length?tr('This act predates the new map. Its completed rooms are recorded above.','Dieser Akt stammt aus der alten Karte. Seine besuchten Räume stehen oben.'):tr('No journey has been generated for this act.','Für diesen Akt wurde keine Reise generiert.')}</p>}
  {!map&&live&&<div className="gambit-route-options">{run.routes.map((k,i)=><button key={i} disabled={pending} onClick={()=>onChoose?.(-i-1)}>{label(k)}</button>)}</div>}
  <footer className="gambit-journey-legend">{!run.story&&(run.worldVersion??0)>=2&&<span className="gambit-map-variant">{tr('Variable routes','Variable Routen')} · {nodes.length} {tr('rooms','Räume')}</span>}<span className="visited">{tr('Travelled','Bereist')}</span><span className="reachable">{tr('Available now','Jetzt erreichbar')}</span><span className="future">{tr('Future route','Spätere Route')}</span><span className="locked">{tr('Unavailable','Nicht erreichbar')}</span></footer>
 </section>;
}
