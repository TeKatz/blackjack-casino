import manifest from './asset-licenses.json';

export function AssetCredits({de}:{de:boolean}) {
  const areas=[...new Set(manifest.assets.map(a=>a.area))];
  return <details className="lobby-asset-credits" data-testid="lobby-asset-credits">
    <summary>{de?'Mitwirkende & Lizenzen':'Credits & licenses'}</summary>
    <p>{de?'Vielen Dank an die Urheber der verwendeten Grafiken, Musik, Sounds und Schriftarten. Auch freiwillige CC0-Nennungen sind enthalten.':'Thanks to the creators of the artwork, music, sounds and fonts. Voluntary CC0 credits are included.'}</p>
    {areas.map(area=><section key={area}><h3>{area}</h3>{manifest.assets.filter(a=>a.area===area).map(a=><div key={a.asset+'|'+a.title} className="lobby-license-item">
      <strong>{a.title} · {a.author}</strong><p>{a.license}</p>
      <p>{de?'Quelle':'Source'}: <span className="lobby-license-url">{a.source}</span></p>
      {a.licenseUrl&&<p>{de?'Lizenz':'License'}: <span className="lobby-license-url">{a.licenseUrl}</span></p>}
      {a.changes&&<p>{de?'Änderungen / Hinweise':'Changes / notes'}: {a.changes}</p>}
    </div>)}</section>)}
    <section><h3>{de?'Software und vollständige Lizenztexte':'Software and full license texts'}</h3><p>Godot · MIT; React / React DOM / PixiJS · MIT; .NET / Windows Desktop Runtime; Microsoft WebView2 SDK.</p><p>{de?'Vollständige Hinweise: THIRD-PARTY-NOTICES.txt im Spielordner sowie Licenses/Native/ und ModernFrontend/licenses/frontend-dependencies.txt.':'Full notices: THIRD-PARTY-NOTICES.txt in the game directory plus Licenses/Native/ and ModernFrontend/licenses/frontend-dependencies.txt.'}</p></section>
  </details>;
}
