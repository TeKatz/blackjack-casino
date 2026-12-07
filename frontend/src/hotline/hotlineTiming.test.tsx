import {describe,it,expect} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {HotlineBoot} from './HotlineBoot';
import {BOOT_DURATION,bootStages,bootStageAt,appDelays,appLaunchDelay,appLaunchText} from './hotlineTiming';
describe('ASTER simulated startup',()=>{
 it('runs ordered stages and finishes before the desktop is mounted',()=>{
  expect(bootStageAt(0)).toBe(bootStages[0]);
  expect(bootStageAt(1419).progress).toBe(19);
  expect(bootStageAt(BOOT_DURATION).progress).toBe(100);
  expect(bootStages.every((s,i)=>i===0||s.at>bootStages[i-1].at&&s.progress>bootStages[i-1].progress)).toBe(true);
  expect(BOOT_DURATION).toBeGreaterThan(bootStages.at(-1)!.at);
 });
 it('assigns short utility and longer network application delays',()=>{
  expect(new Set(Object.values(appDelays)).size).toBe(16);
  expect(appLaunchDelay('calculator')).toBeLessThan(appLaunchDelay('paint'));
  expect(appLaunchDelay('paint')).toBeLessThan(appLaunchDelay('catalog'));
  expect(appLaunchDelay('notes')).toBeLessThan(appLaunchDelay('mail'));
  expect(appLaunchText('catalog','de')).toContain('Vorfall');
 });
 it('shows a localized startup screen and progress indicator',()=>{
  const html=renderToStaticMarkup(<HotlineBoot language="de" onComplete={()=>{}} onCancel={()=>{}}/>);
  expect(html).toContain('Systemprüfung');expect(html).toContain('role="progressbar"');expect(html).toContain('Abbrechen');
 });
});
