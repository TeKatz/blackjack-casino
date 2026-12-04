# Midnight Valley — visual prototype

A self-contained, offline 2.5D farming sandbox accessible from the Relaxed games category. This is a visual and interaction experiment, not yet a persistent career. It does not award credits, XP or casino progression and resets on leaving the screen.

All art is original procedural Canvas geometry and a matching inline SVG lobby illustration. No downloaded sprites, textures, models or sounds are used. The existing React lobby is used for this phase rather than adding another Godot export; a future 3D production pipeline is not ruled out.

- WASD: walk; house, pond and outer boundaries block movement.
- Select a tool and click a bed to plant, water or harvest; five crops have stages 0–4.
- Next morning: advances watered crops one stage, clears watering; rain waters all planted beds.
- Time slider: preview lighting at any hour. Rain toggle previews weather. Camera zoom and follow/free camera mode; arrow keys pan in free mode.
- Motion setting suppresses decorative motion. English/German controls.
- Prototype state is local to the mounted screen. No native save schema or casino economy changes.

The core simulation and projection have Vitest coverage. Visual and performance acceptance still require a packaged Windows playtest.
