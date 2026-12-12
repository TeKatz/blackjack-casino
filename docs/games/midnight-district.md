# Midnight District — Neighborhoods & Industry (0.4)

Independent offline WebGL city builder in Relaxed. The casino balance, rewards and RNG are untouched. Kenney City Kit Suburban, Roads, Commercial and Industrial models are bundled locally under CC0.

## Career and sandbox

Career starts with $5,000. Build housing, roads and greenery; residents move in gradually, generate taxes and unlock commerce, larger houses and expansion. Connected roads and nearby greenery boost growth; green space increases nearby housing capacity. Commerce earns income based on nearby occupied housing. A $60/min base grant prevents a soft lock; no mandatory recurring expenses, bankruptcy or offline simulation. Demolition refunds 75% of the purchase cost. Reaching a rank permanently unlocks its catalog. Rank thresholds: 0, 24, 80, 180, 400, 900. The first four ranks unlock new options; the later two are population milestones pending more content.

The buildable square grows from 12 to 18 to 24 cells per side. Expansions preserve world coordinates, require Village/Town and $3,500/$9,000. Sandbox ignores price and rank locks. Automatic road meshes follow cardinal neighbors, including ends, curves, T-junctions and crossings.

## Controls and saves

Left-click places or removes, R rotates, wheel zooms, right/middle drag pans. Camera buttons rotate and reset the view. Green/red model previews signal placement eligibility. The compact HUD shows treasury, population, happiness, rank and passive income; the simulation runs only inside an active, unpaused city. The city has no permanent title header or footer. Escape opens a modal pause menu with resume, save, settings, main menu and casino lobby actions. The catalog collapses for unobstructed viewing (building is disabled while hidden). A bottom camera dock controls 90-degree rotation, zoom and centering. Camera movement is interpolated over 240 ms; construction settles into place, demolition shrinks and fades, and small particles and cost/refund labels provide feedback. Motion follows global and local settings. Optional quiet synthesized build sounds are off by default. Local presentation preferences apply during the current visit. Ground geometry is cached in two checkerboard batches per world size; frame requests stop after camera and feedback effects settle. No save schema or economy changes.

Versioned, validated local autosaves have independent career/sandbox keys in the active profile's isolated WebView2 storage. They persist across restarts but are not part of the native profile export format. New-city actions require confirmation if a saved city exists. No prototype save migration is needed because 0.1 had no durable save.

## Validation

Automated tests cover placement, costs, refunds, growth, ranks, expansion, separate save keys and invalid data, road masks, projected picking, camera interpolation and effect endpoints, and original asset files. Manual acceptance: test FHD/QHD, both languages, all models, road shapes, zoom/pan, save and reopen, separate profiles and modes. Vehicles, pedestrians, dynamic night lighting, utilities and chunk streaming remain future scope.

## Neighborhoods and industry

Seven residential models, five industrial businesses and a decorative storage tank are available by rank. All original models and their CC0 notices ship offline. Lots derive their category and four cardinal neighbors from the current immutable city array; orthogonally connected matching categories form districts automatically, including after a road change or demolition. Shared zone boundaries disappear. Residential lawns, industrial concrete yards, commercial paving, roadside access paths and outer fences/hedges are actual batched 3D geometry. Non-road building footprints are slightly reduced to leave room for details. Street frontage takes precedence over manual rotation when the currently selected model orientation does not face a neighboring street (the convention is model +Z). The render cache is rebuilt on layout or size changes, not on camera animation or economy ticks.

The new compact jobs display reports employed residents, available jobs and industrial earnings. 65% of residents are eligible workers. Industry earns income based on citywide staffing, adjacent road access and a bounded cluster bonus (6% per same-zone neighbor plus 8% per adjacent warehouse, logistics center or tank, capped at 40%). Shops and offices create jobs, but retain their previous population-based revenue formula. Nearby industry reduces residential happiness and growth modestly; nature mitigates the effect. Residential clustering, commerce and employment improve growth. No unemployment-driven eviction, mandatory running expenses or bankruptcy. Existing housing capacity and save schema remain unchanged.

Cycle City / Zones / Influence using the camera dock. Zone colors show connected residential, industrial, commercial and nature lots. The influence view highlights nearby positive/negative relationships on hover and disables construction. Both inspection views show the hovered lot's connected component size and road access. The influence visualization is qualitative, not a precise per-building income forecast. The new rules are calculated from existing save data; no migration is required.
