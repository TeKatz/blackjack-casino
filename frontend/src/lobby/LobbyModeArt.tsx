import {GambitPortrait} from './GambitPortrait';
import {sceneUrl,titleSceneUrl} from './gambitAssets';
import {ABILITY_ATLAS,abilityPosition,cardAbilityId} from './gambitPixelAssets';
import {RubySymbolArt} from '../indianRuby/SymbolArt';
import './lobbyModeArt.css';
import {DistrictTileArt} from './district/DistrictScreen';
import {asset,BUILDINGS,DISTRICT_MODE_ID} from './district/districtModel';
export const LOBBY_ART_IDS=["blackjack","roulette","texas-holdem","kniffel","chill-lounge","casino-empire","midnight-reels","neon-vault","nine-lives","midnight-manor","indian-ruby","midnight-merge","midnight-valley","arcade-games","midnight-gambit","midnight-hotline","midnight-district"] as const;
export type LobbyArtId=typeof LOBBY_ART_IDS[number];
export type LobbyArtFormat='tile'|'wide';
export const hasLobbyModeArt=(id:string):id is LobbyArtId=>(LOBBY_ART_IDS as readonly string[]).includes(id);
export function lobbyArtSource(id:string,format:LobbyArtFormat):string|undefined{
 if(id===DISTRICT_MODE_ID)return asset(BUILDINGS[format==='wide'?1:0],true);
 if(id==='midnight-gambit')return format==='wide'?sceneUrl(3):titleSceneUrl;
 return hasLobbyModeArt(id)?'/lobby/keyart-formats/'+id+'-'+format+'.svg':undefined;
}
/** Two independently staged offline plates; the existing category Pixi scenes keep their own layers. */
export function LobbyModeArt({id,format}:{id:string;format:LobbyArtFormat}){
 const source=lobbyArtSource(id,format);
 return <div className={'lobby-mode-keyart keyart-'+format+' keyart-'+id} data-art-mode={id} data-art-format={format} aria-hidden="true">
  {id==='nine-lives'&&<div className="keyart-cat-photo"/>}
  {id===DISTRICT_MODE_ID?<DistrictTileArt/>:source&&<img className="keyart-plate" src={source} alt="" draggable={false}/>}
  {id==='midnight-gambit'&&<div className="keyart-gambit-cast">
   <div className="keyart-gambit-atmosphere"/>
   <div className="keyart-gambit-hero" data-gambit-unit="hero-2"><GambitPortrait hero={2}/></div>
   {format==='wide'&&<div className="keyart-gambit-enemy" data-gambit-unit="enemy-28"><GambitPortrait enemy={28}/></div>}
   <div className="keyart-gambit-hand">{[40,43,53].map(id=><div key={id} className="keyart-gambit-card" data-gambit-card={id}><span style={{backgroundImage:'url('+ABILITY_ATLAS+')',backgroundPosition:abilityPosition(cardAbilityId(id))}}/></div>)}</div>
  </div>}
  {id==='indian-ruby'&&<div className="keyart-ruby"><RubySymbolArt symbol="Ruby"/></div>}
 </div>;
}
