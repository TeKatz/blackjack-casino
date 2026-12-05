# Midnight Valley asset batch contract

All new art batches use the same validated workspace format as the in-game editor. No sprite-specific renderer code is needed for new props or replacements of existing slots. An exported package can be opened locally without a commit or merged into the canonical approved library after review.

## Production

1. Produce original PNG sprites or rectangular sprite sheets at native pixel resolution. Use transparent RGBA, top-down perspective, and consistent scale (16 pixels per world tile).
2. Assign stable IDs. Existing slots are `terrain-grass/path/water/soil/wet/floor/wall` (each with the terrain- prefix), `house`, `tree`, `fence`, `crop-{species}-{0..4}` (carrot, tomato, pumpkin, sunflower, cabbage), and `farmer-{up/down/left/right}-{idle/walk}`. New decorative assets use `prop-` plus 1–41 lowercase letters/digits/hyphens, beginning with a letter or digit.
3. Compile a source manifest with `python tools/compile_valley_assets.py batch-source.json --output valley-batch.json` (Pillow required only for PNG compilation). Running the command without --output validates an existing export using only the Python standard library. The in-game importer validates again.
4. Import the generated JSON in Asset Lab. A preview lists ID changes and occupied placement conflicts before applying. New IDs and free placement tiles are merged on confirmation; matching local entries win unless explicit overwrite is selected. All imported assets appear in the searchable workspace library, including unplaced sprites.
5. Approve a complete exported workspace, review origins and dimensions, validate it, and replace `src/BlackjackCasino.Assets/Valley/approved.json` in one normal commit. The existing sync and CI pipeline packages it. Never commit generated browser copies.
6. On installation, the editor combines the approved library with the local draft delta. Untouched slots update automatically and new IDs are visible; locally edited IDs remain unchanged until reset. Legacy full snapshots preserve matching local entries on initial migration.

## Source manifest example

```json
{
  "schemaVersion": 1,
  "assets": [
    {
      "id": "prop-crate",
      "png": "crate.png",
      "w": 16,
      "h": 16,
      "ax": 8,
      "ay": 16,
      "fps": 6,
      "collision": [{"x": 2, "y": 8, "w": 12, "h": 8}]
    }
  ],
  "placements": [{"id": "prop-crate", "x": 3, "y": 10}]
}
```

Frames are read left-to-right, top-to-bottom, without resizing. The compiled JSON replaces the png field with frames: an array of base64-encoded straight RGBA bytes, four channels per pixel, row-major from the top left. The editor uses this exact format for painting, playback, export and world rendering. No external files, URLs, scripts or executable content are referenced by an exported workspace.

## Geometry and compatibility

- Frames: 1–96 pixels per dimension; 1–16 equal-sized frames per asset; 1–20 FPS. Terrain must be 16×16 with anchor 0,0.
- Anchors ax, ay are integer sprite-local coordinates (0 through width/height). Objects are drawn at world anchor minus sprite anchor; props are bottom-center anchored to a tile by default.
- Optional collision rectangles use sprite-local x/y and positive w/h, within frame bounds. Omission inherits the built-in footprint; [] explicitly disables collision. Props and crops default to passable. All frames share one collision shape set. Farmer collision is controlled by movement rules.
- Placements reference existing prop IDs and an optional area ID, one prop per tile in each area. Omitted area means farm (32×30). Other bounds: village 52×36, woods 36×28, home and shop 14×12 each. Legacy farm-only packages and local deletion keys are unchanged. Unplaced assets are valid and immediately editable.
- Single-frame tree sprites keep procedural wind; explicit frame sequences take precedence.
- Up to 100 assets, 400 placements and 3 MB serialized workspace. These are explicit v1 safety limits; batches exceeding them require a planned storage/schema extension, not bypassing validation.
- New data fields must be validated and migrated by both editor and compiler. Keep ID semantics stable. A new interactive object type, map topology or gameplay mechanic requires separate implementation; art-only prop batches do not.

