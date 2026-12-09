import {memo,useId} from 'react';
// Original static vector artwork, with clear central space for the packaged symbols.
const SCENES=[
 ['Moonlit Observatory','#a39bde','#dbc6ef',59],
 ['Amethyst Constellation','#b28cce','#e3c2fa',0],
 ['Silver Crescent','#92b6d9','#c6e0f0',362],
 ['Midnight Rooftops','#9b92c8','#dcc6ed',56],
 ['Astral Compass','#baa06f','#ebd1a0',0],
 ['Orchid Eclipse','#be91c6','#e4bedb',364],
 ['Starlit Familiar','#839fcf','#c0d0f7',0],
 ['Gilded Moon','#c1a17f','#eed9a5',62],
 ['Violet Nightwatch','#a38acb','#dec3f5',355],
] as const;
const indexFor=(cell:number)=>((cell%9)+9)%9;
const points=(k:number)=>Array.from({length:8},(_,i)=>[i<4?18+i*24:324+(i-4)*24,19+(i*29+k*13)%57]);
export function galaxySignature(cell:number):string{
 const k=indexFor(cell);return SCENES[k][0]+'|'+points(k).join('|');
}
function GalaxyBackdropView({cell,compact=false}:{cell:number;compact?:boolean}){
 const id=useId().replace(/:/g,''),k=indexFor(cell),[name,tone,accent,moon]=SCENES[k],stars=points(k);
 const url=(suffix:string)=>'url(#'+id+suffix+')';
 return <svg className={'nine-galaxy-scene'+(compact?' nine-galaxy-compact':'')} data-galaxy-cell={cell} data-galaxy-name={name}
  viewBox="0 0 420 180" preserveAspectRatio="none" aria-hidden="true" focusable="false">
  <defs>
   <linearGradient id={id+'night'} x1="0%" x2="0%" y1="0%" y2="100%"><stop stopColor="#0d0c23"/><stop offset=".62" stopColor="#231735"/><stop offset="1" stopColor="#100e25"/></linearGradient>
   <radialGradient id={id+'light'}><stop stopColor={tone} stopOpacity=".24"/><stop offset="1" stopColor={tone} stopOpacity="0"/></radialGradient>
   <linearGradient id={id+'metal'}><stop stopColor={accent} stopOpacity=".65"/><stop offset=".5" stopColor={tone} stopOpacity=".24"/><stop offset="1" stopColor="#c5a36d" stopOpacity=".55"/></linearGradient>
  </defs>
  <rect width="420" height="180" fill={url('night')}/>
  <ellipse cx="57" cy="76" rx="105" ry="115" fill={url('light')}/><ellipse cx="363" cy="76" rx="105" ry="115" fill={url('light')}/>
  <path d="M0 158L28 134 50 145 77 118 103 139 126 128 126 180H0Z M294 180V135L317 120 343 142 369 115 396 141 420 127V180Z" fill="#080b1b" opacity=".8"/>
  <path d="M0 158L28 134 50 145 77 118 103 139 126 128 M294 135L317 120 343 142 369 115 396 141 420 127" fill="none" stroke={tone} strokeWidth=".8" opacity=".45"/>
  {!compact&&<>
   <g stroke={url('metal')} strokeWidth=".8" fill="none"><path d="M10 166V49Q10 19 60 8Q110 19 110 49V166 M310 166V49Q310 19 360 8Q410 19 410 49V166"/><path d="M18 166V52Q18 28 60 17Q102 28 102 52V166 M318 166V52Q318 28 360 17Q402 28 402 52V166" opacity=".6"/></g>
   <g stroke={accent} opacity=".52" fill="none"><polyline points={stars.slice(0,4).join(' ')} strokeDasharray="2 4"/><polyline points={stars.slice(4).join(' ')} strokeDasharray="2 4"/></g>
   <g fill={accent} opacity=".76">{stars.map(([x,y],i)=><path key={i} d={'M'+x+' '+(y-3)+' l1 2 3 1 -3 1 -1 2 -1 -2 -3 -1 3 -1Z'}/>)}</g>
   {moon!==0?<g transform={'translate('+moon+' 85)'} stroke={accent}><circle r="30" fill="none" strokeWidth=".7" opacity=".25"/><circle r="25" fill="none" strokeDasharray="1 5" opacity=".5"/><path d="M7 -19A21 21 0 1 0 7 19A17 17 0 0 1 7 -19Z" fill={accent} strokeWidth=".5" opacity=".78"/></g>:<g transform={'translate('+(k%2?58:362)+' 87)'} fill="none" stroke={accent} opacity=".65"><circle r="24" strokeWidth=".75"/><circle r="18" strokeDasharray="1 4"/><path d="M0 -25L5 -5 25 0 5 5 0 25 -5 5 -25 0 -5 -5Z" fill={tone} fillOpacity=".22"/><circle r="4" fill={accent}/></g>}
   <g transform={'translate('+(k%2?345:74)+' 135)'} fill="#0b0a1a" stroke={tone} strokeWidth=".65"><path d="M-8 12Q-13 3 -8 -5L-9 -17 -2 -12 5 -17 7 -5Q12 1 8 12Z"/><path d="M7 10Q23 15 20 0Q18 -6 15 -2" fill="none" strokeWidth="2" strokeLinecap="round"/><path d="M-5 -3H-2M3 -3H6" stroke={accent} strokeWidth="1.1"/></g>
   <path d="M9 170H107M313 170H411" stroke={tone} opacity=".3"/>
  </>}
 </svg>;
}
export const GalaxyBackdrop=memo(GalaxyBackdropView);
