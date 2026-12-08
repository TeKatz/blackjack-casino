import {describe,it,expect} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {GambitJourney,journeyStates,type JourneyMap} from '../src/lobby/GambitJourney';
const map:JourneyMap={start:0,trail:[0],reachable:[3,4],nodes:[
 {id:0,act:1,room:1,lane:0,kind:'battle',next:[3,4]},
 {id:2,act:1,room:1,lane:2,kind:'elite',next:[4,5]},
 {id:3,act:1,room:2,lane:0,kind:'shop',next:[6]},
 {id:4,act:1,room:2,lane:1,kind:'rest',next:[6]},
 {id:5,act:1,room:2,lane:2,kind:'battle',next:[]},
 {id:6,act:1,room:3,lane:0,kind:'elite',next:[]}
]};
const run={act:1,room:1,phase:'route',path:['battle'],routes:['shop','rest']};
describe('Gambit journey map',()=>{
 it('distinguishes actual reachable choices, future branches, and abandoned lanes',()=>{
  const states=journeyStates(map,1);
  expect([...states.values()]).toEqual(['visited','locked','reachable','reachable','locked','future']);
 });
 it('renders only the reachable nodes as actionable and previews the entire graph',()=>{
  const html=renderToStaticMarkup(<GambitJourney run={run} map={map} language="en" onChoose={()=>{}}/>);
  expect((html.match(/data-node-status="reachable"/g)??[]).length).toBe(2);
  expect(html).toContain('data-node-status="locked"');expect(html).toContain('data-node-status="future"');expect(html).toContain('Merchant');expect(html).toContain('Campfire');
  expect(html).toContain('gambit-journey-edges');
 });
 it('retains the old room history during a mid-act migration',()=>{
  const html=renderToStaticMarkup(<GambitJourney run={run} map={{...map,start:1,trail:[],nodes:map.nodes.slice(2)}} language="de"/>);
  expect(html).toContain('Bereits bereist');expect(html).toContain('1. Kampf');
 });
});
