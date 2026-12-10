import {isRecord as record} from '../bridge/guards';
// The catalog is authoritative. The cap bounds untrusted bridge data, not campaign size.
export const maxJewelLevels=10000;
export type JewelSpecial='beam-h'|'beam-v'|'nova'|'crown'|'seal'|'treasure';
export type Jewel={id:number;color:number;special?:JewelSpecial|null|''};
export type Board=(Jewel|null)[];
export type JewelTerrain={frost:number[];chains:number[];marble:number[];seals:number[]};
export type JewelEffect={kind:string;origin:number;targets:number[]};
export type JewelFrame={board:Board;removed:number[];score:number;collected:number[];chain:number;kind:'swap'|'clear'|'fall'|'shuffle';terrain:JewelTerrain;delivered:number;effects:JewelEffect[]};
export type JewelShape='classic'|'cross'|'twin'|'diamond'|'vault'|'hourglass';
export type JewelLevel={number:number;name:string;moves:number;score:number;emeralds:number;rubies:number;sapphires:number;diamonds?:number;topaz?:number;garnets?:number;room:number;roomName:string;chapter:number;chapterName:string;shape:JewelShape;mask:boolean[];layoutName:string;palette:number[];frostGoal:number;chainGoal:number;marbleGoal:number;sealGoal:number;treasureGoal:number};
export type JewelShopItem={id:string;kind:'gem'|'frame'|'effect'|'sound';color:number;style:string;stars:number;name:string;nameDe:string};
export type JewelRank={stars:number;name:string;nameDe:string};
export type JewelCosmetics={gems:string[];frame:string;effect:string;sound?:string};
export type JewelRun={cozy?:boolean;movesUsed?:number;earnedStars?:number;level:number;board:Board;moves:number;score:number;collected:number[];bestChain:number;result:'playing'|'win'|'loss';terrain:JewelTerrain;delivered:number;definition:JewelLevel};
export type JewelState={session:string;revision:number;screen:'menu'|'game';hasSaved:boolean;unlocked:number;bestScores:number[];stars:number[];cozyCompleted?:boolean[];cosmetics?:JewelCosmetics;shop?:JewelShopItem[];ranks?:JewelRank[];levels:JewelLevel[];run:JewelRun|null};
export type JewelReply={requestId:string;success:boolean;message:string;revision:number;frames:JewelFrame[]};
export type JewelAction='jewels.start'|'jewels.resume'|'jewels.menu'|'jewels.exit'|'jewels.swap'|'jewels.equip';
const count=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0;
const bounded=(v:unknown,n:number)=>count(v)&&v<=n;
const guid=(v:unknown):v is string=>typeof v==='string'&&/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v);
const counts=(v:unknown,n:number):v is number[]=>Array.isArray(v)&&v.length===n&&v.every(count);
const gemStyles=['classic','silver','obsidian','celestial'];
const effectStyles=['classic','aurora','stardust','prism'];
const soundStyles=['classic','velvet','crystal','celestial'];
const style=(v:unknown,allowed:string[])=>typeof v==='string'&&allowed.includes(v);
const cosmetics=(v:unknown):v is JewelCosmetics=>record(v)&&Array.isArray(v.gems)&&v.gems.length===6&&v.gems.every(s=>style(s,gemStyles))&&style(v.frame,gemStyles)&&style(v.effect,effectStyles)&&(v.sound===undefined||style(v.sound,soundStyles));
const shopItem=(v:unknown):v is JewelShopItem=>record(v)&&typeof v.id==='string'&&typeof v.name==='string'&&typeof v.nameDe==='string'&&count(v.stars)&&((v.kind==='gem'&&bounded(v.color,5)&&style(v.style,gemStyles))||(v.kind==='frame'&&v.color===-1&&style(v.style,gemStyles))||(v.kind==='effect'&&v.color===-1&&style(v.style,effectStyles))||(v.kind==='sound'&&v.color===-1&&style(v.style,soundStyles)));
const rank=(v:unknown):v is JewelRank=>record(v)&&count(v.stars)&&typeof v.name==='string'&&typeof v.nameDe==='string';
export const defaultJewelCosmetics:JewelCosmetics={gems:Array<string>(6).fill('classic'),frame:'classic',effect:'classic',sound:'classic'};
export function completedLevel(s:JewelState,level:number){return s.stars[level-1]>0||s.cozyCompleted?.[level-1]===true;}
const kinds=['beam-h','beam-v','nova','crown','seal','treasure'];
const shapes=['classic','cross','twin','diamond','vault','hourglass'];
const effectKinds=['beam-h','beam-v','nova','crown','seal','cross','nova-nova','royal-cascade','seal-seal','crown-crown','create-beam-h','create-beam-v','create-nova','create-crown','create-seal'];
const gem=(v:unknown):v is Jewel=>record(v)&&count(v.id)&&v.id>0&&bounded(v.color,5)&&(v.special===undefined||v.special===null||v.special===''||kinds.includes(String(v.special)));
const board=(v:unknown):v is Board=>{
 if(!Array.isArray(v)||v.length!==64||!v.every(g=>g===null||gem(g)))return false;
 const ids=v.filter((g):g is Jewel=>g!==null).map(g=>g.id);
 return new Set(ids).size===ids.length;
};
const layers=(v:unknown):v is number[]=>counts(v,64)&&v.every(n=>n<=3);
const terrain=(v:unknown):v is JewelTerrain=>record(v)&&layers(v.frost)&&layers(v.chains)&&layers(v.marble)&&layers(v.seals);
const effects=(v:unknown):v is JewelEffect[]=>Array.isArray(v)&&v.length<=256&&v.every(e=>record(e)&&effectKinds.includes(String(e.kind))&&bounded(e.origin,63)&&Array.isArray(e.targets)&&e.targets.length<=64&&e.targets.every(t=>bounded(t,63)));
function level(v:unknown,i:number):v is JewelLevel{
 return record(v)&&v.number===i+1&&typeof v.name==='string'&&count(v.room)&&v.room>=1&&typeof v.roomName==='string'&&count(v.chapter)&&v.chapter>=1&&typeof v.chapterName==='string'&&typeof v.layoutName==='string'&&Array.isArray(v.palette)&&v.palette.length>=4&&v.palette.length<=6&&v.palette.every(n=>bounded(n,5))&&new Set(v.palette).size===v.palette.length&&shapes.includes(String(v.shape))&&Array.isArray(v.mask)&&v.mask.length===64&&v.mask.every(m=>typeof m==='boolean')&&v.mask.filter(Boolean).length>=24&&bounded(v.moves,60)&&[v.score,v.emeralds,v.rubies,v.sapphires,v.diamonds??0,v.topaz??0,v.garnets??0,v.frostGoal,v.chainGoal,v.marbleGoal,v.sealGoal,v.treasureGoal].every(count);
}
function run(v:unknown,levels:JewelLevel[]):v is JewelRun{
 if(!record(v)||!count(v.level)||v.level<1||v.level>levels.length||!board(v.board)||!terrain(v.terrain)||!level(v.definition,v.level-1)||!bounded(v.moves,v.definition.moves)||!count(v.score)||!counts(v.collected,6)||!bounded(v.bestChain,64)||!count(v.delivered)||!['playing','win','loss'].includes(String(v.result)))return false;
 if(v.cozy!==undefined&&typeof v.cozy!=='boolean'||v.movesUsed!==undefined&&!count(v.movesUsed)||v.earnedStars!==undefined&&!bounded(v.earnedStars,3)||v.cozy===true&&(v.moves!==v.definition.moves||(v.earnedStars??0)!==0))return false;
 const spec=v.definition,t=v.terrain,b=v.board;
 return v.delivered+b.filter(g=>g?.special==='treasure').length===spec.treasureGoal&&b.every((g,i)=>spec.mask[i]&&t.marble[i]===0?g!==null&&(g.special==='treasure'||spec.palette.includes(g.color)):g===null)&&[t.frost,t.chains,t.marble,t.seals].every(a=>a.every((n,i)=>spec.mask[i]||n===0));
}
export function isJewelState(v:unknown):v is JewelState {
 if(!record(v)||!guid(v.session)||!count(v.revision)||!['menu','game'].includes(String(v.screen))||typeof v.hasSaved!=='boolean'||!Array.isArray(v.levels)||v.levels.length<1||v.levels.length>maxJewelLevels||!v.levels.every(level))return false;
 const levels=v.levels as JewelLevel[],n=levels.length;
 if(v.cozyCompleted!==undefined&&(!Array.isArray(v.cozyCompleted)||v.cozyCompleted.length!==n||!v.cozyCompleted.every(x=>typeof x==='boolean')))return false;
 if(v.cosmetics!==undefined&&!cosmetics(v.cosmetics))return false;
 if(v.shop!==undefined&&(!Array.isArray(v.shop)||v.shop.length>256||!v.shop.every(shopItem)||new Set(v.shop.map(i=>i.id)).size!==v.shop.length))return false;
 if(v.ranks!==undefined&&(!Array.isArray(v.ranks)||v.ranks.length<1||v.ranks.length>100||!v.ranks.every(rank)||v.ranks[0].stars!==0||v.ranks.some((r,i,a)=>i>0&&r.stars<=a[i-1].stars)))return false;
 // Explicit room/chapter metadata keeps navigation independent of the catalog length.
 if(!levels.every((l,i)=>i===0?l.room===1&&l.chapter===1:l.room>=levels[i-1].room&&l.room<=levels[i-1].room+1&&l.chapter>=levels[i-1].chapter&&l.chapter<=levels[i-1].chapter+1))return false;
 return count(v.unlocked)&&v.unlocked>=1&&v.unlocked<=n&&counts(v.bestScores,n)&&counts(v.stars,n)&&v.stars.every(n=>n<=3)&&(v.screen==='menu'?v.run===null:run(v.run,levels));
}
export function jewelReply(v:unknown):JewelReply|null{
 if(!record(v)||v.type!=='lounge.jewels.result'||!record(v.data))return null;
 const d=v.data;
 if(!guid(d.requestId)||typeof d.success!=='boolean'||typeof d.message!=='string'||!count(d.revision)||!Array.isArray(d.frames)||d.frames.length>131||!d.frames.every(f=>record(f)&&board(f.board)&&Array.isArray(f.removed)&&f.removed.length<=64&&f.removed.every(i=>bounded(i,63))&&count(f.score)&&counts(f.collected,6)&&bounded(f.chain,64)&&['swap','clear','fall','shuffle'].includes(String(f.kind))&&terrain(f.terrain)&&count(f.delivered)&&effects(f.effects)))return null;
 return d as unknown as JewelReply;
}
export function adjacent(a:number,b:number){return a>=0&&b>=0&&a<64&&b<64&&Math.abs(Math.floor(a/8)-Math.floor(b/8))+Math.abs(a%8-b%8)===1;}

export function jewelColorGoals(level:JewelLevel){return [level.diamonds??0,level.emeralds,level.rubies,level.sapphires,level.topaz??0,level.garnets??0].map((goal,color)=>({color,goal}));}

// The native session revision covers board, career and cosmetic mutations.
 // Keep the settled objects across periodic Lounge refreshes and ignore stale
 // same-session snapshots. A new session always replaces the previous one.
export function retainJewelSnapshot(previous:JewelState|null|undefined,incoming:JewelState|null|undefined){
 return previous&&incoming&&previous.session===incoming.session&&previous.revision>=incoming.revision?previous:incoming;
}
