import {clamp} from './terrain';
import type {World} from './terrain';
const unit=(v:number)=>clamp(v,0,1);
export const emptyEcology={age:0,season:0,soil:0,forest:0,grass:0,plankton:0,fish:0,marinePredators:0,disease:0,extinctions:0,fossils:0,era:0,history:[] as {age:number;land:number;marine:number}[]};
export function ecosystem(points:Float32Array,links:number[][]){
 const n=links.length, stride=8;
 // Nutrients, grass, woody plants, detritus, plankton, fish, marine predators, pathogens.
 const cells=new Float32Array(n*stride),next=new Float32Array(cells.length),heights=new Float32Array(n),plate=new Uint8Array(n),sediment=new Float32Array(n);
 const centers=Array.from({length:12},(_,i)=>{const y=1-2*(i+.5)/12,r=Math.sqrt(1-y*y),a=i*2.399963;return [r*Math.cos(a),y,r*Math.sin(a)];});
 let age=0,elapsed=0,extinctions=0,fossils=0,previous=0,history:typeof emptyEcology.history=[];
 let summary={...emptyEcology};
 function reset(w:World,climate:Float32Array){
  cells.fill(0);sediment.fill(0);for(let i=0;i<n;i++){let best=-Infinity;for(let p=0;p<centers.length;p++){const c=centers[p],score=c[0]*points[i*3]+c[1]*points[i*3+1]+c[2]*points[i*3+2];if(score>best){best=score;plate[i]=p;}}}age=elapsed=extinctions=fossils=previous=0;history=[];
  for(let i=0;i<n;i++){const k=i*stride,b=climate[i*3+2];cells[k]=.65;cells[k+1]=b*.7;cells[k+2]=b*.3;if(w.heights[i]<=w.sea){cells[k+4]=.35;cells[k+5]=.12;cells[k+6]=.025;}}
  measure();
 }
 function measure(){
  const sums=Array(8).fill(0) as number[];
  for(let i=0;i<cells.length;i++)sums[i%stride]+=cells[i];
  summary={age,season:Math.floor(age/60)%4,soil:Math.round(sums[0]/n*100),grass:Math.round(sums[1]/n*100),forest:Math.round(sums[2]/n*100),plankton:Math.round(sums[4]*10),fish:Math.round(sums[5]*10),marinePredators:Math.round(sums[6]*10),disease:Math.round(sums[7]/n*100),extinctions,fossils,era:Math.floor(age/600),history:history.slice()};
 }
 function tick(w:World,climate:Float32Array,dt:number){
  age+=dt;elapsed+=dt;if(elapsed<1)return false;
  const d=Math.min(elapsed,2);elapsed=0;
  let terrainChanged=false;heights.set(w.heights);
  for(let i=0;i<n;i++){
   const k=i*stride,j=i*3,h=w.heights[i],water=h<=w.sea;
   let [soil,grass,wood,dead,p,fish,pred,pathogen]=cells.subarray(k,k+stride);
   const adjacent=links[i];let avg=0,spread=0,marine=0,boundary=0,upstream=0,weight=0;
   for(const a of adjacent){avg+=heights[a];if(plate[a]!==plate[i])boundary++;const flow=Math.max(0,(points[a*3]-points[j])*Math.cos(points[j+1]*9)+(points[a*3+2]-points[j+2])*Math.sin(points[j+1]*9));upstream+=cells[a*stride+5]*flow;weight+=flow;spread+=cells[a*stride+2];marine+=cells[a*stride+5];}
   const count=Math.max(1,adjacent.length);
   const temp=climate[j],wet=climate[j+1],suit=unit((temp+8)/24)*unit(wet*1.6);
   if(water){
    dead+=d*(grass+wood)*.05;grass*=1-d*.08;wood*=1-d*.08;
    const light=unit(1-(w.sea-h)*8)*unit((temp+18)/35);
    const eat=Math.min(p,fish*p*d*.18),hunt=Math.min(fish,pred*fish*d*.22);
    p=unit(p+d*(.13*light*(1-p)-.025*p)-eat);
    fish=unit(fish+eat*.65-hunt-d*.025*fish+d*.04*((weight>0?upstream/weight:marine/count)-fish));
    pred=unit(pred+hunt*.6-d*.035*pred);
   }else{
    const grazing=Math.max(0,grass+wood-climate[j+2]);
    grass=Math.max(0,grass-grazing*.7);wood=Math.max(0,wood-grazing*.3);
    const loss=d*(.012+pathogen*.07+(1-suit)*.07);
    dead+=loss*(grass+wood);
    grass=unit(grass+ d*.12*suit*soil*(1-grass-wood)-loss*grass);
    wood=unit(wood+d*.045*suit*soil*(spread/count+.02)*(1-wood)-loss*wood);
    soil=unit(soil+d*(dead*.08-.025*(grass+wood)+.005));
    pathogen=unit(pathogen+d*(.06*(grass+wood)*pathogen+.002-.04*pathogen));
    p*=1-d*.12;fish*=1-d*.12;pred*=1-d*.12;
    climate[j+2]=unit(grass+wood);
   }
   dead=unit(dead*(1-d*.07));
   next.set([soil,grass,wood,dead,p,fish,pred,pathogen],k);
   // Slow diffusion and deterministic tectonic uplift, independent of render rate.
   const uplift=Math.sin(points[j]*8+points[j+2]*5+w.seed)*Math.cos(points[j+1]*7+age/900)*.000003;
   const erosion=Math.max(0,h-avg/count)*wet*.001*d;
   const deposit=Math.min(sediment[i],Math.max(0,avg/count-h)*.001*d);
   sediment[i]=unit(sediment[i]+erosion-deposit);
   const tectonic=boundary/count*Math.sin(plate[i]*2.1+w.seed+age/800)*.000025;
   const change=d*((avg/count-h)*.0008+uplift+tectonic)-erosion+deposit;
   if(Math.abs(change)>1e-8){w.heights[i]=clamp(h+change,-.15,.17);terrainChanged=true;}
  }
  cells.set(next);measure();
  const total=summary.grass+summary.forest+summary.fish/1000;
  if(history.length&&age-history[history.length-1].age>=30&&previous>5&&total<previous*.55){extinctions++;fossils+=Math.round(previous);}
  if(!history.length||age-history[history.length-1].age>=30){history.push({age:Math.floor(age),land:summary.grass+summary.forest,marine:summary.fish});if(history.length>120)history.shift();previous=total;}
  measure();return terrainChanged;
 }
 function save(){let raw='';const bytes=Uint8Array.from(cells,v=>Math.round(unit(v)*255));for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192));return {age,elapsed,extinctions,fossils,previous,history,data:btoa(raw)};}
 function restore(value:ReturnType<typeof save>){
  try{const raw=atob(value.data);if(raw.length!==cells.length||![value.age,value.elapsed,value.extinctions,value.fossils,value.previous].every(v=>Number.isFinite(v)&&v>=0)||!Array.isArray(value.history)||value.history.length>120||!value.history.every(h=>[h.age,h.land,h.marine].every(Number.isFinite)))return false;
   for(let i=0;i<raw.length;i++)cells[i]=raw.charCodeAt(i)/255;
   ({age,elapsed,extinctions,fossils,previous,history}=value);measure();return true;
  }catch{return false;}
 }
 return {reset,tick,save,restore,stats:()=>summary};
}
