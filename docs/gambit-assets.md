# Midnight Gambit asset inventory

Original OpenDuelyst graphics (Counterplay Games), CC0 1.0, pinned source commit `df697549cad25dae6f7a2a863989e2e380841a5b`: https://github.com/open-duelyst/duelyst/tree/df697549cad25dae6f7a2a863989e2e380841a5b/app/resources . The 34 original PNG atlases are copied without recompression; matching upstream plist metadata is converted to JSON, retaining frame rectangle, source size, trim and rotation. Each metadata file records its original source path and Git blob hash. No branding is imported. The three scene backgrounds and foreground layers are the original 2x versions of maps 0, 2 and 4 (foreground_001). The full CC0 license is included in the shipped asset mapping.

Canonical files are in `src/BlackjackCasino.Assets/Gambit/` and synchronized by the existing frontend pipeline. No runtime network requests are needed. Uploaded third-party archives are not included in this import.

## Dark Fantasy UI

14 CC0 vector graphics adapted from Amompharetus' [Classic Dark Fantasy RPG UI Kit](https://amompharetus.itch.io/classic-dark-fantasy-rpg-ui-kit). Source SVG geometry and palette are retained, unused gradient definitions omitted, corner pieces expressed with equivalent transforms. The 9-slice margins from the kit guide the CSS border-image rules. No original font binaries are shipped in this pass. The uploaded binary card, spell and sound archives still require a transfer into the canonical asset directory.
