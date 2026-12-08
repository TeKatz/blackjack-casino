import {describe,it,expect} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {HotlineGame} from './HotlineGame';
describe('Hotline main menu',()=>{
 it('starts on the title screen, not the desktop',()=>{
 const de=renderToStaticMarkup(<HotlineGame language="de" onBack={()=>{}}/>);
 expect(de).toContain('Neue Schicht');expect(de).toContain('Fortsetzen');expect(de).toContain('disabled');expect(de).toContain('Zur Casino-Lobby');expect(de).not.toContain('mh-desktop');
 expect(renderToStaticMarkup(<HotlineGame language="en" onBack={()=>{}}/>)).toContain('New shift');
 });
});
