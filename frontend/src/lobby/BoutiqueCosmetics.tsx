import {memo,useId} from 'react';
import type {CSSProperties} from 'react';
import './boutiqueCosmetics.css';

const palettes={
 "classic": {
  "name": "Club Classic",
  "light": "#e5d6ad",
  "dark": "#4a7363",
  "accent": "#d8b576",
  "white": "#f4e5c4",
  "black": "#233e38",
  "metal": "#b49a65"
 },
 "linen": {
  "name": "Linen Atelier",
  "light": "#e9dcc2",
  "dark": "#5c766a",
  "accent": "#b69c67",
  "white": "#f4e8d2",
  "black": "#293e37",
  "metal": "#725e46"
 },
 "walnut": {
  "name": "Walnut Heritage",
  "light": "#e4cba2",
  "dark": "#73513b",
  "accent": "#d8ad67",
  "white": "#f3d9ae",
  "black": "#52352a",
  "metal": "#a77646"
 },
 "marble": {
  "name": "Marble Hall",
  "light": "#f1eee5",
  "dark": "#586573",
  "accent": "#b9c9d4",
  "white": "#ffffff",
  "black": "#364451",
  "metal": "#8997a5"
 },
 "jade": {
  "name": "Jade Palace",
  "light": "#c9edce",
  "dark": "#2b6357",
  "accent": "#ddbc70",
  "white": "#d9f6df",
  "black": "#205348",
  "metal": "#a2d6ae"
 },
 "velvet": {
  "name": "Crimson Velvet",
  "light": "#f2d8be",
  "dark": "#71354c",
  "accent": "#e3b18d",
  "white": "#f6dbcc",
  "black": "#68253e",
  "metal": "#d6a785"
 },
 "sapphire": {
  "name": "Sapphire Tide",
  "light": "#d3e6f4",
  "dark": "#355986",
  "accent": "#b8def4",
  "white": "#e6f5ff",
  "black": "#274476",
  "metal": "#83bae7"
 },
 "obsidian": {
  "name": "Obsidian Royalty",
  "light": "#e7d9b8",
  "dark": "#333440",
  "accent": "#eac57b",
  "white": "#fff2ca",
  "black": "#23232e",
  "metal": "#cfa957"
 },
 "amethyst": {
  "name": "Amethyst Court",
  "light": "#e6d5f3",
  "dark": "#624678",
  "accent": "#d6aff5",
  "white": "#f3e5ff",
  "black": "#4f315e",
  "metal": "#c99aea"
 },
 "sakura": {
  "name": "Sakura Serenity",
  "light": "#f6e5d9",
  "dark": "#865c6d",
  "accent": "#ffc4d8",
  "white": "#fff1e5",
  "black": "#703c57",
  "metal": "#eeb6cc"
 },
 "neon": {
  "name": "Neon Dynasty",
  "light": "#d8f4f4",
  "dark": "#263a5b",
  "accent": "#69e3ea",
  "white": "#e2ffff",
  "black": "#26324e",
  "metal": "#63dcea"
 },
 "celestial": {
  "name": "Celestial Crown",
  "light": "#e8e4ff",
  "dark": "#3c4272",
  "accent": "#c8c0ff",
  "white": "#f6edff",
  "black": "#37345e",
  "metal": "#bcb2ff"
 },
 "aurora": {
  "name": "Aurora Veil",
  "light": "#d5f4e9",
  "dark": "#315368",
  "accent": "#96ebcc",
  "white": "#dffff0",
  "black": "#244956",
  "metal": "#83dbc5"
 },
 "solar": {
  "name": "Solar Eclipse",
  "light": "#f9e2ae",
  "dark": "#55432d",
  "accent": "#ffce78",
  "white": "#fff0ca",
  "black": "#493523",
  "metal": "#ffbf5b"
 },
 "moon": {
  "name": "Moonlit Observatory",
  "light": "#e4e9fa",
  "dark": "#3c4867",
  "accent": "#c4d5fb",
  "white": "#f1f5ff",
  "black": "#35435f",
  "metal": "#aec7f7"
 },
 "manor": {
  "name": "Midnight Manor",
  "light": "#e5d0be",
  "dark": "#5b3946",
  "accent": "#d7ac82",
  "white": "#f1dac6",
  "black": "#402a37",
  "metal": "#b58c78"
 }
} as const;
type Theme=keyof typeof palettes;
const animated=new Set(['celestial','aurora','solar','moon','manor']);
export function boutiqueTheme(variant?:string):Theme {
 const key=(variant??'classic').replace(/^(banner|member-card|chess-pieces|chess-board)-/,'');
 return Object.prototype.hasOwnProperty.call(palettes,key)?key as Theme:'classic';
}
const grain:Record<Theme,string>={
 classic:'none',linen:'repeating-linear-gradient(45deg,#fff3 0 1px,transparent 1px 5px)',walnut:'repeating-linear-gradient(110deg,#0002 0 2px,transparent 3px 12px)',marble:'linear-gradient(125deg,transparent 35%,#fff5 36%,transparent 40%,#0002 43%,transparent 47%)',jade:'linear-gradient(35deg,#fff2,transparent 35%,#fff4 45%,transparent 50%)',velvet:'radial-gradient(ellipse at 30% 20%,#fff4,transparent 65%)',sapphire:'linear-gradient(135deg,#fff4,transparent 40%,#fff2 70%,transparent)',obsidian:'repeating-linear-gradient(135deg,#fff1 0 1px,transparent 1px 18px)',amethyst:'conic-gradient(from 25deg,#fff2,transparent,#fff3,transparent,#fff2)',sakura:'radial-gradient(circle at 22% 30%,#fff5 0 4%,transparent 5%)',neon:'repeating-linear-gradient(90deg,transparent 0 14px,#fff2 15px 16px,transparent 17px 30px)',celestial:'none',aurora:'none',solar:'none',moon:'none',manor:'none'
};
export function boardStyle(variant?:string):CSSProperties {
 const key=boutiqueTheme(variant),p=palettes[key];
 if(key==='classic')return {};
 return {'--boutique-light':p.light,'--boutique-dark':p.dark,'--boutique-accent':p.accent,'--boutique-light-ink':'#26332f','--boutique-dark-ink':'#fff4db','--boutique-hover':p.accent,'--boutique-grain':grain[key]} as CSSProperties;
}
export function memberCardStyle(variant?:string):CSSProperties {
 const key=boutiqueTheme(variant),p=palettes[key];
 return key==='classic'?{}:{'--boutique-member-bg':`linear-gradient(125deg,#10171d,${p.dark} 67%,#10171d)`,'--boutique-member-edge':p.accent} as CSSProperties;
}
const silhouettes:Record<string,string>={
 p:'M19 48H45L42 42Q37 39 36 31H28Q27 39 22 42Z M32 12a9 9 0 1 0 0 18 9 9 0 1 0 0-18Z',
 r:'M19 48H45L42 41 39 25 45 21V10H39V16H35V10H29V16H25V10H19V21L25 25 22 41Z',
 n:'M19 48H45L43 40Q49 21 32 12L27 6 23 16 13 27 17 34 27 29Q22 34 22 41Z',
 b:'M18 48H46L42 41Q35 36 36 30Q46 22 32 8Q18 22 28 30Q29 36 22 41Z M32 4a3 3 0 1 0 0 6 3 3 0 1 0 0-6Z',
 q:'M18 48H46L42 41 39 28 48 11 38 18 32 7 26 18 16 11 25 28 22 41Z M15 5a4 4 0 1 0 0 8 4 4 0 1 0 0-8Z M49 5a4 4 0 1 0 0 8 4 4 0 1 0 0-8Z M32 2a4 4 0 1 0 0 8 4 4 0 1 0 0-8Z',
 k:'M18 48H46L42 41 37 28Q51 11 35 17V12H43V7H35V1H29V7H21V12H29V17Q13 11 27 28L22 41Z',
};

