import {useId} from 'react';
import {gemArt} from './royalJewelsArt';
import type {LoungeId} from './bridge';
import type {GalleryFormat} from './livingGallery';

type ArtId=LoungeId|'singularity'|'billiards'|'pinball'|'bounce'|'legion';
const palettes:Record<ArtId,[string,string,string]>={
 sudoku:['#173c3b','#527c70','#b7ddbe'],solitaire:['#382b40','#895c69','#e2a8a0'],
 'word-search':['#193b43','#466f71','#b7d5c9'],memory:['#342d48','#735570','#ddafbd'],
 jigsaw:['#173b3b','#69877b','#e2d29a'],'tales-backroom':['#332a2b','#89644c','#e7ba8a'],
 'tower-defense':['#20392f','#668367','#e1bf80'],minesweeper:['#142e49','#43677e','#a6d9e3'],
 nonograms:['#173d38','#497b6d','#a9dbbc'],mahjong:['#1b3930','#65846b','#d5d9a8'],
 chess:['#102b25','#55765d','#f4ce81'],
 jewels:['#102f28','#638a58','#f4d68e'],
 singularity:['#0b102b','#433368','#d7bbff'],
 billiards:['#102b28','#356650','#e5c181'],
 legion:['#0b2450','#257eab','#ffd689'],
 bounce:['#0b1930','#236579','#ffda8b'],
 pinball:['#111b36','#3c4871','#ffc57c'],
};
const ivory='#f3e5bf',ink='#153e38',gold='#d8b576';
const cells=(n:number)=>Array.from({length:n},(_,i)=>i);
function Board({n=8,size=112}:{n?:number;size?:number}){
 const step=size/n;
 return <g><rect x={-size/2-5} y={-size/2-5} width={size+10} height={size+10} rx="4" fill="#132b27" stroke={gold}/>
 {cells(n*n).map(i=><rect key={i} x={-size/2+(i%n)*step} y={-size/2+Math.floor(i/n)*step} width={step} height={step} fill={(i%n+Math.floor(i/n))%2?'#37605a':ivory}/>)}</g>;
}
function Card({rank,suit,x,y,angle=0,back=false}:{rank:string;suit:string;x:number;y:number;angle?:number;back?:boolean}){
 return <g transform={`translate(${x} ${y}) rotate(${angle})`}><rect x="-27" y="-38" width="54" height="76" rx="5" fill={back?'#183a47':ivory} stroke={gold} strokeWidth="2"/><rect x="-23" y="-34" width="46" height="68" rx="3" fill="none" stroke={back?gold:'#b7a380'} opacity=".65"/><text x="-19" y="-19" fill={suit==='♥'?'#9b4050':ink} fontSize="13" fontFamily="Georgia">{back?'':rank}</text><text x="0" y="12" fontSize="32" fill={back?gold:suit==='♥'?'#9b4050':ink} textAnchor="middle">{back?'✦':suit}</text></g>;
}
function Tile({x,y,mark}:{x:number;y:number;mark:string}){
 return <g transform={`translate(${x} ${y})`}><rect x="-15" y="-18" width="30" height="40" rx="4" fill="#8d9f71" stroke="#304c3b"/><rect x="-15" y="-22" width="30" height="39" rx="4" fill={ivory} stroke={gold}/><text x="0" y="5" textAnchor="middle" fill={mark==='●'?'#a14649':ink} fontSize="19">{mark}</text></g>;
}
function Piece({kind,color=ivory}:{kind:'knight'|'king'|'pawn';color?:string}){
 return <g fill={color} stroke="#8c784d" strokeWidth="1.2" strokeLinejoin="round">
 <ellipse cx="0" cy="3" rx="25" ry="7" fill="#071c18" opacity=".45"/>
 <path d="M-23 0 Q-26 -7 -19 -10 L-15 -15 H15 L19 -10 Q26 -7 23 0Z"/>
 {kind==='knight'?<path d="M-15 -15 Q-17 -34 -3 -48 L-16 -45 L-23 -52 L-13 -65 L-3 -74 L0 -87 L8 -77 Q34 -62 20 -36 L13 -15Z"/>:kind==='king'?<><path d="M-14 -15 Q-4 -41 -10 -60 L-23 -79 Q0 -88 23 -79 L10 -60 Q4 -41 14 -15Z"/><path d="M-4 -82V-96H-14V-104H-4V-114H4V-104H14V-96H4V-82Z"/></>:<><path d="M-15 -15 Q-5 -32 -8 -44 H8 Q5 -32 15 -15Z"/><circle cy="-54" r="13"/></>}
 <path d="M-16 -15H16M-19 -9H19" fill="none" stroke={gold}/>
 {kind==='knight'&&<><circle cx="-8" cy="-64" r="2" fill={ink}/><path d="M8 -75Q26 -58 12 -35" stroke={gold} fill="none" strokeWidth="3"/></>}
 </g>;
}
function Scene({id}:{id:ArtId}){
 switch(id){
 case 'legion':return <g>
  <path d="M-56 -86H56L130 88H-130Z" fill="#c6dcec"/>
  {cells(42).map(i=><circle key={i} cx={(i%7-3)*14} cy={Math.floor(i/7)*12+(i<21?-74:3)} r="6" fill={i<21?'#c62243':'#116bea'}/>)}
  <rect x="-72" y="-28" width="144" height="45" rx="8" fill="#694bc1"/>
  <text x="0" y="6" textAnchor="middle" fill="white" fontSize="33" fontWeight="900">×4</text>
 </g>;
 case 'bounce':return <g>
   {cells(15).map(i=><circle key={i} cx={(i%5-2)*42} cy={(Math.floor(i/5)-1)*42+16} r="10" stroke="white" fill={i%4?'#48bad0':'#ffae32'}/>)}
   <path d="M-78 -74L-42 -38L0 -4L47 -45" fill="none" stroke="white" strokeWidth="3" strokeDasharray="4 5"/>
   <circle cx="47" cy="-45" r="13" fill="white"/>
 </g>;
 case 'pinball':return <g transform="rotate(-13)"><rect x="-60" y="-87" width="120" height="174" rx="9" fill="#192435" stroke="#d6b17c" strokeWidth="3"/><rect x="-53" y="-79" width="106" height="158" rx="5" fill="#263e58" stroke="#6688ab" strokeWidth="2"/><path d="M-45 43V-41Q-45 -68 -19 -68H19Q46 -68 46 -41V69M37 -40V68" fill="none" stroke="#adc4d4" strokeWidth="2"/>{[[-21,-32],[17,-29],[-2,-3]].map(([x,y],i)=><g key={i}><circle cx={x} cy={y} r="15" fill="#c69a55" opacity=".23"/><circle cx={x} cy={y} r="10" fill="#ddb46d" stroke="#ffe0a2" strokeWidth="2"/><circle cx={x} cy={y} r="4" fill="#fff2c4"/></g>)}<path d="M-35 22L-15 49L-36 45ZM29 22L10 49L30 45Z" fill="#466a8f" stroke="#90d5f1" strokeWidth="1.5"/><path d="M-30 55L-5 63M26 55L3 63" stroke="#edba72" strokeWidth="7" strokeLinecap="round"/><circle cx="11" cy="21" r="5" fill="#e9f4f9" stroke="#a1b5c8"/><path d="M-36 -59H28" stroke="#f4c986" strokeDasharray="5 6" strokeWidth="4"/><path d="M41 70V57" stroke="#eacb8b" strokeWidth="3"/></g>;
 case 'billiards':return <g transform="rotate(-9)"><rect x="-113" y="-58" width="226" height="116" rx="10" fill="#241b16" stroke="#ba935d" strokeWidth="3"/><rect x="-103" y="-48" width="206" height="96" rx="5" fill="#205743" stroke="#83a987" strokeWidth="3"/><path d="M-50 -43V43" stroke="#c3d4b8" strokeOpacity=".35"/>{[[-103,-48],[0,-48],[103,-48],[-103,48],[0,48],[103,48]].map(([x,y],i)=><circle key={i} cx={x} cy={y} r="9" fill="#080f10" stroke="#926b42" strokeWidth="2"/>)}<path d="M-115 30L-65 9" stroke="#d8bb81" strokeWidth="4" strokeLinecap="round"/><path d="M-46 1L12 -18" stroke="#fff1d2" strokeDasharray="4 4" opacity=".8"/>{[{x:-55,y:4,c:'#eee9dc',n:''},{x:23,y:-19,c:'#dba33a',n:'1'},{x:42,y:2,c:'#14181a',n:'8'},{x:58,y:-25,c:'#a94544',n:'3'},{x:69,y:16,c:'#437fbd',n:'2'}].map(({x,y,c,n},i)=><g key={i}><ellipse cx={x+2} cy={y+4} rx="10" ry="9" fill="#09231a" opacity=".6"/><circle cx={x} cy={y} r="10" fill={c} stroke="#122620"/><circle cx={x-3} cy={y-4} r="3" fill="#fff" opacity=".38"/>{n&&<><circle cx={x} cy={y} r="4.5" fill="#f3ecd9"/><text x={x} y={y+2.6} fontSize="7.5" fontWeight="bold" textAnchor="middle" fill="#15241d">{n}</text></>}</g>)}</g>;
 case 'singularity':return <g transform="rotate(-16)">{cells(42).map(i=>{const a=i*.78,r=18+i*2.7;return <circle key={i} cx={Math.cos(a)*r} cy={Math.sin(a)*r*.55} r={i%7===0?2.7:1.2} fill={i%3===0?'#ffd496':'#c7b6ff'} opacity={.45+(i%5)*.11}/>;})}<ellipse rx="51" ry="25" fill="none" stroke="#a27ae5" strokeWidth="9" opacity=".27"/><ellipse rx="43" ry="19" fill="none" stroke="#f3a56d" strokeWidth="5" opacity=".85"/><ellipse rx="34" ry="15" fill="none" stroke="#ffe0a2" strokeWidth="2"/><circle r="23" fill="#03030c" stroke="#eec7aa" strokeWidth="1.5"/><path d="M-46 6Q0 36 46 6" fill="none" stroke="#f9b77d" strokeWidth="3" opacity=".9"/></g>;
 case 'jewels':return <><g transform="rotate(-8)"><rect x="-89" y="-60" width="178" height="120" rx="8" fill="#132f26" stroke={gold} strokeWidth="2"/>{cells(15).map(i=><rect key={i} x={-82+i%5*33} y={-51+Math.floor(i/5)*34} width="30" height="31" rx="3" fill="#395e49" stroke="#98aa79" strokeOpacity=".3"/>)}</g>{[{x:-55,y:6,c:0},{x:-5,y:-23,c:1},{x:48,y:9,c:2}].map((p,i)=><g key={i} transform={`translate(${p.x} ${p.y})`}><g className="art-jewel"><image x="-31" y="-31" width="62" height="62" href={gemArt[p.c]} preserveAspectRatio="xMidYMid meet"/><path d="M-24 -20l4 10 10 4-10 4-4 10-4-10-10-4 10-4Z" fill="#fff4cb" opacity=".8" className="art-flash"/></g></g>)}</>;
 case 'chess':return <><g transform="translate(0 29) scale(1 .46) rotate(-8)"><Board size={174}/><rect x="-43.5" y="-21.75" width="21.75" height="21.75" fill={gold} opacity=".7" className="art-flash"/></g><g transform="translate(-65 23) scale(.8)"><Piece kind="king" color="#315d51"/></g><g transform="translate(70 34) scale(.75)"><Piece kind="pawn"/></g><g transform="translate(2 51)"><g className="art-knight"><Piece kind="knight"/></g></g><path d="M-28 34 Q-12 -14 38 -7" fill="none" stroke={gold} strokeDasharray="4 5" className="art-trace"/></>;
 case 'sudoku':return <g transform="rotate(-8)"><rect x="-67" y="-67" width="134" height="134" rx="6" fill={ivory} stroke={gold} strokeWidth="3"/>{cells(81).map(i=><g key={i}><rect x={-58+i%9*13} y={-58+Math.floor(i/9)*13} width="13" height="13" fill={Math.floor(i/9)===4?'#b8d5b1':'none'} stroke="#668579" strokeWidth=".55"/>{(i*7%11<5||Math.floor(i/9)===4)&&<text x={-51.5+i%9*13} y={-48+Math.floor(i/9)*13} textAnchor="middle" fontSize="10" fill={ink} className={Math.floor(i/9)===4?'art-flash':undefined}>{(i*3+Math.floor(i/9))%9+1}</text>}</g>)}{[3,6].map(i=><path key={i} d={`M${-58+i*13} -58V59M-58 ${-58+i*13}H59`} stroke={ink} strokeWidth="1.5"/>)}</g>;
 case 'solitaire':return <><g className="art-fan-left"><Card rank="A" suit="♠" x={-38} y={1} angle={-19}/></g><Card rank="Q" suit="♥" x={0} y={-7}/><g className="art-fan-right"><Card rank="K" suit="♣" x={38} y={4} angle={19}/></g></>;
 case 'word-search':return <g transform="rotate(-5)"><rect x="-92" y="-59" width="184" height="118" rx="5" fill={ivory} stroke={gold} strokeWidth="3"/>{['NIGHTROSE','WORLDSOFT','SOLITAIRE','MOONLIGHT','ARTIFACTS','CANDLELIT','SHADOWSKY'].map((word,r)=><g key={word}>{word.split('').map((ch,c)=><text key={c} x={-75+c*19} y={-39+r*15} fill={ink} fontFamily="Georgia" fontSize="12" textAnchor="middle">{ch}</text>)}</g>)}<ellipse cx="1" cy="2" rx="86" ry="10" stroke="#a64b51" strokeWidth="2.5" fill="none" className="art-trace"/></g>;
 case 'memory':return <><Card rank="" suit="♥" x={-87} y={4} angle={-8} back/><g className="art-pair"><Card rank="" suit="♥" x={-29} y={-5} angle={5}/></g><Card rank="" suit="♥" x={29} y={4} angle={-5} back/><g className="art-pair"><Card rank="" suit="♥" x={87} y={-5} angle={8}/></g></>;
 case 'jigsaw':return <g transform="rotate(-4)"><rect x="-94" y="-55" width="188" height="110" rx="4" fill="#719ca0" stroke={ivory} strokeWidth="4"/><circle cx="53" cy="-28" r="18" fill="#f1d497"/><path d="M-94 15L-53 -22 -12 7 28 -12 94 18V55H-94Z" fill="#3c685b"/><path d="M-94 37Q-40 12 0 35T94 34V55H-94Z" fill="#a2ad80"/><path d="M-31 -55V-20q20 -12 20 2t-20 2V55M32 -55V-16q-20 -9 -20 5t20 4V55M-94 0H-54q-10 18 5 18t8 -18H94" fill="none" stroke="#284b48" strokeWidth="2"/><g className="art-jigsaw"><path d="M32 0H94V55H32V35q-18 10 -18 -4t18 -5Z" fill="#a2ad80" stroke={ivory} strokeWidth="2"/><path d="M48 13L75 5 94 18V32L65 23Z" fill="#3c685b"/></g></g>;
 case 'tales-backroom':return <><g transform="rotate(-10)"><rect x="-93" y="-51" width="111" height="119" rx="4" fill="#805d43" stroke={gold}/><rect x="-85" y="-45" width="99" height="106" fill={ivory}/>{cells(7).map(i=><path key={i} d={`M-75 ${-30+i*12}H3`} stroke="#b6a486"/>)}</g><g transform="translate(37 7)"><g className="art-dice"><path d="M0 -51L46 -25 45 25 0 51 -46 25 -46 -25Z" fill="#255358" stroke={gold} strokeWidth="2"/><path d="M0 -51L-22 26 45 25 0 -51 22 -26 -46 -25 0 51 22 -26" fill="none" stroke="#8bb4ac"/><text y="11" textAnchor="middle" fill={ivory} fontFamily="Georgia" fontSize="30">20</text></g></g></>;
 case 'tower-defense':return <><path d="M-160 50Q-65 78 -52 -20T55 -25Q95 45 160 -38" fill="none" stroke="#c6a879" strokeWidth="32"/><path d="M-160 50Q-65 78 -52 -20T55 -25Q95 45 160 -38" stroke="#e6c997" strokeDasharray="5 7" fill="none"/>{[-72,47].map((x,i)=><g key={x} transform={`translate(${x} ${i?-38:29})`}><circle r="30" fill="#183a33" stroke={gold} strokeDasharray="3 4"/><circle r="19" fill="#355b50" stroke={gold} strokeWidth="2"/><g className="art-turret"><rect x="-6" y="-27" width="12" height="29" rx="3" fill={ivory} stroke={gold}/><circle r="9" fill="#bba372"/></g></g>)}<circle cx="12" cy="15" r="4" fill={gold} className="art-projectile"/></>;
 case 'minesweeper':return <g transform="rotate(-8)">{cells(48).map(i=><g key={i}><rect x={-96+i%8*24} y={-67+Math.floor(i/8)*22} width="22" height="20" rx="3" fill={i%5===0?'#142d43':'#52788b'} stroke="#9ebfc7" className={i%5===0?'art-flash':undefined}/>{i%5===0&&<text x={-85+i%8*24} y={-53+Math.floor(i/8)*22} textAnchor="middle" fill={ivory} fontSize="12">{i%3+1}</text>}{[7,22,39].includes(i)&&<path d={`M${-89+i%8*24} ${-51+Math.floor(i/8)*22}v-12l10 4-10 4`} stroke={gold} fill="none" strokeWidth="2"/>}</g>)}</g>;
 case 'nonograms':return <g transform="rotate(-5)"><rect x="-80" y="-66" width="160" height="132" rx="7" fill="#142f2b" stroke={gold}/>{cells(48).map(i=><rect key={i} x={-64+i%8*16} y={-47+Math.floor(i/8)*16} width="14" height="14" rx="2" fill={i%8<=Math.floor(i/8)+1?'#8fceaa':'#e3debf'} className={i%8<=Math.floor(i/8)+1?'art-pixel':undefined} style={{animationDelay:(i%8)*45+'ms'}}/>)}</g>;
 case 'mahjong':return <g transform="rotate(-6)">{cells(12).map(i=><g key={i} className={i===5||i===10?'art-pair':undefined}><Tile x={-70+i%4*46} y={-43+Math.floor(i/4)*43} mark={['東','●','萬','發'][i%4]}/></g>)}</g>;
 }
}
export function LoungePreview({id,format='standard'}:{id:ArtId;format?:GalleryFormat}){
 const unique=useId(),[dark,mid,accent]=palettes[id];
 const gradient=unique+'-wash',light=unique+'-light';
 const compact=format==='compact',height=compact?120:180;
 const sceneScale=compact?.72:format==='featured'?1.1:1;
 return <svg className="gallery-art" style={{background:`linear-gradient(135deg,${dark},${mid})`}} data-art={id} viewBox={`0 0 320 ${height}`} preserveAspectRatio="xMidYMid meet" aria-hidden="true">
 <defs><linearGradient id={gradient} x2="1" y2="1"><stop stopColor={dark}/><stop offset="1" stopColor={mid}/></linearGradient><radialGradient id={light}><stop stopColor={accent} stopOpacity=".35"/><stop offset="1" stopColor={accent} stopOpacity="0"/></radialGradient></defs>
 <rect width="320" height={height} fill={`url(#${gradient})`}/><ellipse cx="170" cy="67" rx="150" ry="105" fill={`url(#${light})`}/>
 <g fill="none" stroke={accent} opacity=".2"><ellipse cx="160" cy="90" rx="142" ry="66" transform="rotate(-12 160 90)"/><ellipse cx="160" cy="90" rx="132" ry="75" transform="rotate(18 160 90)"/></g>
 {cells(9).map(i=><circle key={i} cx={(i*73+17)%320} cy={(i*41+12)%(height-5)} r={i%3===0?1.5:.7} fill={accent} opacity=".5"/>)}
 <g transform={`translate(160 ${height/2}) scale(${sceneScale})`}><g className="art-scene"><Scene id={id}/></g></g>
 <path d={`M16 20h12M16 20v12M304 20h-12M304 20v12M16 ${height-20}h12M16 ${height-20}v-12M304 ${height-20}h-12M304 ${height-20}v-12`} fill="none" stroke={accent} opacity=".6"/>
 </svg>;
}
