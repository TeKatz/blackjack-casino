# Midnight District — UI & Feel (0.3)

Independent offline WebGL city builder in Relaxed. The casino balance, rewards and RNG are untouched. Kenney City Kit Suburban, Roads and Commercial models are bundled locally under CC0.

## Career and sandbox

Career starts with $5,000. Build housing, roads and greenery; residents move in gradually, generate taxes and unlock commerce, larger houses and expansion. Connected roads and nearby greenery boost growth; green space increases nearby housing capacity. Commerce earns income based on nearby occupied housing. A $60/min base grant prevents a soft lock; no mandatory recurring expenses, bankruptcy or offline simulation. Demolition refunds 75% of the purchase cost. Reaching a rank permanently unlocks its catalog. Rank thresholds: 0, 24, 80, 180, 400, 900. The first four ranks unlock new options; the later two are population milestones pending more content.

The buildable square grows from 12 to 18 to 24 cells per side. Expansions preserve world coordinates, require Village/Town and $3,500/$9,000. Sandbox ignores price and rank locks. Automatic road meshes follow cardinal neighbors, including ends, curves, T-junctions and crossings.

## Controls and saves

Left-click places or removes, R rotates, wheel zooms, right/middle drag pans. Camera buttons rotate and reset the view. Green/red model previews signal placement eligibility. The compact HUD shows treasury, population, happiness, rank and passive income; the simulation runs only inside an active, unpaused city. The city has no permanent title header or footer. Escape opens a modal pause menu with resume, save, settings, main menu and casino lobby actions. The catalog collapses for unobstructed viewing (building is disabled while hidden). A bottom camera dock controls 90-degree rotation, zoom and centering. Camera movement is interpolated over 240 ms; construction settles into place, demolition shrinks and fades, and small particles and cost/refund labels provide feedback. Motion follows global and local settings. Optional quiet synthesized build sounds are off by default. Local presentation preferences apply during the current visit. Ground geometry is cached in two checkerboard batches per world size; frame requests stop after camera and feedback effects settle. No save schema or economy changes.

Versioned, validated local autosaves have independent career/sandbox keys in the active profile's isolated WebView2 storage. They persist across restarts but are not part of the native profile export format. New-city actions require confirmation if a saved city exists. No prototype save migration is needed because 0.1 had no durable save.

## Validation

Automated tests cover placement, costs, refunds, growth, ranks, expansion, separate save keys and invalid data, road masks, projected picking, camera interpolation and effect endpoints, and original asset files. Manual acceptance: test FHD/QHD, both languages, all models, road shapes, zoom/pan, save and reopen, separate profiles and modes. Vehicles, pedestrians, dynamic night lighting, utilities and chunk streaming remain future scope.