The source PNGs may be retained separately for authorship records. The approved JSON is the canonical runtime art representation. Original or appropriately licensed artwork is required. The tool does not authorize or upload anything to GitHub.

### Living Farm slots

The following IDs use the existing `prop-` schema and need no format migration: `prop-resource-rock`, `prop-storage-chest`, `prop-forage-apple`, `prop-forage-branch`, and `prop-icon-{item-id}`. The built-in library exposes these slots for editing. Rock/chest collision defaults use the 16×16 bottom-center anchor; forage and icons are passable. The item catalog is sent by the native farm simulation. Existing approved artwork and local drafts keep precedence over fallback art. Developer placements of these sprites are visual decorations; player-owned chest and resource placement comes from the game state.

### World Expansion slots

The new floor and wall tiles remain 16×16. Village buildings use `prop-building-shop` and `prop-building-cottage` (80×80, anchor 6,70). Furniture slots are `prop-interior-bed/table/shelf/counter/bench/rug` with the full prefix, plus `prop-lantern` and `prop-signpost` (16×16, anchor 8,16). All appear in Asset Lab. Placements can carry `area: "village"`, `"woods"`, `"home"` or `"shop"`; the current map determines placement and removal. Existing sprites remain globally shared across all maps. The five native map definitions supply terrain, scenery positions and portals. Editing a door sprite does not change its portal destination.

### Farming & Economy slot

The fixed farm shipping bin uses `prop-shipping-bin` (16×16, bottom-center anchor 8,16). It can be redrawn in Asset Lab; its gameplay interaction remains at farm tile (5,10). Shop prices and actions are native game data, not artwork metadata.

### UI skin and world graphics separation

Pixemith is used only for interface artwork, not world, item or character sprites. The canonical UI files, original source metadata and license are maintained separately in `src/BlackjackCasino.Assets/Valley/Pixemith/`. Reusable CSS skin rules live in `frontend/src/lobby/valleyVisual.css`. Existing Asset Lab exports and approved artwork retain their original format and precedence. Do not mix the licensed UI art into the world-editing bundle.

### Narrative graphics

The sample character uses `prop-npc-mara` (16×24, anchor 8,20) and `prop-portrait-mara` / `prop-portrait-player` (48×48, anchor 24,48). Expression variants append `-happy`, `-thoughtful`, `-sad` or `-surprised`. All eleven slots are editable original art; the portrait renderer uses an authored expression override, then an authored neutral portrait, then the original fallback. The dialogue catalog controls speaker identity and expression independently of the graphics. Future character batches extend the slot registry alongside the native catalog.

### Town Expansion

`terrain-bridge-wood` and `terrain-bridge-stone` are 16×16 origin (0,0) editable deck tiles; the renderer draws outer rail details on the river crossing edges. Nine building slots use bottom-left anchors (0,h−4): rose 64×64, timber 64×80, slate 48×64, manor 96×80, workshop 80×64, stone 48×48, inn 80×80, riverhouse 80×64, garden 64×64 (prefix `prop-building-`). The shop and cottage retain their legacy 80×80/6,70 slot contract. `prop-town-flowers` and `prop-town-hedge` are 16×16, anchor 8,16. Old packs remain valid; village placement bounds are now 52×36.


### Studio editing and export

The visual library filters workspace assets by ID, category or local changes. Originals are added only when explicitly opened for editing. Workspace undo/redo includes asset and placement changes, grouped pointer strokes and whole-package imports. The history is bounded and session-local; only the resulting draft delta is durable. Existing failed-load protection and explicit storage failure messages remain in effect.

Animation tools operate on the existing frames array. Onion skin is a presentation overlay, and mirror operations affect the selected frame's pixels without changing its anchor or collision geometry. Native-resolution PNG exports are either the selected frame or a single horizontal strip of all frames, ordered left-to-right. Reimport a strip with the original frame dimensions and the sheet option enabled. PNG does not carry workspace metadata; selected-asset JSON includes the asset and all of its area placements. Complete JSON export remains the backup/integration format. All imports and exports retain schema version 1 and the current validation limits.

