import {describe,expect,it} from 'vitest';
import {libraryCatalog,readLibraryPreferences,writeLibraryPreferences,rememberLibrarySelection,toggleLibraryFavorite,searchLibrary,savedLibraryEntries} from './gameLibraryModel';
const mode=(id:string,title:string,enabled=true)=>({id,title,category:'Casino',description:'',enabled,secondary:false});
describe('local game library',()=>{
 it('finds Ruby, all Arcade games, lounge variants and German terms without inventing routes',()=>{
  const entries=libraryCatalog([mode('indian-ruby','Sunset Ruby'),mode('chill-lounge','Chill Lounge')],'de');
  expect(searchLibrary(entries,'ruby').some(e=>e.route==='indian-ruby')).toBe(true);
  expect(searchLibrary(entries,'Midnight Jewels').map(e=>[e.id,e.title])).toEqual([['lounge:jewels','Royal Jewels']]);
  expect(searchLibrary(entries,'Midnight Wings').map(e=>[e.id,e.title])).toEqual([['arcade:midnight-wings','Skybound']]);
  expect(searchLibrary(entries,'Schach').map(e=>e.id)).toContain('lounge:chess');
  expect(searchLibrary(entries,'FreeCell').map(e=>e.route)).toEqual(['chill-lounge']);
  expect(searchLibrary(entries,'Wortsuche').map(e=>e.route)).toEqual(['chill-lounge']);
  expect(searchLibrary(entries,'Phantom Hook').map(e=>e.route)).toEqual(['arcade-games']);
  expect(searchLibrary(entries,'')).toHaveLength(3);
  expect(new Set(entries.map(e=>e.id)).size).toBe(entries.length);
 });
 it('keeps bounded, deduplicated recent selections and favorite toggles across reloads',()=>{
  const values=new Map<string,string>();
  const store={getItem:(k:string)=>values.get(k)??null,setItem:(k:string,v:string)=>{values.set(k,v);}};
  let state=readLibraryPreferences(store);
  state=toggleLibraryFavorite(state,'blackjack');
  state=toggleLibraryFavorite(state,'roulette');
  state=toggleLibraryFavorite(state,'blackjack');
  for(let i=0;i<15;i++)state=rememberLibrarySelection(state,'mode-'+i);
  state=rememberLibrarySelection(state,'mode-10');
  writeLibraryPreferences(state,store);
  expect(readLibraryPreferences(store)).toEqual(state);
  expect(state.favorites).toEqual(['roulette']);
  expect(state.recent).toHaveLength(8);
  expect(state.recent[0]).toBe('mode-10');
  expect(new Set(state.recent).size).toBe(8);
 });
 it('ignores malformed storage, unavailable IDs and children in favorite lists',()=>{
  expect(readLibraryPreferences({getItem:()=>'{',setItem:()=>{}})).toEqual({favorites:[],recent:[]});
  const entries=libraryCatalog([mode('blackjack','Blackjack',false)],'en');
  expect(savedLibraryEntries(entries,['missing','arcade:phantom-hook','blackjack']).map(e=>e.enabled)).toEqual([false]);
 });
});
