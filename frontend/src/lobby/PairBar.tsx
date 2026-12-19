import {useEffect,useState,useSyncExternalStore} from 'react';
import {listenCoop} from './coopInput';
import type {Action} from './coopInput';
import './pairBar.css';

type Player={name:string;color:string;input:string};
type Pair={mode:string;turn:0|1;players:[Player,Player];scores:number[];chips:number[];
 result:string;ai:number;spins:number;locked:boolean;firstBet:number|null;boundary:number;de:boolean};
let current:Pair|null=null;
const subscribers=new Set<()=>void>();
function subscribe(fn:()=>void){subscribers.add(fn);return ()=>{subscribers.delete(fn);};}
const read=()=>current;
let spin:Pair|null=null;
function publish(pair:Pair){
 current=pair;
 subscribers.forEach(fn=>fn());
}
export function revealPairSpin(){
 if(spin)publish(spin);
 spin=null;
}
export function usePair(){return useSyncExternalStore(subscribe,read,read);}

// Metadata travels alongside the normal host response, never inside a game's save.
if(typeof window!=='undefined')window.chrome?.webview?.addEventListener('message',(event:MessageEvent)=>{
 const pair=event.data?.pair;
 if(!pair||!Array.isArray(pair.players)||pair.players.length!==2||![0,1].includes(pair.turn))return;
 // The host settles immediately. Do not reveal balances or winners before the wheel stops.
 if((event.data.type==='roulette.result'&&event.data.data?.success)||spin){spin=pair;return;}
 publish(pair);
});

// Navigate the enabled controls of the actual game, including its own dialogs.
function navigate(action:Action){
 const scope=document.querySelector('dialog[open], [role="dialog"][aria-modal="true"]')??document.getElementById('root');
 if(!scope)return;
 const items=Array.from(scope.querySelectorAll<HTMLElement>('button:enabled,[role="button"],[tabindex="0"]'))
  .filter(el=>!el.closest('.pair-bar,[inert],[aria-hidden="true"]')&&el.getAttribute('aria-disabled')!=='true'&&el.getClientRects().length);
 const active=items.find(el=>el===document.activeElement);
 if(action==='cancel'){active?.blur();return;}
 if(!active){items[0]?.focus();return;}
 if(action==='confirm'){active.click();return;}
 const vertical=action==='up'||action==='down',sign=action==='up'||action==='left'?-1:1;
 const origin=active.getBoundingClientRect();
 let target:HTMLElement|undefined,best=Infinity;
 for(const el of items){
  const r=el.getBoundingClientRect();
  const dx=r.left+r.width/2-origin.left-origin.width/2,dy=r.top+r.height/2-origin.top-origin.height/2;
  const forward=(vertical?dy:dx)*sign;
  if(forward<=2)continue;
  const distance=forward+Math.abs(vertical?dx:dy)*3;
  if(distance<best){best=distance;target=el;}
 }
 target?.focus();
}

export function PairBar(){
 const pair=usePair();
 const [top,setTop]=useState(false);
 const first=pair?.players[0].input,second=pair?.players[1].input;
 useEffect(()=>{
  if(!first||!second||pair?.mode==='pinball')return;
  const turn=()=>current?.turn===1?'second' as const:'first' as const;
  return listenCoop({first,second},turn,(seat,action)=>{if(seat===turn())navigate(action);},()=>{},()=>{},true);
 },[first,second,pair?.mode]);
 if(!pair)return null;
 const {players,mode,turn,result,scores,chips,de}=pair;
 const t=(en:string,ger:string)=>de?ger:en;
 const pin=mode==='pinball',wheel=mode.startsWith('roulette');
 function suffix(i:number){
  if(pin)return i===0?t('Left','Links'):t('Right','Rechts');
  if(wheel||mode==='blackjack')return chips[i]+' ◈';
  if(mode==='chess-vs')return i===0?t('White','Weiß'):t('Black','Schwarz');
  if(mode==='dice-team'||mode==='dice-vs'||mode==='memory-vs'||mode.startsWith('words'))return scores[i];
  return '';
 }
 const labels:Record<string,string>={won:t('Team victory','Team gewonnen'),lost:t('Team defeated','Team verloren'),
  draw:t('Draw','Unentschieden'),first:players[0].name+t(' wins',' gewinnt'),second:players[1].name+t(' wins',' gewinnt')};
 const goal=wheel?pair.spins+'/10'+(mode==='roulette'?' · '+(chips[0]+chips[1])+'/3000':''):
  mode==='dice-team'?'Team '+(scores[0]+scores[1])+' · '+t('AI ','KI ')+pair.ai:
  mode==='blackjack'&&pair.firstBet!=null?'P1 · '+pair.firstBet+' ◈':
  mode==='memory'?t('One card each','Je eine Karte'):mode==='memory-vs'?t('Match keeps turn','Treffer spielt weiter'):
  mode==='words-vs'?t('1 pt / letter','1 Pkt. / Buchstabe'):pin?'Space / B':t('Local co-op','Lokaler Koop');
 return <aside className="pair-bar" data-top={top} aria-live="polite">
  <small>{t('Free play · session only','Freies Spiel · nur diese Sitzung')}</small>
  {players.map((p,i)=><b key={i} style={{color:p.color}} data-active={!result&&(pin||turn===i)}>
    {!result&&!pin&&turn===i?'▶ ':''}{p.name} {suffix(i)}</b>)}
  <strong>{result?labels[result]:goal}</strong>
  <button type="button" aria-label={t('Move player bar','Spielerleiste verschieben')} onClick={()=>setTop(v=>!v)}>{top?'↓':'↑'}</button>
 </aside>;
}
