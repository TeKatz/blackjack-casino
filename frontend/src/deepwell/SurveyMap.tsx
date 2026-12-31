import {useEffect,useMemo,useRef,useState} from 'react';
import type {MouseEvent} from 'react';
import atlas from '../../../src/BlackjackCasino.Assets/Deepwell/Survey/atlas-manifest.json';
import {DeepwellIcon} from './DeepwellWorkshop';
import {industrialFolder,industrialBuildings,industrialRegion} from './industrialArt';
import {depthRegion,depthsFolder} from './depthArt';
import {qolRegion} from './qolArt';
import type {Catalog,Cell,DeepwellCommand,Language,Run,Terrain} from './protocol';
import {liftLabel} from './IndustrialPanel';

const paint = '/deepwell/art/';
const strata = atlas.sheets['survey-strata.png'].regions;
const strataOrder = Object.keys(strata) as (keyof typeof strata)[];
const gridTop = 28;
type Marker = Cell & {id:string; name:string; image:string; frame:readonly number[]};
const depthText = (y:number)=>`${Math.max(0,y+1)} m`;

export function SurveyMap({run,catalog,terrain,language,send,close}:{run:Run;catalog:Catalog;terrain:Terrain;language:Language;
  send:(action:DeepwellCommand)=>void;close:()=>void}) {
  const t=(en:string,de:string)=>language==='de'?de:en;
  const chart=run.chart;
  const [zoom,setZoom]=useState(14), [selected,setSelected]=useState<Cell|null>(null), [pinName,setPinName]=useState('');
  const [position,setPosition]=useState(0), [height,setHeight]=useState(460);
  const scroll=useRef<HTMLDivElement>(null), canvas=useRef<HTMLCanvasElement>(null);
  const centered = useRef(false);
  const [images,setImages]=useState<Record<string,HTMLImageElement>>({});
  const known=useMemo(()=>chart?Uint8Array.from(atob(chart.known),letter=>letter.charCodeAt(0)):null,[chart?.known]);
  const oldTerrain = useMemo(()=>({removed:new Set(terrain.removed), ropes:new Set(terrain.ropes)}),[terrain]);
  const knownAt=(x:number,y:number)=>{
    if (!known || x<0 || x>=catalog.width || y< -1 || y>=catalog.height) return false;
    const i=(y+1)*catalog.width+x;
    return (known[i >> 3] & (1 << (i & 7)))!==0;
  };
  const markerList:Marker[]=catalog.depots.flatMap((depot,index)=>{
    if (!(run.expedition.visited & (1<<index))) return [];
    const repaired=Boolean(run.expedition.restored & (1<<index));
    const id=`depot${index}${repaired?'ready':''}`;
    const name=liftLabel(['upper','lower','oil','lab'][index],language);
    if (index<3) return [{...depot,id,name,image:industrialFolder+'buildings.png',frame:industrialRegion('buildings.png',industrialBuildings[id]).frame}];
    return [{...depot,id,name,image:depthsFolder+'depths-structures.png',frame:depthRegion('depths-structures.png',repaired?'lab_repaired':'lab_ruined').frame}];
  });
  if (run.discovery) markerList.push({id:'lanternHeartBlock',name:t('Lantern Heart','Laternenherz'),x:16,y:52,
    image:paint+'relics-equipment.png',frame:qolRegion('relics-equipment.png','lanternHeartBlock').frame});
  if (run.expedition.relic) markerList.push({id:'surveyRelicBlock',name:t('Survey Relic','Vermessungsrelikt'),x:21,y:111,
    image:paint+'relics-equipment.png',frame:qolRegion('relics-equipment.png','surveyRelicBlock').frame});
  if (run.depths.lens) markerList.push({id:'thermalLens',name:t('Thermal Lens','Thermallinse'),x:16,y:267,
    image:depthsFolder+'depths-items.png',frame:depthRegion('depths-items.png','thermal_lens').frame});

  useEffect(()=>{
    let live=true;
    const sources=[paint+'survey-strata.png',industrialFolder+'buildings.png',depthsFolder+'depths-structures.png',
      depthsFolder+'depths-items.png',paint+'relics-equipment.png'];
    void Promise.all(sources.map(async source=>{
      const img=new Image();img.src=source;
      try{await img.decode();return [source,img] as const;}catch{return null;}
    })).then(results=>{
      if(live)setImages(Object.fromEntries(results.filter(result=>result!==null)));
    });
    return ()=>{live=false;};
  },[]);
  useEffect(()=>{
    if(!scroll.current)return;
    const container=scroll.current;
    const observer=new ResizeObserver(()=>setHeight(container.clientHeight));
    observer.observe(container);
    return ()=>observer.disconnect();
  },[]);
  function center(cell:Cell=run,nextZoom=zoom) {
    if(scroll.current) {
      scroll.current.scrollTop=Math.max(0,gridTop+(cell.y+1.5)*nextZoom-scroll.current.clientHeight/2);
      scroll.current.scrollLeft=Math.max(0,44+(cell.x+.5)*nextZoom-scroll.current.clientWidth/2);
    }
  }
  useEffect(()=>{
    if(known && !centered.current){centered.current=true;center();}
  },[known]);
  useEffect(()=>{
    if (!canvas.current) return;
    const pixels=canvas.current;
    const dpi=Math.min(2,window.devicePixelRatio);
    const width=catalog.width*zoom+56;
    pixels.width=Math.round(width*dpi);
    pixels.height=Math.max(1,Math.round(height*dpi));
    const context=pixels.getContext('2d');
    if(!context)return;
    context.scale(dpi,dpi);
    const first=Math.max(-1,Math.floor((position-gridTop)/zoom)-1);
    const last=Math.min(catalog.height-1,Math.ceil((position+height-gridTop)/zoom)+1);
    const x0=44, y0=gridTop-position;
    const sheet=images[paint+'survey-strata.png'];
    context.font='11px system-ui';
    for (let y=first;y<=last;y++){
      const py=y0+(y+1)*zoom;
      if(y===-1 || (y+1)%10===0){
        context.fillStyle='#d3bc8f';
        context.fillText(depthText(y),3,py+zoom*.75);
      }
      const layer=y<22?0:y<52?1:y<84?2:y<116?3:y<155?4:y<195?5:y<240?6:7;
      const rect=strata[strataOrder[layer]].rect;
      for(let x=0;x<catalog.width;x++){
        if(!knownAt(x,y))continue;
        const cell=(y+1)*catalog.width+x, px=x0+x*zoom;
        const open=y===-1 || oldTerrain.removed.has(cell) || catalog.rows[y]?.[x]==='.'
          || run.industry.works && x===catalog.shaftX && y===0;
        context.fillStyle=open?'#304539':'#6d604d';
        context.fillRect(px,py,zoom,zoom);
        if(!open && sheet){
          const sx=rect[0]+(x*37)%Math.max(1,rect[2]-42), sy=rect[1]+(y*23)%Math.max(1,rect[3]-42);
          context.globalAlpha=.50;
          context.drawImage(sheet,sx,sy,42,42,px,py,zoom,zoom);
          context.globalAlpha=1;
        }
        if(oldTerrain.ropes.has(cell)){
          context.fillStyle='#e1bd7f';context.fillRect(px+zoom*.46,py,Math.max(2,zoom*.12),zoom);
        }
        const liftEnd=run.unlockedLiftStops.at(-1)?.y ?? -1;
        if(open && x===catalog.shaftX && y<=liftEnd && run.industry.works){
          context.fillStyle='#89b8b4';
          context.fillRect(px+zoom*.25,py,1.4,zoom);context.fillRect(px+zoom*.73,py,1.4,zoom);
        }
      }
    }
    for(const marker of markerList){
      const art=images[marker.image];
      if(!art || marker.y<first || marker.y>last || !knownAt(marker.x,marker.y))continue;
      const [sx,sy,sw,sh]=marker.frame;
      const w=zoom*1.85, h=w*sh/sw;
      context.drawImage(art,sx,sy,sw,sh,x0+(marker.x+.5)*zoom-w/2,y0+(marker.y+2)*zoom-h,w,h);
    }
    const dot=(cell:Cell,color:string,radius:number)=>{
      context.beginPath();context.arc(x0+(cell.x+.5)*zoom,y0+(cell.y+1.5)*zoom,radius,0,Math.PI*2);
      context.fillStyle=color;context.fill();context.strokeStyle='#0e1b17';context.lineWidth=1.5;context.stroke();
    };
    if(run.pin)dot(run.pin,'#e9b76d',5);
    dot(run,'#9fe9d2',5);
    if (selected && knownAt(selected.x,selected.y)) dot(selected,'#fbe4a4',3);
  },[known,oldTerrain,zoom,height,position,images,run.x,run.y,run.pin,selected,run.expedition.visited,run.expedition.restored]);
  function select(event:MouseEvent<HTMLCanvasElement>){
    const box=event.currentTarget.getBoundingClientRect();
    const x=Math.floor((event.clientX-box.left-44)/zoom),y=Math.floor((event.clientY-box.top+position-gridTop)/zoom)-1;
    if(knownAt(x,y))setSelected({x,y});
  }

  return <section className="dw-dialog dw-panel dw-wide-panel dw-survey" role="dialog" aria-modal="true" aria-labelledby="dw-map-title">
    <header className="dw-panel-head"><div><h2 id="dw-map-title">{t('Lantern Ridge atlas','Atlas des Laternenkamms')}</h2>
      <small>{t('Survey beacon calibrated','Vermessungsbake kalibriert')} · {depthText(run.y)}</small></div>
      <button onClick={close}>{t('Back to mine','Zur Mine')}</button></header>
    <div className="dw-map-layout">
      <div className="dw-map-viewport dw-scroll" ref={scroll} tabIndex={0} onScroll={event=>setPosition(event.currentTarget.scrollTop)}>
        <div style={{height:gridTop+(catalog.height+1)*zoom,width:catalog.width*zoom+56}}>
          <canvas ref={canvas} onClick={select} aria-label={t('Discovered mine grid','Erkundetes Minenraster')}
            style={{height,width:catalog.width*zoom+56}}/>
        </div>
      </div>
      <aside className="dw-map-aside dw-scroll" tabIndex={0}>
        <div className="dw-actions"><button onClick={()=>center()}>{t('Center on miner','Auf Figur zentrieren')}</button>
          <button disabled={zoom<=8} aria-label={t('Zoom out','Verkleinern')} onClick={()=>{setZoom(zoom-2);center(run,zoom-2);}}>−</button>
          <button disabled={zoom>=26} aria-label={t('Zoom in','Vergrößern')} onClick={()=>{setZoom(zoom+2);center(run,zoom+2);}}>+</button>
        </div>
        <h3>{t('Legend','Legende')}</h3>
        <p>{t('Teal: miner · bronze: pin or rope · pale teal: shaft rails. Shaded rock marks surveyed faces.','Türkis: Figur · Bronze: Pin oder Seil · Hellblau: Liftschienen. Schattierter Fels markiert erkundete Flächen.')}</p>
        <h3>{t('Expedition marker','Expeditionsmarkierung')}</h3>
        {run.pin && <div><strong>{run.pin.name} · {depthText(run.pin.y)}</strong><div className="dw-actions">
          <button onClick={()=>center(run.pin!)}>{t('Find pin','Pin anzeigen')}</button>
          <button onClick={()=>send({command:'map-clear'})}>{t('Remove pin','Pin entfernen')}</button>
        </div></div>}
        <form onSubmit={event=>{event.preventDefault();const cell=selected??run;
          send({command:'map-pin',part:pinName.trim(),targetX:cell.x,targetY:cell.y});setSelected(null);}}>
          <label>{selected?t('Mark selected depth','Gewählte Tiefe markieren')+' '+depthText(selected.y):t('Mark current position','Aktuelle Position markieren')}
            <input value={pinName} maxLength={40} required onChange={event=>setPinName(event.target.value)}/></label>
          <button disabled={!known || !pinName.trim()}>{t('Set pin','Pin setzen')}</button>
        </form>
        <h3>{t('Discovered landmarks','Entdeckte Orte')}</h3>
        <ul>{markerList.map(marker=><li key={marker.id}><button onClick={()=>center(marker)}>
          <DeepwellIcon id={marker.id}/>{marker.name} · {depthText(marker.y)}</button></li>)}</ul>
      </aside>
    </div>
  </section>;
}
