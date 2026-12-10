import {gemArt,gemColors} from './royalJewelsArt';

// Original vector cuts authored in code: static SVG images cached once per variant.
// Keep the six color silhouettes recognizable even with different settings.
const cuts=[
 [[50,5],[79,17],[95,44],[83,75],[50,95],[17,75],[5,44],[21,17]],
 [[25,8],[75,8],[90,25],[90,75],[75,92],[25,92],[10,75],[10,25]],
 [[29,8],[71,8],[90,23],[95,50],[90,77],[71,92],[29,92],[10,77],[5,50],[10,23]],
 [[35,5],[65,5],[85,23],[91,50],[85,77],[65,95],[35,95],[15,77],[9,50],[15,23]],
 [[50,4],[95,50],[50,96],[5,50]],
 [[22,15],[78,15],[95,37],[95,63],[78,85],[22,85],[5,63],[5,37]]
];
const jewelShades=[
 ['#ffffff','#c3e6f4','#42677f'],['#c6ffe0','#27bd7c','#053a2d'],['#ffd0d3','#e64065','#520d2c'],
 ['#d3edff','#397bd9','#132e78'],['#efd3ff','#a65ddf','#431868'],['#fff2bd','#e7b734','#744515']
];
const metals:Record<string,string[]>={silver:['#f5fcff','#9cb9ce','#3d5069','#e4eff7'],obsidian:['#d8cbf4','#6c6388','#202333','#9b8ba9'],celestial:['#fff3c8','#d4a9ea','#62458d','#ffe3b1']};
const points=(p:number[][])=>p.map(([x,y])=>x.toFixed(2)+','+y.toFixed(2)).join(' ');
const inset=(p:number[][],s:number)=>p.map(([x,y])=>[50+(x-50)*s,50+(y-50)*s]);
export function jewelVariantSvg(color:number,style:string){
 const metal=metals[style];if(!metal||!cuts[color])return '';
 const shape=cuts[color], [light,mid,dark]=jewelShades[color];
 const outer=inset(shape,.95), rim=inset(shape,.84), crystal=inset(shape,style==='obsidian'?.68:.75),table=inset(shape,style==='silver'?.46:style==='obsidian'?.37:.43);
 const center=[50,50];
 const facets=crystal.map((p,i)=>{
  const j=(i+1)%crystal.length;
  return `<polygon points="${points([p,crystal[j],table[j],table[i]])}" fill="${i%3===0?light:i%3===1?mid:dark}" opacity="${i%3===0?.85:.78}" stroke="${light}" stroke-opacity=".23" stroke-width=".45"/><polygon points="${points([p,table[i],table[j]])}" fill="${i%2===0?'#fff':dark}" opacity=".17"/>`;
 }).join('');
 const inner=table.map((p,i)=>`<polygon points="${points([p,table[(i+1)%table.length],center])}" fill="${i%3===0?light:i%3===1?mid:dark}" opacity=".22"/>`).join('');
 const decoration=style==='silver'?outer.map(([x,y],i)=>i%2===0?`<circle cx="${x}" cy="${y}" r="2.1" fill="#ecf8ff" stroke="#667e97" stroke-width=".7"/>`:'').join(''):
 style==='obsidian'?rim.map(([x,y],i)=>`<path d="M${x-2} ${y}l2 -3 2 3 -2 3Z" fill="${i%2?metal[3]:'#e0d1ef'}" stroke="#272139" stroke-width=".6"/>`).join(''):
 outer.map(([x,y],i)=>`<path d="M${x-3} ${y}l3 -4 3 4 -3 4Z" fill="${i%2?light:'#fff7db'}" stroke="#bca1ce" stroke-width=".65"/>`).join('');
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="m" x1="0" y1="0" x2=".8" y2="1"><stop stop-color="${metal[0]}"/><stop offset=".27" stop-color="${metal[1]}"/><stop offset=".48" stop-color="${metal[2]}"/><stop offset=".72" stop-color="${metal[3]}"/><stop offset="1" stop-color="${metal[2]}"/></linearGradient><radialGradient id="g" cx=".28" cy=".2" r=".92"><stop stop-color="${light}"/><stop offset=".37" stop-color="${mid}"/><stop offset="1" stop-color="${dark}"/></radialGradient><linearGradient id="t" x1=".2" y1="0" x2=".8" y2="1"><stop stop-color="${light}"/><stop offset=".36" stop-color="${mid}"/><stop offset="1" stop-color="${dark}"/></linearGradient></defs><polygon points="${points(outer)}" transform="translate(0 2)" fill="#071013" opacity=".8"/><polygon points="${points(outer)}" fill="url(#m)" stroke="${metal[2]}" stroke-width="1.5" stroke-linejoin="round"/><polygon points="${points(rim)}" fill="${metal[2]}" stroke="${metal[0]}" stroke-width="1.15"/><polygon points="${points(crystal)}" fill="url(#g)" stroke="${dark}" stroke-width="1.4"/>${facets}<polygon points="${points(table)}" fill="url(#t)" stroke="${light}" stroke-opacity=".7" stroke-width=".9"/>${inner}<path d="M${table[0][0]} ${table[0][1]}L${table[1][0]} ${table[1][1]}" stroke="#fff" stroke-width="1.5" stroke-opacity=".85" stroke-linecap="round"/>${decoration}${style==='celestial'?'<path d="M20 20l2 5 5 2-5 2-2 5-2-5-5-2 5-2ZM77 69l2 5 5 2-5 2-2 5-2-5-5-2 5-2Z" fill="#fff9df" opacity=".95"/>':''}</svg>`;
}
const variants=Object.fromEntries(Object.keys(metals).map(style=>[style,gemColors.map((_,color)=>'data:image/svg+xml,'+encodeURIComponent(jewelVariantSvg(color,style)))]));
export function jewelVariantArt(color:number,style='classic'){return variants[style]?.[color]??gemArt[color];}
export const effectPalette:Record<string,{hit:string;stroke:string;ray:string;projectile:string;rainbow:string[]}>={
 classic:{hit:'#e8c37b55',stroke:'#fff2b5',ray:'#ffe4a0',projectile:'#fff5c3',rainbow:['#f5c27b','#f49cab','#a5e3b0','#acccf6','#d9b3f5']},
 aurora:{hit:'#66e6ca55',stroke:'#bcfff1',ray:'#98ffe2',projectile:'#e6fff6',rainbow:['#78e6d3','#a0f4b8','#b7caff','#b99af9','#ecb5ee']},
 stardust:{hit:'#bacdff55',stroke:'#e8f2ff',ray:'#cadbff',projectile:'#ffffff',rainbow:['#e6eaff','#bdd1ff','#d9c8ff','#b8ecfc','#f5e1ba']},
 prism:{hit:'#d89af855',stroke:'#ffe2ff',ray:'#ffa5f2',projectile:'#fff5ff',rainbow:['#ffac80','#ff90c5','#aaff9c','#86dfff','#d29cff']}
};
