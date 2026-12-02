# Midnight Gambit — Relic & Equipment Overhaul

EquipmentVersion 1 applies to new campaigns. Existing campaigns retain the original relic loot and shop rules; no old relic ID changes. The catalog has 73 relics (58 existing + 12 specialization artifacts + 3 cursed artifacts). Rarities are common, uncommon, rare, legendary and cursed. Native loot rolls weight rarity, encounter type and class affinity. Archetype artifacts are restricted to their corresponding specialization; Alchemist's Dream remains Alchemist-only. Elite and boss relic rewards are weighted toward higher rarities. Normal merchants now offer a relic and two different potions; black markets offer unique relics and discounted equipment.

A full eight-relic inventory no longer suppresses relic rewards. A persisted offer allows replacing a slot or declining. Cursed relics require explicit acceptance even with free slots. Purchases charge only on acceptance and do not consume stock on decline. Three potion slots allow duplicates, with a persisted replacement offer when full. Potions are consumed through the native command pipeline, cost no card energy, and do not trigger card-count or class effects. Targeted potions validate the selected living foe; a lethal bomb uses the normal encounter reward path. All eight effects use existing combat state and are visible in localized inventory, shop, belt and codex screens.

Crown of Hunger, Borrowed Blood and Blighted Ember pair real benefits with HP/poison costs. Twelve new artifacts enhance the corresponding archetype trigger. Existing licensed Duelyst icon atlas entries are reused; no new external asset dependencies.

## Latest measured baseline before equipment (558dea2)

The 2,880-run Balance Lab finished without errors or caps. Warden 571/720 (79.3%), Rogue 674/720 (93.6%), Arcanist 473/720 (65.7%), Alchemist 615/720 (85.4%). The new relic and potion rules change the available strategies. The next simulation run is required to assess their impact. These are heuristic outcomes, not human win rates.

Source: https://github.com/TeKatz/blackjack-casino/actions/runs/46994767481