### Cutscenes and quick placement

The optional `cutscenes` array (up to 32 scenes, each with 1–16 ordered actions) is part of schema 1. Old packages without this field are unchanged. Scene IDs are stable and participate in additive import, explicit conflict replacement, undo/redo and local delta rebasing, including deletion tombstones. Each scene has `id`, `name`, `area`, `enabled`, `once`, `trigger` and `actions`. Trigger kinds: `enter` (area entry), `tile` or `interact` (integer x,z). Actions: `text` (speaker/en/de), `wait` (ms), `camera` (x,z,ms), `fade` (opacity 0–100,ms), `actor` (actor ID,x,z,ms). Duration bounds 0–10000 ms. No executable expressions, inventory rewards, quest-state changes or save mutations. Preview is available in the current area without enabling or marking the scene as seen. The normal session-once option is not a permanent per-save story flag. Repeated tile/area triggers fire on entry, not every frame. NPC position changes are temporary render-only poses; unknown actor IDs do not move anything. No pathfinding or collision for cinematic actor motion yet. Camera, actors and shade restore on skip/end. Use the existing native dialogue system for canonical persistent story decisions.

The placeable list and workspace thumbnails accept drag-and-drop onto the world, including camera offsets and integer zoom. Original props are captured automatically; house/tree/fence are copied into independent `prop-decoration-*` slots with explicit inherited collision geometry. Drops replace a decoration on the same tile and are one undoable workspace edit. Non-decorative terrain, inventory icons, portraits, NPC slots and functional resource sprites are excluded. Ctrl-wheel zoom over the drawing viewport is clamped 2–32× and attempts to retain the point under the cursor. Native cross-window dragging is supported via custom MIME and a prefixed plain-text fallback; physical WebView2 testing is required.

### World editing controls

After a drop, the editor returns to its neutral Play / interact mode, clears temporary drag/hover markers and focuses the world canvas. In neutral mode, E/click acts on the current facing field even with the editor open; native modal interactions close the editor before opening the dialog, trade, chest or sleep UI. Dragging only displays a temporary placement marker. All four marker corners point inward. The always-visible Delete in world tool highlights a placed instance in red; click the visible sprite or its anchor tile to remove it, or right-click a placed sprite while the editor is open. Escape cancels the active placement/deletion tool before closing the editor. Deletion removes the selected workspace instance and its collision only, keeping the sprite and other placements; undo restores the instance. Fixed native map scenery and gameplay resources are not removed by this tool.

### Worldbuilding zones and landmarks

Additional map IDs and placement / cutscene bounds: `lakeside` 40×30, `orchard` 32×28, `highlands` 40×30, `inn` 18×14, `workshop` 16×12. New `terrain-cobble`, `terrain-sand`, `terrain-meadow` slots are 16×16, anchor 0,0. Twenty `prop-poi-*` graphics are registered as built-in editable originals (see `frontend/src/lobby/valleyLandmarkArt.ts` for dimensions, collision rectangles and artwork). They use bottom-centre anchors `(w/2,h)` and support placement and replacement like other props. Map-defined landmark metadata is native content, not mutable through a sprite export. Existing schema 1 packages remain valid.

### Directional Mara animation slots

`prop-npc-mara-{up,down,left,right}-{idle,walk}` use 16×24 pixels, anchor (8,20); original walk cycles have four frames at 8 FPS. Directional overrides take precedence. Existing `prop-npc-mara` remains a valid fallback for custom art (single-frame legacy art bobs while walking), and portraits are unchanged. NPC poses and the daily schedule are not exported with the artwork workspace.

### Expanded farm

The new farm bounds are 32×30; old coordinates and area-less placement records remain valid. Eighteen `prop-farm-*` original assets in `frontend/src/lobby/valleyFarmArt.ts` have bottom-centre anchors and explicit default collision rectangles. The new props are registered in the existing original-slot list and support import, drawing, placement, export and undo. Decorative scenery beyond the map is generated at render time and is not placeable or part of the save. Existing schema 1 exports remain compatible.
