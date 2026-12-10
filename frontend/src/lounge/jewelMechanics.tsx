import type {CSSProperties} from 'react';
import type {JewelEffect,JewelSpecial,JewelTerrain,JewelLevel} from './jewelsBridge';

export type JewelObstacle='frost'|'chains'|'marble'|'seals'|'treasure';
export const powerNames:Record<JewelSpecial,[string,string]>={'beam-h':['Royal Beam','Royal Beam'],'beam-v':['Royal Beam','Royal Beam'],nova:['Royal Nova','Royal Nova'],crown:['Prismatic Crown','Prismatic Crown'],seal:['Royal Seal','Royal Seal'],treasure:['Royal Treasure','Königlicher Schatz']};
export const terrainNames:Record<JewelObstacle,[string,string]>={frost:['Frosted jewels','Eisfelder'],chains:['Golden chains','Goldketten'],marble:['Marble blocks','Marmorblöcke'],seals:['Velvet seals','Samtsiegel'],treasure:['Royal treasures','Königliche Schätze']};
export const shapeNames:Record<JewelLevel['shape'],[string,string]>={classic:['Classic','Klassisch'],cross:['Cross','Kreuz'],twin:['Twin chambers','Doppelkammer'],diamond:['Diamond','Diamant'],vault:['The vault','Tresor'],hourglass:['Hourglass','Sanduhr']};
export function PowerMark({kind}:{kind:JewelSpecial}){
 return <svg className="jewel-power-mark" viewBox="0 0 100 100" aria-hidden="true">
 {kind==='treasure'?<><path d="M17 43L24 25 76 25 83 43V75H17Z" fill="#624222" stroke="#efcb83" strokeWidth="3"/><path d="M17 43Q19 19 50 19T83 43Z" fill="#b68b49" stroke="#f4dba3" strokeWidth="3"/><path d="M23 45H77V69H23Z" fill="#79532c" stroke="#3b2415"/><path d="M29 24V74M71 24V74" stroke="#e8c279" strokeWidth="7"/><path d="M43 40H57V57H43Z" fill="#f3d996" stroke="#68431f" strokeWidth="2"/><circle cx="50" cy="48" r="3" fill="#412c20"/><path d="M18 45H82" stroke="#ffe0a2" strokeWidth="2"/></>:kind==='crown'?<><path d="M50 4L82 18 96 50 82 82 50 96 18 82 4 50 18 18Z" fill="#242b37" stroke="#ecc78d" strokeWidth="3"/>{['#fb8190','#e8c45b','#65db9a','#81d6e5','#6797eb','#c68bf0'].map((c,i)=><path key={c} d="M50 50L30 19H70Z" fill={c} stroke="#fff4dd" strokeWidth=".8" transform={`rotate(${i*60} 50 50)`}/>)}<path d="M50 30L67 50 50 70 33 50Z" fill="#fff6d8" stroke="#b9955c" strokeWidth="2"/><path d="M32 29L25 13 43 23 50 9 57 23 75 13 68 29Z" fill="#e4bc70" stroke="#ffedba" strokeWidth="2"/></>:kind==='seal'?<><circle cx="50" cy="50" r="26" fill="#472e52" stroke="#e9c78e" strokeWidth="3"/><circle cx="50" cy="50" r="19" fill="none" stroke="#cda96c" strokeDasharray="2 3" strokeWidth="2"/><path d="M50 30L55 45 70 50 55 55 50 70 45 55 30 50 45 45Z" fill="#ffeac1" stroke="#d9b36b"/></>:kind==='nova'?<><path d="M50 17L57 37 77 25 66 44 85 50 66 56 77 75 57 63 50 83 43 63 23 75 34 56 15 50 34 44 23 25 43 37Z" fill="#fde7a6" stroke="#a87533" strokeWidth="2"/><circle cx="50" cy="50" r="11" fill="#fff9df" stroke="#e5b973" strokeWidth="2"/></>:<g transform={kind==='beam-v'?'rotate(90 50 50)':undefined}><path d="M12 50H88" stroke="#64401e" strokeWidth="13" strokeLinecap="round"/><path d="M12 50H88" stroke="#fff1c5" strokeWidth="6" strokeLinecap="round"/><path d="M26 39L12 50 26 61M74 39L88 50 74 61" fill="none" stroke="#f5d894" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round"/><path d="M34 43H66M34 57H66" stroke="#eac47b" strokeWidth="2"/></g>}
 </svg>;
}
export function ObstacleMark({kind,layers=1}:{kind:JewelObstacle;layers?:number}){
 return <svg className="jewel-obstacle-mark" viewBox="0 0 100 100" aria-hidden="true">
 {kind==='frost'?<><rect x="4" y="4" width="92" height="92" rx="6" fill={layers>1?'#99def248':'#8fd7f020'} stroke="#b8efff" strokeWidth={layers>1?4:2}/><path d="M7 20L30 34 21 55 43 70 37 94M30 34L56 22 70 5M56 22L67 45 94 53M67 45L53 64 77 87" stroke="#d4f5ff" strokeOpacity=".8" strokeWidth="2" fill="none"/><path d="M5 5H30L5 30ZM95 95H70L95 70Z" fill="#ecfaff" opacity=".6"/></>:kind==='chains'?<><path d="M12 12L88 88" stroke="#62421e" strokeWidth="7"/>{Array.from({length:7},(_,i)=><ellipse key={i} cx={14+i*12} cy={14+i*12} rx="10" ry="5" transform={`rotate(45 ${14+i*12} ${14+i*12})`} stroke="#e5bf74" strokeWidth="4" fill="none"/>)}<path d="M41 43V34A9 9 0 0 1 59 34V43" stroke="#e8c57d" strokeWidth="5" fill="none"/><rect x="38" y="42" width="24" height="23" rx="4" fill="#a87d3e" stroke="#ffe0a3" strokeWidth="2"/><circle cx="50" cy="51" r="3" fill="#372717"/><path d="M50 52V58" stroke="#372717" strokeWidth="3"/></>:kind==='marble'?<><rect x="5" y="5" width="90" height="90" rx="6" fill={layers>1?'#8a9690':'#b4beb2'} stroke="#dacba7" strokeWidth="3"/><path d="M8 24Q35 12 46 39T92 68M24 94Q36 61 88 16M5 60Q27 48 36 53" fill="none" stroke="#546c64" strokeOpacity=".7" strokeWidth="3"/><path d="M10 15Q30 8 50 35T90 58M29 92Q46 57 94 15" fill="none" stroke="#f1ecdb" strokeOpacity=".75" strokeWidth="2"/><rect x="12" y="12" width="76" height="76" rx="3" fill="none" stroke="#ac8951" strokeWidth="2"/>{layers===1&&<path d="M54 7L42 32 56 51 35 79 42 94" fill="none" stroke="#45534d" strokeWidth="2"/>}</>:kind==='seals'?<><rect x="4" y="4" width="92" height="92" rx="6" fill={layers>1?'#683b62':'#4c314b'} stroke="#bd965a" strokeWidth="2"/><path d="M50 10L90 50 50 90 10 50Z" fill="none" stroke="#b98f54" strokeWidth="2"/><circle cx="50" cy="50" r="22" fill="#311e38" stroke="#d6af73" strokeWidth="2"/><path d="M50 29L55 45 71 50 55 55 50 71 45 55 29 50 45 45Z" fill="#d2a96b"/></>:<PowerMark kind="treasure"/>}
 {layers>1&&<g><circle cx="84" cy="16" r="12" fill="#111f1c" stroke="#e1c28a" strokeWidth="2"/><text x="84" y="21" fontSize="15" fontWeight="bold" fill="#fff1d2" textAnchor="middle">{layers}</text></g>}
 </svg>;
}
export function TerrainLayers({terrain,mask,treasure}: {terrain:JewelTerrain;mask:boolean[];treasure:boolean}){
 const at=(i:number)=>({left:i%8*12.5+'%',top:Math.floor(i/8)*12.5+'%'} as CSSProperties);
 return <><div className="jewel-terrain jewel-terrain-under" aria-hidden="true">{mask.map((open,i)=>open&&terrain.seals[i]>0?<div key={i} style={at(i)}><ObstacleMark kind="seals" layers={terrain.seals[i]}/></div>:null)}</div>
 <div className="jewel-terrain jewel-terrain-over" aria-hidden="true">{mask.map((open,i)=>open?<div key={i} style={at(i)} data-terrain={terrain.marble[i]>0?'marble':terrain.chains[i]>0?'chains':terrain.frost[i]>0?'frost':undefined}>
 {terrain.marble[i]>0?<ObstacleMark kind="marble" layers={terrain.marble[i]}/>:<>{terrain.frost[i]>0&&<ObstacleMark kind="frost" layers={terrain.frost[i]}/>}
 {terrain.chains[i]>0&&<ObstacleMark kind="chains" layers={terrain.chains[i]}/>}
 {treasure&&(i>=56||!mask[i+8])&&<span className="jewel-exit-mark">⌄</span>}</>}
 </div>:null)}</div></>;
}
export function JewelEffects({effects}:{effects:JewelEffect[]}){
 const x=(i:number)=>(i%8+.5)*100,y=(i:number)=>(Math.floor(i/8)+.5)*100;
 const hits=[...new Set(effects.flatMap(e=>e.targets))];
 return <svg className="jewel-effect-layer" viewBox="0 0 800 800" aria-hidden="true">
 {hits.map(i=><circle key={i} className="jewel-hit-flare" cx={x(i)} cy={y(i)} r="39" fill="#e8c37b55" stroke="#fff2b5" strokeWidth="3"/>)}
 {effects.slice(0,48).map((e,k)=><g key={k}>
 {e.kind.startsWith('create-')?<circle className="jewel-create-ring" cx={x(e.origin)} cy={y(e.origin)} r="40" fill="none" stroke="#fff3ba" strokeWidth="5"/>:
 e.targets.slice(0,32).map((i,j)=><g key={j}><line className={e.kind.includes('seal')?'jewel-seal-trail':'jewel-power-ray'} x1={x(e.origin)} y1={y(e.origin)} x2={x(i)} y2={y(i)} stroke={e.kind.includes('crown')?['#f5c27b','#f49cab','#a5e3b0','#acccf6','#d9b3f5'][j%5]:'#ffe4a0'} strokeWidth={e.kind.includes('seal')?2:4} strokeLinecap="round"/>{e.kind.includes('seal')&&<circle r="9" fill="#fff5c3"><animateMotion dur=".32s" path={`M${x(e.origin)} ${y(e.origin)} L${x(i)} ${y(i)}`} fill="freeze"/></circle>}</g>)}
 </g>)}
 </svg>;
}
export function ShapePreview({mask}:{mask:boolean[]}){
 return <svg className="jewel-shape-preview" viewBox="0 0 80 80" aria-hidden="true">{mask.map((open,i)=>open?<rect key={i} x={i%8*10+1} y={Math.floor(i/8)*10+1} width="8" height="8" rx="1" fill="#759b77" stroke="#d8b77c" strokeWidth=".6"/>:null)}</svg>;
}
