import {describe,it,expect} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {EditorialHome,selectEditorialModes,FEATURE_INTERVAL_MS} from './EditorialHome';
import {districtLobbyMode} from './district/DistrictScreen';
import {fallbackLobby} from './lobbyBridge';
describe('editorial home',()=>{
 it('uses the requested ten-second feature interval',()=>expect(FEATURE_INTERVAL_MS).toBe(10000));
 const modes=[...fallbackLobby.modes,districtLobbyMode('en')];
 const callbacks={onOpen:()=>{},onCategory:()=>{},onProfile:()=>{},onDaily:()=>{},onClaim:()=>{},onChallenges:()=>{}};
 it('curates featured and recent routes without inventing a campaign',()=>{
  const selected=selectEditorialModes(modes,['chill-lounge','blackjack','unknown','roulette','blackjack','midnight-reels','neon-vault'],true);
  expect(selected.resume.map(m=>m.id)).toEqual(['blackjack','roulette','midnight-reels']);
  expect(selected.featured.every(m=>m.enabled)).toBe(true);
  expect(selected.relaxed.map(m=>m.id)).toEqual(['chill-lounge']);
  const campaign={...districtLobbyMode('en'),id:'midnight-gambit',enabled:true};
  const pool=[...modes.filter(m=>m.id!==campaign.id),campaign];
  const saved=selectEditorialModes(pool,['blackjack','unknown',campaign.id],true);
  expect(saved.resume.map(m=>m.id)).toEqual([campaign.id,'blackjack']);
  const disabled=selectEditorialModes(pool.map(m=>m.id===campaign.id?{...m,enabled:false}:m),[],true);
  expect(disabled.resume).toEqual([]);
  expect(disabled.featured.some(m=>m.id===campaign.id)).toBe(false);
  const worlds={...districtLobbyMode('en'),id:'little-worlds' as const};
  const picks=selectEditorialModes([...modes,worlds],[],false);
  expect(picks.featured.map(m=>m.id)).toEqual(expect.arrayContaining(['midnight-district','little-worlds']));
 });
 it('renders the arcade spotlight, restored lounge art and member details without duplicating news',()=>{
  const data={...fallbackLobby,displayName:'Test Member',news:[{title:'Actual news',description:'Actual details',accent:'#ffffff'}]};
  const html=renderToStaticMarkup(<EditorialHome data={data} modes={modes} recent={['blackjack']} motionEnabled={false} library={<button>Find games</button>} {...callbacks}/>);
  expect(html).toContain('Test Member');expect(html).not.toContain('Actual news');expect(html).not.toContain('Actual details');
  expect(html).toContain('Featured Tonight');expect(html).toContain('Explore Worlds');expect(html).toContain('Find games');
  expect(html).toContain('data-daily-reward-day="1"');expect(html).not.toContain('data-lobby-id');
  for(const id of ['tables','slots','adventure','empire'])expect(html).toContain('editorial-art-world-'+id);
  expect(html).not.toContain('data-testid="editorial-district"');expect(html).toContain('editorial-art-midnight-district');expect(html).toContain('data-lounge-parallax');expect(html).toContain('editorial-lounge-back');expect(html).toContain('editorial-lounge-front');
  expect(html.match(/<img[^>]*class="lobby-hero-layer lobby-hero-layer-/g)).toHaveLength(4);
  for(const [plane,file] of [['back','hero-room.png'],['mid','hero-seating.png'],['table','hero-table.png'],['front','hero-front.png']]){
   const tag=html.match(new RegExp('<img[^>]*class="lobby-hero-layer lobby-hero-layer-'+plane+'"[^>]*>'))?.[0];
   expect(tag).toBeDefined();
   expect(tag).toContain('src="/lobby/art/'+file+'"');
   expect(tag).toContain('width="2172"');
   expect(tag).toContain('height="724"');
  }
  expect(html).not.toContain('<canvas class="lobby-hero-layer');expect(html).toContain('data-testid="editorial-arcade"');expect(html).toContain('Arcade Games');expect(html).not.toContain('Adventure &amp; Arcade');expect(html).toContain('editorial-feature-slide is-active');
  expect(html).toContain('data-art-format="wide"');expect(html).toContain('data-art-format="tile"');
  expect(html).toContain('/lobby/keyart-formats/blackjack-tile.svg');
 });
});
