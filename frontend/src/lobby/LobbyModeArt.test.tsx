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
 it('stages Gambit as a compact portrait and a wide duel',()=>{
  const tile=renderToStaticMarkup(<LobbyModeArt id="midnight-gambit" format="tile"/>);
  const wide=renderToStaticMarkup(<LobbyModeArt id="midnight-gambit" format="wide"/>);
  expect(tile).toContain('/gambit/scenes/title-gate.svg');
  expect(wide).toContain('/gambit/scenes/act-3-arena.svg');
  expect(tile).toContain('data-gambit-unit="hero-2"');expect(tile).not.toContain('data-gambit-unit="enemy-28"');
  expect(wide).toContain('data-gambit-unit="hero-2"');expect(wide).toContain('data-gambit-unit="enemy-28"');
  for(const html of [tile,wide]){
   expect(html).toContain('gambit-pixel-portrait');expect(html).toContain('/gambit/pixel-pack/ability-atlas.png');
   expect(html).not.toContain('data-figure=');
   expect(html.match(/data-gambit-card=/g)).toHaveLength(3);
  }
 });
});
