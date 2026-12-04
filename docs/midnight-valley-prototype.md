# Midnight Valley — Living Farm foundation

A self-contained offline farming sandbox accessible from Relaxed games. The previous isometric renderer is replaced by original 16-pixel top-down tile and sprite art, rendered into a low-resolution Canvas and enlarged by integer 2–5x CSS pixel scaling. All artwork is generated locally by code; no downloaded tilesets, sprites, textures or models are used. The lobby preview uses the same renderer.

- WASD moves the four-direction farmer; house, pond, fence, tree trunks and map edges block movement.
- Select a tool and click a bed: five crop species, stages 0–4, 20 beds.
- Next morning advances watered crops one stage; rain waters planted beds.
- Time slider previews lighting, rain toggle previews weather. Camera zoom, follow mode and arrow-key free camera.
- Motion setting suppresses decorative motion. English/German interface.
- Camera and picking share the same logical pixel projection, with bounded camera offsets.
- The visual prototype is superseded by the persistent Living Farm foundation below. No casino rewards or NPC systems yet.

Vitest covers simulation, projection, picking, camera bounds and direction selection. Packaged Windows visual acceptance remains a manual playtest.

## In-game Asset Lab

The Asset Lab button opens a local editing panel. Existing slots (terrain, farmhouse, tree, fence, crop growth stages, and all four farmer idle/walk directions) can be copied into an editable pixel asset. New decorative props can be created with a custom size, drawn with a brush/eraser, imported from PNG, or imported as a sheet of equal-sized frames in row-major order. Frame duplication/deletion, FPS, anchor position and animation preview are available. Placement and removal use map clicks in explicit placement mode. Decorative props are walk-through by default and can have custom collision rectangles. Farming rules are unchanged.

Edits are visible immediately and are saved to the local WebView/browser storage when possible. Storage failures are reported; exporting a backup before closing is recommended. The JSON export contains the complete versioned workspace, exact RGBA pixels, animation metadata, anchors and placements. It is a standalone file; no GitHub credentials or network requests to GitHub are used. Importing a workspace adds assets and placements; local matching IDs and occupied tiles win unless overwrite is explicitly enabled. The reset action restores the packaged approved artwork, which is loaded through the existing canonical asset alias system. Local edits are persisted as a delta over approved artwork; new and unedited approved assets appear automatically after an update. Local edits and explicit deletions retain priority. Legacy full snapshots are migrated additively.

Approved workspace source: `src/BlackjackCasino.Assets/Valley/approved.json`. A reviewed exported workspace can replace this file in one normal commit; the existing sync and release validation remain unchanged. No individual edit triggers CI. The approved workspace includes the first imported artwork batch; procedural defaults remain available as fallbacks. Version 1 limits: 96x96 pixels per frame, 16 frames per asset, 100 assets, 400 placements, 3 MB serialized workspace. Validation rejects malformed IDs, dimensions, pixel payloads and references. All imported imagery must be original or appropriately licensed before approval.

This tool is included in the experimental Valley mode, not a standalone editor. It supports visual iteration; layered editing, PNG export and native file-system persistence are not included. Native WebView2 export/download and interactive visual behavior still require manual acceptance.

### Editor window and drawing controls

The Asset Lab can be docked or opened in a dedicated local WebView2 window. The same React portal and workspace are moved between documents; closing the editor window returns it to the farm. The native host permits only the explicitly requested local editor page from a user gesture on the trusted lobby; other popup destinations, native messages and permissions remain blocked. The child window is closed with the parent route.

Drawing uses an independently scrollable pixel viewport with integer 2–32x zoom, optional grid, continuous interpolated strokes, bucket fill and color sampling. Single-frame edited tree sprites retain automatic wind movement with an anchored lower trunk, including existing saved edits. Explicit multi-frame tree animations replace automatic wind; reduced motion still suppresses world animation. The preview uses the same wind renderer. Manual Windows acceptance of docking, re-docking and drawing is required.

### Collision editing and batch interoperability

Collision mode adds up to 16 axis-aligned rectangles per asset by dragging directly on the pixel canvas. Rectangles can be removed, disabled entirely or reset to the built-in footprint. All animation frames share the geometry. A separate world overlay displays the effective collision rectangles; the farmer has a fixed movement radius. Terrain, crops, built-in scenery and placed props support the same geometry contract. The player character's own collision radius is not an art parameter. If an edit encloses the farmer, the simulation tries to move it to the nearest free tile center; if none exists a warning is shown.

The version 1 JSON format is backward compatible: missing collision metadata inherits a built-in footprint, an empty array makes the asset passable, and explicit rectangles use sprite-local pixels (before applying its anchor). The editor and runtime both validate the same data. Legacy local snapshots are merged conservatively by ID; prior snapshots cannot distinguish untouched from changed overrides. New local drafts save only edits and deletions relative to the approved package. The asset catalog is searchable, with approved and imported graphics immediately editable.

