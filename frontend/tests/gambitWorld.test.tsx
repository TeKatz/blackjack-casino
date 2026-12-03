import {describe,it,expect} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {WorldEncounter,isBlackMarket,worldCardPrice,worldDepth,type WorldView} from '../src/lobby/GambitWorld';
import {GambitJourney,type JourneyMap} from '../src/lobby/GambitJourney';
import {roomSceneUrl} from '../src/lobby/gambitAssets';
describe('Gambit world expansion',()=>{
 it('renders authoritative event descriptions and disabled choices',()=>{
  const world:WorldView={name:'Vault',nameDe:'Gewölbe',story:'A sealed vault',storyDe:'Ein versiegeltes Gewölbe',choices:[
   {id:0,name:'Gold',nameDe:'Gold',detail:'+45 Gold',detailDe:'+45 Gold',enabled:true,reason:'',reasonDe:''},
   {id:1,name:'Relic',nameDe:'Relikt',detail:'New relic',detailDe:'Neues Relikt',enabled:false,reason:'Relic slots full',reasonDe:'Reliktplätze voll'}]};
  const html=renderToStaticMarkup(<WorldEncounter world={world} language="de" pending={false} onChoose={()=>{}} onLeave={()=>{}}/>);
  expect(html).toContain('Ein versiegeltes Gewölbe');expect(html).toContain('+45 Gold');expect(html).toContain('Reliktplätze voll');expect((html.match(/disabled=""/g)??[]).length).toBe(1);
 });
 it('renders all three contextual choices including disabled reasons',()=>{
  const choices=[0,1,2].map(id=>({id,name:'Choice '+id,nameDe:'Wahl '+id,detail:'Effect '+id,detailDe:'Effekt '+id,enabled:id!==2,reason:'Unavailable',reasonDe:'Nicht verfügbar'}));
  const html=renderToStaticMarkup(<WorldEncounter world={{name:'Event',nameDe:'Ereignis',story:'Story',storyDe:'Geschichte',choices}} language="de" pending={false} onChoose={()=>{}} onLeave={()=>{}}/>);
  expect(html).toContain('Wahl 2');expect(html).toContain('Effekt 2');expect(html).toContain('Nicht verfügbar');
 });
 it('supports both map depths and places the last boss at the center of the eighth column',()=>{
  const map:JourneyMap={start:0,trail:[],reachable:[22],nodes:[{id:22,act:1,room:8,lane:1,kind:'boss',next:[]}]};
  const run={act:1,room:7,phase:'route',path:[],routes:['boss'],worldVersion:1};
  const html=renderToStaticMarkup(<GambitJourney run={run} map={map} language="en" onChoose={()=>{}}/>);
  expect(html).toContain('data-depth="8"');expect(html).toContain('0 0 800 300');expect(html).toContain('left:93.75%');expect(html).toContain('ROOM 7');
  expect(worldDepth({})).toBe(6);expect(worldDepth(run)).toBe(8);expect(worldDepth({worldVersion:2})).toBe(8);
  expect(renderToStaticMarkup(<GambitJourney run={{...run,worldVersion:2}} map={map} language="en" onChoose={()=>{}}/>)).toContain('Variable routes');
 });
 it('matches the native market discount and reuses themed backgrounds',()=>{
  expect(isBlackMarket({phase:'shop',path:['blackmarket']})).toBe(true);
  expect(isBlackMarket({phase:'route',path:['blackmarket']})).toBe(false);
  expect(worldCardPrice(50,'rare',true)).toBe(40);expect(worldCardPrice(70,'legendary',true)).toBe(60);expect(worldCardPrice(25,'common',true)).toBe(25);
  expect(roomSceneUrl(1,'event',0,false,'forge')).toContain('lava-cavern');expect(roomSceneUrl(1,'event',0,false,'cache')).toContain('treasure-hoard');
 });
});
