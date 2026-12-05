import {useRef,useState} from 'react';
import type {PointerEvent as ReactPointerEvent} from 'react';
type Language='de'|'en';

export function CompanyWallpaper(){
 return <div className="mh-wallpaper mh-company-wallpaper" aria-hidden="true">
 <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
 <defs>
 <linearGradient id="mh-corp-bg" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#15344d"/><stop offset=".48" stopColor="#366b87"/><stop offset="1" stopColor="#122e43"/></linearGradient>
 <radialGradient id="mh-corp-glow"><stop stopColor="#a1d0d5" stopOpacity=".4"/><stop offset="1" stopColor="#5babc0" stopOpacity="0"/></radialGradient>
 <linearGradient id="mh-corp-silver" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#ffffff"/><stop offset="1" stopColor="#b0c9d1"/></linearGradient>
 <pattern id="mh-corp-grid" width="54" height="54" patternUnits="userSpaceOnUse"><path d="M54 0H0V54" fill="none" stroke="#bce6ed" strokeOpacity=".06"/></pattern>
 </defs>
 <rect width="1600" height="900" fill="url(#mh-corp-bg)"/><rect width="1600" height="900" fill="url(#mh-corp-grid)"/><ellipse cx="910" cy="340" rx="670" ry="520" fill="url(#mh-corp-glow)"/>
 <g fill="none" stroke="#91c5d3" opacity=".14"><ellipse cx="1600" cy="1020" rx="1060" ry="720" strokeWidth="95"/><ellipse cx="1600" cy="1020" rx="1190" ry="810" strokeWidth="2"/><ellipse cx="1600" cy="1020" rx="1240" ry="840" strokeWidth="2"/></g>
 <g transform="translate(550 310)">
 <g fill="url(#mh-corp-silver)"><path d="M0 125 70 0l70 125h-32L70 54 32 125z"/><path d="m38 94 32-19 32 19-32 19z" fill="#92d3bc"/><circle cx="70" cy="38" r="5" fill="#fff"/></g>
 <path d="M164 4v120" stroke="#c1d9e0" opacity=".55"/>
 <text x="192" y="79" fill="url(#mh-corp-silver)" fontFamily="Arial, sans-serif" fontSize="76" fontWeight="bold" letterSpacing="12">ASTER</text>
 <text x="196" y="111" fill="#d3e6e9" fontFamily="Tahoma, sans-serif" fontSize="19" letterSpacing="5">RESPONSE SERVICES</text>
 <path d="M0 155h525" stroke="#b7d7df" opacity=".45"/>
 <text x="262" y="187" textAnchor="middle" fill="#d4e6ec" fontFamily="Tahoma, sans-serif" fontSize="15" letterSpacing="4">CLARITY IN UNCERTAIN TIMES.</text>
 </g><g fontFamily="Tahoma, sans-serif" fill="#d1e4eb" opacity=".7" fontSize="13"><text x="1545" y="818" textAnchor="end">ASTER INTRANET · WORKSTATION 2004</text><text x="1545" y="838" textAnchor="end">AUTHORIZED PERSONNEL ONLY</text></g>
 </svg></div>;
}

