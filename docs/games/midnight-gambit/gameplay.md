# Midnight Gambit — gameplay

An offline fantasy deck-building roguelite. The C# run engine owns card effects, targeting, enemy intentions, route choices, purchases, RNG and rewards; React/Pixi presents committed snapshots and native previews. The classic campaign and [The Last Hand Ledger story](story.md) use independent save slots.

## Campaign

Choose Warden, Rogue, Arcanist or Alchemist. Twelve archetypes provide different starter decks, class resources and specialization reactions. New campaigns use the versioned rules described in [balance and compatibility](balance-and-compatibility.md). Three acts of eight encounters, connected seeded routes, normal and elite formations, guardians, random events, merchant, camp, forge, black market, vault and shrine. All purchases and availability are determined natively. Gold is separate from casino currency.

The expanded catalog includes 160 base cards with individual upgrades, status cards and curses. Draw, discard, retain, exhaust, powers, multi-hit attacks, scry, discover, transform, X-cost, echo, channel, stances and evasion are native mechanics. Pending decisions block actions and survive reload. Equipment includes relics of multiple rarities and consumable potions, with explicit replacement/decline when full. Cursed equipment requires acceptance. Final and elite rewards follow the versioned engine rules.

## Progression and endgame

Regular campaign victories unlock class-specific Ascension. Fixed-seed trials are independent of ordinary mastery and unlocks. Per-archetype mastery includes alternate starter decks at level 3. The optional twelve-stage Nightfall Gauntlet follows eligible campaign victories; retirement or defeat does not erase the original campaign win. Global achievements and titles use the existing casino claim ledger, not a second balance. The campaign history retains terminal runs and recorded decks, relics, routes and outcomes; historical data is not fabricated.

## Presentation and acceptance

Native card forecasts use the same resolution routine on a copy, never advancing saved randomness. Enemy status, intents, target selection and end-turn forecasts remain distinct from actual values. Terminal strikes finish visually before explicit summary acknowledgement; closing/reopening resumes committed state. Merchant stock slots remain stable, with the original native offer indices and persistent purchases. Pixi uses trimmed sprite bounds, aspect-preserving scenes and bounded motion; reduced-motion settings remain respected. Audio is local, with lobby music suspended during Gambit and restored on exit. [Assets and original credits](assets.md) remain authoritative.

Validate resume, target and purchase commands, result acknowledgement, both languages, actual WebView2 layout at Full HD/QHD, reduced motion and audio. Detailed prior visual decisions: [presentation record](https://github.com/TeKatz/blackjack-casino/blob/cf2e7fd2eab90d60b26eec4b2f724f96494783c4/docs/gambit-presentation.md).
