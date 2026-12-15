import type {Match,Stroke} from './billiardsRules';
const FIELDS=['matches','casual-wins','club-wins','expert-wins','eight-wins','nine-wins','pots','shots','scoring-shots','fouls','best-run','local-matches','trick-mask','trick-v2-mask'] as const;
export type Fact=typeof FIELDS[number];
export type Facts=Record<Fact,number>;
export type Style={cue:string;table:string;balls:string};
export type Career={facts:Facts;receipts:Record<string,number>;style:Style};
export const defaults:Style={cue:'classic',table:'emerald',balls:'classic'};
const emptyFacts=()=>Object.fromEntries(FIELDS.map(k=>[k,0])) as Facts;
const maskLimit=2**50-1;
const valid=(key:Fact,v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0&&v<=(key.startsWith('trick-')?maskLimit:10_000_000);
const maskUnion=(a:number,b:number)=>Number(BigInt(a)|BigInt(b));
export const hasTrick=(facts:Facts,index:number)=>index>=0&&index<50&&(BigInt(facts['trick-mask'])&(1n<<BigInt(index)))!==0n;
export const trickCount=(facts:Facts)=>Array.from({length:50},(_,i)=>hasTrick(facts,i)).filter(Boolean).length;
export const hasPrestige=(facts:Facts,index:number)=>index>=0&&index<50&&(BigInt(facts['trick-v2-mask'])&(1n<<BigInt(index)))!==0n;
export const prestigeCount=(facts:Facts)=>Array.from({length:50},(_,i)=>hasPrestige(facts,i)).filter(Boolean).length;
export function wins(f:Facts){return f['casual-wins']+f['club-wins']+f['expert-wins'];}
export function mergeFacts(f:Facts,raw:unknown):Facts{
 const next={...f};if(!raw||typeof raw!=='object')return next;
 for(const k of FIELDS){const v=(raw as Record<string,unknown>)[k];if(valid(k,v))next[k]=k.startsWith('trick-')?maskUnion(next[k],v):Math.max(next[k],v);}
 return next;
}
export function sameFacts(a:Facts,b:Facts){return FIELDS.every(k=>a[k]===b[k]);}
export function blankCareer():Career{return {facts:emptyFacts(),receipts:{},style:{...defaults}};}
export type Cosmetic={id:string;name:string;de:string;colors:[string,string,string];unlock:(f:Facts)=>boolean;requirement:[string,string];prestige?:boolean};
const always=()=>true;
export const cosmetics:Record<keyof Style,Cosmetic[]>={
 cue:[
  {id:'classic',name:'Classic Maple',de:'Classic Maple',colors:['#d3b17a','#3e291c','#d8e7d8'],unlock:always,requirement:['Default','Standard']},
  {id:'walnut',name:'Walnut Club',de:'Walnut Club',colors:['#b48150','#512e23','#e9d8bd'],unlock:f=>f.matches>=3,requirement:['3 AI matches','3 KI-Partien']},
  {id:'ivory',name:'Ivory & Brass',de:'Ivory & Brass',colors:['#e9dfbc','#a17d40','#e6e1d1'],unlock:f=>trickCount(f)>=10,requirement:['10 trickshots','10 Trickshots']},
  {id:'midnight',name:'Midnight Carbon',de:'Midnight Carbon',colors:['#697d9f','#1a2030','#9cbaf1'],unlock:f=>f['expert-wins']>=5,requirement:['5 expert wins','5 Expertensiege']},
  {id:'astral',name:'Astral Sovereign',de:'Astral Sovereign',colors:['#80e5eb','#22213d','#d5a5ff'],unlock:f=>prestigeCount(f)>=25,requirement:['25 prestige trickshots','25 Prestige-Trickshots'],prestige:true},
 ],
 table:[
  {id:'emerald',name:'Emerald Room',de:'Emerald Room',colors:['#174d40','#5ca681','#735336'],unlock:always,requirement:['Default','Standard']},
  {id:'royal',name:'Royal Blue',de:'Royal Blue',colors:['#163750','#568fb8','#534032'],unlock:f=>f['eight-wins']>=3,requirement:['3 eight-ball wins','3 8-Ball-Siege']},
  {id:'wine',name:'Velvet Wine',de:'Velvet Wine',colors:['#502737','#ba7089','#4f3027'],unlock:f=>f['nine-wins']>=3,requirement:['3 nine-ball wins','3 9-Ball-Siege']},
  {id:'slate',name:'Nocturne Slate',de:'Nocturne Slate',colors:['#303844','#8591ac','#32363d'],unlock:f=>trickCount(f)>=25,requirement:['25 trickshots','25 Trickshots']},
  {id:'slate-animated',name:'Nocturne Slate · Ascendant',de:'Nocturne Slate · Ascendant',colors:['#26333f','#709dbe','#252c39'],unlock:f=>prestigeCount(f)>=50,requirement:['50 prestige trickshots','50 Prestige-Trickshots'],prestige:true},
 ],
 balls:[
  {id:'classic',name:'Classic Resin',de:'Classic Resin',colors:['#e0b744','#346cc0','#c84048'],unlock:always,requirement:['Default','Standard']},
  {id:'jewel',name:'Jewel Collection',de:'Jewel Collection',colors:['#e6b964','#488fbd','#a9417b'],unlock:f=>f.pots>=25,requirement:['25 balls in AI matches','25 Kugeln in KI-Partien']},
  {id:'pastel',name:'Moonlight Pastel',de:'Moonlight Pastel',colors:['#f0cb8b','#96bfe1','#e6a0ad'],unlock:f=>trickCount(f)>=5,requirement:['5 trickshots','5 Trickshots']},
  {id:'gold',name:'Midnight Gold',de:'Midnight Gold',colors:['#ddaa42','#a2b3c9','#ad7856'],unlock:f=>trickCount(f)>=50,requirement:['50 trickshots','50 Trickshots']},
  {id:'aurora',name:'Aurora Opal',de:'Aurora Opal',colors:['#e6c45f','#64c6dd','#dc83cb'],unlock:f=>prestigeCount(f)>=40,requirement:['40 prestige trickshots','40 Prestige-Trickshots'],prestige:true},
 ],
};
export function getCosmetic<K extends keyof Style>(kind:K,id:string){return cosmetics[kind].find(x=>x.id===id)??cosmetics[kind][0];}
function normalizeStyle(raw:unknown,f:Facts):Style{
 const result={...defaults};if(!raw||typeof raw!=='object')return result;
 for(const k of Object.keys(defaults) as (keyof Style)[]){const id=(raw as Record<string,unknown>)[k],item=cosmetics[k].find(x=>x.id===id);if(item?.unlock(f))result[k]=item.id;}
 return result;
}
const storageKey=(owner:string)=>'midnight.billiards.career.v1.'+owner;
export function loadCareer(owner:string,native?:unknown):Career{
 const base=blankCareer();try{
  const raw=localStorage.getItem(storageKey(owner));if(raw&&raw.length<2_000_000){
   const data=JSON.parse(raw);base.facts=mergeFacts(base.facts,data?.facts);
   if(data?.receipts&&typeof data.receipts==='object')for(const [id,n] of Object.entries(data.receipts)){if(/^[a-f0-9-]{36}$/i.test(id)&&typeof n==='number'&&Number.isSafeInteger(n)&&n>=0)base.receipts[id]=n;}
   base.facts=mergeFacts(base.facts,native);base.style=normalizeStyle(data?.style,base.facts);return base;
  }
 }catch{/* local storage unavailable */}
 base.facts=mergeFacts(base.facts,native);return base;
}
export function persistCareer(owner:string,career:Career){try{localStorage.setItem(storageKey(owner),JSON.stringify(career));return true;}catch{return false;}}
export function reportCareer(owner:string,facts:Facts){try{window.chrome?.webview?.postMessage({type:'lounge.billiards.observe',version:1,owner,facts});}catch{/* preview runs without a native bridge */}}
export function recordTrick(c:Career,index:number):Career{
 if(index<0||index>=50||!Number.isInteger(index)||hasPrestige(c.facts,index))return c;
 return {...c,facts:{...c.facts,'trick-mask':maskUnion(c.facts['trick-mask'],2**index),'trick-v2-mask':maskUnion(c.facts['trick-v2-mask'],2**index)}};
}
export function recordMatchStroke(c:Career,m:Match,s:Stroke,player:0|1):Career{
 if(m.mode==='practice'||!m.id||m.turns<1||m.turns<=(c.receipts[m.id]??0))return c;
 const f={...c.facts},next={...c,facts:f,receipts:{...c.receipts,[m.id]:m.turns}};
 if(m.opponent==='local'){if(m.winner!==null)f['local-matches']++;return next;}
 if(player===0){
  const pots=s.potted.filter(p=>p.id!==0).length;
  const foul=s.potted.some(p=>p.id===0)||s.first===null||!s.legal.includes(s.first)||['scratch','wrong-first','no-rail','eight-loss','three-fouls'].includes(m.reason)&&m.winner!==0;
  f.shots++;f.pots+=pots;if(pots>0)f['scoring-shots']++;if(foul)f.fouls++;
  const visit=foul?0:Math.min(15,(m.visit??0)+pots);
  f['best-run']=Math.max(f['best-run'],visit);m.visit=m.turn===0&&m.winner===null?visit:0;
 }
 if(m.winner!==null){
  f.matches++;
  if(m.winner===0){f[(m.difficulty+'-wins') as Fact]++;f[m.mode==='eight'?'eight-wins':'nine-wins']++;}
 }
 return next;
}
