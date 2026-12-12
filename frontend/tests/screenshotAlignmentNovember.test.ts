import {describe,expect,it} from 'vitest';
import {actArcadeRun,angularDistance,BLADE_HIT_ARC,BLADE_IMPACT_ANGLE,createArcadeRun} from '../src/lobby/arcadeEngine';
import type {BladeRun} from '../src/lobby/arcadeEngine';
import {BLADE_PENETRATION,BLADE_RIM_RADIUS,bladePaintedTip} from '../src/lobby/bladeGeometry';


describe('Blade Timing: aiming and collision geometry',()=>{
 it('the aiming reticle projects the very same painted tip as a newly placed knife',()=>{
  const cx=480,cy=236;
  const aiming=bladePaintedTip(cx,cy,BLADE_IMPACT_ANGLE);
  expect(aiming.x).toBeCloseTo(cx-BLADE_RIM_RADIUS+BLADE_PENETRATION,8);
  expect(aiming.y).toBeCloseTo(cy,8);
  for(const rotation of [-2.9,-1.5,0,.4,2.8]){
   const run=createArcadeRun('blade-timing',123) as BladeRun;
   run.rotation=rotation;
   run.blades=[];
   expect(actArcadeRun(run)).toBe('score');
   const renderedAngle=run.blades[0]+run.rotation;
   const landed=bladePaintedTip(cx,cy,renderedAngle);
   expect(landed.x).toBeCloseTo(aiming.x,8);
   expect(landed.y).toBeCloseTo(aiming.y,8);
   expect(angularDistance(renderedAngle,BLADE_IMPACT_ANGLE)).toBeLessThan(BLADE_HIT_ARC);
   // Existing engine collision criterion is intentionally unchanged.
   run.over=false;
   expect(actArcadeRun(run)).toBe('fail');
  }
 });
});
