import {useEffect,useRef,useState} from 'react';
import {asset,MODELS,BUILDINGS} from './districtModel';
import type {Kind} from './districtModel';
const building=(id:Kind)=>BUILDINGS.find(b=>b.id===id)??BUILDINGS[0];
import type {ModelAsset} from './districtModel';
import {previewKey,requestPreview} from './districtPreviewRender';
import type {PreviewPart,PreviewSize} from './districtPreviewRender';

const model=(id:string)=>MODELS.find(m=>m.id===id)??building('house-a');
export const RESEARCH_PREVIEW:readonly PreviewPart[]=[{model:model('research-landmark'),scale:2.5},{model:building('avenue-oak'),x:-1.55,z:.7,scale:.32},{model:building('avenue-oak'),x:-1.55,z:-.2,scale:.32},{model:building('avenue-oak'),x:1.55,z:.7,scale:.32}];
export const CITY_PREVIEW:readonly PreviewPart[]=[
 ...[-2,-1,1,2].map((x):PreviewPart=>({model:building('road'),x,z:0})),
 ...Array.from({length:3},(_,i):PreviewPart=>({model:building('road'),x:0,z:i+1,rotation:1})),
 {model:model('road-crossroad'),x:0,z:0},
 {model:building('house-a'),x:-2,z:1},{model:building('house-c'),x:-1,z:1},{model:building('house-e'),x:-2,z:2},
 {model:building('office-tower'),x:-1.5,z:-1.2,scale:1.05},
 {model:building('residential-skyscraper'),x:.1,z:-1.4,scale:1.25},
 {model:building('business-skyscraper'),x:1.65,z:-1.25,scale:1.1},
 {model:building('shop'),x:1,z:1},{model:building('office'),x:2,z:1},
 {model:building('tree'),x:1,z:2,scale:.65},{model:building('park'),x:2,z:2},
];
export function DistrictPreview({model,parts,size='small',road,priority=false,fallbackSrc}:{model?:ModelAsset;parts?:readonly PreviewPart[];size?:PreviewSize;road?:string;priority?:boolean;fallbackSrc?:string}){
 const scene=parts??(model?[{model}]:[]),key=previewKey(scene,size);
 const ref=useRef<HTMLSpanElement>(null),[result,setResult]=useState<{key:string;url:string}|null>(null);
 useEffect(()=>{
  let alive=true,observer:IntersectionObserver|undefined;
  const load=()=>{observer?.disconnect();if(!scene.length)return;requestPreview(scene,size).then(url=>{if(alive)setResult({key,url});},()=>{if(alive&&model&&size==='small')setResult({key,url:asset(model,true)});});};
  if(priority||typeof IntersectionObserver==='undefined'||!ref.current)load();
  else{observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting))load();},{rootMargin:'100px'});observer.observe(ref.current);}
  return()=>{alive=false;observer?.disconnect();};
 // The key contains every scene parameter. Parent renders must not restart work.
 },[key,priority]);
 return <span ref={ref} className={'district-hi-preview district-hi-preview--'+size} aria-hidden="true">{result?.key===key?<img src={result.url} alt="" draggable={false} data-road={road}/>:fallbackSrc?<img className="district-hi-preview-fallback" src={fallbackSrc} alt="" draggable={false}/>:<span className="district-hi-preview-placeholder"/>}</span>;
}
