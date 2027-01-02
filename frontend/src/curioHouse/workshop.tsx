import {useState} from 'react';
import type {Piece, Run, WorkAction} from './protocol';
import {DiscoveryButtons,Equipment,MedallionRings,MirrorLight} from './discoveries';
import type {Discover} from './discoveries';
import {art,isEquipment} from './protocol';
import {pieceFile, propFile, tools} from './sceneLayout';
import type {Copy} from './text';

export type WorkGesture = {key:number; action:WorkAction|'stamp'|'inspect'};

function delta(n:number) {
  return n>0?'+'+n:String(n);
}

export function Workshop({piece,run,t,disabled,onAction,onPick,onClose,onDiscover,onEquip,onFinds}:{
  piece:Piece;run:Run;t:Copy;disabled:boolean;onAction:(action:WorkGesture['action'])=>void;
  onPick:(id:number)=>void;onClose:()=>void;
  onDiscover:Discover;onEquip:(id:number,previous?:number)=>void;onFinds:()=>void;
}) {
  const [hovered,setHovered]=useState<WorkAction|null>(null);
  const [focused,setFocused]=useState<WorkAction|null>(null);
  const preview=!disabled?piece.treatments.find(plan=>plan.action===(hovered??focused) && plan.block===null):undefined;
  return <section className="curio-workshop" role="dialog" aria-modal="true" aria-label={t.workshop} tabIndex={-1}>
    <header className="curio-workshop-head">
      <div><p className="curio-kicker">{t.workshop}</p><h2>{t.names[piece.kind]}</h2></div>
      <button className="curio-workshop-close" onClick={onClose} aria-label={t.close}>×</button>
    </header>
    <div className="curio-appraisal">
      <h3>{t.appraisal}</h3>
      <dl className="curio-appraisal-values" aria-live="polite">
        <dt>{t.condition}</dt><dd>{piece.condition===null?t.unknown:piece.condition+'%'}<span className="curio-work-delta" data-curio-preview="condition">{preview && ' '+delta(preview.condition-piece.condition!)}</span></dd>
        {piece.examined && piece.maximum<100 && <><dt>{t.antiquity.maximum}</dt><dd>{piece.maximum}%</dd></>}
        <dt>{t.cleanliness}</dt><dd>{piece.examined?(100-piece.wear)+'%':t.unknown}</dd>
        <dt>{t.authenticity}</dt><dd>{piece.genuine===null?t.unknown:piece.genuine?t.genuine:t.copy}</dd>
        <dt>{t.purchasePrice}</dt><dd>{piece.cost} {t.coin}</dd>
        <dt>{t.value}</dt><dd>{piece.value===null?t.unknown:piece.value+' '+t.coin}</dd>
      </dl>
      <p className="curio-appraisal-note">{piece.genuine===false?t.fakeTrace:t.risks[piece.risk]}</p>
      {piece.examined && piece.condition!==null && <p className="curio-appraisal-note">{piece.condition<70?t.damageTrace:piece.wear>0?t.soilTrace:t.soundTrace}</p>}
      {piece.jewelryDetail && <p>{t.antiquity.jewelry[piece.jewelryDetail]}</p>}
      {piece.state && <button type="button" onClick={onFinds}>{t.antiquity.openFinds}</button>}
      {piece.kind===0 && run.story==='marked' && <p className="curio-appraisal-note">{t.waxHint}</p>}
    </div>
    {piece.discoveries.some(plan=>plan.action==='align') &&
      <MedallionRings key={piece.id} t={t} disabled={disabled} onDiscover={onDiscover}/>}
    {piece.state==='align' && <div className="curio-medallion-glow" aria-hidden="true"/>}
    {piece.state==='reveal-mirror' && <span className="curio-mirror-inscription"><span aria-hidden="true">✦</span>{t.antiquity.mirrorMark}</span>}
    {piece.discoveries.some(plan=>plan.action==='reveal-mirror' && !plan.block) &&
      <MirrorLight key={piece.id} piece={piece} t={t} disabled={disabled} onDiscover={onDiscover}/>}
    <div className="curio-workshop-tools">
      <div className="curio-workshop-budget">
        <span>{run.money} {t.coin}<b data-curio-preview="money">{preview && ' −'+preview.cost}</b></span>
        <span aria-hidden="true">·</span>
        <span>{t.minuteLine(run.minutes)}<b data-curio-preview="time">{preview && ' −'+preview.minutes}</b></span>
      </div>
      {isEquipment(piece.kind) && <Equipment piece={piece} run={run} t={t} disabled={disabled} onEquip={onEquip}/>}
      {piece.discoveries.length>0 &&
        <DiscoveryButtons key={piece.id} piece={piece} plans={piece.discoveries} t={t} disabled={disabled} onDiscover={onDiscover}/>}
      <h3>{t.treatment}</h3>
      {!piece.examined && <button className="curio-tool-card" data-curio-appraise disabled={disabled} onClick={()=>onAction('inspect')}>
        <img src={art(tools.inspect.file)} alt=""/><strong>{t.appraise}</strong><span>{t.appraiseDetail}</span><small>{t.free}</small>
      </button>}
      {piece.treatments.map(plan=><div className="curio-treatment" key={plan.action}
        onPointerEnter={()=>setHovered(plan.action)} onPointerLeave={()=>setHovered(null)}
        onFocus={()=>setFocused(plan.action)} onBlur={event=>{if(!event.currentTarget.contains(event.relatedTarget))setFocused(null);}}
        tabIndex={plan.block && !disabled?0:undefined} aria-describedby={plan.block?'curio-treatment-'+plan.action:undefined}>
        <button className="curio-tool-card" data-curio-treatment={plan.action} disabled={disabled || plan.block!==null}
          aria-describedby={'curio-treatment-'+plan.action} onClick={()=>onAction(plan.action)}>
          <img src={art(tools[plan.action].file)} alt=""/><strong>{t[plan.action]}</strong>
          <span>{plan.action==='brush'?t.brushDetail:t.clothDetail}</span>
          <small>{plan.cost} {t.coin} · {t.minuteLine(plan.minutes)}</small>
        </button>
        <p id={'curio-treatment-'+plan.action} className="curio-treatment-result">
          {plan.block?t.blocks[plan.block]:<>{t.condition} {delta(plan.condition-piece.condition!)} · {t.cleanliness} {delta(piece.wear-plan.wear)}<br/>
            {t.value} {delta(plan.value-piece.value!)} {t.coin}</>}
        </p>
      </div>)}
      {piece.examined && piece.kind===0 && run.story==='unknown' && <button className="curio-tool-card" data-curio-stamp disabled={disabled} onClick={()=>onAction('stamp')}>
        <img src={art(propFile('wax_blank'))} alt=""/><strong>{t.stampAction}</strong><span>{t.stampHint}</span><small>{t.free}</small>
      </button>}
    </div>
    <nav className="curio-workshop-stock" aria-label={t.stock}>
      {run.stock.map(entry=><button key={entry.id} data-curio-stock={entry.id} aria-pressed={entry.id===piece.id}
        disabled={disabled} onClick={()=>{setHovered(null);setFocused(null);onPick(entry.id);}}><img src={art(pieceFile(entry))} alt=""/><span>{t.names[entry.kind]}{entry.equipped?' · ✓':''}</span></button>)}
    </nav>
  </section>;
}
