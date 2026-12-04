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
