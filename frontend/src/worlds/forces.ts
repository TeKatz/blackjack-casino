import {clamp} from './terrain';
import type {World,Point} from './terrain';
export const powers=[
 ['rain','Regen','Rain','#5cbeff'],['bloom','Blüte','Bloom','#86ff96'],
 ['warm','Wärme','Warmth','#ffbb63'],['frost','Eiszeit','Ice age','#e2faff'],
 ['drought','Dürre','Drought','#ed9241'],['flood','Flut','Flood','#45e6fa'],
 ['quake','Erdbeben','Earthquake','#eabb92'],['volcano','Vulkan','Volcano','#ff5e20'],
 ['impact','Meteorit','Meteor','#ffe29b']
] as const;
export type Power=typeof powers[number][0];
export type Strike={kind:Power;centre:Point;radius:number;strength:number};
export function applyStrike(points:Float32Array,w:World,climate:Float32Array,base:Float32Array,event:Strike){
 const {kind,centre:[x,y,z],radius,strength}=event;
 for(let i=0;i<w.heights.length;i++){
  const j=3*i;
  const r=Math.sqrt(Math.max(0,2-2*(points[j]*x+points[j+1]*y+points[j+2]*z)))/radius;
  if(r>=1)continue;
  const weight=strength*(1-r*r)**2;
  const wet=climate[j+1],growth=climate[j+2];
  let h=w.heights[i];
  switch(kind){
   case 'bloom':
    climate[j+2]=clamp(growth+weight,0,1);
    climate[j+1]=clamp(wet+.5*weight,0,1);break;
   case 'rain':climate[j+1]=clamp(wet+weight,0,1);break;
   case 'frost':climate[j]-=65*weight;break;
   case 'warm':climate[j]+=45*weight;break;
   case 'drought':
    climate[j+1]=Math.max(0,wet-weight);
    climate[j+2]=Math.max(0,growth-weight);climate[j]+=25*weight;break;
   case 'flood':h-=weight*.102;climate[j+1]=1;break;
   case 'quake':{
    const fault=(points[j]-x)*.73+(points[j+1]-y)*.38-(points[j+2]-z)*.59;
    h+=.057*weight*Math.tanh(fault*220);break;
   }
   case 'volcano':
    h+=strength*(.20*(1-r)**1.35-.092*Math.exp(-r*r*85));
    climate[j]+=48*weight;climate[j+2]*=1-weight;break;
   case 'impact':
    h+=strength*(.04*Math.exp(-((r-.72)**2)*85)-.165*Math.max(0,1-r*r*2.35));
    climate[j+2]*=1-weight;climate[j]+=32*weight;break;
  }
  climate[j]=clamp(climate[j],base[i]-65,base[i]+65);
  w.heights[i]=clamp(h,-.15,.17);
 }
}
