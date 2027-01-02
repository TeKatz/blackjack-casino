import {useLayoutEffect, useRef, useState} from 'react';
import type {CSSProperties, ReactNode} from 'react';
import type {DiegeticArt} from './cat';
import type {Piece,Run} from './protocol';
import {art,diegetic} from './protocol';
import type {CounterPiece} from './renderCounter';
import {counterPoint,HEIGHT,WIDTH} from './sceneLayout';
import type {Copy} from './text';

type PropName='wall_calendar'|'menu_large'|'menu_small'|'trade_tag';

function Paper({name,layout,children}:{name:PropName;layout:DiegeticArt;children:ReactNode}) {
  const file='props/'+name+'.png';
  const prop=layout.props.find(entry=>entry.file===file)!;
  const [x,y,r,b]=prop.labelRectPixels,[w,h]=prop.size;
  return <>
    <img src={art(diegetic(file))} alt="" draggable={false}/>
    <span className="curio-paper-label" style={{left:x/w*100+'%',top:y/h*100+'%',width:(r-x)/w*100+'%',height:(b-y)/h*100+'%'}}>{children}</span>
  </>;
}

export function TableSurface({children}:{children:ReactNode}) {
  const box=useRef<HTMLDivElement>(null);
  const [size,setSize]=useState([1,1]);
  useLayoutEffect(()=>{
    const node=box.current!;
    const measure=()=>setSize(current=>{
      const {clientWidth,clientHeight}=node.parentElement!;
      return current[0]===clientWidth && current[1]===clientHeight ? current : [clientWidth,clientHeight];
    });
    const observer=new ResizeObserver(measure);
    observer.observe(node.parentElement!);
    measure();
    return ()=>observer.disconnect();
  },[]);
  return <div className="curio-table-scale" ref={box} style={{width:WIDTH,height:HEIGHT,scale:(size[0]/WIDTH)+' '+(size[1]/HEIGHT)}}>{children}</div>;
}

function paperProjection(u:number,v:number,du:number,dv:number,width:number,height:number):CSSProperties {
  const a=counterPoint(u,v),b=counterPoint(u+du,v),c=counterPoint(u+du,v+dv),d=counterPoint(u,v+dv);
  const ratio=(b.x-a.x)/(c.x-d.x);
  const transform='matrix3d('+[(b.x-a.x)/width,0,0,0,(d.x-a.x)*ratio/height,(d.y-a.y)*ratio/height,0,(ratio-1)/height,0,0,1,0,0,0,0,1].join(',')+')';
  const light=Math.max(0,1-Math.hypot((a.x+b.x)/2-234,(a.y-614)*1.55)/1300);
  return {left:a.x,top:a.y,width,height,transform,'--paper-light':.77+light*.23} as CSSProperties;
}

export function MenuCards({layout,t,create,load,settings,credits,lobby,newDisabled,continueDisabled}:{
  layout:DiegeticArt;t:Copy;create:()=>void;load:()=>void;settings:()=>void;credits:()=>void;lobby:()=>void;
  newDisabled:boolean;continueDisabled:boolean;
}) {
  const cards=[
    {name:t.newGame,kind:'new',action:create,disabled:newDisabled,u:.294,v:.20,du:.182,dv:.29,large:true},
    {name:t.continue,kind:'continue',action:load,disabled:continueDisabled,u:.50,v:.20,du:.182,dv:.29,large:true},
    {name:t.settings,kind:'settings',action:settings,u:.306,v:.56,du:.124,dv:.21,large:false},
    {name:t.credits,kind:'credits',action:credits,u:.44,v:.56,du:.124,dv:.21,large:false},
    {name:t.lobby,kind:'lobby',action:lobby,u:.575,v:.56,du:.145,dv:.21,large:false},
  ];
  return <TableSurface>{cards.map(({name,kind,action,disabled,u,v,du,dv,large})=>
    <button type="button" key={kind} className={'curio-table-menu-card '+(large?'curio-table-menu-large':'')}
      style={paperProjection(u,v,du,dv,large?298:223,large?128:96)}
      data-curio-new={kind==='new'?'':undefined} data-curio-continue={kind==='continue'?'':undefined}
      data-curio-lobby={kind==='lobby'?'':undefined} onClick={action} disabled={disabled}>
      <Paper name={large?'menu_large':'menu_small'} layout={layout}>{name}</Paper>
    </button>)}</TableSurface>;
}

export function WallCalendar({layout,t,day,motion,changing,onClick}:{layout:DiegeticArt;t:Copy;day:number;motion:boolean;changing:boolean;onClick:()=>void}) {
  const lastDay=useRef(day);
  const number=useRef<HTMLElement>(null);
  useLayoutEffect(()=>{
    if(changing)return;
    if(lastDay.current!==day && motion) {
      const flip=number.current?.animate([{transform:'translateY(-33%) scaleY(.38)',opacity:.28},{transform:'none',opacity:1}],{duration:450,delay:180,easing:'ease-out'});
      lastDay.current=day;
      return ()=>flip?.cancel();
    }
    lastDay.current=day;
  },[day,motion,changing]);
  return <button type="button" className="curio-calendar" data-curio-hit="calendar" data-curio-calendar-day={day}
    onClick={onClick} aria-label={t.day+' '+day+' · '+t.ledger}>
    <Paper name="wall_calendar" layout={layout}><small>{t.day}</small><strong ref={number}>{day}</strong></Paper>
  </button>;
}

