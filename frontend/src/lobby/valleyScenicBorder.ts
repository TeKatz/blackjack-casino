import {areaSizes,type AreaId,type ValleyMap} from './valleyMaps';
export const borderNoise=(x:number,z:number)=>{const a=Math.sin(x*127.1+z*311.7)*43758.5453;return a-Math.floor(a);};
export function outsideDistance(x:number,z:number,width:number,height:number){return Math.max(0,-x,-z,x-width+1,z-height+1);}
export function outsideSlot(map:ValleyMap|undefined,area:AreaId,x:number,z:number):string{
 const [w,h]=areaSizes[area],dist=outsideDistance(x,z,w,h);
 if(!dist)return '';
 if(map?.indoor||area==='home'||area==='shop'||area==='inn'||area==='workshop')return 'room-surround';
 const bx=Math.max(0,Math.min(w-1,x)),bz=Math.max(0,Math.min(h-1,z));
 // Continue rivers at the edge; keep the correct route clear for off-map scenery.
 if(map?.tiles[bz]?.[bx]==='w'&&(x===bx||z===bz))return 'terrain-water';
 const path=map?.portals.some(p=>(p.x===0&&x<0&&z===p.z)||(p.x===w-1&&x>=w&&z===p.z)||(p.z===0&&z<0&&x===p.x)||(p.z===h-1&&z>=h&&x===p.x));
 if(path)return 'terrain-path';
 if(map?.tiles[bz]?.[bx]==='a'&&dist<=2)return 'terrain-sand';
 return area==='woods'||area==='highlands'||dist>3&&borderNoise(Math.floor(x/4),Math.floor(z/4))>.6?'terrain-meadow':'terrain-grass';
}
export function outsideProp(area:AreaId,x:number,z:number,slot:string,dist:number):string|null{
 if(dist<=0||slot==='terrain-water'||slot==='terrain-path'||slot==='room-surround')return null;
 const n=borderNoise(x+57,z-19);
 // Keep a subtle border on the first tile, denser woodland beyond it.
 if(dist>=2&&n>((area==='woods'||area==='highlands') ? .64 : .78))return 'tree';
 if(n>.72)return 'prop-farm-bush';
 if(n>.53)return 'prop-farm-grass';
 if(n<.12)return 'prop-farm-wildflowers';
 return null;
}
export function drawRoomSurround(c:CanvasRenderingContext2D,x:number,z:number,dist:number){
 const a=x*16,b=z*16;
 c.fillStyle=dist===1?'#594b3d':dist===2?'#403b33':'#30352f';c.fillRect(a,b,16,16);
 c.fillStyle=dist===1?'#79624a':'#46483e';
 c.fillRect(a,b,16,1);c.fillRect(a+(z%2===0?8:0),b+1,1,15);
 c.fillStyle='#242d2866';c.fillRect(a,b+15,16,1);
}
