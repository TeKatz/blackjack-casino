# Curio House V5 — Diegetic asset additions

Two new ImageGen atlases, cropped into 13 transparent PNG assets. See manifest.json for anchor positions and interior label rectangles. The new 9-frame cat set replaces the previous sequence as one set; fixed baseline, identical scale, stable state/texture, preload before switching. Keep the existing room, workbench, original items, tools and mirror. Animate cat naturally with long idle holds and short controlled ear/tail/head cycles; no blank texture frames.

The four props contain no baked text: wall calendar (runtime day number), large and small menu cards, and merchant item price tag. Apply table perspective to cards AND text/hit geometry. Keep wall calendar upright, use dynamic text and subtle page flip. The new tabletop items should use existing item art; restore animations should use existing tools plus item-local masks/paths and persistent state. Candle shadows are runtime lighting, not a baked asset.

PNG crops are unaltered from built-in ImageGen, alpha preserved.
