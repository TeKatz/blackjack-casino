import {describe,it,expect} from 'vitest';
import {createMachine,launch,step,STEP,IDLE,MAX_SPEED,TABLES} from './pinballPhysics';
describe('Midnight Pinball mechanical prototype',()=>{
 it('launches into the main field and returns after a drain across the power range',()=>{
  for(const power of [0,.5,1]){
   const m=createMachine();expect(launch(m,power)).toBe(true);let entered=false;
   for(let i=0;i<480*35&&!m.ready;i++){step(m);if(m.ball.x<510&&!m.ready)entered=true;expect(Math.hypot(m.ball.vx,m.ball.vy)).toBeLessThanOrEqual(MAX_SPEED+.001);}
   expect(entered).toBe(true);expect(m.ready).toBe(true);expect(m.drains).toBe(1);expect(m.score).toBeGreaterThan(0);
  }
  for(const power of [0,.25,.5,.75,1]){
   const m=createMachine(0,'overdrive');expect(launch(m,power)).toBe(true);let entered=false;
   for(let i=0;i<480*90&&!m.ready;i++){step(m);if(!m.ready&&m.ball.x<m.table.shooter.x-55)entered=true;}
   expect(entered).toBe(true);expect(m.ready).toBe(true);expect(m.score).toBeGreaterThan(0);
  }
 },15000);
 it('injects energy at a bumper and transfers a moving flipper contact impulse',()=>{
  const m=createMachine();m.ready=false;Object.assign(m.ball,{x:272,y:350,vx:0,vy:450});
  for(let i=0;i<80;i++)step(m);expect(m.score).toBeGreaterThanOrEqual(100);expect(m.ball.vy).toBeLessThan(-100);
  const f=createMachine();f.ready=false;Object.assign(f.ball,{x:246,y:851,vx:0,vy:40});let contacts=0,min=0;
  for(let i=0;i<70;i++){step(f,{left:true,right:false,launch:false},STEP,e=>{if(e.kind==='flipper')contacts++;});min=Math.min(min,f.ball.vy);}
  expect(contacts).toBeGreaterThan(0);expect(min).toBeLessThan(-100);expect(f.flippers[0].angle).toBeCloseTo(f.flippers[0].raised);
 });
 it('continues down both Overdrive inlanes without a hinge collision lip',()=>{
  const table=TABLES.overdrive;
  for(const [i,f] of table.flippers.entries()){
   const rail=table.walls.find(w=>w.bx===f.x&&w.by===f.y);
   expect(rail).toBeDefined();if(!rail)throw Error('Missing inlane');
   expect(rail.r).toBe(f.r);
   const length=Math.hypot(rail.bx-rail.ax,rail.by-rail.ay),tx=(rail.bx-rail.ax)/length,ty=(rail.by-rail.ay)/length;
   expect(tx).toBeCloseTo(Math.cos(f.rest),6);expect(ty).toBeCloseTo(Math.sin(f.rest),6);
   const m=createMachine(0,'overdrive'),nx=i===0?ty:-ty,ny=i===0?-tx:tx;
   m.ready=false;Object.assign(m.ball,{x:f.x-tx*55+nx*(11+f.r+.1),y:f.y-ty*55+ny*(11+f.r+.1),vx:tx*270,vy:ty*270});
   let crossed=false;
   for(let j=0;j<480&&!m.ready;j++){step(m);if((m.ball.x-f.x)*tx>30)crossed=true;}
   expect(crossed).toBe(true);
  }
 });
 it('charges on hold, launches on release and leaves a real drain gap',()=>{
  const m=createMachine();for(let i=0;i<240;i++)step(m,{...IDLE,launch:true});expect(m.ready).toBe(true);expect(m.charge).toBeCloseTo(.475);
  step(m);expect(m.ready).toBe(false);expect(m.ball.vy).toBeLessThan(-1000);
  const d=createMachine();d.ready=false;Object.assign(d.ball,{x:300,y:810,vx:0,vy:350});
  for(let i=0;i<1440&&!d.ready;i++)step(d);expect(d.ready).toBe(true);expect(d.drains).toBe(1);
 });
});
