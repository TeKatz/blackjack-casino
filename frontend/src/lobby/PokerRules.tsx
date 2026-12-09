import {useEffect,useRef} from 'react';
import {Card} from './PokerCards';
import {pokerRuleExamples} from './pokerRuleExamples';

export function PokerRules({de,onClose}:{de:boolean;onClose:()=>void}){
 const dialog=useRef<HTMLElement>(null),close=useRef<HTMLButtonElement>(null),closeAction=useRef(onClose);
 closeAction.current=onClose;
 useEffect(()=>{
  const previous=document.activeElement instanceof HTMLElement?document.activeElement:null;
  close.current?.focus();
  const key=(e:KeyboardEvent)=>{
   if(e.key==='Escape'){e.preventDefault();closeAction.current();return;}
   if(e.key==='Tab'){const buttons=dialog.current?.querySelectorAll<HTMLElement>('button:not(:disabled),[tabindex="0"]');if(!buttons?.length)return;
    const first=buttons[0],last=buttons[buttons.length-1];
    if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
    else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
   }
  };
  document.addEventListener('keydown',key);return()=>{document.removeEventListener('keydown',key);previous?.focus();};
 },[]);
 const streets=de?[['Preflop','2 eigene Karten','Die Blinds eröffnen die erste Setzrunde.'],['Flop','3 Gemeinschaftskarten','Die ersten drei Karten werden aufgedeckt.'],['Turn','4 Gemeinschaftskarten','Eine weitere Karte kommt hinzu.'],['River','5 Gemeinschaftskarten','Die letzte Karte und letzte Setzrunde.']]:[['Preflop','2 hole cards','The blinds open the first betting round.'],['Flop','3 community cards','The first three board cards are revealed.'],['Turn','4 community cards','One more board card is revealed.'],['River','5 community cards','The final card and betting round.']];
 const moves=de?[['Fold','Aussteigen; bisher gesetzte Chips bleiben im Pot.'],['Check','Ohne weiteren Einsatz weiterspielen, wenn nichts zu zahlen ist.'],['Call','Den noch fehlenden Einsatz bezahlen.'],['Bet / Raise','Ersten Einsatz setzen oder vorhandenen Einsatz erhöhen.'],['All-in','Alle verbliebenen Tischchips setzen; Nebenpots sind möglich.']]:[['Fold','Leave the hand; previously committed chips stay in the pot.'],['Check','Continue without paying when nothing is owed.'],['Call','Pay the amount still owed.'],['Bet / Raise','Open the betting or increase the current bet.'],['All-in','Commit every remaining table chip; side pots are possible.']];
 return <div className="poker-rules-backdrop" onClick={e=>{if(e.target===e.currentTarget)onClose();}}>
  <section ref={dialog} className="poker-rules-dialog" role="dialog" aria-modal="true" aria-labelledby="poker-rules-title">
   <header className="poker-rules-head"><span className="poker-rules-crest" aria-hidden="true">♠</span><div><small className="poker-eyebrow">THE MIDNIGHT CLUB · {de?'POKER-AKADEMIE':'POKER ACADEMY'}</small><h2 id="poker-rules-title">{de?'Texas Hold’em – Spielregeln':'Texas Hold’em – how to play'}</h2><p>{de?'Vom ersten Einsatz bis zur besten Hand.':'From the first bet to the best hand.'}</p></div><button ref={close} data-poker-rules-close onClick={onClose} aria-label={de?'Spielregeln schließen':'Close rules'}>× <span>{de?'Schließen':'Close'}</span></button></header>
   <div className="poker-rules-body">
    <aside className="poker-rules-basics" tabIndex={0} aria-label={de?'Spielablauf und Aktionen':'Game flow and actions'}>
     <div className="poker-rule-block"><h3>{de?'Das Ziel':'The objective'}</h3><p>{de?'Bilde die beste Fünf-Karten-Hand aus deinen zwei eigenen und bis zu fünf Gemeinschaftskarten. Du darfst null, eine oder beide eigenen Karten verwenden. Wenn alle anderen aussteigen, gewinnst du ohne Showdown.':'Make the best five-card hand from your two hole cards and up to five community cards. Use zero, one or both hole cards. If everyone else folds, you win without a showdown.'}</p></div>
     <div className="poker-rule-block"><h3>{de?'Die vier Setzrunden':'The four betting rounds'}</h3><div className="poker-rule-streets">{streets.map(([name,count,desc],i)=><div key={name}><span className="poker-rule-number">{i+1}</span><div><strong>{name} <small>{count}</small></strong><p>{desc}</p></div></div>)}</div><p className="poker-rule-note">{de?'Showdown: Die beste Hand gewinnt den jeweiligen Pot. Gleichwertige Hände teilen ihn.':'Showdown: the best hand wins the relevant pot. Equal hands split it.'}</p></div>
     <div className="poker-rule-block"><h3>{de?'Deine Aktionen':'Your actions'}</h3><dl>{moves.map(([name,desc])=><div key={name}><dt>{name}</dt><dd>{desc}</dd></div>)}</dl></div>
    </aside>
    <section className="poker-rules-hands" tabIndex={0} aria-label={de?'Kartenkombinationen':'Hand rankings'}>
     <div className="poker-rules-ranking-title"><div><small className="poker-eyebrow">{de?'VON STARK NACH SCHWACH':'STRONGEST TO WEAKEST'}</small><h3>{de?'Die Pokerhände':'Poker hand rankings'}</h3></div><span>{de?'Immer fünf Karten':'Always five cards'}</span></div>
     <div className="poker-rank-grid">{pokerRuleExamples.map((hand,i)=><article data-poker-rank-example={i} data-category={hand.category} key={hand.name}>
      <div className="poker-rank-head"><span>{String(i+1).padStart(2,'0')}</span><h4>{de?hand.de:hand.name}</h4>{i===0&&<b aria-label={de?'Stärkste Hand':'Strongest hand'}>✦</b>}</div>
      <div className="poker-rank-cards">{hand.cards.map(c=><Card key={c} value={c}/>)}</div>
      <p>{de?hand.descDe:hand.en}</p>
     </article>)}</div>
    </section>
   </div>
   <footer className="poker-rules-foot"><span>◇ {de?'Nur Spielgeld · Lokal & offline':'Play money only · Local & offline'}</span><span>{de?'Kicker sind Beikarten, die bei gleicher Kombination entscheiden.':'Kickers are side cards used to break ties within the same hand rank.'}</span></footer>
  </section>
 </div>;
}
