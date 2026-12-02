# Encounters & Guardians

New campaigns use EncounterVersion 1. Existing saves preserve their historical encounter generator and enemy plans. 37 authored rosters cover all three acts, including single foes, paired specialists, three-enemy formations and six boss encounters. Formation selection uses the encounter RNG stream and excludes the immediately previous formation when possible; opening rooms remain duels. HP is apportioned by enemy role; stable intent scaling survives casualties and summons. Each group offsets enemy patterns to avoid synchronized attacks, and healing, fortification and capped rally adapt to living allies. These decisions are deterministic and visible in intent previews.

Six elite-exclusive enemies occupy IDs 30–35: Gilded Collector, Velvet Executioner, Crucible Keeper, Chronal Warden, Obsidian Inquisitor and Astral Devourer. They have separate stats and attack cycles. Existing licensed sprite atlases are reused, with elite sizing; no new art is claimed.

Each guardian has a telegraphed signature once per reached HP phase:
- First Dealer: summons a guard, then collects Power based on living allies.
- Queen of Ash: poisons the player, removes three of her own Poison, gains five Block.
- Clock Emperor: reduces next-turn energy, adds Dazed in the final phase.
- Glass Baron: a one-hit prism halves direct damage, plus Block and reflection.
- Midnight Sovereign: gains Power and adds Wound; final phase also applies Weak.
- Last Gambit: marks the next turn; playing four or more cards incurs a direct HP penalty.

Signatures are frozen with the other enemy intentions at end-turn. The phase marker persists through saves, and skipped health phases do not cause hidden queued actions. The native forecast uses the actual resolution routine. The bestiary, localized intention panel, stage name, status indicators and combat journal show the new mechanics. Regression coverage includes deterministic save/reload, phase transitions, summons, ward consumption, energy debt, the conditional wager, and legacy behavior.

Phase 4's build blocker was a missing parenthesis around the relic rarity modulo switch. It is fixed here. No new balance results can be reported until the updated Balance Lab completes.
