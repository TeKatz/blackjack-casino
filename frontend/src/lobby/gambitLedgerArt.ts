/** All story art is packaged locally; no runtime downloads or game-state changes. */
const base='/gambit/story-art/';
export const storyArtUrl=(file:string)=>base+file;
export const ledgerNpcArt={
 mara:{file:'mara.png',width:37,height:46,columns:7,idle:7,talk:7,talkRow:0},
 nils:{file:'nils.png',width:39,height:52,columns:4,idle:4,talk:4,talkRow:0},
 merchant:{file:'merchant.png',width:36,height:44,columns:10,idle:6,talk:10,talkRow:1},
 keeper:{file:'keeper.png',width:40,height:47,columns:5,idle:5,talk:5,talkRow:0},
 witness:{file:'witness.png',width:34,height:42,columns:8,idle:8,talk:8,talkRow:0},
 blacksmith:{file:'blacksmith.png',width:48,height:64,columns:1,idle:1,talk:1,talkRow:0},
 cleric:{file:'cleric.png',width:48,height:64,columns:1,idle:1,talk:1,talkRow:0}
} as const;
export type LedgerNpc=keyof typeof ledgerNpcArt;
export function isLedgerNpc(id:string):id is LedgerNpc{return Object.prototype.hasOwnProperty.call(ledgerNpcArt,id);}
export const ledgerBosses:Readonly<Record<string,number>>={dealer:24,clock:26,prince:28};
type Scene={id:string;background:string;foreground?:string;light:'night'|'dawn'|'violet'|'gold'|'astral';ambient?:readonly LedgerNpc[]};
const scene=(id:string,file:string,light:Scene['light'],foreground?:string,ambient?:readonly LedgerNpc[]):Scene=>({id,background:storyArtUrl(file),light,foreground:foreground?storyArtUrl(foreground):undefined,ambient});
const club=scene('club-night','club-room.png','night','club-furniture.png');
const dawn=scene('club-dawn','club-room.png','dawn','club-furniture.png');
const shrine=scene('catacombs','shrine.png','violet');
const shrineVisit=scene('shrine','shrine.png','violet',undefined,['cleric']);
const archive=scene('archive','archive.png','gold');
const workshop=scene('workshop','archive.png','gold',undefined,['blacksmith']);
const court=scene('astral-court','court.png','astral');
const night=scene('night-town','night-town.png','night',undefined,['keeper','witness']);
const morning=scene('morning-town','town-sky.png','dawn','town-mid.png');
export function ledgerSceneArt(page:string,act:number):Scene{
 if(page==='complete')return morning;
 if(!page)return night;
 if(page.startsWith('S08'))return dawn;
 if(page.startsWith('S00'))return club;
 if(page==='S02.merchant')return {...club,id:'merchant',light:'gold'};
 if(page==='S02.shrine')return shrineVisit;
 if(page.startsWith('S01')||page.startsWith('S02'))return shrine;
 if(page.startsWith('S03'))return {...club,id:'dealers-table',light:'violet'};
 if(page==='S04.route')return workshop;
 if(page.startsWith('S04')||page.startsWith('S05'))return archive;
 if(page.startsWith('S06')||page.startsWith('S07'))return court;
 return act===3?court:act===2?archive:shrine;
}
export function ledgerScene(page:string,act:number){return ledgerSceneArt(page,act).background;}
/** Keep the actual conversational counterpart in the shot while the hero speaks. */
export function ledgerPartner(page:string,speaker:string):string|undefined{
 if(isLedgerNpc(speaker)||ledgerBosses[speaker]!==undefined)return speaker;
 if(speaker!=='you'&&speaker!=='scene')return undefined;
 if(page.startsWith('S00')&&page!=='S00.chairs'&&page!=='S00.roll')return 'mara';
 if(page==='S01.stair'||page==='S02.shrine')return 'mara';
 if(['S03.signed','S03.choice'].includes(page))return 'dealer';
 if(page==='S03.receipt')return undefined;
 if(page.startsWith('S04')&&page!=='S04.chapter'&&page!=='S04.route')return 'mara';
 if(page==='S05.since')return 'clock';
 if(page==='S05.more'||page==='S05.three')return 'mara';
 if(page.startsWith('S06')&&page!=='S06.chapter')return 'mara';
 if(page==='S07.do'||page==='S07.fold')return 'prince';
 if(['S07.air','S07.choice','S07.open','S07.record','S07.redraw'].includes(page))return 'mara';
 if(page==='S08.jacket'||page==='S08.cups')return 'nils';
 return undefined;
}
export function ledgerFrame(id:LedgerNpc,speaking:boolean,index:number){
 const a=ledgerNpcArt[id],count=speaking?a.talk:a.idle;
 return {x:(Math.max(0,index)%count)*a.width,y:(speaking?a.talkRow:0)*a.height,width:a.width,height:a.height,count};
}