const messages=[
 {id:'welcome',from:'Personnel <hr@aster.internal>',date:'04.10.2004 · 18:04',de:'Willkommen bei ASTER',en:'Welcome to ASTER',bodyDe:'Guten Abend,\n\nwillkommen bei ASTER Response Services. Ihr Arbeitsplatz ist eingerichtet. Bitte machen Sie sich mit der Telefonzentrale, dem Vorfallkatalog und der Fallaktenverwaltung vertraut.\n\nWir wünschen Ihnen eine ruhige erste Nachtschicht.\n\nPersonalabteilung',bodyEn:'Good evening,\n\nwelcome to ASTER Response Services. Your workstation is ready. Please familiarize yourself with the call center, incident catalog and case files.\n\nWe wish you a quiet first night shift.\n\nPersonnel department'},
 {id:'it',from:'IT Service <support@aster.internal>',date:'04.10.2004 · 19:21',de:'Ihr neuer Arbeitsplatz',en:'Your new workstation',bodyDe:'Die ASTER Workstation 2004 ist mit dem internen Netz verbunden. Rechner, Notizblock und Paint stehen zur freien Verfügung.\n\nBitte melden Sie technische Störungen an den internen Support. Externe Nachrichten sind auf diesem Arbeitsplatz nicht vorgesehen.\n\nIT-Service',bodyEn:'ASTER Workstation 2004 is connected to the internal network. Calculator, Notepad and Paint are available for your use.\n\nPlease report technical problems to internal support. External mail is not available on this workstation.\n\nIT Service'},
 {id:'shift',from:'Shift Control <dispatch@aster.internal>',date:'04.10.2004 · 22:36',de:'Hinweise zur Nachtschicht',en:'Night shift briefing',bodyDe:'Bitte dokumentieren Sie alle eingehenden Meldungen sachlich und vollständig. Nicht jeder ungewöhnliche Vorfall erfordert einen Einsatz. Verlassen Sie sich auf die freigegebenen internen Unterlagen.\n\nDie Telefonleitung wird nach Abschluss der Einweisung freigeschaltet.\n\nSchichtleitung',bodyEn:'Please document incoming reports objectively and completely. Not every unusual incident requires a response team. Refer to the approved internal records.\n\nThe phone line will be enabled after your orientation.\n\nShift Control'},
] as const;
type Folder='inbox'|'archive'|'trash';
export function Inbox({language}:{language:Language}){
 const de=language==='de';
 const [folder,setFolder]=useState<Folder>('inbox'),[selected,setSelected]=useState<string|null>(null);
 const [read,setRead]=useState<string[]>([]),[locations,setLocations]=useState<Record<string,Folder>>({});
 const items=messages.filter(m=>(locations[m.id]??'inbox')===folder),current=items.find(m=>m.id===selected);
 const choose=(id:string)=>{setSelected(id);setRead(old=>old.includes(id)?old:[...old,id]);};
 const move=(to:Folder)=>{if(!current)return;setLocations(old=>({...old,[current.id]:to}));setSelected(null);};
 const folders:{id:Folder;de:string;en:string;symbol:string}[]=[{id:'inbox',de:'Posteingang',en:'Inbox',symbol:'▣'},{id:'archive',de:'Archiv',en:'Archive',symbol:'▤'},{id:'trash',de:'Gelöscht',en:'Deleted',symbol:'×'}];
 const unread=messages.filter(m=>(locations[m.id]??'inbox')==='inbox'&&!read.includes(m.id)).length;
 return <div className="mh-mail-app">
 <div className="mh-app-menu">{de?'Datei     Bearbeiten     Ansicht':'File     Edit     View'} <span>ASTER Mail 2.1</span></div>
 <div className="mh-app-toolbar"><button type="button" disabled={!current||folder==='archive'} onClick={()=>move('archive')}>▤ {de?'Archivieren':'Archive'}</button><button type="button" disabled={!current||folder==='trash'} onClick={()=>move('trash')}>× {de?'Löschen':'Delete'}</button><button type="button" disabled={!current||folder==='inbox'} onClick={()=>move('inbox')}>↶ {de?'Wiederherstellen':'Restore'}</button></div>
 <div className="mh-mail-layout"><nav aria-label={de?'Ordner':'Folders'}><strong>ASTER Mail</strong>{folders.map(f=><button type="button" key={f.id} className={folder===f.id?'mh-folder-active':''} onClick={()=>{setFolder(f.id);setSelected(null);}}>{f.symbol} {de?f.de:f.en}{f.id==='inbox'&&unread>0?' ('+unread+')':''}</button>)}</nav>
 <div className="mh-mail-right"><div className="mh-mail-list"><div className="mh-mail-columns"><span>{de?'Von':'From'}</span><span>{de?'Betreff':'Subject'}</span><span>{de?'Datum':'Date'}</span></div>{items.map(m=><button type="button" key={m.id} className={(selected===m.id?'mh-mail-selected ':'')+(!read.includes(m.id)?'mh-mail-unread':'')} onClick={()=>choose(m.id)}><span>{!read.includes(m.id)?'✉ ':''}{m.from.split(' <')[0]}</span><span>{de?m.de:m.en}</span><span>{m.date}</span></button>)}{items.length===0&&<p>{de?'Dieser Ordner ist leer.':'This folder is empty.'}</p>}</div>
 <article className="mh-mail-message">{current?<><h3>{de?current.de:current.en}</h3><div className="mh-mail-meta">{de?'Von':'From'}: {current.from}<br/>{de?'Datum':'Date'}: {current.date}</div><p>{de?current.bodyDe:current.bodyEn}</p></>:<p>{de?'Wählen Sie eine Nachricht aus.':'Select a message to read.'}</p>}</article></div></div>
 <div className="mh-app-status">{items.length} {de?'Nachrichten':'messages'} · {unread} {de?'ungelesen':'unread'}</div></div>;
}
type Operation='+'|'−'|'×'|'÷';
export type CalcState={display:string;stored:number|null;op:Operation|null;fresh:boolean};
export const initialCalc:CalcState={display:'0',stored:null,op:null,fresh:true};
function calculate(a:number,b:number,op:Operation){return op==='+'?a+b:op==='−'?a-b:op==='×'?a*b:b===0?NaN:a/b;}
function format(n:number){return Number.isFinite(n)?String(Number(n.toPrecision(12))):'Error';}
export function calcKey(s:CalcState,key:string):CalcState{
 if(key==='C')return {...initialCalc};
 if(s.display==='Error')s={...initialCalc};
 if(/^\d$/.test(key)||key==='.'){
  const base=s.fresh?'0':s.display;
  if(key==='.'&&base.includes('.'))return s;
  if(base.length>=15&&!s.fresh)return s;
  return {...s,display:key==='.'?base+'.':base==='0'?key:base+key,fresh:false};
 }
 if(key==='⌫')return s.fresh?s:{...s,display:s.display.slice(0,-1).replace(/^-$|^$/,'0')};
 if(key==='±')return {...s,display:format(-Number(s.display)),fresh:false};
 if(key==='%')return {...s,display:format(Number(s.display)/100),fresh:false};
 if(key==='='||['+','−','×','÷'].includes(key)){
  const value=s.op&&s.stored!==null&&!s.fresh?calculate(s.stored,Number(s.display),s.op):Number(s.display);
  const display=format(value);if(display==='Error')return {...initialCalc,display};
  return {display,stored:key==='='?null:value,op:key==='='?null:key as Operation,fresh:true};
 }
 return s;
}
export function Calculator({language}:{language:Language}){
 const [state,setState]=useState<CalcState>(initialCalc),de=language==='de';
 return <div className="mh-calculator" onKeyDown={e=>{const key=({Enter:'=',Escape:'C',Backspace:'⌫','*':'×','/':'÷','-':'−'} as Record<string,string>)[e.key]??e.key;if(/^[0-9.]$/.test(key)||['=','C','⌫','+','−','×','÷','%'].includes(key)){if(e.key==='Escape')return;e.preventDefault();setState(s=>calcKey(s,key));}}}>
 <div className="mh-app-menu">ASTER Calculator <span>{de?'Standard':'Standard'}</span></div><div className="mh-calc-display"><small>{state.stored!==null?state.stored+' '+state.op:'\u00a0'}</small><output aria-label={de?'Ergebnis':'Result'}>{state.display}</output></div>
 <div className="mh-calc-keys">{['C','⌫','%','÷','7','8','9','×','4','5','6','−','1','2','3','+','±','0','.','='].map(key=><button type="button" key={key} className={['C','⌫'].includes(key)?'mh-calc-red':key==='='?'mh-calc-equal':''} onClick={()=>setState(s=>calcKey(s,key))}>{key}</button>)}</div></div>;
}

