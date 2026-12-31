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

## Lower expedition

The six additional sheets come from the project’s original `Deepwell_Art_Pack_v2.zip` (20,179,393 bytes, SHA-256 `e6dafd5781151c7876a84900164cacb99dfd87d90a78a9a5febeffa6c1cd1251`). The four previous illustrations and the shipped mountain background retain their existing bytes. `tools/prepare_deepwell_art.py` prepares the six additions. The climb sheet uses a connected silhouette matte, and vegetation uses separate foreground and mist treatment to preserve soft effects. Atlas bounds and hand, foot, emitter and prop anchors are in `frontend/src/deepwell/expeditionArt.ts`.

| Shipped sheet | Use |
| --- | --- |
| `bird-flight.png` | Distant flight cycle |
| `deep-terrain-textures.png` | World-aligned deep rock, ore and cave walls |
| `miner-climb.png` | Hand-and-foot rope climbing cycle |
| `miner-drill.png` | Drill poses, four battery frames, laser and impact textures |
| `vegetation-atmosphere.png` | Reactive grass, flowers, tree crowns and mountain mist |
| `deep-stations.png` | Ruined and restored depots, workshop, charging pylons and components |

## Equipment and component illustrations

`equipment.png` contains twelve original transparent hand-painted item illustrations generated with the built-in OpenAI ImageGen tool for this update, then isolated on alpha and packed into a 704 × 528 atlas. The prompt requested rustic brass, wood and canvas with warm amber lighting, distinctly shaped power cell, battery rack, regulator, emitter, lens, drill, core, survey beacon, pickaxe, backpack, winch and chest. Existing material and scene illustrations continue to come from the supplied original art pack.

## Industrial Expansion

The seven original PNGs in [Industrial](Industrial/README.md) come from the verified user-supplied `Deepwell_Industrial_Art_Pack.zip` (16,478,080 bytes; SHA-256 `00616c3a2870d4187510c2fff55a9ef4136de82d54e434b62f0850ac8ae5dc51`). The supplied [atlas manifest](Industrial/atlas-manifest.json) is the source of runtime crops and base anchors. [Prompts](Industrial/PROMPTS.md) record the ImageGen provenance. The canonical PNGs retain their source bytes. The renderer softens low-alpha vegetation residue in memory and uses each grass pose at the same instance scale, anchored at its roots. The new title and lobby use dedicated paintings. The original bird and mountain silhouette remain the surface backdrop.

## The Depths & UX Overhaul

The five original PNGs in [Depths](Depths/README.md) come from the verified user-supplied `Deepwell_The_Depths_Art_Pack.zip` (12,280,613 bytes, SHA-256 `4701e2d5322325a0961eecdabdc1a0b526643813519bc62622324f98be68c11a`). The [atlas manifest](Depths/atlas-manifest.json) supplies the nonuniform regions and anchors for the laboratory, pylon, paired core states, modules and new strata. The menu runtime crops the supplied wordmark and three plaque regions. Nine-slice scaling preserves plaque corners and the labels remain accessible text. The [prompts](Depths/PROMPTS.md) document the original artwork. The previous scene paintings and atlases retain their source bytes.

## Expedition QoL & Lighting

The two original PNGs in [QoL](QoL/README.md) come from the verified user-supplied `Deepwell_QoL_Art_Pack.zip` (3,747,823 bytes, SHA-256 `7ce776fc03ee9e78c9b89bf24736731d488be0cd1d77d85720d23c28565ec250`). The [manifest](QoL/atlas-manifest.json) defines the exact crops and shaft-center anchors. The lift uses separate broken and restored towers, landings and a cabin. The equipment atlas supplies individual Lantern Heart, Survey Relic, scanner and solar-upgrade sprites. [Prompts](QoL/PROMPTS.md)

## Survey & Expedition Management

The two original PNGs in [Survey](Survey/README.md) come from the verified user-supplied `Deepwell_Survey_Art_Pack.zip` (5,561,830 bytes, SHA-256 `05aaaf84b807978f157ed0a8e658e08bb8681aac44b80e68ce186ca574c3e8c3`). The [manifest](Survey/atlas-manifest.json) defines the eight strata swatches. They add surface texture only to surveyed rock on the map. The other source frames the interface, and existing world art depicts real landmark coordinates. [Prompts](Survey/PROMPTS.md)
