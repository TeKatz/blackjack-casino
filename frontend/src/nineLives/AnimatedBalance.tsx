import {memo,useLayoutEffect,useRef} from 'react';
import {balanceDuration,interpolateBalance,moneyText} from './resultFeedback';
import type {NineReelSpeed} from './reelMotion';
/** Update only the balance text, not the React reel tree. */
export const AnimatedBalance=memo(function AnimatedBalance({value,motion,speed}:{value:string;motion:boolean;speed:NineReelSpeed}){
 const node=useRef<HTMLElement>(null),current=useRef(Number(value));
 const initial=useRef(moneyText(value));
 useLayoutEffect(()=>{
  const el=node.current;if(!el)return;
  const from=current.current,to=Number(value);
  let frame=0;
  const update=(v:number)=>{current.current=v;el.textContent=moneyText(v);};
  if(!motion||from===to||!Number.isFinite(from)||!Number.isFinite(to)){update(to);return;}
  const start=performance.now(),duration=balanceDuration(speed);
  const tick=(now:number)=>{const p=Math.min(1,(now-start)/duration);update(interpolateBalance(from,to,p));if(p<1)frame=requestAnimationFrame(tick);};
  frame=requestAnimationFrame(tick);
  return()=>cancelAnimationFrame(frame);
 },[value,motion,speed]);
 return <strong ref={node} className="nine-animated-balance" data-balance-target={value}>{initial.current}</strong>;
});
