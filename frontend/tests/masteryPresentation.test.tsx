import {describe,it,expect} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {MasteryPanel} from '../src/lounge/mastery';
import type {MasterySnapshot} from '../src/lounge/mastery';

const gameIds=['sudoku','solitaire','word-search','memory','jigsaw','tales-backroom','tower-defense','minesweeper','nonograms','mahjong','chess','jewels'];
const data:MasterySnapshot={total:350,available:250,spent:100,lifetimePayout:500,exchangeRate:5,balanceVersion:1,
  games:gameIds.map((id,i)=>({id,english:id,german:id,points:i===0?350:0,level:i===0?2:1,levelStart:i===0?250:0,nextLevel:i===0?750:250}))};
const render=(snapshot:MasterySnapshot,language:'en'|'de'='en')=>renderToStaticMarkup(<MasteryPanel data={snapshot} language={language} session="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"/>);
describe('Lounge Mastery premium cabinet',()=>{
  it('renders all registered careers with individual emblems, ranks and native progress',()=>{
    const html=render(data);
    expect(html.match(/class="mastery-game-emblem"/g)).toHaveLength(12);
    expect(html.match(/<progress /g)).toHaveLength(12);
    expect(html).toContain('data-rank="novice"');
    expect(html).toContain('data-mastery-game="jewels"');
    expect(html).toContain('value="100"');
    expect(html).toContain('max="500"');
    expect(html).toContain('350');
    expect(html).toContain('$500.00');
    expect(html).toMatch(/class="mastery-claim" disabled=""/);
  });
  it('renders a new provider and German exchange controls without a fixed catalog',()=>{
    const html=render({...data,games:[...data.games,{id:'future',english:'Future',german:'Zukunft',points:0,level:1,levelStart:0,nextLevel:250}]},'de');
    expect(html.match(/class="mastery-game-emblem"/g)).toHaveLength(13);
    expect(html).toContain('Zukunft');
    expect(html).toContain('Mastery umtauschen');
    expect(html).toContain('Alles einlösen');
  });
});
