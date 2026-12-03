import {describe,it,expect} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {GambitArrowButton} from '../src/lobby/GambitArrowButton';
describe('Gambit navigation arrow contract',()=>{
 it('uses explicit SVG geometry for both directions and keeps native disabled semantics',()=>{
  const prev=renderToStaticMarkup(<GambitArrowButton direction="previous" label="Previous" disabled onClick={()=>{}}/>);
  const next=renderToStaticMarkup(<GambitArrowButton direction="next" label="Next" size="compact" onClick={()=>{}}/>);
  expect(prev).toContain('aria-label="Previous"');expect(prev).toContain('disabled=""');expect(prev).toContain('M15 5 8 12 15 19');
  expect(next).toContain('arrow-compact');expect(next).toContain('M9 5 16 12 9 19');expect(next).not.toContain('disabled=""');
  for(const html of [prev,next]){expect(html).toContain('viewBox="0 0 24 24"');expect(html).toContain('aria-hidden="true"');expect(html).not.toMatch(/[‹›]/);}
 });
});
