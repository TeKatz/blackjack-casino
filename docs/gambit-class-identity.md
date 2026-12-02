# Midnight Gambit – Class Identity

Four battle-local class identities use the existing native catalog. All card IDs and their upgraded IDs are unchanged. Resources persist through turns and saves, reset at encounter boundaries, and default to empty in legacy saves.

- Warden: 6 Resolve maximum. Defensive/setup cards grant one; each enemy attack that consumes any Block grants one. Marked finishers consume all Resolve for +2 damage per point.
- Rogue: 5 Combo maximum. Setup cards grant one or two. Marked finishers consume all Combo for +3 damage per point.
- Arcanist: 5 charges maximum. Setup spells grant one or two. Discharge spells consume all charges for +2 damage per point; spending at least three refunds one Energy after the card resolves.
- Alchemist: one stored reagent, no numeric resource. Playing the same type retains it; two different types consume both and cause exactly one reaction. Toxin/Catalyst adds 5 Poison to the selected surviving foe, falling back to the first surviving foe if necessary; Toxin/Essence grants 6 Block; Catalyst/Essence grants 1 Energy. If the last foe is already dead, the poison reaction has no target.

Native metadata supplies the per-card gain, spend or reagent labels to React. Spending is optional in the sense that finishers can always be played with zero points; when points exist, the marked finisher consumes all. The damage bonus follows the existing weak/vulnerable and block calculation and applies to each target of an area card. Self and reaction effects resolve once per card. No foreign-class mechanic can be activated by a mismatched card. No new assets, card IDs or enemy AI are introduced. Balance values are initial tuning, not a completed playtest.
