import {describe,it,expect} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {LOBBY_ART_IDS,LobbyModeArt,lobbyArtSource} from './LobbyModeArt';
import {fallbackLobby} from './lobbyBridge';
describe('lobby dual art',()=>{
 it('covers the snapshot and local lobby modes',()=>{
  for(const id of [...fallbackLobby.modes.map(m=>m.id),'texas-holdem','midnight-gambit','midnight-valley','arcade-games','midnight-hotline','midnight-district'])expect(LOBBY_ART_IDS).toContain(id);
  expect(new Set(LOBBY_ART_IDS).size).toBe(LOBBY_ART_IDS.length);
 });
 it('renders configured offline artwork in both formats',()=>{
  for(const id of LOBBY_ART_IDS){
   const tile=lobbyArtSource(id,'tile')!,wide=lobbyArtSource(id,'wide')!;
   expect(tile).toMatch(/^\//);expect(wide).toMatch(/^\//);
   expect(renderToStaticMarkup(<LobbyModeArt id={id} format="tile"/>)).toContain(tile);
   expect(renderToStaticMarkup(<LobbyModeArt id={id} format="wide"/>)).toContain(wide);
  }
  expect(lobbyArtSource('unknown-mode','tile')).toBeUndefined();
  expect(lobbyArtSource('midnight-descent','tile')).toBeUndefined();
 });
});
