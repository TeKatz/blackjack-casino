import {describe,it,expect} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {HotlineDesktop,hotlineLobbyMode,HOTLINE_MODE_ID} from './HotlineDesktop';
import {matchesLobbyFilter} from '../lobby/lobbyTiles';
describe('Midnight Hotline prototype',()=>{
 it('exposes an enabled local lobby route',()=>{
  expect(hotlineLobbyMode('de')).toMatchObject({id:HOTLINE_MODE_ID,enabled:true,secondary:false});
  expect(matchesLobbyFilter(HOTLINE_MODE_ID,'adventure')).toBe(true);
 });
 it('renders the fictional desktop in both languages',()=>{
  const de=renderToStaticMarkup(<HotlineDesktop language="de" onBack={()=>{}}/>);
  const en=renderToStaticMarkup(<HotlineDesktop language="en" onBack={()=>{}}/>);
  expect(de).toContain('Fallakten');expect(de).toContain('Papierkorb');
  expect(en).toContain('Case files');expect(en).toContain('Recycle bin');
  expect(de).toContain('Rechner');expect(en).toContain('Calculator');expect(de).toContain('ASTER');expect(de).toContain('Paint');
  expect(de).toContain('mh-shortcut-unread');expect(de).toContain('mh-tray-unread');expect(de).toContain('mh-taskbar');expect(de).toContain('mh-wallpaper');
 });
});
