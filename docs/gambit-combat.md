# Midnight Gambit – Combat Engine 2.0

Native encounters now store one to three stable foe slots, with separate health, block, poison, weakness and vulnerability. Opening rooms and bosses remain duels. Subsequent normal encounters use two opponents (three in later Act III rooms); elite encounters use two. The initial group HP budget is 120% or 140% of the former duel, and individual intents scale to 65% or 48% of their old strength. These are provisional balance values, not a playtested final balance.

The native engine validates target slots before spending energy. Cleave, Fatal Dance, Nova and Cataclysm affect all living enemies, including upgraded versions. Self effects apply once. Enemy intents resolve in stable slot order, poison ticks first, block is consumed across attacks, retaliation hits the attacker, and the fixed end-turn relic affects the first surviving enemy. A victory and its rewards occur only after the entire encounter is defeated.

Legacy battle saves migrate to a single foe on the first command. Existing cards, IDs, routes and save format remain compatible; the previous scalar enemy fields summarize the encounter for older presentation helpers. React provides per-enemy target controls, intent, status and health; Pixi uses the same slot positions, retaining sprites across target selection and damage. Death and hit feedback use confirmed state differences.

Class resources, new card IDs, unique relics, summons and distinct boss AI are follow-up stages, not part of this foundational commit.
