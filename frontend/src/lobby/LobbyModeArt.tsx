import {GambitPortrait} from './GambitPortrait';
import {ABILITY_ATLAS,abilityPosition,cardAbilityId} from './gambitPixelAssets';
import {RubySymbolArt} from '../indianRuby/SymbolArt';
import './lobbyModeArt.css';
import {DistrictTileArt} from './district/DistrictScreen';
import {DISTRICT_MODE_ID} from './district/districtModel';
import artwork from './lobby-art-manifest.json';
export type LobbyArtId=keyof typeof artwork;
export const LOBBY_ART_IDS=Object.keys(artwork) as LobbyArtId[];
export type LobbyArtFormat='tile'|'wide';
export const hasLobbyModeArt=(id:string):id is LobbyArtId=>Object.hasOwn(artwork,id);
export function lobbyArtSource(id:string,format:LobbyArtFormat):string|undefined{
 return hasLobbyModeArt(id)?artwork[id][format]:undefined;
}
/** Two independently staged offline plates; the existing category Pixi scenes keep their own layers. */
export function LobbyModeArt({id,format}:{id:string;format:LobbyArtFormat}){
 const source=lobbyArtSource(id,format);
 return <div className={'lobby-mode-keyart keyart-'+format+' keyart-'+id} data-art-mode={id} data-art-format={format} aria-hidden="true">
  {id==='nine-lives'&&<div className="keyart-cat-photo"/>}
  {id===DISTRICT_MODE_ID?<DistrictTileArt fallbackSrc={source}/>:source&&<img className="keyart-plate" src={source} alt="" draggable={false}/>}
  {id==='midnight-gambit'&&<div className="keyart-gambit-cast">
   <div className="keyart-gambit-atmosphere"/>
   <div className="keyart-gambit-hero" data-gambit-unit="hero-2"><GambitPortrait hero={2}/></div>
   {format==='wide'&&<div className="keyart-gambit-enemy" data-gambit-unit="enemy-28"><GambitPortrait enemy={28}/></div>}
   <div className="keyart-gambit-hand">{[40,43,53].map(id=><div key={id} className="keyart-gambit-card" data-gambit-card={id}><span style={{backgroundImage:'url('+ABILITY_ATLAS+')',backgroundPosition:abilityPosition(cardAbilityId(id))}}/></div>)}</div>
  </div>}
  {id==='indian-ruby'&&<div className="keyart-ruby"><RubySymbolArt symbol="Ruby"/></div>}
 </div>;
}
