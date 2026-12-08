import {Figure,Icon} from './GambitArt';
import {RubySymbolArt} from '../indianRuby/SymbolArt';
import './lobbyModeArt.css';
export const LOBBY_ART_IDS=["blackjack","roulette","texas-holdem","kniffel","chill-lounge","casino-empire","midnight-reels","neon-vault","nine-lives","midnight-manor","indian-ruby","midnight-merge","midnight-valley","arcade-games","midnight-gambit","midnight-descent","midnight-hotline"] as const;
export type LobbyArtId=typeof LOBBY_ART_IDS[number];
export type LobbyArtFormat='tile'|'wide';
export const hasLobbyModeArt=(id:string):id is LobbyArtId=>(LOBBY_ART_IDS as readonly string[]).includes(id);
export function lobbyArtSource(id:string,format:LobbyArtFormat):string|undefined{
 return hasLobbyModeArt(id)?'/lobby/keyart-formats/'+id+'-'+format+'.svg':undefined;
}
/** Two independently staged offline plates; the existing category Pixi scenes keep their own layers. */
export function LobbyModeArt({id,format}:{id:string;format:LobbyArtFormat}){
 const source=lobbyArtSource(id,format);
 return <div className={'lobby-mode-keyart keyart-'+format+' keyart-'+id} data-art-mode={id} data-art-format={format} aria-hidden="true">
  {id==='nine-lives'&&<div className="keyart-cat-photo"/>}
  {source&&<img className="keyart-plate" src={source} alt="" draggable={false}/>}
  {id==='midnight-gambit'&&<div className="keyart-gambit-cast">
   <div className="keyart-gambit-hero"><Figure hero={2}/></div>
   {format==='wide'&&<div className="keyart-gambit-enemy"><Figure enemy={28}/></div>}
   <div className="keyart-gambit-emblem"><Icon kind="cards"/></div>
  </div>}
  {id==='indian-ruby'&&<div className="keyart-ruby"><RubySymbolArt symbol="Ruby"/></div>}
 </div>;
}
