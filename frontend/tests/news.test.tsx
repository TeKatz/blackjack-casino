import {describe,expect,it} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {ModernNews} from '../src/lobby/ModernNews';
import {fallbackLobby,isLobbySnapshot} from '../src/lobby/lobbyBridge';

describe('offline player news',()=>{
  const entries=fallbackLobby.news??[];
  it('validates bilingual native news and startup flag separately from preview status',()=>{
    const native={...fallbackLobby,nativePreview:true,showStartupNews:true,
      newsReleaseSpecific:true,installedVersion:'0.8.3-dev.123'};
    expect(isLobbySnapshot(native)).toBe(true);
    expect(isLobbySnapshot({...native,showStartupNews:'true'})).toBe(false);
    expect(isLobbySnapshot({...native,newsReleaseSpecific:'true'})).toBe(false);
    expect(isLobbySnapshot({...native,news:[{...entries[0],accent:'javascript:invalid'}]}))
      .toBe(false);
    expect(isLobbySnapshot({...native,news:[{...entries[0],description:'x'.repeat(281)}]}))
      .toBe(false);
    expect(isLobbySnapshot({...native,news:Array(25).fill(entries[0])})).toBe(false);
  });
  it('groups larger bilingual feeds in editorial order',()=>{
    const notes=[{...entries[0],category:'maintenance' as const},
      {...entries[1],category:'fix' as const},
      {...entries[2],category:'feature' as const},
      {...entries[0],category:'performance' as const}];
    expect(isLobbySnapshot({...fallbackLobby,news:Array(24).fill(notes[0])})).toBe(true);
    const html=renderToStaticMarkup(<ModernNews entries={notes} installedVersion="1.0"
      releaseSpecific={true} language="de" motionEnabled={false} onClose={()=>{}}/>);
    const markers=['data-category="feature"','data-category="fix"','data-category="performance"','data-category="maintenance"'];
    expect(markers.every(m=>html.includes(m))).toBe(true);
    expect(markers.map(m=>html.indexOf(m))).toEqual(markers.map(m=>html.indexOf(m)).sort((a,b)=>a-b));
    expect(html).toContain('Leistung &amp; Stabilität');
    expect(html).toContain('Fehlerbehebungen');
  });
  it('renders friendly German text with edition and a visible close action',()=>{
    const html=renderToStaticMarkup(<ModernNews entries={entries}
      installedVersion="0.8.3-dev.123" releaseSpecific={true}
      language="de" motionEnabled={true} onClose={()=>{}}/>);
    expect(html).toContain('Neu im Casino');
    expect(html).toContain('NEU IN DIESEM UPDATE');
    expect(html).toContain('Vier Rubbellos-Editionen');
    expect(html).toContain('0.8.3-dev.123');
    expect(html).toContain('ZUM CASINO');
    expect(html).not.toContain('src/foo.tsx');
    expect(html).toContain('casino-news-editorial');
  });
  it('shows release-independent highlights without suggesting this exact version changed',()=>{
    const html=renderToStaticMarkup(<ModernNews entries={entries}
      installedVersion="Preview" releaseSpecific={false}
      language="en" motionEnabled={false} onClose={()=>{}}/>);
    expect(html).toContain('CASINO HIGHLIGHTS');
    expect(html).toContain('What’s new');
    expect(html).toContain('ENTER CASINO');
    expect(html).toContain('data-motion="off"');
  });
});
