import {useEffect,useRef} from 'react';
import type {ReactNode} from 'react';
import {HERO_IMAGE_WIDTH,HERO_IMAGE_HEIGHT,HERO_PLANES,heroCoverWidth,heroPointerTarget} from './heroResolution';

/** Four separately decoded, aligned plates. The crop and overscan are shared,
 * but the depth offsets are independent. No scaled sprite-atlas seams. */
export function LobbyHero({de,motionEnabled,children}:{de:boolean;motionEnabled:boolean;children?:ReactNode}) {
 const host=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  const element=host.current;
  if(!element)return;
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  let frame=0,x=0,y=0,targetX=0,targetY=0;
  const apply=()=>{
   for(const plane of HERO_PLANES){
    element.style.setProperty('--hero-'+plane.id+'-x',(x*plane.x).toFixed(2)+'px');
    element.style.setProperty('--hero-'+plane.id+'-y',(y*plane.y).toFixed(2)+'px');
   }
   element.style.setProperty('--hero-light-x',(x*.45).toFixed(2)+'px');
  };
  const paint=()=>{
   frame=0;
   x+=(targetX-x)*.16;y+=(targetY-y)*.16;
   if(Math.abs(targetX-x)+Math.abs(targetY-y)<=.06){x=targetX;y=targetY;}
   apply();
   if(x!==targetX||y!==targetY)frame=requestAnimationFrame(paint);
  };
  const schedule=()=>{if(!frame)frame=requestAnimationFrame(paint);};
  const reset=()=>{
   targetX=targetY=0;
   if(!motionEnabled||reduced.matches){
    cancelAnimationFrame(frame);frame=0;x=y=0;apply();
   }else schedule();
  };
  const move=(event:PointerEvent)=>{
   if(!motionEnabled||reduced.matches||event.pointerType==='touch')return;
   const rect=element.getBoundingClientRect();
   const target=heroPointerTarget(event.clientX-rect.left,event.clientY-rect.top,rect.width,rect.height);
   targetX=target.x;targetY=target.y;schedule();
  };
  const size=()=>{
   const rect=element.getBoundingClientRect();
   element.style.setProperty('--hero-art-width',heroCoverWidth(rect.width,rect.height)+'px');
  };
  const observer=new ResizeObserver(size);
  observer.observe(element);size();reset();
  element.addEventListener('pointermove',move);
  element.addEventListener('pointerleave',reset);
  element.addEventListener('pointercancel',reset);
  window.addEventListener('blur',reset);
  reduced.addEventListener('change',reset);
  return ()=>{
   observer.disconnect();
   element.removeEventListener('pointermove',move);
   element.removeEventListener('pointerleave',reset);
   element.removeEventListener('pointercancel',reset);
   window.removeEventListener('blur',reset);
   reduced.removeEventListener('change',reset);
   cancelAnimationFrame(frame);
   for(const plane of HERO_PLANES)for(const axis of ['x','y'])
    element.style.removeProperty('--hero-'+plane.id+'-'+axis);
   element.style.removeProperty('--hero-light-x');
   element.style.removeProperty('--hero-art-width');
  };
 },[motionEnabled]);
 useEffect(()=>{
  const element=host.current;
  if(!element)return;
  let live=true;
  const images=Array.from(element.querySelectorAll<HTMLImageElement>('img.lobby-hero-layer'));
  if(images.length===HERO_PLANES.length){
   // Reveal the fully decoded scene atomically; the room is the static fallback.
   void Promise.all(images.map(image=>image.decode())).then(()=>{
    if(live&&images.every(image=>image.naturalWidth===HERO_IMAGE_WIDTH&&image.naturalHeight===HERO_IMAGE_HEIGHT))
     element.dataset.artReady='true';
   }).catch(()=>{/* Keep the independently loaded room as the fallback. */});
  }
  return ()=>{live=false;delete element.dataset.artReady;};
 },[]);
 return <div ref={host} className="lobby-hero" data-motion={motionEnabled}>
  <div className="lobby-hero-art" aria-hidden="true">
   {HERO_PLANES.map(plane=><img key={plane.id} className={'lobby-hero-layer lobby-hero-layer-'+plane.id}
    src={'/lobby/art/'+plane.file} width={HERO_IMAGE_WIDTH} height={HERO_IMAGE_HEIGHT}
    alt="" draggable={false} decoding="async" loading="eager"/>)}
   <div className="lobby-hero-light"/>
   <div className="lobby-hero-sheen"/>
  </div>
  <div className="hero-copy">
   <span className="lobby-eyebrow">— &nbsp; THE MIDNIGHT CLUB &nbsp; —</span>
   <h1>{de?'Eine Nacht wie keine andere.':'A different kind of night.'}</h1>
   <p>{de?'Wähle deinen Tisch. Finde deinen Rhythmus. Fühl dich zu Hause.':
    'Choose your table. Find your rhythm. Make yourself at home.'}</p>
   {children&&<div className="editorial-hero-actions">{children}</div>}
  </div>
 </div>;
}