See [batch asset format and compiler](development/valley-asset-batches.md) for the production contract. No per-sprite code changes or commits are needed for compatible assets. Manual Windows acceptance of collision editing and batch imports remains required.

## Living Farm Foundation (0.4)

The farm has a versioned native C# simulation independent of the casino economy. The former session-only controls are replaced with a world-first HUD and a 10-slot hotbar. Inventory opens with I, selection uses 1–0 or the inventory grid; WASD moves the farmer. Click a nearby tile to interact with the selected item. Hands collect ripe crops and forage. The hoe tills grass or clears an empty bed; the watering can waters tilled soil. Trees take three axe hits, rocks two pickaxe hits. Resources and storage objects are sent as world state and use the same editable artwork and collision registry as scenery.

- Clock: every ten active real seconds advances ten game minutes. Inventory, Asset Lab, and hidden windows pause clock requests; no offline time simulation. Midnight advances the day, grows watered crops, resets watering, and never causes collapse. Rain occurs every fifth day and waters planted beds. Night changes the lighting and adds fireflies. No night-specific NPC or fishing system yet.
- Energy: 100 maximum; hoe 2, water 1, axe/pick 3. Rest anywhere restores up to 25 and advances 30 minutes. Food replenishes energy, walking and collecting do not consume it. Optional sleep near the farmhouse advances to the next 08:00 and restores energy; no forced sleep.
- Inventory: 12 starting slots; 24/36/48 upgrades cost wood and stone. Stackable items hold up to 999; tools occupy one slot. Sorting, stack transfer to 24-slot chests, chest crafting and moving empty chests are supported. Harvest returns a crop and a seed; a temporary wood-for-seeds exchange provides all five crop kinds until shops exist. Growth requires 4/6/8/5/7 watered days respectively. A full inventory rejects the entire action, including resource/energy changes.
- Persistence: the native host saves `midnight-valley.json` atomically in the active native profile directory before acknowledging every committed command. Position is captured on actions, periodic clock checkpoints and lobby exit. A revision and session token prevent duplicate application; malformed or oversized existing saves are not overwritten. The farm file is independent of the Asset Lab's local draft and existing casino profile data. The general casino profile export/import does not yet include this separate farm file.
- Developer mode: preserves all approved and local artwork, collision authoring, import/export and pop-out editor. Atmosphere sliders are a non-persistent preview. Resource sprites and inventory icons are added as editable original pixel slots. The editor's decorative placements remain separate from player-owned storage and resource state.
- Scope: the existing 18×18 map is retained for compatibility with the current artwork placement contract. The World Expansion section below supersedes the original single-map restriction. NPC schedules, commerce, fishing, insects, seasons, a full recipe system, equipment upgrades, drag-and-drop inventory rearrangement and global progression are later updates. No external artwork is used.

The Core has focused rule tests; the native smoke covers opening the saved farm, rest, inventory, editor geometry and reopening. Actual packaged Windows playtesting remains required.

## World Expansion (0.5)

The world is now a native map catalog with five connected areas: the original farm (18×18), Moonbrook village (32×24), Moonwood trail and lake (36×28), farmhouse and general store interiors (14×12 each). The farm's original coordinate system and artwork slots are retained. The renderer consumes the native terrain, static scenery and portal definitions and clips terrain drawing to the viewport. Travel requires an explicit nearby portal interaction (E or click); destination, arrival coordinates and store hours are validated in Core. The store is open 08:00–18:00; exit is always possible. The interiors are sheltered from rain and outdoor lighting. The clock, backpack, energy and farm growth are shared across areas. Harvestable resources in the village and forest have area-scoped state and normal regrowth. Tilling and player chests remain farm-only. Shop purchases and villagers are not yet implemented.

The existing schema-1 save gains an additive worldVersion field and stable area IDs. Old saves default to farm, are validated, expanded once, backed up as `midnight-valley.pre-world-expansion.json`, and atomically saved before acknowledgement; existing inventory, plots, chests, resources, energy and time are retained. The current area and arrival position are persisted on travel. Art packages still use schema 1 with optional placement area; old packages remain valid. New buildings, furniture, lamps, signs and interior tiles have editable fallback artwork. Asset Lab uses the current gameplay area, with the clock paused while editing; linked portals remain usable for changing areas. The 100-asset, 400-placement and 3 MB limits are unchanged. No external artwork was introduced.

Tests cover save migration, linked portals, opening hours, independent resource state, rectangular camera bounds and area-specific asset roundtrips. Windows visual and movement acceptance remains manual.
