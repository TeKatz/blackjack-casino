import {useEffect,useMemo,useRef,useState} from 'react';
import type {LobbyMode} from '../lobbyBridge';
import {asset,at,BUILDINGS,DISTRICT_MODE_ID,GRID,RANKS,cellKey,roadMask,roadShape,isRoad,roadSpeed,cameraBasis,networkCity,isGateway,isService,SERVICE_KINDS,SERVICE_RULES,visualModel,visualVariantCount,frontageCells,isAccessRoad} from './districtModel';
import type {Category,Cell,Kind,ServiceKind} from './districtModel';
import {building,build,buildRoad,planRoad,changeTax,canBuyParcel,buyParcel,adjacentLand,expansionCost,expansionRank,newWorld,loadWorld,metrics,placement,saveWorld,tick,unlocked} from './districtEconomy';
import type {Mode,World,RoadPlan} from './districtEconomy';
import type {RoadKind} from './districtModel';
import {DistrictMarketPanel} from './DistrictMarketPanel';
import {boardScale,DistrictRenderer} from './districtRenderer';
import {defaultView,centeredView,sameView,interpolateView,CAMERA_MS,BUILD_MS,REMOVE_MS,REJECT_MS,projectCell} from './districtMotion';
import type {View,BuildEffect,Rejection} from './districtMotion';
import {analyzeCity,frontage,jobsFor} from './districtNeighborhood';
import type {ViewMode} from './districtNeighborhood';
import {DistrictTraffic,trafficGraph} from './districtTraffic';
import {previewService} from './districtServices';
import {autoDevelopment,MILESTONES} from './districtUrban';
import {FreightDispatcher,receiveFreight,hasExternalFreight} from './districtFreight';
import type {VehiclePose} from './districtTraffic';
import {parcelSize,parcelCenter,terrainHeight,cellTerrain,foundation,roadHeight,pickTerrain,WATER} from './districtTerrain';
import './district.css';
export function districtLobbyMode(language:'de'|'en'):LobbyMode{return {id:DISTRICT_MODE_ID,title:'Midnight District',category:language==='de'?'Entspannt':'Relaxed games',description:language==='de'?'Baue deine eigene kleine Stadt. Ganz ohne Zeitdruck.':'Build your own little city, one block at a time.',enabled:true,secondary:false};}
export function DistrictTileArt(){return <div className="district-tile" aria-hidden="true">{[0,1,2,3].map(i=><img key={i} src={asset(BUILDINGS[i],true)} alt="" draggable={false}/>)}</div>;}
function AnimatedValue({value,format,motion}:{value:number;format:(v:number)=>string;motion:boolean}){
 const ref=useRef<HTMLSpanElement>(null),current=useRef(value);
 useEffect(()=>{
  if(!motion){current.current=value;if(ref.current)ref.current.textContent=format(value);return;}
  const from=current.current,start=performance.now();let frame=0;
  const draw=(now:number)=>{const t=Math.min(1,(now-start)/260);current.current=from+(value-from)*(1-Math.pow(1-t,3));if(ref.current)ref.current.textContent=format(current.current);if(t<1)frame=requestAnimationFrame(draw);};
  frame=requestAnimationFrame(draw);return()=>cancelAnimationFrame(frame);
 },[value,motion,format]);
 return <span className="district-animated-value" ref={ref}>{format(current.current)}</span>;
}
function Meter({value,max,label}:{value:number;max:number;label:string}){return <div className="district-meter" role="progressbar" aria-label={label} aria-valuenow={Math.floor(Math.min(max,value))} aria-valuemin={0} aria-valuemax={max}><i style={{width:Math.min(100,Math.max(0,value/max*100))+'%'}}/></div>;}
type Props={language:'de'|'en';onBack:()=>void;motionEnabled?:boolean};
const categories=[{id:'residential',en:'Homes',de:'Wohnen'},{id:'commercial',en:'Business',de:'Gewerbe'},{id:'infrastructure',en:'Roads',de:'Straßen'},{id:'nature',en:'Nature',de:'Natur'},{id:'industrial',en:'Industry',de:'Industrie'},{id:'services',en:'Services',de:'Dienste'}] as const;

