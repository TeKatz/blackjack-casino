import {useEffect, useMemo, useRef, useState} from 'react';
import type {CSSProperties, PointerEvent, ReactNode} from 'react';
import {sendVersionedIntent, subscribeWebViewMessage} from '../bridge/transport';
import {art,readSnapshot,refinement} from './protocol';
import type {Bid, Intent, Piece, Run, Snapshot} from './protocol';
import type {RoomState} from './renderRoom';
import type {Rect,Refinement} from './effects';
import {HEIGHT, WIDTH, candle, canPlace, geometry, isNear, ledger, pieceFile, propFile, quill, surface, tablePiece, toPlacement, tools, wax} from './sceneLayout';
import type {Drag, Placement, Point, Prop, Tool, View} from './sceneLayout';
import {curioText} from './text';
import type {Copy} from './text';
import './curioHouse.css';

type Overlay = 'settings'|'credits'|'replace'|'pause'|'market'|'trade'|'night'|'ledger'|'letter'|'detail'|null;
type Props = {language:string; motionEnabled:boolean; onBack:()=>void};

function useCurioSession() {
  const [snapshot,setSnapshot] = useState<Snapshot|null>(null);
  const [pending,setPending] = useState(false);
  const [lost,setLost] = useState(false);
  const incoming = useRef<Snapshot|null>(null);
  const waiting = useRef(false);
  const timer = useRef<number|undefined>(undefined);

  useEffect(()=>{
    const off = subscribeWebViewMessage(event=>{
      const next = readSnapshot(event.data);
      const previous = incoming.current;
      if (!next || previous && (previous.session !== next.session || next.revision < previous.revision)) return;
      incoming.current = next;
      waiting.current = false;
      window.clearTimeout(timer.current);
      setSnapshot(next);
      setPending(false);
      setLost(false);
    });
    if (window.chrome?.webview) {
      window.chrome.webview.postMessage({type:'lobby.curio-house',version:1,command:'open'});
      timer.current = window.setTimeout(()=>setLost(true),5000);
    } else setLost(true);
    return ()=>{
      off();
      window.clearTimeout(timer.current);
    };
  },[]);

  function send(command:string, intent:Intent={}) {
    const current = incoming.current;
    if (!current || waiting.current) return false;
    waiting.current = true;
    setPending(true);
    setLost(false);
    sendVersionedIntent('lobby.curio-house',current.session,current.revision,{command,...intent});
    timer.current = window.setTimeout(()=>{
      // Reopen from the last durable state by stepping back into the lobby.
      setLost(true);
      setPending(false);
    },5000);
    return true;
  }
  return {snapshot,pending,lost,send};
}

const coords = (point:Point, width:number, height:number):CSSProperties => ({
  left:100*point.x/WIDTH+'%',top:100*point.y/HEIGHT+'%',width:100*width/WIDTH+'%',height:100*height/HEIGHT+'%',
});

function Hit({id,label,style,onClick,onDrag,className=''}:{
  id:string; label:string; style:CSSProperties; onClick:()=>void;
  onDrag?:(event:PointerEvent<HTMLButtonElement>)=>void; className?:string;
}) {
  return <button type="button" className={'curio-hit '+className} style={style} aria-label={label} data-curio-hit={id}
    onClick={onClick} onPointerDown={onDrag}><span aria-hidden="true">{label}</span></button>;
}

function PieceImage({piece}:{piece:Piece}) {
  return <img alt="" draggable={false} src={art(pieceFile(piece))}/>;
}

function Details({piece,t}:{piece:Piece; t:Copy}) {
  return piece.examined ? <span>{piece.genuine?t.genuine:t.copy} · {t.condition} {piece.condition}% · {t.value} {piece.value} {t.coin}</span>
    : <span>{t.unknown}</span>;
}

function Words({title,children,onClose,closeLabel,place='center'}:{
  title:string; children:ReactNode; onClose?:()=>void; closeLabel?:string; place?:'center'|'side';
}) {
  return <section className={'curio-words curio-words--'+place} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1}>
    <h2>{title}</h2>
    {onClose && <button className="curio-dismiss" type="button" onClick={onClose} aria-label={closeLabel}>×</button>}
    {children}
  </section>;
}

