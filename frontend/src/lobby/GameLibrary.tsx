import {useEffect,useRef,useState} from 'react';
import type {LobbyMode} from './lobbyBridge';
import {libraryCatalog,savedLibraryEntries,searchLibrary,toggleLibraryFavorite} from './gameLibraryModel';
import type {LibraryPreferences} from './gameLibraryModel';
import './gameLibrary.css';

const copy={
 de:{open:'Spiele finden',title:'Deine Spielbibliothek',search:'Spiel, Kategorie oder Spielvariante suchen',close:'Schließen',all:'Alle Spiele',favorites:'Favoriten',recent:'Zuletzt ausgewählt',empty:'Keine passenden Spiele gefunden.',emptyFavorites:'Markiere deine Lieblingsspiele mit einem Stern.',emptyRecent:'Deine zuletzt ausgewählten Spiele erscheinen hier.',launch:'Öffnen',parent:'Zur Spielauswahl',unavailable:'Nicht verfügbar',add:'Zu Favoriten hinzufügen',remove:'Aus Favoriten entfernen'},
 en:{open:'Find games',title:'Your game library',search:'Search for a game, category or variant',close:'Close',all:'All games',favorites:'Favorites',recent:'Recently selected',empty:'No matching games found.',emptyFavorites:'Star your favorite games to find them here.',emptyRecent:'Your recent selections will appear here.',launch:'Open',parent:'Open game collection',unavailable:'Unavailable',add:'Add to favorites',remove:'Remove from favorites'},
};
type View='all'|'favorites'|'recent';
export function GameLibrary({modes,language,preferences,onChange,onOpen,active}:{
 modes:readonly LobbyMode[];language:'de'|'en';preferences:LibraryPreferences;
 onChange:(value:LibraryPreferences)=>void;onOpen:(id:string)=>void;active:boolean;
}){
 const t=copy[language],dialog=useRef<HTMLDialogElement>(null),search=useRef<HTMLInputElement>(null);
 const trigger=useRef<HTMLButtonElement>(null);
 const [open,setOpen]=useState(false),[query,setQuery]=useState(''),[view,setView]=useState<View>('all');
 useEffect(()=>{
  const node=dialog.current;if(!node)return;
  if(open&&active&&!node.open){node.showModal();search.current?.focus();}
  else if(node.open&&(!open||!active))node.close();
 },[open,active]);
 useEffect(()=>{if(!active)setOpen(false);},[active]);
 const entries=libraryCatalog(modes,language);
 const rows=view==='all'?searchLibrary(entries,query):searchLibrary(
  savedLibraryEntries(entries,view==='favorites'?preferences.favorites:preferences.recent),query);
 const close=()=>{dialog.current?.close();setOpen(false);trigger.current?.focus();};
 const launch=(route:string)=>{close();onOpen(route);};
 return <>
  <button ref={trigger} type="button" className="game-library-trigger" onClick={()=>{setQuery('');setView('all');setOpen(true);}} data-testid="game-library-open">
   <span aria-hidden="true">⌕</span> {t.open}
  </button>
  <dialog ref={dialog} className="game-library-dialog" aria-labelledby="game-library-title"
   onCancel={event=>{event.preventDefault();close();}} onClose={()=>setOpen(false)}
   onClick={event=>{if(event.target===event.currentTarget)close();}}>
   <section className="game-library-panel">
    <header><div><small>THE MIDNIGHT CLUB</small><h2 id="game-library-title">{t.title}</h2></div>
     <button type="button" className="game-library-close" aria-label={t.close} onClick={close}>×</button></header>
    <input ref={search} type="search" maxLength={100} value={query} onChange={event=>setQuery(event.currentTarget.value)}
     aria-label={t.search} placeholder={t.search}/>
    <div className="game-library-tabs" role="group" aria-label={t.title}>
     {(['all','favorites','recent'] as const).map(id=><button type="button" key={id}
      aria-pressed={view===id} onClick={()=>{setView(id);setQuery('');}}>{t[id]}</button>)}
    </div>
    <div className="game-library-results" aria-live="polite">
     {rows.length===0&&<p>{query?t.empty:view==='favorites'?t.emptyFavorites:view==='recent'?t.emptyRecent:t.empty}</p>}
     {rows.map(entry=><article key={entry.id} className="game-library-row">
      <div><strong>{entry.title}</strong><small>{entry.group}</small></div>
      {entry.direct&&<button type="button" className="game-library-star" aria-pressed={preferences.favorites.includes(entry.id)}
       aria-label={(preferences.favorites.includes(entry.id)?t.remove:t.add)+': '+entry.title}
       onClick={()=>onChange(toggleLibraryFavorite(preferences,entry.id))}>{preferences.favorites.includes(entry.id)?'★':'☆'}</button>}
      <button type="button" className="game-library-launch" disabled={!entry.enabled} onClick={()=>launch(entry.route)}>
       {!entry.enabled?t.unavailable:entry.direct?t.launch:t.parent}</button>
     </article>)}
    </div>
   </section>
  </dialog>
 </>;
}
