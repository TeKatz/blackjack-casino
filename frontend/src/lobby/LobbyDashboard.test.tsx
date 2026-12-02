import {describe,it,expect} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {FeaturedGame,DashboardRail,continueModes,featuredModes} from './LobbyDashboard';
import {fallbackLobby} from './lobbyBridge';
describe('lobby dashboard',()=>{
 const modes=fallbackLobby.modes;
 it('features Sunset Ruby with the actual route and keeps unavailable games out',()=>{
  expect(featuredModes(modes)[0]?.id).toBe('indian-ruby');
  expect(featuredModes(modes).every(m=>m.enabled)).toBe(true);
  expect(renderToStaticMarkup(<FeaturedGame modes={modes} language="en" onOpen={()=>{}}/>)).toContain('Sunset Ruby');
 });
 it('prioritizes confirmed saved campaigns and ignores unknown recent IDs',()=>{
  const actual=[...modes.filter(m=>m.id!=='midnight-gambit'),{id:'midnight-gambit',title:'Midnight Gambit',category:'Adventure',description:'Run',enabled:true,secondary:false}];
  expect(continueModes(actual,['blackjack','unknown','midnight-gambit'],true).map(m=>m.id)).toEqual(['midnight-gambit','blackjack']);
  expect(continueModes(actual,['midnight-descent'],false)).toEqual([]);
 });
 it('uses the real challenge summary and news text',()=>{
  const data={...fallbackLobby,dashboardChallenges:[{id:'test',name:'Actual challenge',fraction:.42}]};
  const html=renderToStaticMarkup(<DashboardRail data={data} modes={modes} recent={[]} onOpen={()=>{}} onClose={()=>{}} onChallenges={()=>{}} onNews={()=>{}}><div>Daily</div></DashboardRail>);
  expect(html).toContain('Actual challenge');expect(html).toContain('42%');expect(html).toContain(data.news![0].title);
 });
});
