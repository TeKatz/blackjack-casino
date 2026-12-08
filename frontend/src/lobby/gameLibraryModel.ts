import type {LobbyMode} from './lobbyBridge';
import {ARCADE_MODE_ID,arcadeGames,arcadeLobbyMode} from './arcadeCatalog';

type Store=Pick<Storage,'getItem'|'setItem'>;
export type LibraryPreferences={favorites:string[];recent:string[]};
export type LibraryEntry={id:string;route:string;title:string;group:string;keywords:string;enabled:boolean;direct:boolean};
const key='midnight-club.library.v1';
const maxFavorites=40,maxRecent=8;
const validId=(x:unknown):x is string=>typeof x==='string'&&/^[a-z0-9-]{1,48}$/.test(x);
function ids(x:unknown,max:number):string[]{
 return Array.isArray(x)?[...new Set(x.filter(validId))].slice(0,max):[];
}
const store=():Store|null=>{try{return typeof window==='undefined'?null:window.localStorage;}catch{return null;}};
export function readLibraryPreferences(storage:Store|null=store()):LibraryPreferences{
 try{
  const raw=storage?.getItem(key);
  if(!raw||raw.length>8192)return {favorites:[],recent:[]};
  const data=JSON.parse(raw);
  if(!data||typeof data!=='object'||Array.isArray(data))return {favorites:[],recent:[]};
  return {favorites:ids(data.favorites,maxFavorites),recent:ids(data.recent,maxRecent)};
 }catch{return {favorites:[],recent:[]};}
}
export function writeLibraryPreferences(value:LibraryPreferences,storage:Store|null=store()):void{
 try{storage?.setItem(key,JSON.stringify({favorites:ids(value.favorites,maxFavorites),recent:ids(value.recent,maxRecent)}));}
 catch{/* Local presentation preferences must never prevent navigation. */}
}
export function toggleLibraryFavorite(value:LibraryPreferences,id:string):LibraryPreferences{
 if(!validId(id))return value;
 return {...value,favorites:value.favorites.includes(id)?value.favorites.filter(x=>x!==id):ids([id,...value.favorites],maxFavorites)};
}
export function rememberLibrarySelection(value:LibraryPreferences,id:string):LibraryPreferences{
 if(!validId(id))return value;
 return {...value,recent:ids([id,...value.recent],maxRecent)};
}

const loungeEntries=[
 ['sudoku','Sudoku','Sudoku','classic mini x killer samurai jigsaw Zahlenrätsel'],
 ['solitaire','Midnight Solitaire','Midnight Solitaire','Klondike FreeCell Spider Pyramid Golf TriPeaks Patience Karten'],
 ['word-search','Word Search','Wortsuche','words Wörter'],
 ['memory','Memory','Memory','pairs Paare'],
 ['jigsaw','Jigsaw Puzzle','Puzzle','pieces Teile'],
 ['tales-backroom','Tales from the Backroom','Tales from the Backroom','The Black Stag Dead Man’s Hand Dead Man\'s Hand Abenteuer Adventure'],
 ['tower-defense','Midnight Bastion','Midnight Bastion','Tower Defense Strategie'],
 ['minesweeper','Midnight Sweep','Midnight Sweep','Minesweeper Minensuche'],
 ['nonograms','Midnight Nonograms','Midnight Nonograms','Picross Zahlenrätsel Pixelbilder'],
 ['mahjong','Midnight Mahjong','Midnight Mahjong','Mahjong Solitaire Steine Paare'],
] as const;
export function libraryCatalog(modes:readonly LobbyMode[],language:'de'|'en'):LibraryEntry[]{
 const de=language==='de';
 const routes=[...modes.filter(m=>m.id!==ARCADE_MODE_ID),arcadeLobbyMode(language)];
 const direct=routes.map(m=>({id:m.id,route:m.id,title:m.title,group:m.category,keywords:m.description+' '+m.id,enabled:m.enabled,direct:true}));
 const lounge=routes.find(m=>m.id==='chill-lounge');
 const loungeItems=lounge?loungeEntries.map(([id,en,german,keywords])=>({
  id:'lounge:'+id,route:lounge.id,title:de?german:en,group:'Chill Lounge',keywords,enabled:lounge.enabled,direct:false,
 })):[];
 const arcade=arcadeGames.map(g=>({id:'arcade:'+g.id,route:ARCADE_MODE_ID,title:g.name,
  group:'Arcade',keywords:g.description[language]+' '+g.category,enabled:true,direct:false}));
 return [...direct,...loungeItems,...arcade];
}
function normalize(text:string){return text.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/ß/g,'ss');}
export function searchLibrary(entries:readonly LibraryEntry[],query:string):LibraryEntry[]{
 const terms=normalize(query.slice(0,100)).trim().split(/\s+/).filter(Boolean);
 if(!terms.length)return entries.filter(e=>e.direct);
 return entries.filter(e=>terms.every(t=>normalize(e.title+' '+e.group+' '+e.keywords).includes(t)));
}
export function savedLibraryEntries(entries:readonly LibraryEntry[],ids:readonly string[]):LibraryEntry[]{
 const map=new Map(entries.filter(e=>e.direct).map(e=>[e.id,e]));
 return ids.flatMap(id=>{const entry=map.get(id);return entry?[entry]:[];});
}
