import {useEffect,useRef,useState} from 'react';
import {GambitPortrait} from './GambitPortrait';
import './gambit-story.css';

type Copy = {de:string;en:string};
export type Ledger = {
 page:string;line:{speaker:string;de:string;en:string;options:Copy[]}|null;ending:number;
 career:{starts:number;opened:number;recorded:number;retries:number;activeSeconds:number;bestVictories:number[]};
};
type Props = {
 language:'de'|'en';ledger:Ledger;view:'menu'|'setup'|'play';busy:boolean;
 run:{hero:number;act:number;room:number;phase:string}|null;
 heroes:{id:number;name:string;nameDe:string}[];hero:number;setHero:(id:number)=>void;
 start:()=>void;resume:()=>void;menu:()=>void;send:(action:string,value?:number)=>void;
 children?:React.ReactNode;
};
const cast:Record<string,Copy> = {
 mara:{de:'Mara Venn',en:'Mara Venn'},you:{de:'Du',en:'You'},dealer:{de:'Der erste Dealer',en:'The First Dealer'},
 merchant:{de:'Händler',en:'Merchant'},clock:{de:'Der Uhrenkaiser',en:'The Clock Emperor'},
 prince:{de:'Der Mitternachtsfürst',en:'The Midnight Prince'},nils:{de:'Nils Venn',en:'Nils Venn'}
};
export function LedgerPanel({language,ledger,view,busy,run,heroes,hero,setHero,start,resume,menu,send,children}:Props){
 const de=language==='de',t=(en:string,ger:string)=>de?ger:en;
 const {page,line,career}=ledger;
 const name=t('The Last Hand Ledger','Das Buch der letzten Hand');
 const speaker=line&&cast[line.speaker]?.[language];
 const heading=useRef<HTMLHeadingElement>(null);
 const [previous,setPrevious]=useState(''),[repeat,setRepeat]=useState(false);
 const last=useRef('');
 useEffect(()=>{
   setRepeat(false);setPrevious(last.current);last.current=line?.[language]??'';
 },[page,view,language,line?.de]);
 useEffect(()=>{if(!busy)heading.current?.focus();},[page,view,busy]);
 const motif=page.startsWith('S08')?'morning':page.startsWith('S07')?'book':page.startsWith('S05')?'clock':
   page.startsWith('S03.receipt')||page.startsWith('S03.kept')?'receipt':page.startsWith('S04')?'list':'chip';
 const title=view==='menu'?name:view==='setup'?t('Choose your champion','Wähle deinen Helden'):
   line?.speaker==='chapter'?line[language]:repeat?name:speaker??name;
 const active=run&&page!=='complete';
 const places=de?['Samtkatakomben','Goldruinen','Astralhof']:['Velvet Catacombs','Gilded Ruins','Astral Court'];
 return <section className={'ledger-panel ledger-'+motif} data-ledger-page={page} data-ledger-view={view}>
 <div className="ledger-illustration" aria-hidden="true">{page==='S00.chairs'||motif==='morning'?<svg viewBox="0 0 230 140" className="ledger-club-art">
 <path fill={motif==='morning'?'#cba978':'#514252'} d="M15 15h57v69H15zm67 0h57v69H82zm67 0h57v69h-57z"/>
 <path fill="#332938" d="M0 89h230v51H0z"/><path fill="#b49773" d="M0 88h230v2H0z"/>
 {[23,101,178].map(x=><g key={x} transform={'translate('+x+' 0)'} fill="#211a23" stroke="#80674f" strokeWidth="2"><path d="M0 69q13-8 28 0l-2 25H3zM1 95h30v6H1zM5 101v22m21-22v22"/></g>)}
 <path fill="#655363" d="m24 65 9-4 9 2 9 5-2 24-7-3-1-11v23H25l2-23-4 10-5-3z"/>
 <path fill="#36262a" stroke="#987756" strokeWidth="2" d="m51 99 113 0 17 11H36zm-8 12h6v18h-6zm121 0h6v18h-6z"/>
 {page==='S08.cups'||page==='S08.together'?<g fill="#ddc6a3"><path d="M80 91h10l-2 8h-6zM128 91h10l-2 8h-6z"/><path fill="#ab9776" d="m98 97 10-1 12 1 4 5-14-1-12 1z"/></g>:null}
 </svg>:<><i/><b/></>}</div><article>
 <small>{t('Midnight Gambit · Story','Midnight Gambit · Geschichte')}</small>
 <h1 ref={heading} tabIndex={-1}>{title}</h1>
 {view==='menu'?<>
 <p>{t('After closing, a black chip rolls across table seven. Beneath it lies a debt with a name that is wearing thin.','Nach Geschäftsschluss rollt ein schwarzer Jeton über Tisch sieben. Darunter liegt ein Schuldschein mit einem Namen, der verblasst.')}</p>
 {active?<button disabled={busy} data-ledger-resume onClick={resume}>{t('Continue story','Geschichte fortsetzen')} · {places[run.act-1]} · {run.room}</button>:
 <button disabled={busy} data-ledger-new onClick={start}>{t('Begin story','Geschichte beginnen')}</button>}
 {career.starts>0&&<details><summary>{t('Story career','Story-Karriere')}</summary>
 <p>{t('Completed stories','Abgeschlossene Geschichten')} · {career.opened+career.recorded}<br/>{t('Ledger opened','Buch geöffnet')} · {career.opened}<br/>{t('Names recorded','Namen ausgetragen')} · {career.recorded}<br/>{t('Battle retries','Kampf-Wiederholungen')} · {career.retries}<br/>{t('Active battle time','Aktive Kampfzeit')} · {Math.floor(career.activeSeconds/60)} min</p>
 {heroes.map(h=><div key={h.id}>{de?h.nameDe:h.name} · {career.bestVictories[h.id]} {t('battles won','gewonnene Kämpfe')}</div>)}</details>}</>:
 view==='setup'?<><div className="ledger-heroes">{heroes.map(h=><button type="button" key={h.id} onClick={()=>setHero(h.id)} aria-pressed={hero===h.id}><GambitPortrait hero={h.id} portrait/>{hero===h.id?'✓ ':''}{de?h.nameDe:h.name}</button>)}</div><button disabled={busy} data-ledger-start onClick={()=>send('start')}>{t('Begin story','Geschichte beginnen')}</button></>:
 line?<>{line.speaker!=='chapter'&&<p aria-live="polite">{repeat?previous:line[language]}</p>}
 {children}<div className="ledger-actions">{repeat?<button onClick={()=>setRepeat(false)}>{t('Current line','Aktuelle Zeile')}</button>:line.options.map((o,i)=><button key={page+i} disabled={busy} onClick={()=>send('line',i)}>{o[language]}</button>)}</div>
 <div className="ledger-quiet">{previous&&!repeat&&<button disabled={busy} onClick={()=>setRepeat(true)}>{t('Repeat last line','Letzte Zeile wiederholen')}</button>}
 {['S00.chairs','S00.mara','S00.who','S00.paper','S00.brother','S00.forget'].includes(page)&&<button disabled={busy} data-ledger-skip onClick={()=>send('skip')}>{t('Skip intro','Intro überspringen')}</button>}</div></>:
 run?.phase==='lost'?<><p>{t('The table won’t take a second stake. But it hasn’t struck you from the ledger yet.','Der Tisch nimmt keinen zweiten Einsatz. Aber er hat dich auch noch nicht aus dem Buch gestrichen.')}</p><button disabled={busy} onClick={()=>send('retry')}>{t('Retry battle','Kampf erneut versuchen')}</button><button onClick={menu}>{t('Story menu','Zum Storymenü')}</button></>:
 <><p>{t('Names restored','Namen zurückgebracht')} · {ledger.ending===0?t('The ledger is open','Das Buch ist offen'):t('An archive with a witness','Ein Archiv mit Zeugin')}</p><button onClick={menu}>{t('Story menu','Zum Storymenü')}</button></>}
 </article></section>;
}
