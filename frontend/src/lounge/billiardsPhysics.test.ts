import {describe,it,expect} from 'vitest';
import {aimTrace,clampSpin,HEIGHT,identity,MAX_SPEED,rack,respot,RADIUS,shot,step,STEP,WIDTH} from './billiardsPhysics';
import type {Ball,Table} from './billiardsPhysics';
import {newMatch,beginStroke,noteImpact,finishStroke,legalTargets,moveCue,planAi} from './billiardsRules';
import {blankCareer,recordTrick,recordMatchStroke,trickCount,prestigeCount,mergeFacts} from './billiardsCareer';
import {trickLayout,trickMatch,trickSuccess} from './billiardsTricks';
const ball=(id:number,x:number,y:number,vx=0,vy=0):Ball=>({id,x,y,vx,vy,angle:0,potted:false,rollX:vx,rollY:vy,side:0,orientation:identity()});
const state=(balls:Ball[]):Table=>({balls,shots:0,scratches:0,moving:balls.some(b=>b.vx!==0||b.vy!==0),needsCue:false});
describe('Midnight Billiards physics',()=>{
 it('racks sixteen separated balls and transfers a fast head-on impulse without passing through',()=>{
  const r=rack();expect(r.balls).toHaveLength(16);expect(new Set(r.balls.map(b=>b.id)).size).toBe(16);
  expect(r.balls[5].id).toBe(8);expect(r.balls[11].id).toBeLessThan(8);expect(r.balls[15].id).toBeGreaterThan(8);
  for(let i=0;i<r.balls.length;i++)for(let j=i+1;j<r.balls.length;j++)expect(Math.hypot(r.balls[i].x-r.balls[j].x,r.balls[i].y-r.balls[j].y)).toBeGreaterThanOrEqual(2*RADIUS);
  const a=ball(0,100,250,MAX_SPEED),b=ball(1,126,250),t=state([a,b]);
  step(t);expect(a.x).toBeLessThan(b.x);expect(b.vx).toBeGreaterThan(1500);expect(a.vx).toBeLessThan(100);
 });
 it('reflects from a cushion, captures a pocket, and respots a scratched cue ball only when stopped',()=>{
  const a=ball(0,250,RADIUS+1,0,-500),t=state([a]);step(t);expect(a.vy).toBeGreaterThan(0);
  const p=ball(0,WIDTH/2,23,0,-1000),s=state([p]);step(s);expect(p.potted).toBe(true);expect(s.scratches).toBe(1);expect(s.needsCue).toBe(true);expect(respot(s)).toBe(true);expect(p.potted).toBe(false);expect(s.needsCue).toBe(false);
 });
 it('predicts first ball contact and a real break settles with finite, bounded balls',()=>{
  const t=rack(),a=aimTrace(t,0);expect(a?.object?.id).toBe(1);expect(a?.x).toBeCloseTo(WIDTH*.73-2*RADIUS,3);
  expect(shot(t,0,1)).toBe(true);expect(shot(t,0,1)).toBe(false);
  for(let i=0;i<240*50&&t.moving;i++)step(t,STEP);
  expect(t.moving).toBe(false);
  for(const b of t.balls){expect(Number.isFinite(b.x+b.y+b.vx+b.vy)).toBe(true);if(!b.potted){expect(b.x).toBeGreaterThanOrEqual(0);expect(b.x).toBeLessThanOrEqual(WIDTH);expect(b.y).toBeGreaterThanOrEqual(0);expect(b.y).toBeLessThanOrEqual(HEIGHT);}}
 });
 it('transfers follow and draw through cloth friction after the same head-on hit, and normalizes orientation',()=>{
  const results=[.8,-.8].map(y=>{
   const a=ball(0,250,250),b=ball(1,300,250),table=state([a,b]);
   expect(shot(table,0,.5,{x:0,y})).toBe(true);
   for(let i=0;i<120;i++)step(table);
   expect(Math.hypot(...a.orientation)).toBeCloseTo(1,6);
   return a.vx;
  });
  expect(results[0]).toBeGreaterThan(30);expect(results[1]).toBeLessThan(-30);
 });
 it('changes the cushion rebound with side spin and reports real impact speed',()=>{
  const hits:number[]=[],a=ball(0,250,RADIUS+1,0,-500),b=ball(0,250,RADIUS+1,0,-500);
  a.side=500;b.side=-500;
  step(state([a]),STEP,e=>hits.push(e.speed));step(state([b]));
  expect(a.vx*b.vx).toBeLessThan(0);expect(hits[0]).toBeCloseTo(500);
  expect(Math.hypot(...Object.values(clampSpin(1,1)))).toBeCloseTo(.82);
 });
 it('enforces rotation, scratch ball-in-hand and legal nine-ball victory',()=>{
  const m=newMatch('nine','local');expect(m.table.balls).toHaveLength(10);expect(legalTargets(m)).toEqual([1]);m.breaking=false;
  const foul=beginStroke(m,null);noteImpact(foul,{kind:'ball',id:0,otherId:2,x:0,y:0,speed:300});finishStroke(m,foul);
  expect(m.turn).toBe(1);expect(m.ballInHand).toBe(true);expect(moveCue(m,100,100)).toBe(true);
  const win=beginStroke(m,null);noteImpact(win,{kind:'ball',id:1,otherId:0,x:0,y:0,speed:300});noteImpact(win,{kind:'pocket',id:9,x:0,y:0,speed:200});finishStroke(m,win);expect(m.winner).toBe(1);
 });
 it('requires a called black pocket and creates legal AI aim on an unobstructed ball',()=>{
  const m=newMatch('eight','ai','expert');m.breaking=false;m.groups=['solids','stripes'];for(const b of m.table.balls)if(b.id>=1&&b.id<=7)b.potted=true;
  const stroke=beginStroke(m,1);expect(stroke.legal).toEqual([8]);noteImpact(stroke,{kind:'ball',id:0,otherId:8,x:0,y:0,speed:300});noteImpact(stroke,{kind:'pocket',id:8,x:0,y:0,speed:200});finishStroke(m,stroke);expect(m.winner).toBe(1);
  const ai=newMatch('nine','ai','expert');ai.breaking=false;ai.table.balls[0].x=250;ai.table.balls[0].y=250;
  for(const b of ai.table.balls)if(b.id>1)b.potted=true;
  const plan=planAi(ai,()=>.5);expect(Number.isFinite(plan.angle)).toBe(true);expect(aimTrace(ai.table,plan.angle)?.object?.id).toBe(1);
 });
 it('opens both games after a legal non-potting break and preserves the physical table',()=>{
  for(const mode of ['eight','nine'] as const){
   const m=newMatch(mode,'local'),original=m.table;
   const stroke=beginStroke(m,null);
   noteImpact(stroke,{kind:'ball',id:0,otherId:mode==='eight'?3:1,x:730,y:250,speed:500});
   finishStroke(m,stroke);
   expect(m.table).toBe(original);expect(m.breaking).toBe(false);expect(m.turn).toBe(1);
   expect(m.ballInHand).toBe(false);expect(m.fouls).toEqual([0,0]);
   // Missing the group in ordinary play still remains a foul.
   const miss=beginStroke(m,null);finishStroke(m,miss);expect(m.ballInHand).toBe(true);
  }
  const m=newMatch('nine','local'),original=m.table,invalid=beginStroke(m,null);
  noteImpact(invalid,{kind:'ball',id:0,otherId:2,x:730,y:250,speed:500});
  finishStroke(m,invalid);expect(m.table).toBe(original);expect(m.breaking).toBe(false);expect(m.turn).toBe(1);expect(m.ballInHand).toBe(true);
 });
 it('completes actual full-power breaks without entering a rerack loop',()=>{
  for(const mode of ['eight','nine'] as const){
   const m=newMatch(mode,'local'),original=m.table,record=beginStroke(m,null);
   expect(shot(original,0,1)).toBe(true);
   for(let i=0;i<240*50&&original.moving;i++)step(original,STEP,e=>noteImpact(record,e));
   expect(original.moving).toBe(false);expect(record.first).toBe(1);
   finishStroke(m,record);
   expect(m.table).toBe(original);expect(m.breaking).toBe(false);expect(m.turns).toBe(1);
  }
 });
 it('solves all fifty prestige layouts through the real physics and preserves old clears',()=>{
  const angles=[-2.4864462400018965,-0.935590585296146,-0.8030936987599486,2.2538045920486525,1.7969073135123892,0.5138652273499165,-1.7358860581560667,-1.482467560651158,-0.42162228294462195,2.7706347675907836,2.2128547842228463,1.593232549115107,-1.4563261422874794,-0.13600397310902548,-1.6696088375406217,-2.8352366407759546,1.0951153820080435,1.8691700545057988,-1.5900674841744789,-1.3491995372050747,-1.090606758290241,2.764018629102338,2.217857665548698,1.4624411885489816,-1.6328237276277275,-2.0267605364391312,-1.5886974319742186,1.6705490541161803,2.262786033818534,0.07427787636034655,-1.8728167474928479,-1.1585868609267844,-1.9911780554393683,1.336962574713048,-1.1703170168717958,1.416520955630348,-2.109176062124409,2.30419979662101,0.8426474026128002,-2.3358773845185126,2.0344050831502596,0.7013843001939088,-2.4102869884975555,-1.0279169739763305,-0.774012819785817,2.4290140567493554,1.6549817027828029,0.7588758426333948,-2.1602053172876725,-2.000980020806421];
  const powers=[0.3,0.3,0.3,0.3,0.3,0.3,0.3,0.3,0.3,0.3,0.3,0.3,0.3,0.3,0.3,0.42,0.3,0.3,0.3,0.3,0.45,0.45,0.45,0.45,0.45,0.45,0.45,0.45,0.45,0.45,0.72,0.72,0.72,0.72,0.72,0.72,0.72,0.88,0.88,1,0.32,0.62,0.32,0.32,0.32,0.62,0.32,0.42,0.42,0.32];
  // Previously earned clears are still earned, but must be replayed for prestige.
  const legacy=blankCareer();legacy.facts=mergeFacts(legacy.facts,{'trick-mask':2**24-1});
  expect(trickCount(legacy.facts)).toBe(24);expect(prestigeCount(legacy.facts)).toBe(0);
  expect(trickCount(recordTrick(legacy,0).facts)).toBe(24);expect(prestigeCount(recordTrick(legacy,0).facts)).toBe(1);
  let c=blankCareer();
  for(let i=0;i<50;i++){
   const layout=trickLayout(i),match=trickMatch(layout);
   expect(match.table.balls.some(b=>b.id===layout.target&&!b.potted)).toBe(true);
   for(const a of match.table.balls)for(const b of match.table.balls)if(a.id!==b.id)expect(Math.hypot(a.x-b.x,a.y-b.y)).toBeGreaterThan(2*RADIUS);
   const record=beginStroke(match,null);
   expect(shot(match.table,angles[i],powers[i],{x:0,y:i>=40?(i%2===0?-.72:.72):0})).toBe(true);
   for(let j=0;j<240*50&&match.table.moving;j++)step(match.table,STEP,e=>noteImpact(record,e));
   expect(match.table.moving,`layout ${i+1} settles`).toBe(false);
   expect(trickSuccess(layout,match,record),`layout ${i+1} solution`).toBe(true);
   c=recordTrick(c,i);
  }
  expect(trickCount(c.facts)).toBe(50);expect(prestigeCount(c.facts)).toBe(50);expect(recordTrick(c,49)).toBe(c);
 },15000);
 it('counts completed AI matches and shot receipts once',()=>{
  const m=newMatch('nine','ai','club'),record=beginStroke(m,null);
  m.breaking=false;noteImpact(record,{kind:'ball',id:0,otherId:1,x:0,y:0,speed:400});noteImpact(record,{kind:'pocket',id:9,x:500,y:0,speed:200});
  finishStroke(m,record);
  const c=recordMatchStroke(blankCareer(),m,record,0);
  expect(c.facts.matches).toBe(1);expect(c.facts['club-wins']).toBe(1);expect(c.facts['nine-wins']).toBe(1);expect(c.facts.shots).toBe(1);
  expect(recordMatchStroke(c,m,record,0)).toBe(c);
 });
});
