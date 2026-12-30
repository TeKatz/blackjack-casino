# Deepwell artwork and effects

`deepwell.png` is original key art generated for Deepwell with OpenAI ImageGen in ChatGPT, using a text prompt without reference images, named artists, brands or existing game assets. The source PNG is preserved byte for byte. Its Git blob is `ca0392442657d43220e2dc107fa42a51f745f3ca`. The shipped lobby alias is `/lobby/art/deepwell.png`.

Prompt: “Original landscape 3:2 polished painterly game lobby key art for the cozy mining sandbox Deepwell. Sectional 2.5D view of a richly layered underground mine, small timber mining station and pines up top, central vertical timber shaft with warm lanterns and rope, tiny miner for scale, naturally shaped slate ledges with illuminated copper and blue-green veins, distant caverns receding into dark petrol blue. Warm amber versus deep teal, inviting atmosphere, fine tactile rock strata. Strong thumbnail silhouette. Full bleed, no text, brands, logos, borders or UI.”

Digging and station cues use original Web Audio synthesis.


## Painted Lantern Ridge

The user-supplied Deepwell_Art_Pack.zip (SHA-256 `452059feb79f51c3a95b55f9f75a229f4fc85f956a5d3bfdec821eed4ab2e74d`) contains original OpenAI ImageGen illustrations made for this project on 2026-12-30. The shipped source sheets retain their original dimensions. The miner and object PNGs clear near-transparent chroma residue (alpha below 9 of 255). Pose crops use inspected opaque bounds with padding and manually set foot and body anchors. Scenery and rock PNGs are losslessly encoded RGB. No third-party artwork, samples or typefaces were introduced.

| Shipped sheet | Supplied original | Use |
| --- | --- | --- |
| `miner.png` | miner-sprites.png | Twelve miner poses |
| `objects.png` | objects-and-materials.png | Buildings, equipment and trade icons |
| `scenery.png` | environment-backgrounds.png | Alpine sky and underground backdrop |
| `terrain.png` | terrain-textures.png | Eight material surfaces, including moss and the Lantern Heart |
