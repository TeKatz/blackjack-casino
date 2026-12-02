# Gambit — Class Identity 2.0

New campaigns use ClassVersion 1, with twelve authored ten-card starter decks, a persistent once-per-turn specialization trigger and archetype-aware reward weights (1.5× for selected synergies). Older campaigns retain their saved decks and original reaction rules. Specialization bonuses are applied natively and are included in forecasts; no frontend logic grants resources.

| Class | Archetypes |
| --- | --- |
| Warden | Bastion (defense), Vanguard (offense), Standard Bearer (Resolve cycling) |
| Rogue | Duelist (finishers), Venomancer (poison), Phantom (draw and evasion) |
| Arcanist | Spellblade (discharge), Chronomancer (banked energy), Frostbinder (weakness and block) |
| Alchemist | Toxicologist (poison), Apothecary (defense and cleanse), Transmuter (distill and draw) |

Each specialization has a separate opening deck, native passive, localized setup preview and combat ready/used indicator. Synergy cards are highlighted in collection/reward/shop screens. Reaction tuning reduces the Alchemist's general-purpose poison and block; specialist passives partially restore one favored reaction.

## Measured pre-archetype baseline (commit 1fbdccf)

The Balance Lab completed all 2,880 campaigns across three policies, 96 combinations and 10 seeds each. No rule errors or capped runs were reported. Wins aggregated over difficulties, starters and policies: Warden 510/720 (70.8%); Rogue 633/720 (87.9%); Arcanist 574/720 (79.7%); Alchemist 699/720 (97.1%). These are heuristic policy outcomes, not human win rates. The new decks and passives are intended to narrow the gap; the post-change workflow must provide the next measurement before claims of balance can be made.

Source: https://github.com/TeKatz/blackjack-casino/actions/runs/46992456536
