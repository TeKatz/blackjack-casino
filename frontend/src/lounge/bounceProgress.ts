import type {Round} from './bouncePhysics';
import {stages} from './bounceLevels.ts';

export type Facts=Record<string,number>;
const fields=['shots','gold','caught','score','best','chain',...stages.map(n=>'win'+n)];
const key=(owner:string)=>'lounge.bounce.v1.'+owner;

export function career(owner:string,native?:Facts|null):Facts{
  let local:Facts={};
  try{local=JSON.parse(localStorage.getItem(key(owner))??'{}');}catch{/* use profile */}
  const facts:Facts={};
  for(const name of fields){
    const value=local?.[name];
    facts[name]=Math.max(native?.[name]??0,Number.isSafeInteger(value)&&value<=1e12?value:0);
  }
  return facts;
}

export function recordShot(f:Facts,g:Round,gold:number,score:number){
  f.shots++;
  f.gold+=gold;
  f.score+=score;
  f.best=Math.max(f.best,g.score);
  f.chain=Math.max(f.chain,g.chain);
  if(g.caught)f.caught++;
  if(!g.left)f['win'+g.level]++;
}

export function send(owner:string,facts:Facts){
  try{localStorage.setItem(key(owner),JSON.stringify(facts));}catch{/* native persistence still works */}
  try{window.chrome?.webview?.postMessage({type:'lounge.bounce.observe',version:1,owner,facts});}
  catch{/* retry cumulative values on the next shot or mount */}
}
