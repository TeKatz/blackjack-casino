export type InvestigationAudioKind='woodland'|'dispatch'|'room'|'routing-log'|'routing-reference';
export function makeInvestigationSamples(kind:InvestigationAudioKind,rate=22050){
 const routing=kind==='routing-log'||kind==='routing-reference';
 const seconds=routing?8:kind==='woodland'?13:kind==='dispatch'?9:11,out=new Float32Array(seconds*rate);let seed=20041008,slow=0,mid=0,prev=0;
 for(let i=0;i<out.length;i++){
  seed=(Math.imul(seed,1664525)+1013904223)|0;const noise=seed/2147483648,t=i/rate;slow=.995*slow+.005*noise;mid=.84*mid+.16*noise;const high=noise-prev;prev=noise;
  const edge=Math.min(1,t/.09,(seconds-t)/.12);
  if(routing){const offset=kind==='routing-log'?.8:0,centres=[1.15+offset,1.95+offset,3.95+offset],pulse=centres.reduce((sum,k)=>{const u=t-k;return sum+(u>=0&&u<.22?Math.sin(Math.PI*u/.22)**2:0);},0),tone=Math.sin(2*Math.PI*880*t)*.65+Math.sin(2*Math.PI*1320*t)*.35;out[i]=edge*(mid*(kind==='routing-log'?.12:.035)+slow*.2+pulse*tone*(kind==='routing-log'?.19:.27));}
  else if(kind==='woodland'){const gust=.5+.3*Math.sin(t*.93)+.2*Math.sin(t*2.7);const rustle=Math.max(0,Math.sin(t*2.1-.4))**8;out[i]=edge*(slow*.52*gust+mid*.17*gust+high*.018*rustle);}
  else if(kind==='dispatch'){const burst=(t>.65&&t<1.6)||(t>3.9&&t<5.2)||(t>7.1&&t<7.7);const click=[.65,1.6,3.9,5.2,7.1,7.7].reduce((v,k)=>v+Math.exp(-Math.abs(t-k)*340),0);out[i]=edge*(mid*.014+(burst?(noise-mid)*.11:0)+click*Math.sin(t*1800)*.05);}
  else out[i]=edge*(slow*.16+mid*.035+.012*Math.sin(2*Math.PI*100*t)+.006*Math.sin(2*Math.PI*200*t));
 }
 return out;
}