export const ChessPiece=memo(function ChessPiece({piece,variant}:{piece:string;variant?:string}){
 const k=piece.toLowerCase(),white=piece===piece.toUpperCase(),theme=boutiqueTheme(variant),p=palettes[theme],uid=useId();
 const classic=theme==='classic',base=white?p.white:p.black,edge=white?(classic?'#886f45':p.dark):p.metal,fill=classic?base:'url(#'+uid+')';
 return <svg className={'chess-piece '+(white?'ivory':'onyx')} data-piece-set={theme} viewBox="0 0 64 64" aria-hidden="true">
  {!classic&&<defs><linearGradient id={uid} x1="0" x2="1" y1="0" y2="1"><stop stopColor={white?'#fff':p.dark}/><stop offset=".35" stopColor={base}/><stop offset=".72" stopColor={base}/><stop offset="1" stopColor={white?p.light:'#101820'}/></linearGradient></defs>}
  <ellipse cx="32" cy="56" rx="22" ry="5" fill="#061611" opacity=".3"/>
  <g fill={fill} stroke={edge} strokeWidth="1.5" strokeLinejoin="round">
   <path d={theme==='neon'||theme==='obsidian'?'M15 49H49L53 54L48 58H16L11 54Z':theme==='jade'||theme==='sakura'?'M15 48Q32 43 49 48L52 54Q32 61 12 54Z':'M16 48H48L51 53V57H13V53Z'}/>
   <path d={silhouettes[k]??''}/>
   <path d="M19 47H45M17 53H47" fill="none" stroke={classic?(white?'#c3a576':'#c4a46a'):p.accent}/>
   {!classic&&<path d={theme==='walnut'?'M25 51H39M27 54H37':theme==='neon'?'M21 51H43M29 51V55M35 51V55':theme==='amethyst'||theme==='jade'?'M28 52L32 49L36 52L32 55Z':theme==='marble'?'M22 51L28 49M36 55L42 52':theme==='sakura'?'M29 52Q32 47 35 52Q32 57 29 52Z':'M25 52Q32 48 39 52Q32 56 25 52Z'} fill="none" stroke={white?p.dark:p.accent} strokeWidth="1.1"/>}
   {k==='n'&&<><circle cx="23" cy="23" r="2" fill={white?'#493822':'#f3d9a1'}/><path d="M32 17Q45 26 36 41" fill="none"/></>}
   {k==='b'&&<path d="M34 14L27 24" fill="none" strokeWidth="2.5"/>}
  </g>
 </svg>;
});
export function ChessSetPreview({variant}:{variant?:string}){
 return <div className="boutique-piece-preview">{['K','N','B','q','r','p'].map(piece=><ChessPiece key={piece} piece={piece} variant={variant}/>)}</div>;
}
export function ChessBoardPreview({variant}:{variant?:string}){
 const p=palettes[boutiqueTheme(variant)];
 return <div className="boutique-board-preview" style={{...boardStyle(variant),borderColor:p.accent}}>{Array.from({length:64},(_,i)=><span key={i} style={{backgroundColor:(Math.floor(i/8)+i%8)%2?p.dark:p.light}}/>)}</div>;
}
export function BannerArt({variant,motion=false,backdrop=false}:{variant?:string;motion?:boolean;backdrop?:boolean}){
 const theme=boutiqueTheme(variant),p=palettes[theme];
 const mode=theme==='aurora'?'aurora':theme==='solar'?'solar':theme==='moon'?'moon':theme==='celestial'?'orbit':theme==='sakura'?'petals':theme==='jade'||theme==='amethyst'?'facets':theme==='manor'||theme==='walnut'?'arches':theme==='neon'?'circuit':theme==='marble'?'veins':theme==='velvet'?'drapes':theme==='sapphire'?'waves':theme==='linen'?'linen':'deco';
 return <div aria-hidden="true" className={'boutique-banner'+(backdrop?' boutique-banner-backdrop':'')} data-banner={theme} data-animation={motion&&animated.has(theme)?'on':'off'} style={{'--boutique-a':p.dark,'--boutique-b':p.light,'--boutique-c':p.accent} as CSSProperties}>
  <svg viewBox="0 0 360 112" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
   <g fill="none" stroke={p.accent} strokeWidth=".85" opacity=".7">
   {mode==='aurora'?<>{[0,1,2,3,4,5].map(i=><path key={i} d={`M-20 ${23+i*10}Q85 ${-20+i*9} 160 ${48+i*6}T380 ${10+i*12}`} strokeWidth={i%2?1.5:3} opacity={.4+i*.06}/>)}</>:mode==='solar'?<><circle cx="266" cy="56" r="44" strokeWidth="3"/><circle cx="266" cy="56" r="37" fill="#121918"/>{Array.from({length:24},(_,i)=><path key={i} d="M266 5v-8" transform={`rotate(${i*15} 266 56)`}/>)}</>:mode==='moon'?<><circle cx="268" cy="52" r="32" fill={p.accent} fillOpacity=".28"/><circle cx="282" cy="46" r="29" fill={p.dark} stroke="none"/><ellipse cx="268" cy="52" rx="66" ry="18" transform="rotate(-20 268 52)"/>{[0,1,2].map(i=><circle key={i} cx={100+i*44} cy={22+i*23} r={2+i}/>)}</>:mode==='facets'?<>{Array.from({length:14},(_,i)=><path key={i} d="M0 -22L16 -9 14 16 0 25 -14 16 -16 -9ZM0 -22V25M-16 -9L14 16M16 -9L-14 16" transform={`translate(${(i*47)%360} ${(i*31)%112}) rotate(${i*17})`}/>)}</>:mode==='veins'?<>{Array.from({length:8},(_,i)=><path key={i} d={`M${i*53-10} -10l25 24 -13 21 41 22 -6 22 47 43M${i*53+2} 35l-25 16 -16 29`} strokeWidth={i%2?1:2}/>)}</>:mode==='drapes'?<>{Array.from({length:9},(_,i)=><path key={i} d={`M${i*47-18} 0Q${i*47+18} 57 ${i*47-18} 112M${i*47-8} 0Q${i*47+24} 57 ${i*47-8} 112`} strokeWidth="1.5"/>)}</>:mode==='waves'?<>{Array.from({length:8},(_,i)=><path key={i} d={`M-15 ${i*15}Q54 ${i*15-23} 110 ${i*15}T230 ${i*15}T380 ${i*15}`}/>)}</>:mode==='linen'?<>{Array.from({length:18},(_,i)=><path key={i} d={`M${i*23} 0L${i*23-70} 112M${i*23-50} 0L${i*23+20} 112`} opacity=".55"/>)}</>:mode==='orbit'?<><circle cx="270" cy="55" r="43"/><circle cx="270" cy="55" r="31"/><ellipse cx="270" cy="55" rx="67" ry="24" transform="rotate(-27 270 55)"/>{Array.from({length:21},(_,i)=><path key={i} d={`M${(i*53)%360} ${(i*23)%112}l2 -3 2 3 -2 3Z`} fill={p.accent}/>)}</>:mode==='petals'?<>{Array.from({length:13},(_,i)=><path key={i} d="M0 0Q15 -15 30 0Q15 16 0 0Z" transform={`translate(${(i*57)%360} ${(i*29)%112}) rotate(${i*39})`}/>)}</>:mode==='arches'?<>{[35,112,189,266,343].map(x=><path key={x} d={`M${x-32} 112V44Q${x-32} 19 ${x} 3Q${x+32} 19 ${x+32} 44V112M${x-25} 112V48Q${x-25} 28 ${x} 16Q${x+25} 28 ${x+25} 48V112`}/>)}</>:mode==='circuit'?<>{Array.from({length:9},(_,i)=><path key={i} d={`M0 ${i*14}H${45+i*16}l24 -24h${45+i*4}l24 24H360`}/>)}</>:<>{Array.from({length:7},(_,i)=><path key={i} d={`M${180-i*26} 0L${236-i*26} 56L${180-i*26} 112M${180+i*26} 0L${124+i*26} 56L${180+i*26} 112`}/>)}</>}
   <rect x="7" y="7" width="346" height="98" rx="6"/><path d="M14 19V14H39M321 14H346V19M14 93V98H39M321 98H346V93"/>
   </g>
  </svg><span className="boutique-banner-light"/>
 </div>;
}
export function MemberCardArt({variant,name,level,prestige}:{variant?:string;name:string;level?:number;prestige?:number}){
 const theme=boutiqueTheme(variant),p=palettes[theme];
 return <div className="boutique-member-card" data-card-finish={theme} style={{'--boutique-a':p.dark,'--boutique-b':p.light,'--boutique-c':p.accent,'--boutique-grain':grain[theme]} as CSSProperties}>
  <div className="boutique-card-pattern" aria-hidden="true"/><div className="boutique-card-brand"><span>THE MIDNIGHT CLUB</span><b>♠</b></div>
  <div className="boutique-card-chip" aria-hidden="true">▦</div><div className="boutique-card-name">{name}</div>
  <div className="boutique-card-footer"><small>{p.name}</small>{level!==undefined&&<small>LV {level} · P{prestige??0}</small>}<span aria-hidden="true">✦</span></div>
 </div>;
}
