import {describe,expect,it} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {ReelStage} from '../src/nineLives/ReelStage';
import {ReelTile} from '../src/nineLives/ReelTile';
import {CabinetOrnaments} from '../src/nineLives/CabinetOrnaments';
import {symbols} from '../src/nineLives/bridge';
import type {NineLivesSpin,NineLivesSymbol} from '../src/nineLives/bridge';

const grid:NineLivesSymbol[]=['BlackCat','Yarn','Fishbone','WhiteCat','Bonus','Bell','Fishbone','TabbyCat','Wild'];
const spin:NineLivesSpin={id:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',bet:'1',stake:'1',bankrollBefore:'100',bankrollAfter:'99',grid:[...grid],winningLines:[],winningCells:[],pounceWildCell:null,bonusCount:1,bonusSpinsAwarded:0,bonusSpinsRemaining:0,isBonusSpin:false,fullGridFrenzy:false,payout:'0',net:'-1',totalMultiplier:0,playerXp:0,seasonXp:0,levelUp:false};
const props={displayGrid:grid,result:spin,activeWin:false,speed:'normal' as const,reducedMotion:false,onStop:()=>{}};
describe('Nine Lives uniform reel material',()=>{
 it('uses identical markup and original artwork for every symbol in either phase',()=>{
  for(const symbol of symbols){
   const idle=renderToStaticMarkup(<ReelTile symbol={symbol} className="nine-cell"/>);
   const moving=renderToStaticMarkup(<ReelTile symbol={symbol} className="nine-tape-tile"/>);
   expect(moving.replace('nine-tape-tile','nine-cell')).toBe(idle);
   expect(idle).toContain('data-reel-surface="velvet"');
   expect(idle).toContain('class="nine-symbol-wrap"');
   expect(idle).not.toContain('<svg');
  }
 });
 it('renders the same template in the real settled grid and spinning strip',()=>{
  const idle=renderToStaticMarkup(<ReelStage {...props} spinning={[]}/>);
  const moving=renderToStaticMarkup(<ReelStage {...props} spinning={[0,1,2]}/>);
  expect(idle.match(/data-reel-surface="velvet"/g)).toHaveLength(9);
  expect(moving.match(/nine-tape-tile nine-reel-tile/g)).toHaveLength(63);
  expect(moving.match(/data-reel-surface="velvet"/g)).toHaveLength(72);
  for(const html of [idle,moving]){
   expect(html).not.toContain('nine-galaxy');
   expect(html).not.toContain('<svg');
  }
  expect(renderToStaticMarkup(<CabinetOrnaments/>).match(/<svg/g)).toHaveLength(2);
 });
});
