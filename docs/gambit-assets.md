# Midnight Gambit asset inventory

Original OpenDuelyst graphics (Counterplay Games), CC0 1.0, pinned source commit `df697549cad25dae6f7a2a863989e2e380841a5b`: https://github.com/open-duelyst/duelyst/tree/df697549cad25dae6f7a2a863989e2e380841a5b/app/resources . The 34 original PNG atlases are copied without recompression; matching upstream plist metadata is converted to JSON, retaining frame rectangle, source size, trim and rotation. Each metadata file records its original source path and Git blob hash. No branding is imported. The three scene backgrounds and foreground layers are the original 2x versions of maps 0, 2 and 4 (foreground_001). The full CC0 license is included in the shipped asset mapping.

Canonical files are in `src/BlackjackCasino.Assets/Gambit/` and synchronized by the existing frontend pipeline. No runtime network requests are needed. Uploaded third-party archives are not included in this import.

## Dark Fantasy UI

14 CC0 vector graphics adapted from Amompharetus' [Classic Dark Fantasy RPG UI Kit](https://amompharetus.itch.io/classic-dark-fantasy-rpg-ui-kit). Source SVG geometry and palette are retained, unused gradient definitions omitted, corner pieces expressed with equivalent transforms. The 9-slice margins from the kit guide the CSS border-image rules. No original font binaries are shipped in this pass. The uploaded binary card, spell and sound archives still require a transfer into the canonical asset directory.

## Verified second-stage originals

The manifest in `tools/gambit-asset-import.json` pins the SHA-256 of every supplied original archive or audio track. The importer accepts only matching local files or HTTPS downloads from the documented publishers, extracts only media and license notices, and creates canonical mappings and attribution. GitHub Actions can perform this import without exposing runtime network access. The card illustration component consumes only entries present in the generated catalog; missing media retains its existing fallback. The effect and sound packs are staged for subsequent runtime integration, not automatically played by the import.

## Lorc / Game-Icons

95 original SVGs from https://github.com/game-icons/icons/tree/82d948812bfe3f269ef8f731dcdb07b08160edc4/lorc, CC BY 3.0. 80 distinct fixed card motifs, plus relic and status symbols. The source graphics are unmodified; CSS applies class colors. In-game dialogs and packaged attribution identify Lorc. All previously imported artwork remains intact.

The arena uses the original background layers without independently stretching foreground fragments. Act 3 uses the original 2560×1440 battlemap7_background@2x.png from the same pinned CC0 source. The previously imported layers remain available unchanged. Backgrounds use bounded aspect-preserving placement.

## Complete scene compositions

The three arena SVGs and the separate title gate are original presentation assets in the canonical scene directory. The old CC0 parallax layers are preserved, but no longer used as standalone combat backgrounds. Champion selection uses class-specific CSS portrait panels rather than act scenery.