type Point={x:number;y:number};
type Stroke={points:Point[];color:string;width:number};
const palette=['#111111','#777777','#ffffff','#b43838','#ec843c','#efd85b','#4a9854','#3a87a8','#344eaa','#9b57a7','#865c3a','#f0a8c1'];
export function Paint({language}:{language:Language}){
 const de=language==='de',svg=useRef<SVGSVGElement>(null),drawing=useRef<number|null>(null);
 const [strokes,setStrokes]=useState<Stroke[]>([]),[color,setColor]=useState('#111111'),[width,setWidth]=useState(3),[eraser,setEraser]=useState(false);
 const position=(e:ReactPointerEvent<SVGSVGElement>):Point|null=>{const m=svg.current?.getScreenCTM();if(!m)return null;const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(m.inverse());return {x:Math.max(0,Math.min(640,p.x)),y:Math.max(0,Math.min(400,p.y))};};
 const begin=(e:ReactPointerEvent<SVGSVGElement>)=>{if(e.button!==0||drawing.current!==null)return;const p=position(e);if(!p)return;drawing.current=e.pointerId;e.currentTarget.setPointerCapture(e.pointerId);setStrokes(old=>[...old,{points:[p],color:eraser?'#ffffff':color,width:eraser?Math.max(width,14):width}]);};
 const move=(e:ReactPointerEvent<SVGSVGElement>)=>{if(drawing.current!==e.pointerId)return;const p=position(e);if(p)setStrokes(old=>old.map((s,i)=>i===old.length-1?{...s,points:[...s.points,p]}:s));};
 const finish=(e:ReactPointerEvent<SVGSVGElement>)=>{if(drawing.current===e.pointerId)drawing.current=null;};
 return <div className="mh-paint"><div className="mh-app-menu">{de?'Unbenannt – ASTER Paint':'Untitled – ASTER Paint'}</div>
 <div className="mh-app-toolbar"><button type="button" onClick={()=>setEraser(false)} aria-pressed={!eraser}>✎ {de?'Stift':'Pencil'}</button><button type="button" onClick={()=>setEraser(true)} aria-pressed={eraser}>▱ {de?'Radierer':'Eraser'}</button><button type="button" disabled={!strokes.length} onClick={()=>setStrokes(s=>s.slice(0,-1))}>↶ {de?'Rückgängig':'Undo'}</button><button type="button" disabled={!strokes.length} onClick={()=>setStrokes([])}>{de?'Neu':'New'}</button></div>
 <div className="mh-paint-workspace"><aside><label>{de?'Breite':'Width'}<select value={width} onChange={e=>setWidth(Number(e.target.value))}>{[1,3,6,12,24].map(w=><option key={w} value={w}>{w} px</option>)}</select></label><div className="mh-paint-preview" style={{background:eraser?'white':color}}/></aside><div className="mh-paint-paper"><svg ref={svg} viewBox="0 0 640 400" aria-label={de?'Zeichenfläche':'Drawing canvas'} onPointerDown={begin} onPointerMove={move} onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish}><rect width="640" height="400" fill="white"/>{strokes.map((s,i)=>s.points.length===1?<circle key={i} cx={s.points[0].x} cy={s.points[0].y} r={s.width/2} fill={s.color}/>:<polyline key={i} points={s.points.map(p=>p.x+','+p.y).join(' ')} stroke={s.color} strokeWidth={s.width} fill="none" strokeLinecap="round" strokeLinejoin="round"/>)}</svg></div></div>
 <div className="mh-paint-palette">{palette.map(c=><button type="button" key={c} aria-label={c} aria-pressed={!eraser&&color===c} style={{background:c}} onClick={()=>{setColor(c);setEraser(false);}}/>)}</div><div className="mh-app-status">640 × 400 px · {eraser?(de?'Radierer':'Eraser'):(de?'Stift':'Pencil')}</div></div>;
}
