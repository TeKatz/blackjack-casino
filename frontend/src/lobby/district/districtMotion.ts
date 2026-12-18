import type {Cell,Lot} from './districtModel';
export type View={turn:number;zoom:number;panX:number;panY:number};
export const defaultView:View={turn:0,zoom:1,panX:0,panY:0};
export const CAMERA_MS=240;
export const BUILD_MS=340;
export const REMOVE_MS=280;
export const REJECT_MS=240;
export const clamp01=(n:number)=>Math.max(0,Math.min(1,n));
export const ease=(n:number)=>{const t=clamp01(n);return t*t*(3-2*t);};
export const sameView=(a:View,b:View)=>a.turn===b.turn&&a.zoom===b.zoom&&a.panX===b.panX&&a.panY===b.panY;
export function interpolateView(a:View,b:View,t:number):View{
 const e=ease(t);return {turn:a.turn+(b.turn-a.turn)*e,zoom:a.zoom+(b.zoom-a.zoom)*e,panX:a.panX+(b.panX-a.panX)*e,panY:a.panY+(b.panY-a.panY)*e};
}
export const centeredView=(turn:number):View=>({...defaultView,turn:Math.round(turn/4)*4 || 0});
export type BuildEffect={lot:Lot;start:number}&({kind:'build'}|{kind:'remove';model:string;rotation:number});
export type Rejection={cell:Cell;start:number};
export function buildPose(t:number){const x=clamp01(t),e=1-Math.pow(1-x,3);return {scale:.76+.24*e+.055*Math.sin(x*Math.PI),lift:.23*Math.pow(1-x,2),alpha:1};}
export function removePose(t:number){const x=ease(t);return {scale:1-.65*x,lift:.08*x,alpha:1-x};}
export function projectCell(cell:Cell,size:number,width:number,height:number,scale:number,view:View){
 const a=Math.PI/4+view.turn*Math.PI/2,c=Math.cos(a),s=Math.sin(a),x=cell.x-size/2+.5,z=cell.z-size/2+.5;
 return {x:width/2+view.panX+(x*c-z*s)*scale,y:height/2+view.panY+(x*s+z*c)*scale*.5};
}
