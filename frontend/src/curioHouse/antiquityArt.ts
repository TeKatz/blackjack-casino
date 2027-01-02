import manifest from '../../../src/BlackjackCasino.Assets/CurioHouse/Antiquities/manifest.json';
import {pieceFiles} from './protocol';
import type {DiscoveryAction,Piece} from './protocol';

const variants:Record<DiscoveryAction,string>={
  'force-casket':'ebony_casket_forced','unlock-casket':'ebony_casket_key_open',
  'open-goblet':'double_wall_goblet_open',align:'star_medallion_aligned',
  'open-journal':'sealed_travel_journal_open','reveal-mirror':'antique_hand_mirror_revealed',
};

export const antiquityFiles=manifest.assets.map(asset=>'Antiquities/'+asset.path);
const sizes=new Map(manifest.assets.map(asset=>[asset.path,[asset.width,asset.height] as [number,number]]));
export function antiquityArt(piece:Piece) {
  const path=piece.state?'states/'+variants[piece.state]+'.png':'items/'+pieceFiles[piece.kind]+'.png';
  return {file:'Antiquities/'+path,size:sizes.get(path)!};
}