export function CurioHouseScreen({language,motionEnabled,onBack}:Props) {
  const t = curioText(language);
  const {snapshot,pending,lost,send} = useCurioSession();
  const run = snapshot?.run ?? null;
  const [overlay,setOverlay] = useState<Overlay>(null);
  const [view,setView] = useState<View>('front');
  const [selected,setSelected] = useState<number|null>(null);
  const [page,setPage] = useState(0);
  const [bidIndex,setBidIndex] = useState(0);
  const [detail,setDetail] = useState<number|null>(null);
  const [reading,setReading] = useState<Refinement['reading']|null>(null);
  const [visited,setVisited] = useState('');
  const [drop,setDrop] = useState<{id:string; placement:Placement; revision:number}|null>(null);
  const [transition,setTransition] = useState<{start:number; expected:number; phase:'out'|'hold'|'in'}|null>(null);
  const transitionLock=useRef(false);
  const returnFrame=useRef(0);
  const [motionOverride,setMotionOverride] = useState(false);
  const [notice,setNotice] = useState('');
  const [ready,setReady] = useState(false);
  const [sceneError,setSceneError] = useState(false);
  const [savedRevision,setSavedRevision] = useState<number|null>(null);
  const room = useRef<HTMLDivElement>(null);
  const display = useRef<HTMLDivElement>(null);
  const front = useRef<HTMLDivElement>(null);
  const bench = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag|null>(null);
  const ignoreClick = useRef(false);
  const targetFocus = useRef<string|null>(null);
  const lastTrigger = useRef<HTMLElement|null>(null);
  const motion = motionEnabled && !motionOverride;
  const item=run?.stock.find(piece=>piece.id===selected);
  const specimen=run?.stock.find(piece=>piece.id===detail);
  const active=Boolean(run && run.lesson>0 && run.phase<3);
  const effective=overlay==='trade' && run?.phase===2?null:overlay;
  const blockRoom=!active || effective!==null || !ready || transition!==null;
  const seller=!!run && run.phase===0 && (run.lesson===1 || run.lesson>=7 && run.market.length>0 && visited!==run.day+'-seller');
  const arrival=run && (seller ? run.day+'-seller' :
    run.phase===1 || run.phase===0 && run.lesson>=3 && run.stock.some(piece=>piece.examined)
      ? run.day+'-buyer-'+run.visits : '');
  const knock=Boolean(active && !effective && arrival && arrival!==visited && !transition);
  const visitor=run && view==='front' && (effective==='market' && run.phase===0 || effective==='trade' && run.buyer) ? {
    kind:effective==='market'?(run.lesson<7?0:1):run.buyer!.kind,
    key:run.day+'-'+run.visits+'-'+effective,
  } : null;
  const props=useMemo(()=>{
    if(!run || run.lesson<2) return [candle];
    const result:Prop[]=[candle,ledger,quill,tools.inspect];
    if(run.lesson>=3)result.push(tools.brush,tools.cloth);
    if(run.lesson>=3 && run.story!=='sold' && run.stock.some(piece=>piece.kind===0 && piece.examined))
      result.push(run.story==='unknown'?wax:{...wax,file:propFile('wax_stamped')});
    for(const [index,piece] of run.stock.entries()) result.push(tablePiece(piece,index));
    return result.map(prop=>{
      const placement=drop?.id===prop.id?drop.placement:prop.tool?run.tools[prop.tool]:undefined;
      return placement?{...prop,placement}:prop;
    }).sort((a,b)=>geometry(a).y-geometry(b).y);
  },[run,drop]);
  const scene=useRef<RoomState>({view,motion,customer:visitor,props,drag:null,darkness:0,knock});
  scene.current={...scene.current,view,motion,customer:visitor,props,drag:drag.current,knock};

  useEffect(()=>{
    if(drop && ((snapshot?.revision??0)>=drop.revision || lost))setDrop(null);
  },[drop,snapshot?.revision,lost]);

  useEffect(()=>{
    const controller = new AbortController();
    const refs = {display:display.current!,front:front.current!,bench:bench.current!};
    void import('./renderRoom').then(module=>module.renderRoom(refs,()=>scene.current,controller.signal,setReading)).then(()=>{
      if (!controller.signal.aborted) setReady(true);
    }).catch(()=>{
      if (!controller.signal.aborted) setSceneError(true);
    });
    return ()=>{controller.abort();cancelAnimationFrame(returnFrame.current);};
  },[]);

  useEffect(()=>{
    const panel = room.current?.querySelector<HTMLElement>('[role="dialog"]');
    if (panel) panel.focus({preventScroll:true});
    else if (targetFocus.current) {
      const match = room.current?.querySelector<HTMLElement>('[data-curio-hit="'+targetFocus.current+'"]');
      const timer = window.setTimeout(()=>match?.focus({preventScroll:true}),motion?460:0);
      targetFocus.current = null;
      return ()=>window.clearTimeout(timer);
    } else if (lastTrigger.current && lastTrigger.current.offsetWidth) {
      lastTrigger.current.focus({preventScroll:true});
    }
  },[effective,Boolean(run),run?.phase,run?.lesson===0,motion]);

  function message(text:string) {
    setNotice(text);
  }

  useEffect(()=>{
    if (!notice) return;
    const timer = window.setTimeout(()=>setNotice(''),3400);
    return ()=>window.clearTimeout(timer);
  },[notice]);

  function changeView(next:View, focus=false) {
    if (blockRoom || next===view || !run || run.lesson<2) return;
    setSelected(null);
    if (focus) targetFocus.current = next==='bench' ? (run.lesson===2 && !item ? 'stock' : 'ledger') : 'door';
    setView(next);
  }
  useEffect(()=>{
    if (!targetFocus.current) return;
    const key = targetFocus.current;
    targetFocus.current = null;
    const timer = window.setTimeout(()=>{
      const selector = key==='stock' ? '[data-curio-hit^="piece-"]' : '[data-curio-hit="'+key+'"]';
      room.current?.querySelector<HTMLElement>(selector)?.focus({preventScroll:true});
    },motion?460:0);
    return ()=>window.clearTimeout(timer);
  },[view,motion]);

  function show(next:Overlay) {
    lastTrigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setOverlay(next);
  }

  function close() {
    setOverlay(null);
    setDetail(null);
    setSelected(null);
  }

  useEffect(()=>{
    const keyDown = (event:KeyboardEvent)=>{
      if (transitionLock.current) { event.preventDefault();event.stopImmediatePropagation();return; }
      if (event.altKey || event.ctrlKey || event.metaKey || event.repeat) return;
      if (event.key==='Escape') {
        event.preventDefault();
        event.stopImmediatePropagation();
        if (effective) close();
        else if (run && run.phase<3) show('pause');
        else if (!run || lost) onBack();
        return;
      }
      if (event.key==='Tab') {
        const dialog = room.current?.querySelector<HTMLElement>('[role="dialog"]');
        if (!dialog) return;
        const buttons = [...dialog.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')];
        if (!buttons.length) { event.preventDefault(); return; }
        const edge = event.shiftKey ? buttons.at(-1)! : buttons[0];
        const from = event.shiftKey ? buttons[0] : buttons.at(-1)!;
        if (document.activeElement===from || !buttons.includes(document.activeElement as HTMLButtonElement)) {
          event.preventDefault();
          edge.focus();
        }
      }
      if (blockRoom) return;
      const key = event.key.toLowerCase();
      if (key==='a' || key==='arrowleft' || key==='d' || key==='arrowright') {
        event.preventDefault();
        event.stopImmediatePropagation();
        changeView(key==='a' || key==='arrowleft' ? 'bench':'front',true);
      }
    };
    window.addEventListener('keydown',keyDown,true);
    return ()=>window.removeEventListener('keydown',keyDown,true);
  });

  function door() {
    if (!run || pending || run.lesson===0) return;
    if (arrival) setVisited(arrival);
    if (run.phase===1) show('trade');
    else if (seller || run.phase===2 || run.lesson<3 || !run.stock.length) show('market');
    else if (send('buyers')) { setBidIndex(0);show('trade'); }
  }

  function openLedger() {
    setSelected(null);
    setPage(run?.lesson===5?2:0);
    show('ledger');
  }

  function tool(name:Tool,piece=item) {
    if(!run || pending || lost)return;
    if(!piece){message(t.targetPiece);return;}
    if(name==='inspect'){
      if(piece.examined || send('inspect',{item:piece.id})){
        setDetail(piece.id);
        setSelected(null);
        show('detail');
      }
      return;
    }
    if(!piece.examined){message(t.inspectFirst);return;}
    if(name==='brush' && piece.wear===0 || name==='cloth' && piece.condition===100){
      message(t.alreadyDone);return;
    }
    if(name==='cloth' && piece.wear>0){message(t.cleanFirst);return;}
    const minutes=name==='brush'?run.brushMinutes:run.repairMinutes;
    const cost=name==='brush'?run.brushCost:run.clothCost;
    if(run.minutes<minutes){message(t.noTime+' · '+t.minuteLine(minutes));return;}
    if(run.money<cost){message(t.noMoney);return;}
    if(send(name,{item:piece.id}))message((name==='brush'?t.cleaned:t.repaired)+' · '+t.minuteLine(minutes));
  }

  function stamp(piece=item) {
    if(run?.story==='unknown' && piece?.kind===0 && piece.examined){
      if(send('stamp',{item:piece.id}))message(t.waxHint);
    } else message(t.stampHint);
  }

  function useProp(prop:Prop) {
    if(ignoreClick.current){ignoreClick.current=false;return;}
    if(prop.tool)tool(prop.tool);
    else if(prop.id==='ledger')openLedger();
    else if(prop.id==='wax')stamp();
    else if(prop.piece)setSelected(value=>value===prop.piece!.id?null:prop.piece!.id);
  }

  function localPoint(event:PointerEvent):Point {
    const bounds=bench.current!.getBoundingClientRect();
    return {x:(event.clientX-bounds.left)*WIDTH/bounds.width,y:(event.clientY-bounds.top)*HEIGHT/bounds.height};
  }

  function beginDrag(event:PointerEvent<HTMLButtonElement>,prop:Prop) {
    if(event.button!==0 || !event.isPrimary || blockRoom || pending || lost)return;
    cancelAnimationFrame(returnFrame.current);
    const point=localPoint(event);
    event.currentTarget.setPointerCapture(event.pointerId);
    scene.current.drag=drag.current={prop,start:point,point:surface(prop.placement),moved:false};
  }

  function moveDrag(event:PointerEvent) {
    if(!drag.current || !event.isPrimary)return;
    scene.current.drag=drag.current=atPointer(drag.current,localPoint(event));
  }

  function atPointer(current:Drag,pointer:Point):Drag {
    const foot=surface(current.prop.placement);
    return {...current,
      point:{x:foot.x+pointer.x-current.start.x,y:foot.y+pointer.y-current.start.y},
      moved:current.moved || !isNear(pointer,current.start,6,6),
    };
  }

  function returnProp(current:Drag) {
    if(!motion){scene.current.drag=null;return;}
    const target=surface(current.prop.placement),start=performance.now();
    const frame=(now:number)=>{
      const progress=Math.min(1,(now-start)/235),left=(1-progress)**3;
      scene.current.drag=left>0?{...current,point:{
        x:target.x+(current.point.x-target.x)*left,y:target.y+(current.point.y-target.y)*left,
      },lift:13*left}:null;
      if(left>0)returnFrame.current=requestAnimationFrame(frame);
    };
    returnFrame.current=requestAnimationFrame(frame);
  }

  function endDrag(event:PointerEvent,commit:boolean) {
    const held=drag.current;
    if(!held || !event.isPrimary)return;
    const pointer=localPoint(event);
    const current=commit?atPointer(held,pointer):held;
    scene.current.drag=drag.current=null;
    if(!current.moved)return;
    ignoreClick.current=true;
    window.setTimeout(()=>{ignoreClick.current=false;},0);
    setSelected(null);
    const prop=current.prop;
    if(commit){
      const nearby=[...props].reverse().find(candidate=>{
        if(!candidate.piece || candidate.id===prop.id)return false;
        const obj=geometry(candidate);
        return isNear(pointer,{x:obj.x,y:obj.y-obj.height*.31},Math.max(23,obj.width*.55),Math.max(21,obj.height*.52));
      });
      if(prop.tool && nearby?.piece){tool(prop.tool,nearby.piece);return;}
      if(prop.piece?.kind===0 && props.some(candidate=>candidate.id==='wax') && isNear(pointer,surface(wax.placement),31,31)){
        stamp(prop.piece);return;
      }
      const placement=toPlacement(current.point);
      if(canPlace(placement) && snapshot && (prop.piece || prop.tool)){
        if(send(prop.piece?'place':'place-tool',{item:prop.piece?.id,choice:prop.tool,...placement}))
          setDrop({id:prop.id,placement,revision:snapshot.revision+1});
        return;
      }
    }
    returnProp(current);
  }

  function fresh() {
    if(send('new',{confirmed:true})){
      setVisited('');
      setView('front');
      close();
    }
  }

  function night() {
    if(!snapshot || pending || lost || transitionLock.current)return;
    transitionLock.current=true;
    close();
    setTransition({start:performance.now(),expected:snapshot.revision+1,phase:'out'});
  }

  useEffect(()=>{
    if(!transition)return;
    const duration=motion?820:135;
    if(transition.phase==='hold'){
      if(!lost && (snapshot?.revision??0)<transition.expected)return;
      const timeout=window.setTimeout(()=>{
        setVisited('');
        setView('front');
        setTransition({...transition,start:performance.now(),phase:'in'});
      },motion?460:95);
      return ()=>window.clearTimeout(timeout);
    }
    let frameId=0;
    const frame=(now:number)=>{
      const progress=Math.min(1,(now-transition.start)/duration);
      scene.current.darkness=transition.phase==='out'?progress:1-progress;
      if(progress<1){frameId=requestAnimationFrame(frame);return;}
      if(transition.phase==='out'){
        if(send('night'))setTransition({...transition,phase:'hold'});
        else setTransition({...transition,start:performance.now(),phase:'in'});
      }else{
        transitionLock.current=false;
        setTransition(null);
      }
    };
    frameId=requestAnimationFrame(frame);
    return ()=>cancelAnimationFrame(frameId);
  },[transition,motion,snapshot?.revision,lost]);

  const bids = run?.buyer?.bids ?? [];
  const bid = bids[Math.min(bidIndex,bids.length-1)];
  const bidItems = bid ? run!.stock.filter(piece=>piece.id===bid.item || piece.id===bid.partner) : [];
  function deal(command:'haggle'|'sell', offer:Bid) {
    if (send(command,{item:offer.item,partner:offer.partner}) && command==='sell') {
      setBidIndex(0);
    }
  }

  return <main className="curio-house" lang={language} data-curio-view={view} data-curio-motion={motion} data-curio-night-stage={transition?.phase}
    onPointerDown={event=>{if(!blockRoom && view==='bench' && !(event.target as Element).closest('button'))setSelected(null);}}>
    {transition && <div className={'curio-nightfall curio-nightfall--'+transition.phase} key={transition.phase} aria-hidden="true"/>}
    <div className="curio-room" ref={room} inert={transition!==null}>
      <div className="curio-canvas" ref={display} aria-hidden="true"/>
      <div className="curio-frame" aria-hidden="true"/>
      <div className="curio-plane" ref={front} inert={blockRoom || view!=='front'}>
        {run && run.lesson>=2 && <Hit id="turn-left" className="curio-edge curio-edge--left" label={t.bench} style={coords({x:57,y:453},114,670)}
          onClick={()=>changeView('bench',true)}/>}
        {run && (run.lesson>=1) && <Hit id="door" label={t.door} style={coords({x:1090,y:388},308,507)} className={knock?'curio-door-knock':undefined} onClick={door}/>}
      </div>
      <div className="curio-plane" ref={bench} inert={blockRoom || view!=='bench'} onPointerMove={moveDrag}
        onPointerUp={event=>endDrag(event,true)} onPointerCancel={event=>endDrag(event,false)} onLostPointerCapture={event=>endDrag(event,false)}>
        <Hit id="turn-right" className="curio-edge curio-edge--right" label={t.front} style={coords({x:1615,y:453},114,670)}
          onClick={()=>changeView('front',true)}/>
        <div className="curio-bench-surface" onPointerDown={()=>setSelected(null)} aria-hidden="true"/>
        {props.filter(prop=>!['quill','candle'].includes(prop.id)).map(prop=>{
          const g=geometry(prop);
          const location={x:g.x+(.5-prop.anchor[0])*g.width,y:g.y+(.5-prop.anchor[1])*g.height};
          const work=prop.tool==='brush'?t.minuteLine(run!.brushMinutes)+' · '+run!.brushCost+' '+t.coin:
            prop.tool==='cloth'?t.minuteLine(run!.repairMinutes)+' · '+run!.clothCost+' '+t.coin:'';
          return <Hit key={prop.id} id={prop.id}
            label={prop.piece?t.names[prop.piece.kind]:t[prop.id as 'ledger'|'inspect'|'brush'|'cloth'|'wax']+(work?' · '+work:'')}
            className={prop.piece?.id===selected?'curio-selected':undefined}
            style={coords(location,Math.max(37,g.width+12),Math.max(36,g.height+10))}
            onClick={()=>useProp(prop)} onDrag={prop.piece || prop.tool?event=>beginDrag(event,prop):undefined}/>;
        })}
      </div>
      {active && !effective && <>
        <button className="curio-room-pause" aria-label={t.settings} onClick={()=>show('pause')}>Esc</button>
        {knock && <button className={'curio-knock curio-knock--'+view} aria-label={t.knock}
          data-curio-knock onClick={()=>view==='bench'?changeView('front',true):door()}>
          <span aria-hidden="true">◆</span><small>{t.knock}</small>
        </button>}
      </>}
      {notice && <p className="curio-toast" role="status">{notice}</p>}
      {snapshot?.error && <p className="curio-toast" role="alert">{t.saveError}</p>}
      {lost && run && <p className="curio-toast" role="alert">{t.replyError} <button onClick={onBack}>{t.lobby}</button></p>}
      {!run && !effective && <section className="curio-title" role="dialog" aria-label="Curio House" tabIndex={-1}>
        <p className="curio-kicker">{t.kicker}</p><h1>Curio<br/>House</h1><p className="curio-tagline">{t.subtitle}</p>
        <div className="curio-menu">
          <button data-curio-new onClick={()=>snapshot?.status==='valid' ? show('replace') : fresh()}
            disabled={!ready || pending || lost || !['valid','empty'].includes(snapshot?.status??'')}>{t.newGame}</button>
          <button data-curio-continue onClick={()=>{setView('front');setVisited('');send('continue');}}
            disabled={!ready || pending || lost || snapshot?.status!=='valid'}>{t.continue}</button>
          <button onClick={()=>show('settings')}>{t.settings}</button>
          <button onClick={()=>show('credits')}>{t.credits}</button>
          <button data-curio-lobby onClick={onBack}>{t.lobby}</button>
        </div>
        {(!ready && !sceneError) && <small role="status">{t.loadRoom}</small>}
        {lost && <small role="alert">{t.unavailable}</small>}
        {sceneError && <small role="alert">{language==='de'?'Die Kulisse konnte nicht geladen werden.':'The room artwork could not be loaded.'}</small>}
        {snapshot && ['invalid','unavailable'].includes(snapshot.status) && <small role="alert">{t.badSave}</small>}
      </section>}
      {reading && ((run?.lesson===0 && !effective) || effective==='letter') && <Letter data={reading.inheritance_letter} t={t}
        begin={effective!=='letter'} pending={pending} onAction={()=>effective==='letter'?setOverlay('ledger'):send('intro')}/>}
      {effective==='detail' && specimen && run && <Specimen piece={specimen} run={run} t={t} close={close}/>}
      {effective==='settings' && <Words title={t.settings} onClose={close} closeLabel={t.close}>
        <label className="curio-check"><input type="checkbox" checked={motionOverride || !motionEnabled} disabled={!motionEnabled}
          onChange={event=>setMotionOverride(event.target.checked)}/>{t.reduce}</label><p>{t.keyboard}</p>
      </Words>}
      {effective==='credits' && <Words title={t.credits} onClose={close} closeLabel={t.close}>
        <p>{t.artwork}</p><p>The Midnight Club · Curio House</p>
      </Words>}
      {effective==='replace' && <Words title={t.newGame} onClose={close} closeLabel={t.close}>
        <p>{t.overwrite}</p><button onClick={fresh} disabled={pending}>{t.replace}</button>
      </Words>}
      {effective==='pause' && <Words title="Curio House" onClose={close} closeLabel={t.resume}>
        <div className="curio-menu">
          <button onClick={close}>{t.resume}</button>
          <button data-curio-save onClick={()=>{if (send('save')) setSavedRevision(snapshot!.revision+1);}} disabled={pending || lost}>{t.save}</button>
          <button data-curio-save-menu onClick={()=>{if (send('menu')) close();}} disabled={pending || lost}>{t.saveMenu}</button>
          <button onClick={()=>show('settings')}>{t.settings}</button>
        </div>
        {savedRevision!==null && snapshot?.revision===savedRevision && !snapshot.error && <p role="status">{t.saved}</p>}
      </Words>}
      {effective==='market' && run && <Words title={run.phase===2?t.emptyCounter:t.market} onClose={close} closeLabel={t.close} place="side">
        {run.phase===0 && <>
          <p className="curio-kicker">{t.people[run.lesson<7?0:1]}</p>
          <p><q>{run.stock.length===0 && run.lesson<7 ? t.morningLines[0] : run.market.length?t.morningLines[1]:t.noOffers}</q></p>
          {run.market.length>0 && <div className="curio-lots">{run.market.map(piece=><button key={piece.id} data-curio-buy={piece.kind}
            aria-label={t.buy+" "+t.names[piece.kind]+" · "+piece.cost+" "+t.coin}
            disabled={pending || lost || run.money<piece.cost || run.stock.length>=6 || (run.lesson!==1 && run.lesson<7)}
            onClick={()=>{if(send('buy',{item:piece.id}) && run.lesson===1){close();message(t.firstPurchase);}}}>
            <PieceImage piece={piece}/><strong>{t.names[piece.kind]}</strong><span>{piece.cost} {t.coin}</span>
          </button>)}</div>}
          <p className="curio-meta">{t.cash} {run.money} · {t.stock} {run.stock.length}/6</p>
        </>}
        {run.lesson>=3 && run.phase===0 && <button data-curio-buyers onClick={()=>{
          if (send('buyers')) { setBidIndex(0);setOverlay('trade'); }
        }} disabled={pending || lost}>{t.buyers}</button>}
        {run.lesson>=3 && <button onClick={()=>setOverlay('night')}>{t.closeDay}</button>}
      </Words>}
      {effective==='trade' && run?.buyer && <Words title={t.people[run.buyer.kind]} onClose={close} closeLabel={t.close} place="side">
        <p><q>{t.interests[run.buyer.kind]}</q></p><p className="curio-meta">{t.budget} {run.buyer.budget} {t.coin}</p>
        {bid ? <>
          <div className="curio-bid" key={bid.item+'-'+bid.partner}>
            <div className="curio-bid-art">{bidItems.map(piece=><PieceImage key={piece.id} piece={piece}/>)}</div>
            <strong>{bidItems.map(piece=>t.names[piece.kind]).join(' + ')}</strong>
            <p>{bid.partner!==null && <span>{t.set} · </span>}{run.negotiated?t.counter:t.pays} {run.negotiated?bid.counter:bid.amount} {t.coin}</p>
          </div>
          {bids.length>1 && <div className="curio-bid-nav">
            <button aria-label={t.previousPage} onClick={()=>setBidIndex((bidIndex+bids.length-1)%bids.length)}>‹</button>
            <span>{bidIndex+1} / {bids.length}</span>
            <button aria-label={t.nextPage} onClick={()=>setBidIndex((bidIndex+1)%bids.length)}>›</button>
          </div>}
          <button data-curio-sell onClick={()=>deal('sell',bid)} disabled={pending || lost}>{t.accept}</button>
          <button data-curio-haggle onClick={()=>deal('haggle',bid)} disabled={pending || lost || run.negotiated}>{t.haggle}</button>
        </> : <p>{t.noStock}</p>}
        {run.story==='marked' && bid?.partner===null && bidItems[0]?.kind===0 && <button data-curio-keep onClick={()=>send('keep',{item:bid?.item})} disabled={pending || lost}>{t.keepSeal}</button>}
        {run.lesson>=3 && <button data-curio-pass onClick={()=>{if(send('pass')) setBidIndex(0);}} disabled={pending || lost}>{t.pass}</button>}
      </Words>}
      {effective==='night' && <Words title={t.closeDay} onClose={close} closeLabel={t.close}>
        <p>{t.nightConfirm}</p><button data-curio-night onClick={night} disabled={pending || lost}>{t.closeDay}</button>
      </Words>}
      {effective==='ledger' && run && reading && <Ledger data={reading.ledger_reading} run={run} t={t} page={page} setPage={setPage} close={close} pending={pending || lost}
        onRead={()=>{if(send('read'))close();}} onNight={()=>setOverlay('night')} onLetter={()=>setOverlay('letter')}/>}
      {run?.phase===3 && <Words title={t.rentPaid}>
        <p>{t.specialize}</p><div className="curio-menu">{(['restorer','dealer','scholar'] as const).map(choice=><button key={choice}
          data-curio-specialty={choice} disabled={pending || lost} onClick={()=>send('specialize',{choice})}>
          {t[choice]}<small>{t[`${choice}Detail`]}</small></button>)}</div>
      </Words>}
      {run && run.phase>=4 && <Words title={run.phase===4?t.end:t.final}>
        <p>{run.phase===4?t.endDetail:t.finalDetail}</p><p className="curio-meta">{t.day} {run.day} · {t.cash} {run.money} · {t.rent} {run.rent}</p>
        <button data-curio-restart onClick={fresh} disabled={pending || lost}>{t.newGame}</button>
        <button onClick={()=>send('menu')} disabled={pending || lost}>{t.saveMenu}</button>
      </Words>}
    </div>
  </main>;
}

const rectStyle=([x,y,w,h]:Rect):CSSProperties=>({left:x*100+'%',top:y*100+'%',width:w*100+'%',height:h*100+'%'});

function Letter({data,t,begin,pending,onAction}:{
  data:Refinement['reading']['inheritance_letter'];t:Copy;begin:boolean;pending:boolean;onAction:()=>void;
}) {
  return <section className="curio-letter curio-reading" role="dialog" aria-modal="true" aria-label={t.introTitle} tabIndex={-1}>
    <img className="curio-paper" src={art(refinement(data.path))} alt=""/>
    <div className="curio-reading-page" style={rectStyle(data.safe_text_rect_normalized)}>
      <h2>{t.introTitle}</h2>{t.letter.map(paragraph=><p key={paragraph}>{paragraph}</p>)}
    </div>
    <button data-curio-begin={begin?true:undefined} className="curio-paper-action" disabled={pending} onClick={onAction}>
      {begin?t.begin:t.close}
    </button>
  </section>;
}

function Specimen({piece,run,t,close}:{piece:Piece;run:Run;t:Copy;close:()=>void}) {
  const file=art(pieceFile(piece));
  const style={'--piece-mask':'url("'+file+'")','--soil':piece.wear/65,'--scratches':(100-(piece.condition??64))/100} as CSSProperties;
  const work=piece.wear>0?t.brush+' · '+t.minuteLine(run.brushMinutes)+' · '+run.brushCost+' '+t.coin:
    (piece.condition??100)<100?t.cloth+' · '+t.minuteLine(run.repairMinutes)+' · '+run.clothCost+' '+t.coin:t.noWork;
  return <section className="curio-detail" role="dialog" aria-modal="true" aria-label={t.inspect} tabIndex={-1}>
    <button className="curio-detail-close" aria-label={t.close} onClick={close}>×</button>
    <div className="curio-detail-object" style={style}><img src={file} alt={t.names[piece.kind]}/><i/><b/></div>
    <div className="curio-detail-notes">
      <p className="curio-kicker">{t.inspect}</p><h2>{t.names[piece.kind]}</h2>
      <Details piece={piece} t={t}/>
      {piece.examined && <p>{work}</p>}
      {piece.kind===0 && piece.examined && run.story==='unknown' && <p>{t.stampHint}</p>}
    </div>
  </section>;
}

function Ledger({data,run,t,page,setPage,close,pending,onRead,onNight,onLetter}:{
  data:Refinement['reading']['ledger_reading'];run:Run; t:Copy;page:number;setPage:(page:number)=>void;
  close:()=>void;pending:boolean;onRead:()=>void;onNight:()=>void;onLetter:()=>void;
}) {
  const title=[t.accounts,t.stock,t.notes][page];
  return <section className="curio-ledger curio-reading" role="dialog" aria-modal="true" aria-label={t.ledger} tabIndex={-1}>
    <img className="curio-paper" src={art(refinement(data.path))} alt=""/>
    <button className="curio-ledger-close" aria-label={t.close} onClick={close}>×</button>
    <div className="curio-reading-page" style={rectStyle(data.safe_text_page_rects_normalized.left)}>
      <p className="curio-kicker">{t.week} {run.week} · {t.day} {run.day}</p><h2>{title}</h2>
      {page===0 && <dl>
        <dt>{t.cash}</dt><dd>{run.money} {t.coin}</dd>
        <dt>{t.rent}</dt><dd>{run.rent} {t.coin} · {t.day} {run.week*7}</dd>
        <dt>{t.remaining}</dt><dd>{t.minuteLine(run.minutes)}</dd>
      </dl>}
      {page===1 && <ul>{run.stock.slice(0,3).map(piece=><li key={piece.id}><strong>{t.names[piece.kind]}</strong><Details piece={piece} t={t}/></li>)}</ul>}
      {page===2 && (run.story==='unknown'?<p>{t.noClue}</p>:<><p><s>{t.archive}</s></p><p>{t.mark}</p></>)}
    </div>
    <div className="curio-reading-page" style={rectStyle(data.safe_text_page_rects_normalized.right)}>
      {page===0 && <><h3>{t.stock} · {run.stock.length}/6</h3><p>{t.setsNote}</p>
        <p>{run.minutes<run.brushMinutes?t.noTime:run.minutes<run.repairMinutes?t.repairTooLate:t.workBudget}</p>
        {run.lesson>=3 && <button onClick={onNight}>{t.closeDay}</button>}</>}
      {page===1 && <><h3>{run.stock.length} / 6</h3>
        <ul>{run.stock.slice(3).map(piece=><li key={piece.id}><strong>{t.names[piece.kind]}</strong><Details piece={piece} t={t}/></li>)}</ul></>}
      {page===2 && <>
        {run.story!=='unknown' && <img className="curio-ledger-stamp" src={art(propFile('wax_stamped'))} alt={t.wax}/>}
        {run.lesson===5 && <button data-curio-read disabled={pending} onClick={onRead}>{t.storyRead}</button>}
        {run.story==='kept' && <p>{t.kept}</p>}{run.story==='sold' && <p>{t.sold}</p>}
        <button onClick={onLetter}>{t.introTitle}</button>
      </>}
    </div>
    <nav aria-label={t.ledger}>
      <button onClick={()=>setPage((page+2)%3)} aria-label={t.previousPage}>‹</button>
      <span>{page+1} / 3</span>
      <button onClick={()=>setPage((page+1)%3)} aria-label={t.nextPage}>›</button>
    </nav>
  </section>;
}
