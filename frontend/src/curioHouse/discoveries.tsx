import {useRef,useState} from 'react';
import type {PointerEvent} from 'react';
import {art} from './protocol';
import type {Discovery,DiscoveryAction,Piece,Run} from './protocol';
import {candle,pieceFile} from './sceneLayout';
import type {Copy} from './text';

export type Discover=(action:DiscoveryAction,choice?:string)=>void;
const centerOf=(node:HTMLElement)=>{
  const rect=node.getBoundingClientRect();
  return {x:rect.x+rect.width/2,y:rect.y+rect.height/2};
};

export function MedallionRings({t,disabled,onDiscover}:{t:Copy;disabled:boolean;onDiscover:Discover}) {
  const [rings,setRings]=useState([1,3,1]);
  const [wrong,setWrong]=useState(false);
  const pressed=useRef<{ring:number;angle:number;value:number;moved:boolean}|null>(null);
  const angle=(event:PointerEvent<HTMLButtonElement>)=>{
    const center=centerOf(event.currentTarget);
    return Math.atan2(event.clientY-center.y,event.clientX-center.x);
  };
  const move=(ring:number,offset:number)=>setRings(values=>values.map((value,index)=>ring===index?(value+offset+8)%4:value));
  return <div className="curio-medallion" aria-label={t.antiquity.actions.align}>
    {rings.map((value,index)=><button type="button" key={index} className={'curio-medallion-ring ring-'+index}
      style={{rotate:value*90+'deg'}} disabled={disabled} aria-label={t.antiquity.rings[index]+' · '+t.antiquity.marks[value]}
      onPointerDown={event=>{
        pressed.current={ring:index,angle:angle(event),value,moved:false};
        event.currentTarget.setPointerCapture(event.pointerId);
      }} onPointerMove={event=>{
        const start=pressed.current;
        if(start?.ring!==index)return;
        const turns=Math.round((angle(event)-start.angle)/(Math.PI/2));
        if(turns)start.moved=true;
        if(start.moved)setRings(values=>values.map((step,k)=>k===index?(start.value+turns+8)%4:step));
      }} onPointerCancel={()=>{pressed.current=null;}} onClick={()=>{
        if(!pressed.current?.moved)move(index,1);
        pressed.current=null;
        setWrong(false);
      }}><i className="curio-medallion-engraving" aria-hidden="true"/><span>{t.antiquity.marks[value]}</span></button>)}
    <div className="curio-medallion-controls">
      <p>{t.antiquity.ringHint}</p><small>{t.antiquity.ringHelp}</small>
      <button type="button" data-curio-align disabled={disabled} onClick={()=>{
        const answer=rings.join('');
        if(answer==='203')onDiscover('align',answer);
        else setWrong(true);
      }}>{t.antiquity.actions.align}</button>
      {wrong && <p role="status">{t.antiquity.wrong}</p>}
    </div>
  </div>;
}

export function MirrorLight({piece,t,disabled,onDiscover}:{
  piece:Piece;t:Copy;disabled:boolean;onDiscover:Discover;
}) {
  const target=useRef<HTMLSpanElement>(null);
  const from=useRef<{x:number;y:number}|null>(null);
  const [at,setAt]=useState<{x:number;y:number}|null>(null);
  return <div className="curio-mirror-act">
    <span ref={target} className="curio-mirror-candle"><img src={art(candle.file)} alt=""/><i/></span>
    <button type="button" className="curio-mirror-grab" aria-label={t.antiquity.actions['reveal-mirror']} disabled={disabled}
      style={at?{translate:at.x+'px '+at.y+'px'}:undefined} onPointerDown={event=>{
        from.current={x:event.clientX,y:event.clientY};
        event.currentTarget.setPointerCapture(event.pointerId);
      }} onPointerMove={event=>{
        if(from.current)setAt({x:event.clientX-from.current.x,y:event.clientY-from.current.y});
      }} onPointerCancel={()=>{setAt(null);from.current=null;}} onPointerUp={event=>{
        const bounds=target.current!.getBoundingClientRect();
        if(event.clientX>=bounds.left && event.clientX<=bounds.right && event.clientY>=bounds.top && event.clientY<=bounds.bottom)
          onDiscover('reveal-mirror');
        setAt(null);from.current=null;
      }} onClick={event=>{if(event.detail===0)onDiscover('reveal-mirror');}}>
      {at && <img src={art(pieceFile(piece))} alt=""/>}
    </button>
    <small>{t.antiquity.mirrorHelp}</small>
  </div>;
}

export function DiscoveryButtons({plans,piece,t,disabled,onDiscover}:{
  plans:Discovery[];piece:Piece;t:Copy;disabled:boolean;onDiscover:Discover;
}) {
  const [confirm,setConfirm]=useState<DiscoveryAction|null>(null);
  const a=t.antiquity;
  return <>{plans.map(plan=>{
    if(plan.action==='align')return null;
    const damage=piece.maximum-plan.maximum;
    return <div key={plan.action} className="curio-discovery-action">
      <button type="button" data-curio-discover={plan.action} disabled={disabled || plan.block!==null}
        onClick={()=>damage?setConfirm(plan.action):onDiscover(plan.action)}>{a.actions[plan.action]}</button>
      <small>{plan.block?a.block[plan.block as keyof typeof a.block]:[
        t.minuteLine(plan.minutes), damage?a.maximum+' −'+damage+'%':null,
        damage?t.condition+' −'+(piece.condition!-plan.condition)+'%':null,plan.coins?'+'+plan.coins+' '+t.coin:null,
      ].filter(Boolean).join(' · ')}</small>
      {confirm===plan.action && <div className="curio-damage-confirm" role="alert">
        <small>{a.irreversible}</small>
        <button type="button" data-curio-confirm-damage disabled={disabled} onClick={()=>{
          setConfirm(null);onDiscover(plan.action,'confirm');
        }}>{a.confirm}</button>
        <button type="button" onClick={()=>setConfirm(null)}>{a.cancel}</button>
      </div>}
    </div>;
  })}</>;
}

export function Equipment({piece,run,t,disabled,onEquip}:{
  piece:Piece;run:Run;t:Copy;disabled:boolean;onEquip:(id:number,previous?:number)=>void;
}) {
  const a=t.antiquity;
  const blocking=piece.equipBlock;
  return <div className="curio-equipment">
    <h3>{a.equipment} · {run.equippedCount}/{run.equipmentLimit}</h3>
    <p>{piece.examined?a.effects[piece.kind-6]:a.unknownEffect}</p>
    {piece.examined && <>
      {blocking && <small>{a.block[blocking as keyof typeof a.block]}</small>}
      <button type="button" data-curio-equip={piece.id} disabled={disabled || blocking!==null} onClick={()=>onEquip(piece.id)}>
        {piece.equipped?a.remove:a.equip}
      </button>
      {!piece.equipped && blocking==='slots' && run.stock.length>6 && run.stock.some(item=>item.equipped && item.kind===10) &&
        <small>{a.block.capacity}</small>}
      {!piece.equipped && blocking==='slots' && run.stock.filter(item=>item.equipped).map(other=>
        <button type="button" key={other.id} disabled={disabled || other.kind===10&&run.stock.length>6}
          onClick={()=>onEquip(piece.id,other.id)}>{a.replace} · {t.names[other.kind]}</button>)}
    </>}
  </div>;
}
