import {describe,it,expect} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {EditorialHome,selectEditorialModes,FEATURE_INTERVAL_MS} from './EditorialHome';
import {fallbackLobby} from './lobbyBridge';
describe('editorial home',()=>{
 it('uses the requested ten-second feature interval',()=>expect(FEATURE_INTERVAL_MS).toBe(10000));
 const modes=fallbackLobby.modes;
 const callbacks={onOpen:()=>{},onCategory:()=>{},onProfile:()=>{},onDaily:()=>{},onClaim:()=>{},onChallenges:()=>{},onNews:()=>{}};
 it('curates featured and recent routes without inventing a campaign',()=>{
  const selected=selectEditorialModes(modes,['blackjack','unknown','roulette','blackjack','midnight-reels','neon-vault'],true);
  expect(selected.resume.map(m=>m.id)).toEqual(['blackjack','roulette','midnight-reels']);
  expect(selected.featured.every(m=>m.enabled)).toBe(true);
  expect(selected.relaxed[0]?.id).toBe('chill-lounge');
 });
 it('renders actual news, member details and claim state without the full game grid',()=>{
  const data={...fallbackLobby,displayName:'Test Member',news:[{title:'Actual news',description:'Actual details',accent:'#ffffff'}]};
  const html=renderToStaticMarkup(<EditorialHome data={data} modes={modes} recent={['blackjack']} motionEnabled={false} library={<button>Find games</button>} {...callbacks}/>);
  expect(html).toContain('Test Member');expect(html).toContain('Actual news');expect(html).toContain('Actual details');
  expect(html).toContain('Featured Tonight');expect(html).toContain('Explore Worlds');expect(html).toContain('Find games');
  expect(html).toContain('data-daily-reward-day="1"');expect(html).not.toContain('data-lobby-id');
  for(const id of ['tables','slots','adventure','empire'])expect(html).toContain('editorial-art-world-'+id);
  expect(html).toContain('editorial-art-lounge-spotlight');expect(html).toContain('editorial-feature-slide is-active');
  expect(html).toContain('data-art-format="wide"');expect(html).toContain('data-art-format="tile"');
  expect(html).toContain('/lobby/keyart-formats/blackjack-tile.svg');
 });
});
