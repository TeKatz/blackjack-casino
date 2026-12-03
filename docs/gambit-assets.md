# Midnight Gambit asset inventory

Original OpenDuelyst graphics (Counterplay Games), CC0 1.0, pinned source commit `df697549cad25dae6f7a2a863989e2e380841a5b`: https://github.com/open-duelyst/duelyst/tree/df697549cad25dae6f7a2a863989e2e380841a5b/app/resources . The 34 original PNG atlases are copied without recompression; matching upstream plist metadata is converted to JSON, retaining frame rectangle, source size, trim and rotation. Each metadata file records its original source path and Git blob hash. No branding is imported. The three scene backgrounds and foreground layers are the original 2x versions of maps 0, 2 and 4 (foreground_001). The full CC0 license is included in the shipped asset mapping.

Canonical files are in `src/BlackjackCasino.Assets/Gambit/` and synchronized by the existing frontend pipeline. No runtime network requests are needed. Uploaded third-party archives are not included in this import.

## Dark Fantasy UI

14 CC0 vector graphics adapted from Amompharetus' [Classic Dark Fantasy RPG UI Kit](https://amompharetus.itch.io/classic-dark-fantasy-rpg-ui-kit). Source SVG geometry and palette are retained, unused gradient definitions omitted, corner pieces expressed with equivalent transforms. The 9-slice margins from the kit guide the CSS border-image rules. No original font binaries are shipped in this pass. The uploaded binary card, spell and sound archives still require a transfer into the canonical asset directory.

## Verified second-stage originals

The manifest in `tools/gambit-asset-import.json` pins the SHA-256 of every supplied original archive or audio track. The importer accepts only matching local files or HTTPS downloads from the documented publishers, extracts only media and license notices, and creates canonical mappings and attribution. GitHub Actions can perform this import without exposing runtime network access. The generated catalog stages external media; current card illustrations deliberately use the single ability atlas, not external item images or fallback vectors. The effect and sound packs are staged for subsequent runtime integration, not automatically played by the import.

## Lorc / Game-Icons

95 original SVGs from https://github.com/game-icons/icons/tree/82d948812bfe3f269ef8f731dcdb07b08160edc4/lorc, CC BY 3.0. 80 distinct fixed card motifs, plus relic and status symbols. The source graphics are unmodified; CSS applies class colors. In-game dialogs and packaged attribution identify Lorc. All previously imported artwork remains intact.

The initial arena used original background layers, including the 2560×1440 battlemap7_background@2x.png for Act 3, from the pinned CC0 source. These previously imported layers remain available unchanged.

## Complete scene compositions

The three arena SVGs and the separate title gate are original presentation assets in the canonical scene directory. The old CC0 parallax layers are preserved, but no longer used as standalone combat backgrounds. Champion selection uses class-specific CSS portrait panels rather than act scenery.

## Selected raster upgrade (2026-12-02)

The three user-supplied CC0 packs are represented by six canonical PNGs in `Gambit/pixel-pack/`, with archive SHA-256 hashes, author credits and transformation details in `pixel-pack/credits.txt`. The 100 ability icons and 100 magic frames are packed into separate lossless atlases. All card illustrations use the ability atlas exclusively; selected HUD symbols use ability art as well. Former potion-specific mixed-pack images remain archived but are not rendered as card art. Ansimuz's four selected complete environmental compositions are used as panoramic variants for certain elite encounters and merchant, travel and rest banners. The base act scenes remain available. PixiJS loads the magic atlas independently of unit textures, with geometric effects retained when it cannot load. No original combat unit or native rules changed.

### OpenDuelyst follow-up candidates (not imported in this change)

At pinned upstream commit `df697549cad25dae6f7a2a863989e2e380841a5b`, `app/resources/icons` has 373 PNG/PLIST pairs, including 57 artifact icons; `fx` has 208 base PNG sheets and 209 PLIST metadata files; `dialogue` has 61 base portrait PNGs; `generals` 62 base portrait/splash PNGs; `boss_battles` 45 base PNGs; `card_backgrounds` 63 base PNGs; `codex` 24 chapter background JPGs with high-resolution variants. The complete battle maps need background, middleground and foreground composition rather than a single isolated layer. Relevant assets should be curated and pinned with source paths and license before importing; avoid product branding and third-party logos.

## OpenDuelyst relic and pile icon upgrade

13 original PNG atlases (10 relic effect families and 3 card/pile symbols) are vendored unchanged from the same pinned upstream commit, under `Gambit/duelyst-icons/`. `credits.json` records upstream paths, exact PNG and PLIST Git blob hashes and first-frame rectangles. Rendering uses the original colors and crops the first unrotated square frame with CSS; no external runtime downloads. All 50 relics retain their existing effect family and five tier labels. Existing card icon and magic packs, portraits, backgrounds, native rules and saves are unchanged. Existing CC0 license is shipped at `gambit/licenses/open-duelyst-CC0.txt`.

## Unified card artwork

All 80 native card IDs and their upgraded variants render the same 24-pixel-cell RPG Ability Icons atlas through `CardIllustration`. Six mixed-pack item overrides were removed, and the alchemy-related mapping was curated against the original atlas while keeping 80 distinct cells. The legacy `CardArt` export delegates to the same renderer. No SVG, cutout or external item-image fallback is permitted for the main card illustration. Hand, archive, deck, shop, reward and upgrade views share this component. Class-specific card borders and effect labels remain independent. Existing licensed archives are retained for other potential uses; no native card rules were changed.

## Potion art and centralized attribution

`pixel-pack/potion-atlas.png` is an original 192×24 transparent pixel atlas created for Midnight Gambit, eight distinct 24×24 item cells in native potion ID order. It does not derive from third-party images. The former external potion and bomb images were inspected and are monochrome non-pixel illustrations; the ability atlas contains only a subset of potion-like motifs. No new external dependency or license. All potion rendering uses the same dedicated sprite, never an effect glyph. The global dialog footer was removed; Lorc's CC BY 3.0 author, source, license and alteration notice remain in the Credits screen and packaged license file. See CC BY 3.0 section 4(b), which permits a reasonable attribution manner and credits alongside other authors.

## Story-specific Gothicvania and NPC artwork

Fifteen PNG files under `Gambit/story-art/` are selected from the user-supplied Gothicvania Town, Church, Patreon Collection, Gipsy and Fantasy NPC archives. The Ansimuz art is public domain/CC0, the merchant and kiddolink characters are CC0 according to their author pages. The central `credits.json` records each exact archive checksum, author, source member, transformation, output dimensions and SHA-256/Git blob hash. No bundled music, PSDs, sample code or higher-resolution sketches were imported. Original floor and furniture pixels are composed separately from the third-party artwork. All browser copies are produced by the existing shared-assets pipeline and no game assets are loaded from the network. The classic combat champions and boss art are unchanged.

The Astral Court panorama was corrected using the single Old Dark Castle interior source at native pixel scale (matching background color, centered window, mirrored side wall motifs). The Gipsy sheet retains all original frame dimensions and character pixels; 279 detached balloon pixels were removed across its ten dialogue frames. The canonical credits manifest records the revised dimensions, transformations and checksums.
