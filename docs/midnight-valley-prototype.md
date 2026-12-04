# Midnight Valley — top-down pixel prototype

A self-contained offline farming sandbox accessible from Relaxed games. The previous isometric renderer is replaced by original 16-pixel top-down tile and sprite art, rendered into a low-resolution Canvas and enlarged by integer 2–5x CSS pixel scaling. All artwork is generated locally by code; no downloaded tilesets, sprites, textures or models are used. The lobby preview uses the same renderer.

- WASD moves the four-direction farmer; house, pond, fence, tree trunks and map edges block movement.
- Select a tool and click a bed: five crop species, stages 0–4, 20 beds.
- Next morning advances watered crops one stage; rain waters planted beds.
- Time slider previews lighting, rain toggle previews weather. Camera zoom, follow mode and arrow-key free camera.
- Motion setting suppresses decorative motion. English/German interface.
- Camera and picking share the same logical pixel projection, with bounded camera offsets.
- State remains session-local. No casino rewards, save migration, NPCs or persistent progression.

Vitest covers simulation, projection, picking, camera bounds and direction selection. Packaged Windows visual acceptance remains a manual playtest.

## In-game Asset Lab

The Asset Lab button opens a local editing panel. Existing slots (terrain, farmhouse, tree, fence, crop growth stages, and all four farmer idle/walk directions) can be copied into an editable pixel asset. New decorative props can be created with a custom size, drawn with a brush/eraser, imported from PNG, or imported as a sheet of equal-sized frames in row-major order. Frame duplication/deletion, FPS, anchor position and animation preview are available. Placement and removal use map clicks in explicit placement mode. Decorative props are walk-through by default and can have custom collision rectangles. Farming rules are unchanged.

Edits are visible immediately and are saved to the local WebView/browser storage when possible. Storage failures are reported; exporting a backup before closing is recommended. The JSON export contains the complete versioned workspace, exact RGBA pixels, animation metadata, anchors and placements. It is a standalone file; no GitHub credentials or network requests to GitHub are used. Importing a workspace adds assets and placements; local matching IDs and occupied tiles win unless overwrite is explicitly enabled. The reset action restores the packaged approved artwork, which is loaded through the existing canonical asset alias system. Local edits are persisted as a delta over approved artwork; new and unedited approved assets appear automatically after an update. Local edits and explicit deletions retain priority. Legacy full snapshots are migrated additively.

Approved workspace source: `src/BlackjackCasino.Assets/Valley/approved.json`. A reviewed exported workspace can replace this file in one normal commit; the existing sync and release validation remain unchanged. No individual edit triggers CI. The initial approved workspace is empty; procedural defaults remain available as fallbacks. Version 1 limits: 96x96 pixels per frame, 16 frames per asset, 100 assets, 400 placements, 3 MB serialized workspace. Validation rejects malformed IDs, dimensions, pixel payloads and references. All imported imagery must be original or appropriately licensed before approval.

This tool is included in the experimental Valley mode, not a standalone editor. It supports visual iteration; layered editing, PNG export and native file-system persistence are not included. Native WebView2 export/download and interactive visual behavior still require manual acceptance.

### Editor window and drawing controls

The Asset Lab can be docked or opened in a dedicated local WebView2 window. The same React portal and workspace are moved between documents; closing the editor window returns it to the farm. The native host permits only the explicitly requested local editor page from a user gesture on the trusted lobby; other popup destinations, native messages and permissions remain blocked. The child window is closed with the parent route.

Drawing uses an independently scrollable pixel viewport with integer 2–32x zoom, optional grid, continuous interpolated strokes, bucket fill and color sampling. Single-frame edited tree sprites retain automatic wind movement with an anchored lower trunk, including existing saved edits. Explicit multi-frame tree animations replace automatic wind; reduced motion still suppresses world animation. The preview uses the same wind renderer. Manual Windows acceptance of docking, re-docking and drawing is required.

### Collision editing and batch interoperability

Collision mode adds up to 16 axis-aligned rectangles per asset by dragging directly on the pixel canvas. Rectangles can be removed, disabled entirely or reset to the built-in footprint. All animation frames share the geometry. A separate world overlay displays the effective collision rectangles; the farmer has a fixed movement radius. Terrain, crops, built-in scenery and placed props support the same geometry contract. The player character's own collision radius is not an art parameter. If an edit encloses the farmer, the simulation tries to move it to the nearest free tile center; if none exists a warning is shown.

The version 1 JSON format is backward compatible: missing collision metadata inherits a built-in footprint, an empty array makes the asset passable, and explicit rectangles use sprite-local pixels (before applying its anchor). The editor and runtime both validate the same data. Legacy local snapshots are merged conservatively by ID; prior snapshots cannot distinguish untouched from changed overrides. New local drafts save only edits and deletions relative to the approved package. The asset catalog is searchable, with approved and imported graphics immediately editable.

See [batch asset format and compiler](development/valley-asset-batches.md) for the production contract. No per-sprite code changes or commits are needed for compatible assets. Manual Windows acceptance of collision editing and batch imports remains required.
