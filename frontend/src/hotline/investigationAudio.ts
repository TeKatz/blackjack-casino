export type InvestigationAudioKind='woodland'|'dispatch'|'room';
export function makeInvestigationSamples(kind:InvestigationAudioKind,rate=22050){
 const seconds=kind==='woodland'?13:kind==='dispatch'?9:11,out=new Float32Array(seconds*rate);let seed=20041008,slow=0,mid=0,prev=0;
 for(let i=0;i<out.length;i++){
  seed=(Math.imul(seed,1664525)+1013904223)|0;const noise=seed/2147483648,t=i/rate;slow=.995*slow+.005*noise;mid=.84*mid+.16*noise;const high=noise-prev;prev=noise;
  const edge=Math.min(1,t/.09,(seconds-t)/.12);
  if(kind==='woodland'){const gust=.5+.3*Math.sin(t*.93)+.2*Math.sin(t*2.7);const rustle=Math.max(0,Math.sin(t*2.1-.4))**8;out[i]=edge*(slow*.52*gust+mid*.17*gust+high*.018*rustle);}
  else if(kind==='dispatch'){const burst=(t>.65&&t<1.6)||(t>3.9&&t<5.2)||(t>7.1&&t<7.7);const click=[.65,1.6,3.9,5.2,7.1,7.7].reduce((v,k)=>v+Math.exp(-Math.abs(t-k)*340),0);out[i]=edge*(mid*.014+(burst?(noise-mid)*.11:0)+click*Math.sin(t*1800)*.05);}
  else out[i]=edge*(slow*.16+mid*.035+.012*Math.sin(2*Math.PI*100*t)+.006*Math.sin(2*Math.PI*200*t));
 }
 return out;
}
