import {useEffect,useState} from 'react';
import type {ComponentProps,CSSProperties} from 'react';
import {depthRegion,depthsFolder} from './depthArt';

const variants = ['primary','secondary','focus'] as const;
type Plaques = Record<typeof variants[number],string>;
let atlas:Promise<Plaques> | null = null;

function loadPlaques() {
  return atlas ??= (async ()=>{
    const image = new Image();
    image.src = depthsFolder+'depths-ui.png';
    await image.decode();
    const result = {} as Plaques;
    for (const id of variants) {
      const [x,y,w,h] = depthRegion('depths-ui.png','button_'+id,true).frame;
      const pixels = document.createElement('canvas');
      pixels.width = w;
      pixels.height = h;
      const context = pixels.getContext('2d');
      if (!context) throw new Error('Deepwell menu art could not be cropped');
      context.drawImage(image,x,y,w,h,0,0,w,h);
      result[id] = `url(${pixels.toDataURL()})`;
    }
    return result;
  })();
}

export function useMenuPlaques() {
  const [art,setArt] = useState<Plaques | null>(null);
  useEffect(()=>{
    let active = true;
    void loadPlaques().then(plaques=>{if(active)setArt(plaques);}).catch(()=>{});
    return ()=>{active = false;};
  },[]);
  return art;
}

export function DeepwellWordmark() {
  return <h1 className="dw-wordmark">
    <span className="dw-sr">Deepwell</span>
    <span aria-hidden="true" className="dw-wordmark-art" style={depthRegion('depths-ui.png','title_wordmark',true).style}/>
  </h1>;
}

export function MenuPlaque({art,primary,children,className,...button}: ComponentProps<'button'> & {art:Plaques | null;primary?:boolean}) {
  const style = art ? {'--dw-plate':primary ? art.primary : art.secondary,'--dw-plate-focus':art.focus} as CSSProperties : undefined;
  return <button {...button} type="button" className={`dw-plaque ${primary ? 'dw-plaque-primary' : ''} ${className ?? ''}`}
    data-painted={Boolean(art)} style={style}><span className="dw-plaque-label">{children}</span></button>;
}
