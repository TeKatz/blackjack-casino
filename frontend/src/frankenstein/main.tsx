import {useEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {finishModeBoot} from '../boot/finishModeBoot';
import {listen,send,post,type Intent,type Snapshot,type State} from './bridge';
import {LabAudio} from './sound';
import {Current} from './Current';
import {icons} from './symbols';
import '../layout/qhd.css';
import './lab.css';

const idle=[0,5,4,1,2,8,7,6,7,8,3,4,1,5,0];
const labels=(de:boolean)=>de?['Ass','König','Dame','Bube','Serum','Schädel','Kreatur','Herz','Spule']:
  ['Ace','King','Queen','Jack','Serum','Skull','Creature','Heart','Coil'];
const number=(de:boolean)=>new Intl.NumberFormat(de?'de-DE':'en-US',{maximumFractionDigits:2});
const seq=(n:number)=>Array.from({length:n},(_,i)=>i);

function Rules({s,close}:{s:State;close:()=>void}){
  const dialog=useRef<HTMLDialogElement>(null);
  useEffect(()=>{const d=dialog.current;d?.showModal();return()=>d?.close();},[]);
  const de=s.german,fmt=number(de),names=labels(de);
  return <dialog ref={dialog} onCancel={close} className="lab-rules" aria-labelledby="rules-title">
    <button className="lab-close" onClick={close} aria-label={de?'Schließen':'Close'}>×</button>
    <h2 id="rules-title">{de?'Aufzeichnungen des Doktors':'The doctor’s notes'}</h2>
    <p>{de?'Zehn feste Linien. Gleiche Symbole ab der ersten Walze von links. Pro Linie zählt der höchste Gewinn. Alle Faktoren beziehen sich auf den Gesamteinsatz.':
      'Ten fixed lines pay from the leftmost reel. Only the highest win on each line counts. All multipliers apply to the total bet.'}</p>
    <div className="lab-book">
      <table><thead><tr><th>Symbol</th><th>3</th><th>4</th><th>5</th></tr></thead>
        <tbody>{s.paytable.map((row,i)=><tr key={i}><td><img src={icons[i]} alt=""/>{names[i]}</td>
          {row.map((v,k)=><td key={k}>{fmt.format(v)}×</td>)}</tr>)}</tbody></table>
      <div>
        <p><img src={icons[7]} alt=""/>{de?'Das Herz ersetzt jedes normale Symbol, aber keine Spule.':'The wild heart substitutes for all regular symbols except coils.'}</p>
        <p><img src={icons[8]} alt=""/>{de?'Ab drei Spulen startet die Erweckung. Jede geladene Zelle bleibt liegen und zählt 0,5×, 1×, 2×, 5× oder 10×.':
          'Three or more coils start Awakening. Locked cells pay 0.5×, 1×, 2×, 5× or 10×.'}</p>
        <p>{de?'Jeder neue Treffer setzt die Versuche auf drei zurück. Ein volles Feld bringt zusätzlich 25×. Stromstöße sind kostenlos. Der gesamte Gewinn wird bereits beim Drehen verbucht.':
          'Each new hit restores three attempts. A full board pays an extra 25×. Pulses are free. The entire result is credited on the original spin.'}</p>
        <p>{de?'Nur Spielgeld. Die Verlusthilfe kann nach Verlustserien leere Drehungen verbessern.':
          'Play money only. Loss recovery can improve empty spins after losing streaks.'}</p>
      </div>
    </div>
    <div className="lab-diagrams">{s.lines.map((l,i)=><svg key={i} viewBox="0 0 100 60">
      {seq(15).map(k=><circle key={k} cx={10+k%5*20} cy={10+Math.floor(k/5)*20} r={4} fill={l.includes(k)?'#ffdd94':'#37525c'}/>)}
      <polyline points={l.map(k=>[10+k%5*20,10+Math.floor(k/5)*20].join(',')).join(' ')} fill="none" stroke="#ffdd94" strokeWidth="2"/>
    </svg>)}</div>
  </dialog>;
}

function Counter({value,motion,de}:{value:number;motion:boolean;de:boolean}){
  const [shown,setShown]=useState(value);
  const from=useRef(value);
  useEffect(()=>{
    const start=performance.now(),initial=from.current;
    let frame=0;
    const update=(now:number)=>{
      const t=motion?Math.min(1,(now-start)/650):1;
      from.current=value+(initial-value)*(1-t)**3;
      setShown(from.current);
      if(t<1)frame=requestAnimationFrame(update);
    };
    frame=requestAnimationFrame(update);
    return()=>cancelAnimationFrame(frame);
  },[value,motion]);
  return <strong>{number(de).format(shown)}</strong>;
}

function Shop({s,buy,close}:{s:State;buy:()=>void;close:()=>void}){
  const dialog=useRef<HTMLDialogElement>(null);
  useEffect(()=>{const d=dialog.current;d?.showModal();return()=>d?.close();},[]);
  const tr=(en:string,de:string)=>s.german?de:en,fmt=number(s.german);
  return <dialog ref={dialog} onCancel={close} className="lab-rules lab-shop" aria-labelledby="shop-title">
    <button className="lab-close" onClick={close} aria-label={tr('Close','Schließen')}>×</button>
    <h2 id="shop-title">{tr('Laboratory shop','Laborshop')}</h2>
    <p>{tr('Lab coins','Labormünzen')} · <b>ϟ {fmt.format(s.coins)}</b></p>
    <progress max={s.price} value={Math.min(s.price,s.coins)}/>
    <p>{s.coinPercent}% {tr('chance per symbol on paid spins. Every coin goes straight to this account.',
      'Chance pro Symbol bei bezahlten Drehungen. Jede Münze landet direkt auf diesem Konto.')}</p>
    <section>
      <img src={icons[8]} alt=""/>
      <h3>{tr('The Awakening','Die Erweckung')}</h3>
      <p>{tr('Start with three charged coils. No credit cost, line wins or extra coins.',
        'Starte mit drei geladenen Spulen. Keine Kreditkosten, Liniengewinne oder weiteren Münzen.')}</p>
      <strong>{tr('Bonus stake','Bonuseinsatz')} · {s.sample?fmt.format(s.averageBet)+' cr':'—'}</strong>
      <p>{s.sample?tr('Average of your latest paid spins','Durchschnitt deiner letzten bezahlten Drehungen')+' ('+s.sample+'/100)':
        tr('Complete a paid spin to set your stake.','Drehe einmal mit Einsatz, um den Bonuswert festzulegen.')}</p>
      <button disabled={!s.sample||s.coins<s.price} onClick={buy}>{tr('Buy and start','Kaufen und starten')} · ϟ {s.price}</button>
    </section>
  </dialog>;
}

function Machine(){
  const [snapshot,setSnapshot]=useState<Snapshot|null>(null);
  const [pending,setPending]=useState(false),[error,setError]=useState(false);
  const [stopped,setStopped]=useState(5),[pulse,setPulse]=useState(-1),[line,setLine]=useState(0);
  const [shop,setShop]=useState(false),[intro,setIntro]=useState(false);
  const [charging,setCharging]=useState(false);
  const pulseTimer=useRef(0);
  const [rules,setRules]=useState(false),[surge,setSurge]=useState(0);
  const [reduce,setReduce]=useState(matchMedia('(prefers-reduced-motion: reduce)').matches);
  const audio=useRef(new LabAudio()),request=useRef<{id:string;action:string;before:string}|null>(null);
  const current=useRef<Snapshot|null>(null),timer=useRef(0);
  const s=snapshot?.state,last=s?.last,motion=!!s?.animationsEnabled&&!reduce;
  const bonus=pulse>=0&&last?.pulses[pulse];
  const spinning=stopped<5;
  const suspense=spinning&&stopped===4&&last?.grid.filter((v,i)=>i%5<4&&v===8).length===2;
  const sound=(cue:Parameters<LabAudio['play']>[0],i=0)=>{
    if(current.current?.state.soundEnabled)audio.current.play(cue,i);
  };
  useEffect(()=>{
    const media=matchMedia('(prefers-reduced-motion: reduce)');
    const update=()=>setReduce(media.matches);media.addEventListener('change',update);
    const stop=listen(next=>{
      const prev=current.current;
      if(prev&&prev.session===next.session&&next.revision<prev.revision)return;
      const req=request.current;
      current.current=next;setSnapshot(next);
      if(req&&prev&&(next.revision>prev.revision||prev.session!==next.session)){
        clearTimeout(timer.current);request.current=null;setPending(false);setError(false);
        if((req.action==='spin'||req.action==='bonus.buy')&&next.state.last&&next.state.last.id!==req.before){
          setLine(0);
          if(next.state.last.purchased){
            setPulse(0);setSurge(v=>v+1);sound('shock');
          }else{
            setStopped(0);setPulse(-1);sound('start');
          }
        }
      }
    },id=>{
      if(id!==request.current?.id)return;
      clearTimeout(timer.current);request.current=null;setPending(false);setError(true);
    });
    post('ready');
    return()=>{stop();clearTimeout(pulseTimer.current);clearTimeout(timer.current);audio.current.close();media.removeEventListener('change',update);};
  },[]);
  useEffect(()=>{if(snapshot){finishModeBoot();post('ui-ready');}},[snapshot?.session]);
  useEffect(()=>{
    if(stopped>=5||!last)return;
    const t=setTimeout(()=>{
      const k=motion?stopped+1:5;
      if(motion)sound('stop',k);
      if(motion&&k===4&&last.grid.filter((v,i)=>i%5<4&&v===8).length===2)sound('anticipate');
      setStopped(k);
      if(k===5){
        if(last.pulses.length)setIntro(true);
        else if(last.payout>0)sound(last.payout>=last.bet*10?'full':'win');
      }
    },motion?(stopped===0?590:suspense?920:205):20);
    return()=>clearTimeout(t);
  },[stopped,motion,last?.id,suspense]);
  useEffect(()=>{
    if(!intro)return;
    const t=setTimeout(()=>{
      setIntro(false);setPulse(0);setSurge(v=>v+1);sound('shock');
    },motion?760:0);
    return()=>clearTimeout(t);
  },[intro,motion]);
  useEffect(()=>{
    if(!motion||!last||last.wins.length<2||spinning||bonus||rules||shop||intro)return;
    const t=setInterval(()=>setLine(v=>(v+1)%last.wins.length),1600);return()=>clearInterval(t);
  },[last?.id,spinning,pulse,motion,rules,shop,intro]);
  function act(intent:Intent){
    if(!snapshot||request.current||spinning||intro||bonus||rules)return;
    if(s?.soundEnabled||intent.action==='sound.set')audio.current.unlock();
    const id=send(snapshot,intent);
    request.current={id,action:intent.action,before:last?.id??''};
    setPending(intent.action==='spin'||intent.action==='bonus.buy');setError(false);
    timer.current=window.setTimeout(()=>{if(request.current?.id===id){setError(true);post('refresh');}},8000);
  }
  function advance(){
    if(!bonus||!last||rules||pulseTimer.current)return;
    if(s?.soundEnabled)audio.current.unlock();
    const next=last.pulses[pulse+1];
    if(!next){setPulse(-1);sound('full');return;}
    const charged=next.cells.some((v,i)=>v>0&&!bonus.cells[i]);
    setCharging(true);
    pulseTimer.current=window.setTimeout(()=>{
      setPulse(pulse+1);if(charged)setSurge(v=>v+1);
      sound(!next.remaining?'full':charged?'shock':'empty');
      pulseTimer.current=window.setTimeout(()=>{
        pulseTimer.current=0;setCharging(false);
      },motion?320:0);
    },motion?340:0);
  }
  const affordable=!!s&&Number(s.bankroll)>=s.bet;
  const spin=()=>bonus?advance():affordable&&act({action:'spin'});
  useEffect(()=>{
    const key=(e:KeyboardEvent)=>{
      if(rules||shop||e.repeat)return;
      if(e.code==='Space'&&!(e.target instanceof HTMLButtonElement)){e.preventDefault();spin();}
      if(e.key==='Escape'&&!pending&&!spinning)post('close');
    };
    window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key);
  });
  if(!s)return null;
  const de=s.german,tr=(en:string,ger:string)=>de?ger:en,fmt=number(de),names=labels(de);
  const grid=last?.purchased?idle:(last?.grid??idle);
  const locked=pending||spinning||intro||!!bonus;
  const unshown=last?.coinCells.filter(i=>i%5>=stopped).length??0;
  const earned=(last?.coinCells.length??0)-unshown;
  const outcome=!last||spinning||intro||bonus?'idle':last.purchased||last.payout>last.bet?'win':
    last.payout===last.bet?'push':'loss';
  const win=!bonus&&!spinning&&!intro&&last?.wins[line];
  const route=win?s.lines[win.line].slice(0,win.count):[];
  const cells=bonus?bonus.cells:[];
  const charged=cells.flatMap((v,i)=>v&&!last?.pulses[pulse-1]?.cells[i]?[i]:[]);
  const count=bonus?cells.filter(Boolean).length:!last||last.purchased?0:grid.filter((v,i)=>i%5<stopped&&v===8).length;
  const complete=!!bonus&&bonus.remaining===0;
  const total=bonus&&last?complete?last.bonus:cells.reduce((a,b)=>a+b,0)*last.bet:last?.payout??0;
  const bi=s.bets.indexOf(s.bet);
  const lower=s.bets.slice(0,bi).filter(v=>v<=Number(s.bankroll)).pop();
  const balance=Number(s.bankroll);
  // Only present the payout after its last reveal. The host already committed it.
  const visibleBalance=last&&(spinning||intro||(bonus&&!complete))?balance-last.payout:balance;
  const big=!!last&&!bonus&&!spinning&&!intro&&last.payout>=10*last.bet;
  const label=bonus?complete?tr('Return','Zurück'):tr('Pulse','Impuls'):tr('Spin','Drehen');
  const message=error?tr('Check your balance or reopen the game.','Guthaben prüfen oder Spiel neu öffnen.'):
    suspense?tr('Two coils · final reel','Zwei Spulen · letzte Walze'):
    intro?tr('Circuit closed · Awakening','Stromkreis geschlossen · Erweckung'):
    spinning?tr('Drawing power…','Spannung steigt …'):
    bonus?complete?(count===15?tr('Full charge · +25×','Volle Ladung · +25×'):tr('Experiment complete','Experiment beendet')):
    tr('Pulses left','Impulse übrig')+'  '+bonus.remaining+'   ·   '+count+'/15':

    win?tr('Line ','Linie ')+(win.line+1)+'  ·  '+fmt.format(win.amount)+' cr':
    last?.bonus?tr('Awakening','Erweckung')+' · '+fmt.format(last.bonus)+' cr':
    !affordable?tr('Select a smaller bet','Einsatz zu hoch'):
    count===2?tr('Two coils · one short','Zwei Spulen · eine fehlt'):
    tr('3 coils unlock Awakening','3 Spulen starten die Erweckung');
  return <main className="lab-machine" data-spins={s.spins} data-motion={motion} data-bonus={!!bonus} data-win={outcome==='win'} data-result={outcome} data-near={suspense} aria-busy={pending}>
    <header>
      <div className="lab-tools">
        <button onClick={()=>post('close')} disabled={pending&&!error}>← Lobby</button>
        <button className="lab-wallet" disabled={locked} onClick={()=>{if(!request.current)setShop(true);}}>
          Shop · ϟ {fmt.format(s.coins-unshown)}
          {earned>0&&<b key={last?.id}> +{earned}</b>}
        </button>
      </div>
      <div className="lab-title"><small>✦ &nbsp; INGOLSTADT &nbsp; · &nbsp; MDCCCXVIII &nbsp; ✦</small>
        <h1>Frankenstein</h1><strong>{bonus?tr('The experiment','Das Experiment'):tr('The awakening','Die Erweckung')}</strong></div>
      <nav>
        <button aria-pressed={s.soundEnabled} onClick={()=>{
          if(bonus||spinning)return;if(s.soundEnabled)audio.current.close();
          act({action:'sound.set',value:String(!s.soundEnabled)});
        }} disabled={locked}>{s.soundEnabled?'♫':'♩'} {tr('Sound','Ton')}</button>
        <button aria-pressed={s.animationsEnabled} disabled={locked} onClick={()=>act({action:'animations.set',value:String(!s.animationsEnabled)})}>FX</button>
        <button onClick={()=>setRules(true)} disabled={spinning||intro||charging||pending}>{tr('Rules','Regeln')}</button>
      </nav>
    </header>
    <section className="lab-stage">
      <aside className="lab-left">
        <div className="lab-dial" style={{'--angle':(-64+128*Math.min(1,count/(bonus?15:3)))+'deg'} as React.CSSProperties}><i/><b>{count}/{bonus?15:3}</b></div>
        <h3>{tr('Charge','Ladung')}</h3>
        <div className="lab-lamps">{seq(3).map(i=><i key={i} data-lit={i<(bonus?bonus.remaining:count)}/>)}</div>
        <img className="lab-coil" src={icons[8]} alt=""/>
        <p>{bonus?tr('New hits restore 3 pulses','Treffer laden 3 Impulse'):tr('3+ coils anywhere','3+ Spulen im Feld')}</p>
      </aside>
      <div className="lab-cabinet">
        <div className="lab-grid" data-charging={charging} data-pulse={bonus?pulse%2:undefined}>
          {seq(5).map(col=><div className="lab-reel" key={col} data-spin={col>=stopped}>
            {col>=stopped&&<div className="lab-tape">{seq(12).map(k=><img alt="" key={k} src={icons[(k+col*4)%9]}/>)}</div>}
            {seq(3).map(row=>{
              const i=row*5+col,v=grid[i];
              return <div key={row} className="lab-cell" data-highlight={route.includes(i)}
                data-special={bonus?cells[i]>0:v>=7} data-empty={!!bonus&&!cells[i]}>
                {bonus?cells[i]?<div key={cells[i]} className="lab-token">{fmt.format(cells[i])}×</div>:
                  <span className="lab-socket">+</span>:<>
                  <img draggable={false} src={icons[v]} alt={names[v]}/>
                  {col<stopped&&last?.coinCells.includes(i)&&<b className="lab-coin" aria-label={tr('Lab coin','Labormünze')}>ϟ</b>}
                  {v>=7&&<strong>{v===7?'WILD':tr('COIL','SPULE')}</strong>}</>}
              </div>;
            })}
          </div>)}
          <Current motion={motion} stopped={stopped} line={route} surge={surge} charged={charged}/>
        </div>
        {outcome!=='idle'&&<div key={last?.id} className="lab-flare" aria-hidden="true"/>}
        {big&&motion&&<div className="lab-celebrate" key={last.id}>
          <small>{last.payout>=50*last.bet?tr('Overload','Überladung'):tr('High voltage','Hochspannung')}</small>
          <b>{fmt.format(last.payout)} cr</b>
        </div>}
        <div className="lab-message" role="status">{message}
          {bonus&&last?' · '+tr('Stake ','Einsatz ')+fmt.format(last.bet)+' cr':''}</div>
      </div>
      <aside className="lab-right">
        <div className="lab-portrait"><img src={icons[6]} alt={names[6]}/></div>
        <h3>{bonus?tr('Awakening','Erweckung'):tr('Wild heart','Wild-Herz')}</h3>
        <img className="lab-heart" src={icons[7]} alt="Wild"/>
        <p>{bonus?tr('Full board +25×','Volles Feld +25×'):tr('Replaces regular symbols','Ersetzt normale Symbole')}</p>
      </aside>
    </section>
    <footer>
      <div><small>{tr('Balance','Guthaben')}</small><Counter value={visibleBalance} motion={motion} de={de}/></div>
      <div className="lab-bet"><button aria-label={tr("Lower bet","Einsatz senken")} disabled={locked||lower===undefined} onClick={()=>act({action:'bet.set',value:String(lower)})}>−</button>
        <div><small>{tr('Bet','Einsatz')}</small><strong>{fmt.format(s.bet)}</strong></div>
        <button aria-label={tr("Raise bet","Einsatz erhöhen")} disabled={locked||s.bets[bi+1]===undefined||s.bets[bi+1]>Number(s.bankroll)} onClick={()=>act({action:'bet.set',value:String(s.bets[bi+1])})}>+</button></div>
      <div className="lab-return"><small>{bonus?'Bonus':tr('Total win','Gesamtgewinn')}</small>
        <strong key={String(total)}>{spinning||intro?'—':fmt.format(total)}</strong></div>
      <button className="lab-spin" onClick={spin} disabled={pending||spinning||intro||charging||(!bonus&&!affordable)}>{spinning||intro?'•••':label}</button>
      {bonus&&!complete?<button disabled={charging} onClick={()=>{setPulse((last?.pulses.length??1)-1);setSurge(v=>v+1);sound('full');}}>{tr('Reveal all','Auflösen')}</button>:
        <div className="lab-best"><small>{tr('Best win','Rekord')}</small><strong>{fmt.format(s.biggestPayout)}</strong></div>}
    </footer>
    {shop&&<Shop s={s} close={()=>setShop(false)} buy={()=>{setShop(false);act({action:'bonus.buy'});}}/>}
    {rules&&<Rules s={s} close={()=>setRules(false)}/>}
  </main>;
}
createRoot(document.getElementById('root')!).render(<Machine/>);
