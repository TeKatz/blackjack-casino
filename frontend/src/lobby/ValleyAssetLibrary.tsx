import {memo,useEffect,useRef} from 'react';
import {frameCanvas,type PixelAsset} from './valleyAssets';

export const AssetThumbnail=memo(function AssetThumbnail({asset,frame=0}:{asset:PixelAsset;frame?:number}){
 const canvas=useRef<HTMLCanvasElement>(null);
 useEffect(()=>{const c=canvas.current?.getContext('2d');if(!c)return;c.clearRect(0,0,asset.w,asset.h);c.drawImage(frameCanvas(asset,Math.min(frame,asset.frames.length-1)),0,0);},[asset,frame]);
 return <canvas ref={canvas} width={asset.w} height={asset.h} aria-hidden="true"/>;
});