export function MorningCounter({layout,t,run,offers,busy,close,buy,decline,buyers,night,caravan}:{
  layout:DiegeticArt;t:Copy;run:Run;offers:readonly CounterPiece[];busy:boolean;close:()=>void;
  buy:(piece:Piece)=>void;decline:(piece:Piece)=>void;buyers:()=>void;night:()=>void;caravan:()=>void;
}) {
  const [hint,setHint]=useState<number|null>(null);
  const [selected,setSelected]=useState<number|null>(null);
  const targets=useRef(new Map<number,HTMLButtonElement>());
  const decision=useRef<HTMLDivElement>(null);
  const current=offers.find(entry=>entry.piece!.id===(selected??hint));
  const piece=current?.piece;
  const open=selected!==null && piece?.id===selected;
  useLayoutEffect(()=>{
    if(open && !busy)decision.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus({preventScroll:true});
    if(selected!==null && !open && !busy){
      setSelected(null);
      targets.current.values().next().value?.focus({preventScroll:true});
    }
  },[open,selected,busy]);
  const unaffordable=piece && run.money<piece.cost;
  const full=run.stock.length>=run.stockCapacity;
  const title=run.phase===2?t.emptyCounter:t.market;
  const line=run.phase===2?t.emptyCounter:run.stock.length===0 && run.lesson<7?t.morningLines[0]:offers.length?t.morningLines[1]:t.noOffers;
  const select=(id:number)=>{setSelected(id);setHint(null);};
  return <section className="curio-morning" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1}>
    <TableSurface>
      <div className="curio-counter-speaker">{run.phase===0?<><strong>{t.people[run.lesson<7?0:1]}</strong><q>{line}</q></>:<span>{line}</span>}</div>
      {offers.map(({x,y,width,height,anchor,piece:entry})=>{
        const item=entry!;
        const w=Math.max(width+24,58),h=Math.max(height+14,55);
        return <button type="button" key={item.id} className="curio-counter-hit" data-curio-offer={item.kind}
          ref={node=>{if(node)targets.current.set(item.id,node);else targets.current.delete(item.id);}}
          style={{left:x+(.5-anchor[0])*width-w/2,top:y+(.5-anchor[1])*height-h/2,width:w,height:h}}
          aria-label={t.names[item.kind]+' · '+item.cost+' '+t.coin+' · '+t.origins[item.kind]+' '+t.risks[item.risk]}
          aria-expanded={selected===item.id}
          onPointerEnter={()=>setHint(item.id)} onPointerLeave={()=>setHint(null)}
          onFocus={()=>setHint(item.id)} onBlur={()=>setHint(null)} onClick={()=>select(item.id)}/>;
      })}
      {current && piece && <div className={'curio-counter-tag '+(open?'is-open':'')} key={piece.id} tabIndex={open?-1:undefined} ref={decision}
        style={{left:WIDTH/2-160,top:644}}>
        <div className="curio-counter-price">
          <Paper name="trade_tag" layout={layout}><strong>{t.names[piece.kind]}</strong><span>{piece.cost} {t.coin}</span></Paper>
        </div>
        <div className="curio-counter-description">
          <p>{t.origins[piece.kind]}</p><small>{t.risks[piece.risk]}</small>
          {open && <><div className="curio-counter-choices">
            <button type="button" data-curio-buy={piece.kind} disabled={busy || unaffordable || full} onClick={()=>buy(piece)}>{t.buy}</button>
            <button type="button" data-curio-decline={piece.kind} disabled={busy} onClick={()=>decline(piece)}>{t.decline}</button>
            <button type="button" aria-label={t.close} onClick={()=>{setSelected(null);targets.current.get(piece.id)?.focus({preventScroll:true});}}>×</button>
          </div>{unaffordable && <p className="curio-counter-block">{t.purchaseMoney}</p>}
          {full && <p className="curio-counter-block">{t.stockFull}</p>}</>}
        </div>
      </div>}
      <footer className="curio-counter-footer">
        <span>{t.cash} {run.money} · {t.stock} {run.stock.length}/{run.stockCapacity}</span>
        <div>
          {run.lesson>=2 && run.stock.length>0 && run.phase===0 && <button type="button" data-curio-buyers disabled={busy} onClick={buyers}>{t.buyers}</button>}
          {run.day>=3 && <button type="button" data-curio-caravan onClick={caravan}>{t.antiquity.encounter}</button>}
          <button type="button" onClick={night}>{t.closeDay}</button>
          <button type="button" onClick={close}>{t.close}</button>
        </div>
      </footer>
    </TableSurface>
  </section>;
}
