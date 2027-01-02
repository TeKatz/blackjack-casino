import {art} from './protocol';
import type {Intent,Run} from './protocol';
import {pieceFile} from './sceneLayout';
import type {Copy} from './text';

export function Evidence({run,t,letter=true}:{run:Run;t:Copy;letter?:boolean}) {
  const a=t.antiquity;
  const facts=a.facts.filter((_,index)=>(run.clues & (2<<index))!==0);
  return <>
    {letter && (run.clues&1)!==0 && <>
      <img className="curio-evidence-prop" src={art('Antiquities/clues/caravan_letter.png')} alt=""/>
      <p>{a.letter}</p>
    </>}
    {!letter && (facts.length>0?<ul>{facts.map(fact=><li key={fact}>{fact}</li>)}</ul>:<p>{a.noFacts}</p>)}
    {!letter && (run.clues&32)!==0 && <img className="curio-evidence-prop" src={art('Antiquities/clues/star_flower_key.png')} alt={a.block.key}/>}
    {!letter && run.caravan && <p>{a.replies[run.caravan]}</p>}
  </>;
}

export function CaravanTalk({run,t,speaker,setSpeaker,busy,send,onRead}:{
  run:Run;t:Copy;speaker:number;setSpeaker:(name:number)=>void;busy:boolean;
  send:(command:string,intent?:Intent)=>boolean;onRead:()=>void;
}) {
  const a=t.antiquity;
  const candidates=run.stock.filter(piece=>piece.claim);
  return <div className="curio-caravan-talk">
    <nav aria-label={a.encounter}>
      {[1,0,2].map(kind=><button type="button" key={kind} aria-pressed={speaker===kind}
        disabled={kind!==1 && run.day<6} onClick={()=>setSpeaker(kind)}>{t.people[kind]}</button>)}
    </nav>
    <p><q>{a.rumors[speaker===1?0:speaker===0?1:2]}</q></p>
    {(run.clues&2)!==0 && speaker===0 && <p>{a.facts[0]}</p>}
    {(run.clues&8)!==0 && speaker===1 && <p>{a.facts[2]}</p>}
    {(run.clues&16)!==0 && speaker===2 && <p>{a.facts[3]}</p>}
    {run.canHearRumor && <button type="button" data-curio-rumor disabled={busy}
      onClick={()=>{if(send('rumor'))onRead();}}>{a.fallback}</button>}
    {(run.clues&1)!==0 && <button type="button" onClick={onRead}>{a.readLetter}</button>}
    {run.caravan && <p role="status">{a.replies[run.caravan]}</p>}
    {run.canResolve && speaker!==1 && <div className="curio-caravan-claim">
      <p>{candidates.length?a.claimant:a.weakClaim}</p>
      {candidates.map(piece=><article key={piece.id}>
        <img src={art(pieceFile(piece))} alt=""/>
        <strong>{t.names[piece.kind]}</strong>
        <button type="button" data-curio-caravan-choice={speaker===2?'sell':'return'} disabled={busy}
          onClick={()=>send('caravan',{item:piece.id,choice:speaker===2?'sell':'return'})}>
          {speaker===2?a.sell:a.restoreOwner} · {speaker===2?piece.claimOffer:run.evidenceReward} {t.coin}
        </button>
        <button type="button" data-curio-caravan-choice="keep" disabled={busy}
          onClick={()=>send('caravan',{item:piece.id,choice:'keep'})}>{a.keep} · 0 {t.coin}</button>
      </article>)}
      {speaker===0 && <button type="button" data-curio-caravan-choice="report" disabled={busy}
        onClick={()=>send('caravan',{choice:'report'})}>{a.report} · {run.evidenceReward} {t.coin}</button>}
    </div>}
  </div>;
}
