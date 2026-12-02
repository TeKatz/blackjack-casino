import {useEffect,useRef,useState} from 'react';
import {Figure} from './GambitArt';
import {unitName,unitUrl,loadAtlas,idleFrames} from './gambitAssets';
export function GambitPortrait({hero=0,enemy,portrait=false}:{hero?:number;enemy?:number;portrait?:boolean}){
 const ref=useRef<HTMLCanvasElement>(null),[ready,setReady]=useState(false),name=unitName(hero,enemy);
 useEffect(()=>{
  let cancelled=false;setReady(false);if(!name)return;
  const image=new Image();
  const loaded=new Promise<void>((resolve,reject)=>{image.onload=()=>resolve();image.onerror=reject;image.src=unitUrl(name,'png');});
  Promise.all([loadAtlas(name),loaded]).then(([a])=>{
   const frame=idleFrames(a)[0],canvas=ref.current;if(cancelled||!canvas||!frame)return;
   const [x,y,w,h]=frame.frame,[sw,sh]=frame.source,[tx,ty,tw,th]=frame.trim;
   canvas.width=sw;canvas.height=sh;const ctx=canvas.getContext('2d');if(!ctx)return;
   ctx.imageSmoothingEnabled=false;
   if(frame.rotated){ctx.translate(tx,ty+th);ctx.rotate(-Math.PI/2);ctx.drawImage(image,x,y,h,w,0,0,th,tw);}
   else ctx.drawImage(image,x,y,w,h,tx,ty,tw,th);
   setReady(true);
  }).catch(()=>{});
  return()=>{cancelled=true;};
 },[name]);
 return <span className={'gambit-pixel-portrait'+(portrait?' close':'')+(ready?' ready':'')} aria-hidden="true"><canvas ref={ref} style={{visibility:ready?'visible':'hidden'}}/>{!ready&&<Figure hero={hero} enemy={enemy} portrait={portrait}/>}</span>;
}
