import {useEffect,useRef,useState} from 'react';
import {listenCoop} from './coopInput';
import type {Action,Seat} from './coopInput';
import type {CSSProperties} from 'react';
import {PlayerPortrait} from './Cosmetics';

type Look={name:string;input:string;portrait:string;frame:string;color:string};
const seats:Seat[]=['first','second'];
const initial={first:false,second:false};
export function CoopReady({first,second,de,configure,play,active}:{
 first:Look;second:Look;de:boolean;configure:()=>void;play:(seat:Seat)=>void;active:Seat
}){
 const [ready,setReady]=useState(initial),[online,setOnline]=useState(initial);
 const [last,setLast]=useState<Partial<Record<Seat,Action>>>({});
 const turn=useRef<Seat>('first');
 const [starter,setStarter]=useState<Seat>('first');
 const current=useRef(ready),start=useRef(play);
 start.current=play;
 function update(next:typeof initial){current.current=next;setReady(next);}
 function select(k:Seat){turn.current=k;setStarter(k);}
 const shared=first.input==='shared'&&second.input==='shared';
 const t=(en:string,german:string)=>de?german:en;
 function send(k:Seat,action:Action){
  setLast(old=>({...old,[k]:action}));
  if(current.current.first&&current.current.second){
   if(action==='confirm'){start.current(shared?turn.current:k);return;}
   if(shared&&action!=='cancel'){select(action==='left'||action==='up'?'first':'second');return;}
  }
  if(action==='confirm'||action==='cancel'){
   update({...current.current,[k]:action==='confirm'});
   if(shared)select(action==='cancel'?k:k==='first'?'second':'first');
  }
 }
 useEffect(()=>listenCoop({first:first.input,second:second.input},()=>turn.current,send,
  (k,on)=>{setOnline(old=>({...old,[k]:on}));if(!on){update({...current.current,[k]:false});setLast(old=>({...old,[k]:undefined}));}},
  ()=>{select('first');update(initial);setLast({});}),[first.input,second.input]);
 const both=ready.first&&ready.second;
 const symbols:Record<Action,string>={left:'←',right:'→',up:'↑',down:'↓',confirm:'✓',cancel:'×'};
 return <>
  <p>{t('Test both controls. Confirm to get ready, cancel to withdraw.','Testet eure Eingaben. Bestätigt die Bereitschaft oder zieht sie zurück.')}</p>
  <div className="duo-pair duo-check">{seats.map(k=>{
   const player=k==='first'?first:second,pad=player.input.startsWith('pad');
   const keys=pad?'Controller '+player.input.slice(-1)+' · A / B':shared?'Enter / ⌫':k==='first'?'WASD · F / G':'↑ ↓ ← → · Enter / ⌫';
   return <div key={k} className="duo-form" style={{'--duo-accent':player.color} as CSSProperties}>
    <PlayerPortrait portrait={player.portrait} frame={player.frame}/>
    <h3>{player.name}</h3><small>{keys}</small>
    <output>{last[k]?symbols[last[k]!]: '·'}</output>
    <strong>{pad&&!online[k]?t('Press a controller button','Controller-Taste drücken'):
     ready[k]?t('Ready','Bereit'):shared&&starter!==k?t('Waiting','Wartet'):t('Your turn','Du bist dran')}</strong>
    {!pad&&<button disabled={shared&&!ready[k]&&starter!==k} onClick={()=>send(k,ready[k]?'cancel':'confirm')}>
     {ready[k]?t('Cancel','Zurückziehen'):t('Ready','Bereit')}</button>}
   </div>;
  })}</div>
  <div className="duo-row"><button onClick={configure}>{t('Assign devices','Geräte zuweisen')}</button>
   <span role="status">{both?t('Both ready. Choose who plays first.','Beide bereit. Wer spielt zuerst?'):t('Waiting for confirmation','Warte auf Bestätigung')}</span></div>
  {both&&<div className="duo-pair">{seats.map(k=><button key={k} className={shared&&starter!==k?undefined:"duo-main"} onClick={()=>play(k)}>
   {t('Enter casino as','Ins Casino als')} {k==='first'?first.name:second.name}{k===active?' ✓':''}</button>)}</div>}
  {both&&<p>{shared?t('Choose with ← / → and confirm with Enter.','Wählt mit ← / → und bestätigt mit Enter.'):
   t('Confirm again on your device to play first.','Bestätige erneut an deinem Gerät, um zuerst zu spielen.')}</p>}
  <p>{t('This sets the active single-player career. For local tables, select Play Together.','Die Auswahl aktiviert die Einzelspielerkarriere. Lokale Tische findet ihr unter Zusammen spielen.')}</p>
 </>;
}
