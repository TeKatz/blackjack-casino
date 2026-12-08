import {describe,it,expect} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {calcKey,initialCalc,Inbox,Paint,CompanyWallpaper} from './HotlinePrograms';
import {initialStory} from './hotlineStory';
const press=(keys:string[])=>keys.reduce(calcKey,initialCalc).display;
describe('ASTER workstation utilities',()=>{
 it('calculates basic operations and handles invalid division',()=>{
  expect(press(['1','2','+','3','='])).toBe('15');
  expect(press(['8','÷','2','×','3','='])).toBe('12');
  expect(press(['7','÷','0','='])).toBe('Error');
  expect(press(['1','.','5','×','2','='])).toBe('3');
 });
 it('renders the original corporate mark and interactive program controls',()=>{
  expect(renderToStaticMarkup(<CompanyWallpaper/>)).toContain('RESPONSE SERVICES');
  const mail=renderToStaticMarkup(<Inbox language="de" story={initialStory()} dispatch={()=>{}}/>);
  expect(mail).toContain('Willkommen bei ASTER');expect(mail).toContain('Archivieren');
  const paint=renderToStaticMarkup(<Paint language="en"/>);
  expect(paint).toContain('Drawing canvas');expect(paint).toContain('Undo');
 });
});
