import {gameIdentities,gameName,gameAliases} from '../src/gameIdentity';
import {describe,it,expect} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {ArcadeMenu} from '../src/lobby/ArcadeMenu';
import {ArcadeGameScreen} from '../src/lobby/ArcadeGameScreen';
import {isPlayableArcade} from '../src/lobby/arcadeEngine';
import {ARCADE_MODE_ID,arcadeCategoryNames,arcadeGames,arcadeLobbyMode} from '../src/lobby/arcadeCatalog';

describe('Arcade Games lobby collection',()=>{
 it('adds one correctly localized main-lobby tile',()=>{
  const de=arcadeLobbyMode('de'),en=arcadeLobbyMode('en');
  expect(de.id).toBe(ARCADE_MODE_ID);
  expect(de.title).toBe('Arcade Games');
  expect(de.enabled).toBe(true);
  expect(de.secondary).toBe(false);
  expect(de.description).not.toEqual(en.description);
 });
 it('ships distinct playable minigames, with bounded duration and complete localization',()=>{
  expect(arcadeGames.length).toBeGreaterThan(0);
  expect(new Set(arcadeGames.map(g=>g.id)).size).toBe(arcadeGames.length);
  const keys=gameIdentities.flatMap(g=>[g.id,...g.routeAliases]);
  expect(new Set(keys).size).toBe(keys.length);
  expect(gameName('midnight-dice')).toBe('Fivefold Dice');
  expect(gameName('midnight-district')).toBe('Civic Horizon');
  expect(gameAliases('jewels')).toContain('Midnight Jewels');
  for(const game of arcadeGames)expect(game.name).toBe(gameName(game.id));
  expect(arcadeGames.map(g=>g.name)).toEqual(expect.arrayContaining([
   'Skybound','Cave Escape','Hexagon Hell','Perfect Stack','Spike Rush',
   'Blade Timing','Bullet Storm','Neon Breaker','Death Snake','Endless Ascent',
   'Pulsewave','Phantom Hook','Neon Drift','Gravity Chamber','Echo Sequence',
   'Prism Lock','Meteor Miner','Circuit Rush','Shadow Heist','Pulse Perfect','Neon Blocks'
  ]));
  for(const game of arcadeGames){
   expect(game.seconds[0]).toBeGreaterThan(0);
   expect(game.seconds[1]).toBeGreaterThanOrEqual(game.seconds[0]);
   expect(game.seconds[1]).toBeLessThanOrEqual(180);
   expect(game.difficulty).toBeGreaterThanOrEqual(1);
   expect(game.difficulty).toBeLessThanOrEqual(5);
   expect(arcadeCategoryNames[game.category]).toBeTruthy();
   for(const language of ['de','en'] as const){
    expect(game.description[language].length).toBeGreaterThan(15);
    expect(game.detail[language].length).toBeGreaterThan(30);
    expect(game.controls[language].length).toBeGreaterThan(1);
   }
  }
 });
 it('renders the polished arcade selection in both languages with bespoke game artwork',()=>{
  for(const language of ['de','en'] as const){
   const html=renderToStaticMarkup(<ArcadeMenu language={language} onBack={()=>{}}/>);
   expect(html).toContain('data-testid="arcade-menu"');
   expect((html.match(/data-arcade-id=/g)||[]).length).toBe(arcadeGames.length);
   expect(html).toContain('aria-pressed="true"');
   expect(html).toContain('Skybound');
   expect(html).toContain('Endless Ascent');
   expect(html).not.toContain('ALLE 10 SPIELBAR');
   expect(html).not.toContain('ALL 10 PLAYABLE');
   expect(html).not.toContain('arcade-card-soon');
   expect(html).not.toContain('arcade-note');
   expect(html).toContain('data-testid="arcade-highscores-open"');
   expect((html.match(/class="arcade-scene"/g)||[]).length).toBe(arcadeGames.length);
   expect(html).not.toContain('lobby.open');
  }
 });
 it('renders independent game screens for registered games with local scoreboards',()=>{
  for(const {id} of arcadeGames){
   if(!isPlayableArcade(id))throw new Error('Unimplemented arcade game: '+id);
   const html=renderToStaticMarkup(<ArcadeGameScreen id={id} language="de" onBack={()=>{}}/>);
   expect(html).toContain('data-testid="arcade-game-screen"');
   expect(html).toContain('data-game-id="'+id+'"');
   expect(html).toContain('data-testid="arcade-canvas"');
   expect(html).toContain('data-testid="arcade-score"');
   expect(html).toContain('data-testid="arcade-best"');
   expect(html).toContain('data-testid="arcade-runs"');
   expect(html.indexOf('data-testid="arcade-score"')).toBeLessThan(html.indexOf('data-testid="arcade-runs"'));
   expect(html.indexOf('data-testid="arcade-runs"')).toBeLessThan(html.indexOf('data-testid="arcade-best"'));
   expect(html).not.toContain('arcade-play-footer');
   expect(html).toContain('SPIEL STARTEN');
  }
 });
});