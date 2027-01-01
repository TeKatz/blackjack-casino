# Curio House – Prototype Art Pack v0.2
The Midnight Club · spätmittelalterliche Dark Mystery · überarbeitete Assets

Dieses Paket ersetzt für die erste Implementierung v0.1. Die 33 einzelnen PNGs sind direkt verwendbar: zwei 16:9 Raumansichten, separater Tresen, 15 Requisiten (6 handelbare Objekte + 9 Werkzeuge/Zustände), 12 Besucherposen (3 Personen) und 3 Kerzenframes. Alle freigestellten Bilder haben echte RGBA-Transparenz. Keine Texturen aus fremden Spielen.

## Szenen
- scenes/shop_front_dark.png: dunkle Vorderansicht mit Fenster, Eingangstür, leeren Ablagen; Besucherlayer hinter dem separaten scenes/counter_foreground_dark.png. Keine Werkzeuge oder Waren dauerhaft in Sicht. Eine Kerze ist ambient.
- scenes/workbench_left_dark.png: eigenständiger Blick auf die linke Wand desselben Raums. Der leere Tisch ist Teil der Kulisse. Werkzeuge, Buch und jeweils ausgewählte Gegenstände separat aufsetzen. Fenster-/Spiegel-/Holzdetails der Vorderansicht erscheinen rechts wieder.
- Die dunklen Backgrounds sind absichtlich niedrig beleuchtet, um Raum für dynamische Lichtinseln und echte Schatten zu lassen. Kein fertiges Licht-Mockup: sichtbare Kerzensprites allein genügen nicht.

## Assets & Verwendung
- props/seal_matrix.png, wax_blank.png, wax_stamped.png: zusammenpassende Siegel-/Wachs-Zustände; Ring, Kompass, Reliquiar, Manuskript, Kelch sind weitere handelbare Objekte.
- Werkzeuge: magnifier, ink_and_quill, polish_cloth, cleaning_brush, ledger_open/closed, coin_tray. Buchseiten bleiben absichtlich leer für dynamische lesbare EN/DE-Schrift.
- characters: hooded visitor_*, dealer_* (Händlerin), collector_* (Sammler). Beim Besucher ist der Offer-Frame ein ähnliches, nicht identisches Messingobjekt: echte Übergabe daher mit separatem Siegel animieren, Stop/Wait-Pose verwenden.
- environment/candle_*: 3 Posen eines gleichen Leuchters; Basis verankern. Spriteflamme 8–12 Bilder/s, Lichtintensität separat.
- manifest.json: geprüfte Originalabmessungen, Ausschnitte der neuen Atlanten, Pivots, Framezeiten, Beispielpositionen, Glas-Masken-Näherung und Arbeitstischpolygon. Alle Vorschlagskoordinaten beziehen sich auf die tatsächlichen 1672×941-Szenen; für responsive Viewports proportional transformieren. Masken an Originalbildern feinjustieren. Kein genereller FPS-Cap, harte Sprünge nur in animierten Umweltposen.
- PROMPTS.txt: konkrete englische aktualisierte Prompts; v1-Prompts im separaten alten Paket. Originale der neuen Sprite-Sheets werden nicht nochmals in ZIP dupliziert; einzelne PNGs sind verlustfreie Ausschnitte.

Die statischen Szenenvorschauen dienen nur der Anordnung. Das tatsächliche Rendering muss warmes bewegtes Licht mit Schattenprojektion, fallende Tropfen auf Glas sowie flüssige Kamera und Werkzeuginteraktion ergänzen. Keine künstliche 3D-Engine erforderlich.

Historische Referenzen (Inspiration, nicht als Assets eingebunden): Petrus Christus' Goldschmiedewerkstatt 1449, The Met: https://www.metmuseum.org/art/collection/search/459052 ; mittelalterlicher Siegelstempel: https://www.metmuseum.org/art/collection/search/464660 .

Erstellt mittels integrierter Bildgenerierung; v1-Einzelobjekte unverändert weiterverwendet, fünf neue Quelldateien.
