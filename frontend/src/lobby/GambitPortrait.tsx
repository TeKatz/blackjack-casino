import {useEffect,useRef,useState} from 'react';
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
   const scratch=document.createElement('canvas');scratch.width=sw;scratch.height=sh;const ctx=scratch.getContext('2d',{willReadFrequently:true});if(!ctx)return;
   ctx.imageSmoothingEnabled=false;
   if(frame.rotated){ctx.translate(tx,ty+th);ctx.rotate(-Math.PI/2);ctx.drawImage(image,x,y,h,w,0,0,th,tw);}
   else ctx.drawImage(image,x,y,w,h,tx,ty,tw,th);
   // Atlas source rectangles include transparent padding. Fit the actual visible figure.
   const pixels=ctx.getImageData(0,0,sw,sh).data;
   let left=sw,top=sh,right=-1,bottom=-1;
   for(let py=0;py<sh;py++)for(let px=0;px<sw;px++)if(pixels[(py*sw+px)*4+3]>16){left=Math.min(left,px);right=Math.max(right,px);top=Math.min(top,py);bottom=Math.max(bottom,py);}
   if(right<left||bottom<top)return;
   const cw=right-left+1,ch=bottom-top+1,pad=Math.max(2,Math.ceil(Math.max(cw,ch)*.09));
   canvas.width=cw+2*pad;canvas.height=ch+2*pad;
   const out=canvas.getContext('2d');if(!out)return;
   out.imageSmoothingEnabled=false;out.drawImage(scratch,left,top,cw,ch,pad,pad,cw,ch);
   setReady(true);
  }).catch(()=>{});
  return()=>{cancelled=true;};
 },[name]);
 return <span className={'gambit-pixel-portrait'+(portrait?' close':'')+(ready?' ready':'')} aria-hidden="true"><canvas ref={ref} style={{visibility:ready?'visible':'hidden'}}/></span>;
}
