import {describe,it,expect} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {LOBBY_ART_IDS,LobbyModeArt,lobbyArtSource} from './LobbyModeArt';
import {fallbackLobby} from './lobbyBridge';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
describe('lobby dual art',()=>{
 it('covers the snapshot and local lobby modes',()=>{
  for(const id of [...fallbackLobby.modes.map(m=>m.id),'texas-holdem','midnight-gambit','midnight-valley','arcade-games','midnight-hotline'])expect(LOBBY_ART_IDS).toContain(id);
  expect(new Set(LOBBY_ART_IDS).size).toBe(17);
 });
 it('ships separate offline plates in both formats',()=>{
  for(const id of LOBBY_ART_IDS){
   const tile=lobbyArtSource(id,'tile')!,wide=lobbyArtSource(id,'wide')!;
   expect(tile).not.toBe(wide);
   const compact=readFileSync(resolve(process.cwd(),'public'+tile),'utf8');
   const landscape=readFileSync(resolve(process.cwd(),'public'+wide),'utf8');
   expect(compact).toContain('viewBox="0 0 640 480"');
   expect(landscape).toContain('viewBox="0 0 1440 440"');
   expect(compact).not.toBe(landscape);
   expect(renderToStaticMarkup(<LobbyModeArt id={id} format="tile"/>)).toContain(tile);
   expect(renderToStaticMarkup(<LobbyModeArt id={id} format="wide"/>)).toContain(wide);
  }
  expect(lobbyArtSource('unknown-mode','tile')).toBeUndefined();
 });
 it('stages Gambit as a compact portrait and a wide duel',()=>{
  const tile=renderToStaticMarkup(<LobbyModeArt id="midnight-gambit" format="tile"/>);
  const wide=renderToStaticMarkup(<LobbyModeArt id="midnight-gambit" format="wide"/>);
  expect(tile).toContain('data-figure="hero-2"');expect(tile).not.toContain('data-figure="enemy-28"');
  expect(wide).toContain('data-figure="hero-2"');expect(wide).toContain('data-figure="enemy-28"');
 });
});
