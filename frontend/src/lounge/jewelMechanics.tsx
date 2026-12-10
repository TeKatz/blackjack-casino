import {effectPalette} from './jewelCosmeticArt';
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
// Batch every struck cell and ray into a handful of paths. All target cells remain
// represented; only the number of independently animated flying seals is bounded.
export const jewelVisualBudget={particles:48,projectiles:8,raySegments:128} as const;
export function sparksPerGem(count:number,index=0){return count<=0?0:Math.min(8,Math.floor(jewelVisualBudget.particles/count)+(index<jewelVisualBudget.particles%count?1:0));}
export function jewelEffectGeometry(effects:JewelEffect[],styleName='classic'){
 const palette=effectPalette[styleName]??effectPalette.classic;
 const x=(i:number)=>(i%8+.5)*100,y=(i:number)=>(Math.floor(i/8)+.5)*100;
 const circle=(i:number,r:number)=>`M${x(i)-r} ${y(i)}a${r} ${r} 0 1 0 ${2*r} 0a${r} ${r} 0 1 0 ${-2*r} 0`;
 const hits=new Set<number>(),creates=new Set<number>(),rays=new Map<string,Set<string>>(),seals=new Map<string,{from:number;to:number}>();
 let rayCount=0;
 const rainbow=palette.rainbow;
 for(const e of effects){
  for(const i of e.targets)hits.add(i);
  if(e.kind.startsWith('create-')){creates.add(e.origin);continue;}
  for(const [j,i] of e.targets.entries()){
   if(i===e.origin)continue;
   const color=e.kind.includes('crown')?rainbow[j%5]:palette.ray;
   let paths=rays.get(color);if(!paths){paths=new Set();rays.set(color,paths);}
   const low=Math.min(e.origin,i),high=Math.max(e.origin,i);
   const path=`M${x(low)} ${y(low)}L${x(high)} ${y(high)}`;
   if(rayCount<jewelVisualBudget.raySegments&&!paths.has(path)){paths.add(path);rayCount++;}
   if(e.kind.includes('seal')&&seals.size<jewelVisualBudget.projectiles)seals.set(e.origin+':'+i,{from:e.origin,to:i});
  }
 }
 return {hits:[...hits].map(i=>circle(i,39)).join(' '),creates:[...creates].map(i=>circle(i,40)).join(' '),
  rays:[...rays].filter(([,paths])=>paths.size>0).map(([color,paths])=>({color,d:[...paths].join(' ')})),seals:[...seals.values()].map(({from,to})=>({x:x(from),y:y(from),dx:x(to)-x(from),dy:y(to)-y(from)}))};
}
export function JewelEffects({effects,styleName='classic'}:{effects:JewelEffect[];styleName?:string}){
 const palette=effectPalette[styleName]??effectPalette.classic;
 const g=jewelEffectGeometry(effects,styleName);
 return <svg className="jewel-effect-layer" viewBox="0 0 800 800" aria-hidden="true">
 <g className="jewel-effect-batch">
 {g.hits&&<path d={g.hits} fill={palette.hit} stroke={palette.stroke} strokeWidth="3"/>}
 {g.rays.map(r=><g key={r.color}><path d={r.d} stroke={r.color} strokeWidth="10" strokeOpacity=".2" fill="none" strokeLinecap="round"/><path d={r.d} stroke={r.color} strokeWidth="3" fill="none" strokeLinecap="round"/></g>)}
 {g.creates&&<path d={g.creates} fill="none" stroke={palette.stroke} strokeWidth="5"/>}
 </g>
 {g.seals.map((p,i)=><g key={i} transform={`translate(${p.x} ${p.y})`}><circle className="jewel-seal-projectile" r="9" fill={palette.projectile} style={{'--seal-x':p.dx+'px','--seal-y':p.dy+'px'} as CSSProperties}/></g>)}
 </svg>;
}
export function ShapePreview({mask}:{mask:boolean[]}){
 return <svg className="jewel-shape-preview" viewBox="0 0 80 80" aria-hidden="true">{mask.map((open,i)=>open?<rect key={i} x={i%8*10+1} y={Math.floor(i/8)*10+1} width="8" height="8" rx="1" fill="#759b77" stroke="#d8b77c" strokeWidth=".6"/>:null)}</svg>;
}