export function DistrictScreen({language,onBack,motionEnabled=true}:Props){
 const t=(en:string,ger:string)=>language==='de'?ger:en;
 const [saves,setSaves]=useState(()=>({career:loadWorld('career'),sandbox:loadWorld('sandbox')}));
 const [world,setWorld]=useState<World>(()=>newWorld('career'));
 const [playing,setPlaying]=useState(false),[paused,setPaused]=useState(false);
 const [category,setCategory]=useState<Category>('residential'),[kind,setKind]=useState<Kind|'erase'>('house-a'),[rotation,setRotation]=useState(0),[hover,setHover]=useState<Cell|null>(null);
 const [soundEnabled,setSoundEnabled]=useState(false);
 const audio=useRef<AudioContext|null>(null);
 useEffect(()=>()=>{void audio.current?.close().catch(()=>{});audio.current=null;},[]);
 const sound=(removed:boolean)=>{if(!soundEnabled)return;try{const ctx=audio.current??(audio.current=new AudioContext());if(ctx.state==='suspended')void ctx.resume().catch(()=>{});const osc=ctx.createOscillator(),gain=ctx.createGain(),now=ctx.currentTime;osc.type='sine';osc.frequency.setValueAtTime(removed?330:440,now);osc.frequency.exponentialRampToValueAtTime(removed?180:660,now+.085);gain.gain.setValueAtTime(.001,now);gain.gain.exponentialRampToValueAtTime(.035,now+.012);gain.gain.exponentialRampToValueAtTime(.001,now+.12);osc.connect(gain);gain.connect(ctx.destination);osc.start(now);osc.stop(now+.13);osc.onended=()=>{osc.disconnect();gain.disconnect();};}catch{/* Audio is optional. */}};
 const [trafficEnabled,setTrafficEnabled]=useState(true);
 const traffic=useRef(new DistrictTraffic()),freight=useRef(new FreightDispatcher());
 const [freightStats,setFreightStats]=useState({active:0,waiting:0,completed:0,cancelled:0});
 const [trafficStats,setTrafficStats]=useState({vehicles:0,completed:0,rerouted:0,cancelled:0});
 const trafficStatsAt=useRef(0),lastRender=useRef(0);
 const trafficPoses=useRef<readonly VehiclePose[]>([]);
 const [economyOpen,setEconomyOpen]=useState(false);
 const roadDrag=useRef<{id:number;start:Cell;end:Cell;kind:RoadKind|'erase';alternate:boolean;inside:boolean}|null>(null);
 const [roadPreview,setRoadPreview]=useState<RoadPlan|null>(null);
 const previewRef=useRef<RoadPlan|null>(null);
 const [landOpen,setLandOpen]=useState(false),[selectedParcel,setSelectedParcel]=useState(12);
 const [viewMode,setViewMode]=useState<ViewMode>('normal');
 const [serviceKind,setServiceKind]=useState<ServiceKind>('police-station');
 const [serviceStats,setServiceStats]=useState({active:0,waiting:0,completed:0,cancelled:0,averageSeconds:0});
 const [catalogOpen,setCatalogOpen]=useState(true),[menuOpen,setMenuOpen]=useState(false),[settingsOpen,setSettingsOpen]=useState(false),[localMotion,setLocalMotion]=useState(true),[saveNotice,setSaveNotice]=useState('');
 const motion=motionEnabled&&localMotion;
 const view=useRef<View>({...defaultView}),target=useRef<View>({...defaultView}),transition=useRef<{from:View;to:View;start:number}|null>(null);
 const effects=useRef<BuildEffect[]>([]),rejection=useRef<Rejection|null>(null),frame=useRef(0);
 const feedback=useRef<{id:number;cell:Cell;label:string;positive:boolean;start:number}[]>([]),feedbackId=useRef(0);
 const feedbackLayer=useRef<HTMLDivElement>(null),menuResume=useRef<HTMLButtonElement>(null);
 const [messages,setMessages]=useState<{id:number;cell:Cell;label:string;positive:boolean;start:number}[]>([]);
 const [status,setStatus]=useState<'loading'|'ready'|'error'>('loading');
 const [saveError,setSaveError]=useState(false),[rankNotice,setRankNotice]=useState<number|null>(null);
 const canvas=useRef<HTMLCanvasElement>(null),renderer=useRef<DistrictRenderer|null>(null),drag=useRef<{id:number;x:number;y:number}|null>(null);
 const worldRef=useRef(world);
 const previousRank=useRef(world.rank);
 const previousMilestones=useRef(new Set(world.milestones??[]));
 const [milestoneNotice,setMilestoneNotice]=useState<string|null>(null);
 const m=useMemo(()=>metrics(world),[world]);
 const externalConnected=useMemo(()=>hasExternalFreight(world),[world.city,world.size]);
 const layout=useMemo(()=>analyzeCity(world.city),[world.city]);
 const inspected=hover?layout.lots.get(cellKey(hover)):undefined;
 const permit=hover?placement(world,hover,kind):'outside';
 const activeService=viewMode==='services'?serviceKind:catalogOpen&&viewMode==='normal'&&kind!=='erase'&&isService(kind)?kind:null;
 const autoService=activeService!==null&&viewMode==='normal';
 const servicePreview=useMemo(()=>autoService&&activeService&&hover&&permit==='ok'?previewService(world.city,world.size,hover,activeService,m.population,m.services):null,[autoService,activeService,hover,permit,world.city,world.size,m.population,m.services]);
 const accessPreview=useMemo(()=>{if(!catalogOpen||viewMode!=='normal'||!hover||permit!=='ok'||kind==='erase'||isRoad(kind)||building(kind).category==='nature')return null;const graph=trafficGraph(networkCity(world.city,world.size));return frontageCells({...hover,kind,rotation}).some(c=>{const road=graph.roads.get(cellKey(c));return !!road&&isAccessRoad(road.kind);});},[catalogOpen,viewMode,hover,permit,kind,rotation,world.city,world.size]);
 const drawState=useRef({world,hover,kind,rotation,permit,motion,menuOpen,catalogOpen,viewMode,trafficEnabled,paused,status,landOpen,economyOpen,populationPlan:m.population,servicePlan:m.services,serviceKind,activeService,servicePreview,urban:m.urban});drawState.current={world,hover,kind,rotation,permit,motion,menuOpen,catalogOpen,viewMode,trafficEnabled,paused,status,landOpen,economyOpen,populationPlan:m.population,servicePlan:m.services,serviceKind,activeService,servicePreview,urban:m.urban};
 const redraw=()=>{
  if(!renderer.current||frame.current)return;
  frame.current=requestAnimationFrame(function draw(now){
   frame.current=0;
   const r=renderer.current;if(!r)return;
   const s=drawState.current,tr=transition.current;
   const enabled=s.status==='ready',stopped=s.paused||s.menuOpen||s.landOpen||s.economyOpen;
   const poses=traffic.current.advance(now,networkCity(s.world.city,s.world.size),s.world.population,enabled,stopped,{next:(graph,active)=>freight.current.next(worldRef.current,graph,active),arrived:cargo=>{const before=worldRef.current,next=receiveFreight(before,cargo);if(next!==before){worldRef.current=next;setWorld(next);}}},s.trafficEnabled&&s.motion,s.populationPlan,s.trafficEnabled&&s.motion?s.servicePlan:undefined);
   trafficPoses.current=s.motion&&s.trafficEnabled?poses:poses.filter(p=>p.kind==='truck');
   const continuous=!stopped&&s.status==='ready'&&(traffic.current.active||s.motion&&r.hasVisibleWater);
   const animated=!!tr||effects.current.length>0||!!rejection.current||feedback.current.length>0;
   if(continuous&&!animated&&now-lastRender.current<32){redraw();return;}
   lastRender.current=now;
   if(now-trafficStatsAt.current>500){trafficStatsAt.current=now;const fs=traffic.current.freightStats;setFreightStats(old=>old.active===fs.active&&old.waiting===fs.waiting&&old.completed===fs.completed&&old.cancelled===fs.cancelled?old:fs);const ss=traffic.current.serviceStats;setServiceStats(old=>old.active===ss.active&&old.waiting===ss.waiting&&old.completed===ss.completed&&old.cancelled===ss.cancelled&&old.averageSeconds===ss.averageSeconds?old:ss);const next=traffic.current.stats;setTrafficStats(old=>old.vehicles===next.vehicles&&old.completed===next.completed&&old.rerouted===next.rerouted&&old.cancelled===next.cancelled?old:next);}

   if(tr){const t=(now-tr.start)/CAMERA_MS;view.current=t>=1?tr.to:interpolateView(tr.from,tr.to,t);if(t>=1)transition.current=null;}
   effects.current=effects.current.filter(e=>now-e.start<(e.kind==='build'?BUILD_MS:REMOVE_MS));
   if(rejection.current&&now-rejection.current.start>=REJECT_MS)rejection.current=null;
   const v=view.current;
   r.render(networkCity(s.world.city,s.world.size),s.menuOpen||s.landOpen||s.economyOpen||(!s.catalogOpen&&s.viewMode==='normal')?null:s.hover,v.turn,v.zoom,s.kind==='erase',s.world.size,v.panX,v.panY,s.kind,s.rotation,s.permit==='ok',effects.current,rejection.current,now,s.viewMode,trafficPoses.current,s.world,s.world.parcels,s.motion&&!stopped,previewRef.current,s.servicePlan,s.serviceKind,s.activeService,s.servicePreview,s.urban);
   const rect=canvas.current?.getBoundingClientRect();
   if(rect&&feedbackLayer.current){
    for(const node of Array.from(feedbackLayer.current.children) as HTMLElement[]){
     const msg=feedback.current.find(m=>m.id===Number(node.dataset.effectId));if(!msg)continue;
     const t=Math.max(0,Math.min(1,(now-msg.start)/780)),p=projectCell(msg.cell,s.world.size,rect.width,rect.height,boardScale(rect.width,rect.height,v.zoom,s.world.size),v);
     node.style.left=p.x+'px';node.style.top=(p.y-22-Math.max(WATER,terrainHeight(s.world,msg.cell.x,msg.cell.z))*.866*boardScale(rect.width,rect.height,v.zoom,s.world.size)-(s.motion?42*t:0))+'px';node.style.opacity=String(t<.7?1:(1-t)/.3);
    }
   }
   const next=feedback.current.filter(m=>now-m.start<780);
   if(next.length!==feedback.current.length){feedback.current=next;setMessages(next);}
   if(transition.current||effects.current.length||rejection.current||feedback.current.length||continuous||(!stopped&&s.motion&&s.status==='ready'&&r.hasVisibleWater))redraw();
  });
 };
 const showRoad=(plan:RoadPlan|null)=>{previewRef.current=plan;setRoadPreview(plan);redraw();};
 const cancelRoad=()=>{const d=roadDrag.current;roadDrag.current=null;showRoad(null);if(d&&canvas.current?.hasPointerCapture(d.id))canvas.current.releasePointerCapture(d.id);};
 const focusLand=(w:World,turn:number,id?:number):View=>{
  const r=canvas.current?.getBoundingClientRect();
  const centers=(id===undefined?w.parcels:[id]).map(id=>parcelCenter(id,parcelSize(w))),xs=centers.map(p=>p.x),zs=centers.map(p=>p.z);
  const x=(Math.min(...xs)+Math.max(...xs))/2,z=(Math.min(...zs)+Math.max(...zs))/2,span=Math.max(...xs)-Math.min(...xs),spanZ=Math.max(...zs)-Math.min(...zs);
  const zoom=Math.max(.85,Math.min(3.6,w.size*.8/(Math.max(span,spanZ)+parcelSize(w)))),[c,s]=cameraBasis(turn),dx=x-w.size/2+.5,dz=z-w.size/2+.5;
  const scale=r?boardScale(r.width,r.height,zoom,w.size):0;
  return {turn,zoom,panX:-(dx*c-dz*s)*scale,panY:-((dx*s+dz*c)*.5-terrainHeight(w,x,z)*.866)*scale};
 };
 const moveView=(next:View,animate=true)=>{
  if(sameView(target.current,next)&& (animate||sameView(view.current,next)))return;
  target.current=next;
  if(motion&&animate){transition.current={from:{...view.current},to:next,start:performance.now()};}
  else {view.current=next;transition.current=null;}
  redraw();
 };
 useEffect(()=>{if(!motion){view.current=target.current;transition.current=null;effects.current=[];rejection.current=null;redraw();}},[motion]);
 useEffect(()=>{
  if(!playing||!canvas.current)return;
  const abort=new AbortController();let r:DistrictRenderer|null=null;let observer:ResizeObserver|null=null;
  setStatus('loading');view.current=focusLand(worldRef.current,0);target.current=view.current;
  try{r=new DistrictRenderer(canvas.current);renderer.current=r;observer=new ResizeObserver(redraw);observer.observe(canvas.current);r.load(abort.signal).then(()=>{if(!abort.signal.aborted){setStatus('ready');redraw();}}).catch(()=>{if(!abort.signal.aborted)setStatus('error');});redraw();}
  catch{setStatus('error');}
  const el=canvas.current;const lost=(event:Event)=>{event.preventDefault();setStatus('error');};el.addEventListener('webglcontextlost',lost);
  return()=>{abort.abort();observer?.disconnect();el.removeEventListener('webglcontextlost',lost);r?.dispose();renderer.current=null;drag.current=null;roadDrag.current=null;previewRef.current=null;cancelAnimationFrame(frame.current);frame.current=0;transition.current=null;effects.current=[];rejection.current=null;feedback.current=[];traffic.current.reset();trafficPoses.current=[];};
 },[playing]);
 useEffect(redraw,[world.city,world.size,hover,kind,rotation,permit,status,menuOpen,catalogOpen,messages,viewMode,trafficEnabled,paused,motion,world.population,world.parcels,landOpen,economyOpen,roadPreview,serviceKind,m.services,activeService,servicePreview,m.urban]);
 useEffect(()=>{
  if(!playing||paused||menuOpen||landOpen||economyOpen||status!=='ready')return;
  let last=performance.now();
  const id=window.setInterval(()=>{const now=performance.now(),seconds=(now-last)/1000;last=now;const before=worldRef.current,next=tick(before,seconds);
   if(next.city!==before.city){
    const changed=next.city.find((lot,i)=>before.city[i]?.kind!==lot.kind);
    if(changed){
     if(motion){const n=analyzeCity(next.city).lots.get(cellKey(changed))!;const effect:BuildEffect={kind:'build',lot:changed,start:now,model:visualModel(changed),rotation:frontage(n)};effects.current=[...effects.current.filter(e=>cellKey(e.lot)!==cellKey(changed)),effect].slice(-24);}
     feedback.current=[...feedback.current,{id:++feedbackId.current,cell:changed,label:t('Developed','Aufgewertet'),positive:true,start:now}].slice(-12);setMessages(feedback.current);
    }
   }
   worldRef.current=next;setWorld(next);
  },1000);
  return()=>window.clearInterval(id);
 },[playing,paused,status,menuOpen,landOpen,economyOpen,motion,language]);
 useEffect(()=>{
  if(!playing)return;
  if(world.rank>previousRank.current&&world.mode==='career')setRankNotice(world.rank);
  previousRank.current=world.rank;
  const newly=MILESTONES.filter(g=>world.milestones?.includes(g.id)&&!previousMilestones.current.has(g.id));
  previousMilestones.current=new Set(world.milestones??[]);
  if(newly.length)setMilestoneNotice(newly[0][language]+(newly.length>1?' +'+(newly.length-1):''));
 },[world,playing,language]);
 useEffect(()=>{if(!milestoneNotice)return;const id=window.setTimeout(()=>setMilestoneNotice(null),4500);return()=>window.clearTimeout(id);},[milestoneNotice]);
 useEffect(()=>{
  if(!playing)return;setSaveError(!saveWorld(worldRef.current));
 },[world.city,world.parcels,playing]);
 useEffect(()=>{
  if(!playing)return;
  const flush=()=>setSaveError(!saveWorld(worldRef.current));
  const pagehide=()=>{saveWorld(worldRef.current);};
  const id=window.setInterval(flush,15000);window.addEventListener('pagehide',pagehide);
  return()=>{window.clearInterval(id);window.removeEventListener('pagehide',pagehide);};
 },[playing]);
 useEffect(()=>{if(rankNotice===null)return;const id=window.setTimeout(()=>setRankNotice(null),5000);return()=>window.clearTimeout(id);},[rankNotice]);
 useEffect(()=>{
  if(!playing)return;
  const onKey=(e:KeyboardEvent)=>{if(e.key!=='Escape'||e.repeat)return;e.preventDefault();e.stopImmediatePropagation();if(roadDrag.current)cancelRoad();else if(economyOpen)setEconomyOpen(false);else if(landOpen)setLandOpen(false);else if(settingsOpen)setSettingsOpen(false);else setMenuOpen(open=>!open);};
  window.addEventListener('keydown',onKey,true);return()=>window.removeEventListener('keydown',onKey,true);
 },[playing,settingsOpen,landOpen,economyOpen]);
 useEffect(()=>{if(menuOpen){setHover(null);menuResume.current?.focus();}else if(playing&&!landOpen&&!economyOpen)canvas.current?.focus({preventScroll:true});},[menuOpen,playing,settingsOpen,landOpen,economyOpen]);
 useEffect(()=>{if(roadDrag.current&&(menuOpen||landOpen||economyOpen||!catalogOpen||(viewMode==='influence'||viewMode==='services'||viewMode==='land-value')||status!=='ready'||roadDrag.current.kind!==kind))cancelRoad();},[menuOpen,landOpen,economyOpen,catalogOpen,viewMode,status,kind]);
 useEffect(()=>{if(!saveNotice)return;const id=window.setTimeout(()=>setSaveNotice(''),2300);return()=>window.clearTimeout(id);},[saveNotice]);
 const changeZoom=(d:number)=>{const a=target.current,zoom=Math.max(.7,Math.min(worldRef.current.size===120?14:7,Math.round((a.zoom+d*.9*Math.max(1,a.zoom))*10)/10));moveView({...a,zoom,panX:a.panX*zoom/a.zoom,panY:a.panY*zoom/a.zoom});};
 const rotate=()=>setRotation(v=>(v+1)%4);
 const rotateCamera=(d:number)=>{setHover(null);const a=target.current,turn=a.turn+d,[c,s]=cameraBasis(a.turn),[nc,ns]=cameraBasis(turn),x=-a.panX*c-2*a.panY*s,z=a.panX*s-2*a.panY*c;moveView({...a,turn,panX:-(x*nc-z*ns),panY:-(x*ns+z*nc)*.5});};
 const resetCamera=(animate=true)=>{moveView(focusLand(worldRef.current,centeredView(target.current.turn).turn),animate);setHover(null);};
 const clearEffects=()=>{effects.current=[];feedback.current=[];rejection.current=null;setMessages([]);};
 const begin=(mode:Mode, fresh=false)=>{
  if(fresh&&saves[mode]&&!window.confirm(t('Replace this city? This cannot be undone.','Diese Stadt ersetzen? Das kann nicht rückgängig gemacht werden.')))return;
  const next=(!fresh&&saves[mode])||newWorld(mode);previousRank.current=next.rank;previousMilestones.current=new Set(next.milestones??[]);setMilestoneNotice(null);worldRef.current=next;setWorld(next);setPaused(false);setMenuOpen(false);setSettingsOpen(false);setRankNotice(null);setKind('house-a');setCategory('residential');setRotation(0);setCatalogOpen(true);setLandOpen(false);setEconomyOpen(false);cancelRoad();setSelectedParcel(next.parcels[0]);setViewMode('normal');setServiceKind('police-station');setServiceStats({active:0,waiting:0,completed:0,cancelled:0,averageSeconds:0});traffic.current.reset();freight.current=new FreightDispatcher();setFreightStats({active:0,waiting:0,completed:0,cancelled:0});setTrafficStats({vehicles:0,completed:0,rerouted:0,cancelled:0});trafficStatsAt.current=0;lastRender.current=0;clearEffects();view.current={...defaultView};target.current={...defaultView};transition.current=null;setHover(null);setPlaying(true);
 };
 const persist=()=>{const w=worldRef.current,ok=saveWorld(w);setSaveError(!ok);setSaves(old=>({...old,[w.mode]:w}));return ok;};
 const menu=()=>{cancelRoad();setEconomyOpen(false);persist();setPlaying(false);setMenuOpen(false);setSettingsOpen(false);setHover(null);setRankNotice(null);clearEffects();};
 const leave=()=>{if(persist())onBack();else if(window.confirm(t('Saving failed. Leave anyway?','Speichern fehlgeschlagen. Trotzdem verlassen?')))onBack();};
 const saveNow=()=>setSaveNotice(persist()?t('City saved','Stadt gespeichert'):t('Saving failed','Speichern fehlgeschlagen'));
 const cellAt=(e:{clientX:number;clientY:number})=>{const r=canvas.current?.getBoundingClientRect(),v=view.current;return r?pickTerrain(world,e.clientX-r.left,e.clientY-r.top,r.width,r.height,v.turn,boardScale(r.width,r.height,v.zoom,world.size),v.panX,v.panY,(x,z)=>{
  const c={x:Math.round(x),z:Math.round(z)},l=layout.index.get(cellKey(c));if(!l&&isGateway(c,world.size))return roadHeight(world,x,z);return l?isRoad(l.kind)?roadHeight(world,x,z):foundation(world,x,z):Math.max(WATER,terrainHeight(world,x,z));
 }):null;};
 const updateHover=(cell:Cell|null)=>setHover(old=>old?.x===cell?.x&&old?.z===cell?.z?old:cell);
 const place=(cell:Cell|null)=>{
  if(status!=='ready'||!cell||menuOpen||landOpen||economyOpen||!catalogOpen||(viewMode==='influence'||viewMode==='services'||viewMode==='land-value'))return;
  const before=worldRef.current,next=build(before,cell,kind,rotation),now=performance.now();
  if(next===before){if(motion){rejection.current={cell,start:now};redraw();}return;}
  const removed=kind==='erase',lot=at(removed?before.city:next.city,cell);
  if(lot&&motion){
   const roads=new Set((removed?before.city:next.city).filter(l=>isRoad(l.kind)).map(cellKey));
   const n=analyzeCity(removed?before.city:next.city).lots.get(cellKey(lot))!;
   const shape=isRoad(lot.kind)?roadShape(roadMask(lot,roads),lot.rotation):{id:visualModel(lot),rotation:n.zone==='nature'?lot.rotation:frontage(n)};
   const effect:BuildEffect={kind:removed?'remove':'build',lot,start:now,model:shape.id,rotation:shape.rotation};
   effects.current=[...effects.current.filter(e=>cellKey(e.lot)!==cellKey(cell)),effect].slice(-24);
  }
  const delta=next.cash-before.cash,label=before.mode==='sandbox'?(removed?t('Removed','Abgerissen'):t('Built','Gebaut')):(delta>=0?'+':'−')+money(Math.abs(delta));
  feedback.current=[...feedback.current,{id:++feedbackId.current,cell,label,positive:removed,start:now}].slice(-12);setMessages(feedback.current);
  worldRef.current=next;setWorld(next);sound(removed);redraw();
 };
 const roadCellAt=(e:{clientX:number;clientY:number})=>{const r=canvas.current?.getBoundingClientRect();return r&&e.clientX>=r.left&&e.clientX<r.right&&e.clientY>=r.top&&e.clientY<r.bottom?cellAt(e):null;};
 const moveRoad=(id:number,cell:Cell|null,alternate:boolean)=>{
  const d=roadDrag.current;if(!d||d.id!==id)return;
  if(!cell){d.inside=false;showRoad(null);return;}
  if(d.inside&&d.end.x===cell.x&&d.end.z===cell.z&&(d.kind==='erase'||d.alternate===alternate))return;
  d.inside=true;d.end=cell;d.alternate=alternate;showRoad(planRoad(worldRef.current,d.start,cell,d.kind,alternate));
 };
 const finishRoad=(id:number,cell:Cell|null,alternate:boolean)=>{
  const d=roadDrag.current;if(!d||d.id!==id)return;
  cancelRoad();if(!cell||status!=='ready'||menuOpen||landOpen||economyOpen||!catalogOpen||(viewMode==='influence'||viewMode==='services'||viewMode==='land-value'))return;
  const before=worldRef.current,plan=planRoad(before,d.start,cell,d.kind,alternate),next=buildRoad(before,d.start,cell,d.kind,rotation,alternate),now=performance.now();
  if(next===before){if(!plan.valid&&motion){rejection.current={cell,start:now};redraw();}return;}
  const removed=d.kind==='erase',label=plan.count+' '+(removed?t('objects removed','Objekte abgerissen'):t('roads','Straßen'))+(before.mode==='career'?' · '+(removed?'+':'−')+money(plan.cost):'');
  feedback.current=[...feedback.current,{id:++feedbackId.current,cell,label,positive:removed,start:now}].slice(-12);setMessages(feedback.current);
  worldRef.current=next;setWorld(next);sound(removed);redraw();
 };
 useEffect(()=>{
  if(!playing)return;
  const key=(event:KeyboardEvent)=>{if(event.key!=='Shift')return;const d=roadDrag.current;if(d?.inside&&d.kind!=='erase')moveRoad(d.id,d.end,event.type==='keydown');};
  window.addEventListener('keydown',key);window.addEventListener('keyup',key);
  return()=>{window.removeEventListener('keydown',key);window.removeEventListener('keyup',key);};
 },[playing]);
 const money=useMemo(()=>(n:number)=>'$'+Math.floor(n).toLocaleString(language==='de'?'de-DE':'en-US'),[language]);
 const populationLabel=useMemo(()=>(n:number)=>Math.floor(n).toLocaleString(language==='de'?'de-DE':'en-US'),[language]);
 const nextRank=RANKS[world.rank+1],currentRank=RANKS[world.rank];
 const selected=kind==='erase'?null:building(kind),occupied=hover&&at(world.city,hover);
 const inspectedValue=hover?m.urban.values.get(cellKey(hover)):undefined;
 const labels={ok:t('Ready to build','Baubereit'),occupied:t('Occupied','Belegt'),outside:t('Select a plot','Feld auswählen'),empty:t('Empty plot','Leeres Feld'),locked:t('Rank locked','Rang erforderlich'),funds:t('Not enough funds','Zu wenig Kapital'),land:t('Buy this parcel first','Parzelle zuerst kaufen'),water:t('Water · roads only','Wasser · nur Straßen'),slope:t('Slope too steep','Hang zu steil')};
 return <section className="district-screen" data-playing={playing} data-motion={motion} aria-label="Midnight District">
  {!playing&&<header className="district-header"><button type="button" onClick={()=>playing?menu():onBack()}>← {playing?t('Main menu','Hauptmenü'):t('Casino lobby','Casino-Lobby')}</button><strong>MIDNIGHT DISTRICT</strong><span className="district-muted">URBAN EVOLUTION · 0.11</span></header>}
  {!playing?<main className="district-menu"><div><small className="district-muted">{t('YOUR CITY. YOUR PACE.','DEINE STADT. DEIN TEMPO.')}</small><h1>Midnight<br/>District</h1><p>{t('Build a quiet neighborhood and watch it grow into a city. Play with a treasury and milestones or create freely in the sandbox.','Baue ein ruhiges Viertel und sieh zu, wie daraus eine Stadt wird. Spiele mit Stadtkasse und Meilensteinen oder gestalte frei im Sandbox-Modus.')}</p><div className="district-menu-actions">{(['career','sandbox'] as const).map(mode=><div className="district-mode-choice" key={mode}><button type="button" className={mode==='career'?'district-primary':''} onClick={()=>begin(mode)}><strong>{mode==='career'?t('Career','Karriere'):t('Sandbox','Sandbox')}</strong><span>{saves[mode]?t('Continue city','Stadt fortsetzen'):t('Build a city','Stadt bauen')}</span></button>{saves[mode]&&<button type="button" onClick={()=>begin(mode,true)}>{t('New','Neu')}</button>}</div>)}<button type="button" onClick={onBack}>{t('Back to lobby','Zurück zur Lobby')}</button></div><p className="district-muted">{t('Separate autosaves for career and sandbox. The simulation pauses when you leave.','Getrennte automatische Spielstände für Karriere und Sandbox. Die Simulation pausiert beim Verlassen.')}</p>{saveError&&<p role="alert">{t('Saving failed. Check local storage.','Speichern fehlgeschlagen. Prüfe den lokalen Speicher.')}</p>}</div><div className="district-menu-art"><DistrictTileArt/></div></main>:
  <><div className="district-hud" aria-label={t('City statistics','Stadtstatistik')}><div><small>{t('Treasury','Stadtkasse')}</small><strong className="district-cash">{world.mode==='sandbox'?'∞':<AnimatedValue value={world.cash} format={money} motion={motion}/>}</strong><span>+{money(m.income)} / min</span></div><div><small>{t('Population','Einwohner')}</small><strong><AnimatedValue value={world.population} format={populationLabel} motion={motion}/> <em>/ {m.capacity}</em></strong><span>{m.growth>=0?'+':''}{m.growth.toFixed(1)} / min</span></div><div><small>{t('Happiness','Zufriedenheit')}</small><strong>{m.happiness}%</strong><Meter max={100} value={m.happiness} label={t('Happiness','Zufriedenheit')}/></div><div className="district-jobs"><small>{t('Jobs','Arbeitsplätze')}</small><strong>{m.employed} <em>/ {m.jobs}</em></strong><span>{m.employment}% {t('employment','Beschäftigung')} · {m.population.unemployed} {t('job seekers','Arbeitssuchende')}</span></div><div><small>{t('City rank','Stadtrang')}</small><strong>{world.mode==='sandbox'?'Sandbox':currentRank[language]}</strong>{nextRank&&world.mode==='career'?<><Meter max={nextRank.population} value={world.population} label={t('Rank progress','Rangfortschritt')}/><span>{nextRank[language]} · {nextRank.population}</span></>:<span>{t('Build at your pace','Baue in deinem Tempo')}</span>}</div><button type="button" className="district-demand-hud" title={t('Demand from the city economy · open details','Nachfrage aus der Stadtwirtschaft · Details öffnen')} onClick={()=>{cancelRoad();setHover(null);setEconomyOpen(true);}}><small>{t('City demand','Stadtnachfrage')}</small><div className="district-demand-bars">{(['residential','commercial','industrial'] as const).map(k=><div key={k} data-sector={k} title={(k==='residential'?t('Housing','Wohnen'):k==='commercial'?t('Business','Gewerbe'):t('Industry','Industrie'))+': '+m.market.demand[k]+'%'}><div className="district-demand-label"><b>{k==='residential'?t('R','W'):k==='commercial'?t('C','G'):'I'}</b><span>{m.market.demand[k]}%</span></div><div className="district-demand-track" role="progressbar" aria-label={k==='residential'?t('Housing demand','Wohnraumnachfrage'):k==='commercial'?t('Commercial demand','Gewerbenachfrage'):t('Industry demand','Industrienachfrage')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={m.market.demand[k]}><i style={{width:m.market.demand[k]+'%'}}/></div></div>)}</div></button><div className="district-hud-actions"><button type="button" aria-pressed={paused} onClick={()=>setPaused(v=>!v)}>{paused?'▶ '+t('Resume','Fortsetzen'):'Ⅱ '+t('Pause','Pause')}</button><button type="button" onClick={()=>setMenuOpen(true)} aria-label={t('Pause menu','Pausenmenü')}>☰ <kbd>Esc</kbd></button></div></div>
  <main className="district-workspace"><div className="district-board"><canvas ref={canvas} tabIndex={0} aria-label={t('City building grid','Stadt-Bauraster')} onContextMenu={e=>e.preventDefault()} onPointerMove={e=>{if(roadDrag.current?.id===e.pointerId){moveRoad(e.pointerId,roadCellAt(e),e.shiftKey);return;}const d=drag.current;if(d?.id===e.pointerId){const dx=e.clientX-d.x,dy=e.clientY-d.y;d.x=e.clientX;d.y=e.clientY;moveView({...view.current,panX:view.current.panX+dx,panY:view.current.panY+dy},false);}else if(catalogOpen||viewMode!=='normal')updateHover(cellAt(e));}} onPointerLeave={()=>updateHover(null)} onPointerDown={e=>{if(menuOpen||landOpen||economyOpen||roadDrag.current||drag.current)return;if(e.button===1||e.button===2){e.preventDefault();drag.current={id:e.pointerId,x:e.clientX,y:e.clientY};e.currentTarget.setPointerCapture(e.pointerId);updateHover(null);}else if(e.button===0){const cell=cellAt(e);updateHover(cell);if(cell&&status==='ready'&&catalogOpen&&viewMode!=='influence'&&viewMode!=='services'&&viewMode!=='land-value'&&(kind==='erase'||isRoad(kind))){e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);roadDrag.current={id:e.pointerId,start:cell,end:cell,kind,alternate:e.shiftKey,inside:true};showRoad(planRoad(worldRef.current,cell,cell,kind,e.shiftKey));}else place(cell);}}} onPointerUp={e=>{if(roadDrag.current?.id===e.pointerId){finishRoad(e.pointerId,roadCellAt(e),e.shiftKey);return;}if(drag.current?.id===e.pointerId){drag.current=null;if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);}}} onPointerCancel={e=>{drag.current=null;if(roadDrag.current?.id===e.pointerId)cancelRoad();}} onLostPointerCapture={e=>{if(roadDrag.current?.id===e.pointerId)cancelRoad();}} onWheel={e=>{if(!roadDrag.current)changeZoom(e.deltaY<0?.1:-.1);}} onKeyDown={e=>{if(menuOpen||landOpen||economyOpen||roadDrag.current)return;if(e.key.toLowerCase()==='r'){e.preventDefault();rotate();}if(e.key==='Enter'||e.key===' '){e.preventDefault();place(hover);}const moves:Record<string,Cell>={ArrowLeft:{x:-1,z:0},ArrowRight:{x:1,z:0},ArrowUp:{x:0,z:-1},ArrowDown:{x:0,z:1}};const move=moves[e.key];if(move){e.preventDefault();setHover(old=>({x:Math.min(world.size-1,Math.max(0,(old?.x??Math.round(parcelCenter(world.parcels[0],parcelSize(world)).x))+move.x)),z:Math.min(world.size-1,Math.max(0,(old?.z??Math.round(parcelCenter(world.parcels[0],parcelSize(world)).z))+move.z))}));}}}/>
  {roadPreview&&<div className="district-road-preview" data-valid={roadPreview.valid&&roadPreview.kind!=='erase'} role="status"><strong>{roadPreview.kind==='erase'?t('Demolition preview','Abrissvorschau'):roadPreview.valid?t('Road preview','Straßenvorschau'):t('Route blocked','Strecke blockiert')}</strong><span>{roadPreview.count} {roadPreview.kind==='erase'?t('objects','Objekte'):t('new tiles','neue Felder')}{world.mode==='sandbox'?'': ' · '+(roadPreview.kind==='erase'?'+':'')+money(roadPreview.cost)}{roadPreview.kind==='erase'&&world.mode==='career'?' '+t('refund','Erstattung'):''}</span><small>{roadPreview.kind==='erase'?(roadPreview.valid?t('Release to demolish · Esc: cancel','Loslassen: abreißen · Esc: abbrechen'):t('No removable objects selected','Keine abreißbaren Objekte ausgewählt')):roadPreview.valid?t('Release to build · Shift: alternate corner · Esc: cancel','Loslassen: bauen · Umschalt: andere Ecke · Esc: abbrechen'):t('Red tiles cannot be built. Nothing will be placed.','Rote Felder sind nicht bebaubar. Es wird nichts platziert.')}</small></div>}
  <div className="district-feedback" ref={feedbackLayer} aria-hidden="true">{messages.map(msg=><span key={msg.id} data-effect-id={msg.id} data-positive={msg.positive}>{msg.label}</span>)}</div>
  <div className="district-board-note">{world.parcels.length}/25 {t('parcels','Parzellen')} · {world.city.length}/{world.parcels.length*parcelSize(world)**2} {t('lots used','Felder belegt')}<br/><span className="district-muted">{hover?String(hover.x+1)+' / '+String(hover.z+1)+' · '+(occupied?building(occupied.kind)[language]:isGateway(hover,world.size)?t('External highway','Außenanbindung'):labels[permit]):labels.outside}</span><span className="district-land-key"><i aria-hidden="true"/>{t('Outlined land is owned','Umrandetes Land ist erworben')}</span></div>
  {freightStats.active>0&&<div className="district-freight-note" data-congested={freightStats.waiting>0} title={t('Freight trucks waiting in traffic','LKW im Stau')}>⇄ {freightStats.active} {t('trucks','LKW')} · {freightStats.waiting} {t('waiting','warten')}</div>}
  {trafficEnabled&&motion&&trafficStats.vehicles>0&&<div className="district-traffic-note" title={t('Active vehicles and completed trips','Aktive Fahrzeuge und abgeschlossene Fahrten')}><span aria-hidden="true">●</span> {trafficStats.vehicles} {t('vehicles','Fahrzeuge')} · {trafficStats.completed} {t('trips','Fahrten')}</div>}
  {autoService&&activeService&&<div className="district-zone-legend district-auto-service"><strong style={{color:SERVICE_RULES[activeService].color}}>{SERVICE_RULES[activeService].icon} {SERVICE_RULES[activeService][language]} · {t('Build preview','Bauvorschau')}</strong><div className="district-service-live"><b>{Math.round(m.services.summary[activeService].coverage*100)}%</b><small>{m.services.summary[activeService].served}/{m.population.residents} {t('residents covered','Einwohner versorgt')}</small></div><span><i data-zone="positive"/>{t('Fully covered','Voll versorgt')}</span><span><i data-zone="partial"/>{t('Partially covered','Teilweise versorgt')}</span><span><i data-zone="negative"/>{t('Not covered','Nicht versorgt')}</span><span><i data-zone="preview"/>{t('Potential additional reach','Potenziell neu erreichbar')}</span>{servicePreview?<div className="district-preview-details" data-access={servicePreview.connected}><b>{servicePreview.connected?t('Street connection available','Straßenanschluss vorhanden'):t('No street connection','Kein Straßenanschluss')}</b><span>{servicePreview.reachableHomes} {t('homes in reach','Wohngebäude in Reichweite')}</span><span>{t('Up to','Bis zu')} +{servicePreview.maxAdditional} {t('additional residents','weitere Einwohner')}</span><small>{t('Estimate at full staffing, not guaranteed capacity.','Schätzung bei voller Besetzung, keine garantierte Versorgung.')}</small></div>:<small>{t('Hover over an available plot to preview reach.','Freies Baufeld anvisieren, um die Reichweite zu sehen.')}</small>}</div>}
  {viewMode==='normal'&&!autoService&&inspected&&<div className="district-zone-legend district-hover-inspect"><strong>{building(inspected.lot.kind)[language]}</strong>{inspectedValue!==undefined&&<span>{t('Land value','Lagewert')}: {inspectedValue}/100</span>}{!isRoad(inspected.lot.kind)&&building(inspected.lot.kind).category!=='nature'&&<span className="district-access-line" data-access={inspected.roads>0}><i data-zone={inspected.roads>0?'positive':'negative'}/>{inspected.roads>0?t('Road access','Straßenanschluss'):t('No road access','Kein Straßenanschluss')}</span>}{m.population.homes.has(cellKey(inspected.lot))&&(()=>{const h=m.population.homes.get(cellKey(inspected.lot))!;return <><span>{t('Residents','Einwohner')}: {h.residents}/{h.capacity}</span><span>{t('Employed','Beschäftigt')}: {h.employed}/{h.workers}</span></>;})()}{m.population.workplaces.has(cellKey(inspected.lot))&&(()=>{const w=m.population.workplaces.get(cellKey(inspected.lot))!;return <span>{t('Filled jobs','Besetzte Stellen')}: {w.filled}/{w.jobs}</span>;})()}{m.services.facilities.has(cellKey(inspected.lot))&&(()=>{const f=m.services.facilities.get(cellKey(inspected.lot))!;return <span>{t('Residents served','Versorgte Einwohner')}: {f.served}/{f.capacity}</span>;})()}{isRoad(inspected.lot.kind)&&<span>{Math.round(roadSpeed[inspected.lot.kind]*50)} km/h</span>}</div>}
  {viewMode!=='normal'&&<div className="district-zone-legend"><strong>{viewMode==='zones'?t('Districts','Stadtviertel'):viewMode==='services'?t('Service coverage','Versorgungsgebiete'):viewMode==='land-value'?t('Land value','Grundstückswert'):t('Neighborhood influence','Nachbarschaftseinfluss')}</strong>{viewMode==='zones'?<><span><i data-zone="residential"/>{t('Residential','Wohnen')} · {m.residentialZones}</span><span><i data-zone="industrial"/>{t('Industry','Industrie')} · {m.industrialZones}</span><span><i data-zone="commercial"/>{t('Commercial','Gewerbe')}</span><span><i data-zone="nature"/>{t('Nature','Natur')}</span><span><i data-zone="services"/>{t('Public services','Öffentliche Dienste')}</span></>:viewMode==='services'?<><div className="district-service-picker">{SERVICE_KINDS.map(k=><button type="button" key={k} aria-pressed={serviceKind===k} onClick={()=>setServiceKind(k)} style={{borderColor:SERVICE_RULES[k].color}}>{SERVICE_RULES[k].icon} {SERVICE_RULES[k][language]}</button>)}</div><span><i data-zone="positive"/>{t('Covered','Versorgt')}</span><span><i data-zone="partial"/>{t('Partially covered','Teilweise versorgt')}</span><span><i data-zone="negative"/>{t('Uncovered','Unversorgt')}</span><strong>{Math.round(m.services.summary[serviceKind].coverage*100)}% {t('of residents covered','der Einwohner versorgt')}</strong><small>{t('Building disabled · hover to inspect','Bauen deaktiviert · Gebäude prüfen')}</small></>:viewMode==='land-value'?<><span><i data-zone="positive"/>{t('High value · 72–100','Hoher Lagewert · 72–100')}</span><span><i data-zone="partial"/>{t('Medium value · 45–71','Mittlerer Lagewert · 45–71')}</span><span><i data-zone="negative"/>{t('Low value · 0–44','Niedriger Lagewert · 0–44')}</span><strong>Ø {m.urban.average}/100</strong><small>{t('Roads, greenery, amenities and services improve value.','Straßen, Grünflächen, Freizeitangebote und Dienste verbessern den Lagewert.')}</small></>:<><span><i data-zone="positive"/>{t('Positive','Positiv')}</span><span><i data-zone="negative"/>{t('Negative','Negativ')}</span><small>{t('Hover to inspect · building disabled','Zeigen zum Prüfen · Bauen deaktiviert')}</small></>}{inspected&&<div className="district-zone-inspect"><b>{building(inspected.lot.kind)[language]}</b>{inspectedValue!==undefined&&<span>{t('Land value','Lagewert')}: {inspectedValue}/100</span>}<span>{t('Connected lots','Verbundene Felder')}: {layout.components.get(cellKey(inspected.lot))??1}</span><span>{t('Road sides','Straßenseiten')}: {inspected.roads}</span>{m.population.homes.has(cellKey(inspected.lot))&&(()=>{const h=m.population.homes.get(cellKey(inspected.lot))!;return <><span>{t('Residents','Einwohner')}: {h.residents}/{h.capacity}</span><span>{t('Employed','Beschäftigt')}: {h.employed}/{h.workers}</span><span>{t('Neighborhood quality','Wohnumfeld')}: {h.happiness}%</span></>;})()}{m.population.workplaces.has(cellKey(inspected.lot))&&(()=>{const w=m.population.workplaces.get(cellKey(inspected.lot))!;return <span>{t('Filled jobs','Besetzte Stellen')}: {w.filled}/{w.jobs}</span>;})()}{m.services.facilities.has(cellKey(inspected.lot))&&(()=>{const f=m.services.facilities.get(cellKey(inspected.lot))!;return <><span>{t('Service capacity','Versorgungskapazität')}: {f.served}/{f.capacity}</span><span>{f.connected?t('Connected','Angeschlossen'):t('No road access','Kein Straßenanschluss')}</span></>;})()}{viewMode==='services'&&m.services.homes.has(cellKey(inspected.lot))&&<span>{t('Coverage','Versorgung')}: {Math.round(100*m.services.homes.get(cellKey(inspected.lot))![serviceKind])}%</span>}{inspected.zone==='industrial'&&<span>{t('Cluster bonus','Verbundbonus')}: +{Math.round(inspected.industrialBonus*100)}%</span>}</div>}</div>}
  {milestoneNotice&&rankNotice===null&&<div className="district-rank-toast" role="status"><small>{t('MILESTONE REACHED','MEILENSTEIN ERREICHT')}</small><strong>{milestoneNotice}</strong><span>{t('View city progress in the economy menu.','Stadtfortschritt im Wirtschaftsmenü ansehen.')}</span></div>}{rankNotice!==null&&<div className="district-rank-toast" role="status"><small>{t('CITY RANK UP','NEUER STADTRANG')}</small><strong>{RANKS[rankNotice][language]}</strong><span>{t('New building options are available.','Neue Baumöglichkeiten sind verfügbar.')}</span></div>}
  {status!=='ready'&&<div className="district-board-status" role="status">{status==='loading'?t('Loading Kenney models…','Kenney-Modelle werden geladen…'):t('Unable to load 3D graphics. Return to the main menu to retry.','3D-Grafik konnte nicht geladen werden. Kehre zum Hauptmenü zurück und versuche es erneut.')}</div>}<div className="district-camera-dock"><button type="button" onClick={()=>rotateCamera(-1)} aria-label={t('Rotate city left','Stadt links drehen')}>↶ 90°</button><button type="button" onClick={()=>rotateCamera(1)} aria-label={t('Rotate city right','Stadt rechts drehen')}>↷ 90°</button><span className="district-dock-divider"/><button type="button" onClick={()=>changeZoom(-.1)} aria-label={t('Zoom out','Herauszoomen')}>−</button><button type="button" onClick={()=>changeZoom(.1)} aria-label={t('Zoom in','Hineinzoomen')}>+</button><button type="button" onClick={()=>resetCamera()}>{t('Center','Zentrieren')}</button><button type="button" onClick={()=>{setLandOpen(true);setHover(null);}}>{t('Land','Land')}</button><button type="button" onClick={()=>{cancelRoad();setHover(null);setEconomyOpen(true);}}>{t('Economy','Wirtschaft')}</button><span className="district-dock-divider"/><button type="button" className="district-view-mode" aria-pressed={viewMode!=='normal'} title={t('Cycle city, zones, influence, services and land value','Stadt-, Zonen-, Einfluss-, Versorgungs- und Lagewertansicht wechseln')} onClick={()=>setViewMode(v=>v==='normal'?'zones':v==='zones'?'influence':v==='influence'?'services':v==='services'?'land-value':'normal')}>{viewMode==='normal'?t('View: City','Ansicht: Stadt'):viewMode==='zones'?t('View: Zones','Ansicht: Zonen'):viewMode==='influence'?t('View: Influence','Ansicht: Einfluss'):viewMode==='services'?t('View: Services','Ansicht: Dienste'):t('View: Value','Ansicht: Lagewert')}</button>{!catalogOpen&&<button type="button" onClick={()=>{setCatalogOpen(true);canvas.current?.focus({preventScroll:true});}}>{t('Build','Bauen')} ›</button>}</div></div>
  {catalogOpen&&<aside className="district-tools"><div className="district-tools-heading"><h2>{t('Build catalog','Baukatalog')}</h2><button type="button" onClick={()=>{setCatalogOpen(false);setHover(null);canvas.current?.focus({preventScroll:true});}} aria-label={t('Hide build catalog','Baukatalog ausblenden')}>›</button></div><div className="district-tabs">{categories.map(c=><button type="button" key={c.id} aria-pressed={category===c.id} onClick={()=>{setCategory(c.id);const b=BUILDINGS.find(b=>b.category===c.id&&unlocked(world,b.id));if(b)setKind(b.id);else setKind('erase');}}>{c[language]}</button>)}</div>
  <div className="district-catalog">{BUILDINGS.filter(b=>b.category===category&&b.id!=='farm-field').map(b=>{const locked=!unlocked(world,b.id);return <button type="button" key={b.id} aria-pressed={kind===b.id} disabled={locked} onClick={()=>{setKind(b.id);canvas.current?.focus({preventScroll:true});}}><span className="district-model-preview"><img data-road={isRoad(b.id)?b.id:undefined} src={asset(b,true)} alt=""/>{isService(b.id)&&<b className="district-service-symbol" style={{background:SERVICE_RULES[b.id].color}}>{SERVICE_RULES[b.id].icon}</b>}</span><span>{b[language]}</span><small>{locked?RANKS[b.rank][language]:world.mode==='sandbox'?t('Free','Gratis'):money(b.cost)}{isRoad(b.id)&&!locked?' · '+Math.round(roadSpeed[b.id]*50)+' km/h':''}{visualVariantCount(b.id)>1&&!locked?' · '+visualVariantCount(b.id)+' '+t('looks','Varianten'):''}</small></button>})}<button type="button" aria-pressed={kind==='erase'} onClick={()=>{setKind('erase');canvas.current?.focus({preventScroll:true});}}><span style={{fontSize:'2em'}}>×</span>{t('Remove','Abreißen')}</button></div>
  <div className="district-selection"><strong>{selected?selected[language]:t('Demolition','Abriss')}</strong><span>{selected?(selected.capacity?selected.capacity+' '+t('housing capacity','Wohnplätze'):selected.category==='commercial'?jobsFor(selected.id)+' '+t('jobs · commercial income','Arbeitsplätze · Gewerbeeinnahmen'):isRoad(selected.id)?Math.round(roadSpeed[selected.id]*50)+' km/h · '+(selected.id==='highway'?t('Through traffic only','Nur Durchgangsverkehr'):t('Automatic junctions and bridges','Automatische Kreuzungen und Brücken')):selected.id==='farm'?t('3 × 3 fields · 12 jobs · food production','3 × 3 Felder · 12 Jobs · Lebensmittelproduktion'):selected.category==='industrial'?(jobsFor(selected.id)?jobsFor(selected.id)+' '+t('jobs · industry cluster bonus','Arbeitsplätze · Industriebonus'):t('Boosts adjacent industrial logistics','Verstärkt angrenzende Industrielogistik')):isService(selected.id)?SERVICE_RULES[selected.id].jobs+' '+t('jobs · up to','Stellen · bis zu')+' '+SERVICE_RULES[selected.id].capacity+' '+t('residents served','versorgte Einwohner'):selected.category==='nature'?t('Boosts nearby housing and happiness','Verbessert Wohnraum und Zufriedenheit'):t('Connects neighboring roads automatically','Verbindet benachbarte Straßen automatisch')):t('75% construction cost refunded in career','75 % der Baukosten werden erstattet')}</span><span>{(viewMode==='influence'||viewMode==='services'||viewMode==='land-value')?t('Inspection only','Nur Inspektion'):labels[permit]}</span>{accessPreview!==null&&<span className="district-access-line" data-access={accessPreview}><i data-zone={accessPreview?'positive':'negative'}/>{accessPreview?t('Road access available','Straßenanschluss vorhanden'):t('No road access at this plot','An diesem Feld fehlt ein Straßenanschluss')}</span>}</div>
  <button type="button" disabled={kind==='erase'} onClick={rotate}>{t('Rotate building','Gebäude drehen')} · {rotation*90}°</button><button type="button" onClick={()=>{setLandOpen(true);setHover(null);}}>{t('Land parcels','Landparzellen')} · {world.parcels.length}/25</button>
  <p className="district-controls-hint">{t('Click to build · drag roads or demolish area · R to rotate · right drag to pan · scroll to zoom','Klick baut · Straßen oder Abrissfläche ziehen · R dreht · rechts ziehen verschiebt · Mausrad zoomt')}</p></aside>}</main>
  {saveError&&<div className="district-save-warning" role="alert">{t('Autosave failed','Autospeichern fehlgeschlagen')}</div>}
  {saveNotice&&<div className="district-save-toast" role="status">{saveNotice}</div>}
  {economyOpen&&<DistrictMarketPanel language={language} world={world} metrics={m} freight={freightStats} serviceTraffic={serviceStats} externalConnected={externalConnected} onGateway={()=>{setEconomyOpen(false);moveView(focusLand(worldRef.current,target.current.turn,2));}} onClose={()=>setEconomyOpen(false)} onDevelopment={()=>{const next={...worldRef.current,autoDevelopment:!autoDevelopment(worldRef.current)};worldRef.current=next;setWorld(next);setSaveError(!saveWorld(next));}} onTax={(key,value)=>{const next=changeTax(worldRef.current,key,value);worldRef.current=next;setWorld(next);setSaveError(!saveWorld(next));}}/>}
  {landOpen&&<div className="district-pause-backdrop" onKeyDown={e=>{if(e.key==='Tab'){const buttons=Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'));const first=buttons[0],last=buttons.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}}}}><section className="district-land-dialog" role="dialog" aria-modal="true" aria-label={t('Land parcels','Landparzellen')}>
   <div className="district-land-heading"><div><small className="district-muted">{t('BEYOND THE HORIZON','BEYOND THE HORIZON')}</small><h2>{t('Land parcels','Landparzellen')}</h2><p>{world.parcels.length}/25 · {world.parcels.length*parcelSize(world)**2} {t('owned plots','erworbene Felder')}</p></div><button autoFocus type="button" onClick={()=>setLandOpen(false)} aria-label={t('Close','Schließen')}>×</button></div>
   <div className="district-land-grid">{Array.from({length:25},(_,id)=>{const owned=world.parcels.includes(id),adjacent=adjacentLand(world,id),c=parcelCenter(id,parcelSize(world)),step=parcelSize(world)/6;return <button type="button" key={id} data-owned={owned} data-adjacent={adjacent} aria-pressed={selectedParcel===id} aria-label={t('Parcel','Parzelle')+' '+(id+1)+(owned?' · '+t('Owned','Erworben'):'')} onClick={()=>setSelectedParcel(id)}>
    <span className="district-land-samples" aria-hidden="true">{Array.from({length:36},(_,i)=>{const h=terrainHeight(world,c.x-2.5*step+(i%6)*step,c.z-2.5*step+Math.floor(i/6)*step);return <i key={i} style={{background:h<WATER?'#44879b':h<WATER+.28*world.size/60?'#b4a57b':h>1.8*world.size/60?'#898b80':h>world.size/60?'#739259':'#456e43'}}/>;})}</span><b>{owned?'✓':adjacent?'+':'·'}</b><small>{id+1}</small></button>;})}</div>
   <div className="district-land-summary"><strong>{t('Parcel','Parzelle')} {selectedParcel+1} · {world.parcels.includes(selectedParcel)?t('Owned','Erworben'):adjacentLand(world,selectedParcel)?t('Adjacent land','Angrenzendes Land'):t('Not connected','Nicht angrenzend')}</strong><span>{world.parcels.includes(selectedParcel)?t('Already part of your city','Bereits Teil deiner Stadt'):world.mode==='sandbox'?t('Free land','Kostenloses Land'):money(expansionCost(world))+' · '+RANKS[expansionRank(world)][language]}</span><span className="district-muted">{t('Green: fields · grey: hills · blue: water','Grün: Land · Grau: Hügel · Blau: Wasser')}</span></div>
   <div className="district-land-actions"><button type="button" onClick={()=>{setLandOpen(false);moveView(focusLand(worldRef.current,target.current.turn,selectedParcel));}}>{t('Inspect land','Land ansehen')}</button><button className="district-primary" type="button" disabled={!canBuyParcel(world,selectedParcel)} onClick={()=>{const next=buyParcel(worldRef.current,selectedParcel);worldRef.current=next;setWorld(next);if(next!==world)setSaveNotice(t('Parcel purchased','Parzelle erworben'));}}>{t('Purchase','Kaufen')}</button></div>
  </section></div>}
  {menuOpen&&<div className="district-pause-backdrop" onKeyDown={e=>{if(e.key==='Tab'){const buttons=Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'));if(!buttons.length)return;const first=buttons[0],last=buttons[buttons.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}}}><section className="district-pause-dialog" role="dialog" aria-modal="true" aria-label={t('Pause menu','Pausenmenü')}>
   <small className="district-muted">MIDNIGHT DISTRICT · {world.mode==='career'?t('CAREER','KARRIERE'):'SANDBOX'}</small><h2>{settingsOpen?t('Settings','Einstellungen'):t('A moment of quiet','Ein Moment der Ruhe')}</h2>
   {settingsOpen?<><button ref={menuResume} type="button" aria-pressed={localMotion} onClick={()=>setLocalMotion(v=>!v)}>{t('Animations','Animationen')}: {motion?t('On','An'):t('Off','Aus')}</button><button type="button" aria-pressed={trafficEnabled} onClick={()=>setTrafficEnabled(v=>!v)}>{t('Simulated traffic','Simulierter Verkehr')}: {trafficEnabled&&motion?t('On','An'):t('Off','Aus')}</button><p className="district-muted">{t('The global animation preference always takes priority.','Die globale Animationseinstellung hat immer Vorrang.')}</p><button type="button" onClick={()=>setSettingsOpen(false)}>← {t('Back','Zurück')}</button></>:<>
   <p className="district-muted">{Math.floor(world.population)} {t('residents','Einwohner')} · {world.city.length} {t('occupied lots','bebaute Felder')} · {world.mode==='sandbox'?'Sandbox':currentRank[language]}</p>
   <button ref={menuResume} type="button" className="district-primary" onClick={()=>setMenuOpen(false)}>▶ {t('Resume city','Stadt fortsetzen')}</button><button type="button" onClick={saveNow}>{t('Save city','Stadt speichern')}</button><button type="button" onClick={()=>setSettingsOpen(true)}>{t('Settings','Einstellungen')}</button><button type="button" onClick={menu}>{t('Main menu','Hauptmenü')}</button><button type="button" onClick={leave}>{t('Return to casino lobby','Zur Casino-Lobby')}</button></>}
   {saveNotice&&<p role="status">{saveNotice}</p>}<small className="district-muted">{t('Simulation paused · Kenney assets CC0','Simulation pausiert · Kenney-Assets CC0')}</small>
  </section></div>}
  </>}
  {!playing&&<footer className="district-footer"><span>{t('Independent city economy','Eigenständige Stadtwirtschaft')}</span><span className="district-muted">3D assets: Kenney · CC0</span></footer>}
 </section>;
}
