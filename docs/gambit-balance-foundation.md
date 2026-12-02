# Gambit — gameplay integrity and combat foundation

New runs use four saved independent RNG streams with a bijective 32-bit mixer and rejection sampling. Legacy runs retain the old RNG sequence; card IDs and map seeds are unchanged. Encounter HP budgets are allocated by each enemy's base HP using largest remainders. Each spawned foe has a fixed intent multiplier; reinforcements do not weaken the original formation. Relic awards exclude Alchemist's Dream outside that class and weight numeric tiers. Card removal escalates by 10 gold per removal throughout a run. Final encounters do not generate unusable card/gold/relic loot.

Upgrade resolution is authoritative in C#, including utility-specific upgrades, and the UI receives effective upgraded records. Cleave (16), Nova (21), Toxic Flask (12 poison) and Purify (exhaust) are provisional tuning changes, not simulated win-rate claims. Cards finish resolving before entering discard. Four existing cards retain in hand (Brace, Expose, Meditate, Antidote); four existing exhaust cards become powers (Banner, Assassin's Mark, Overcharge, Mutagen), granting 2 Block or 1 class resource at subsequent turn starts. Powers and exhausted cards persist during the encounter. Native direct HP damage previews account for block, strength, class resource, vulnerability, weakness, special attack effects and Phantom Blade; they do not predict delayed poison, reflection or reactions. The draw pile is inspectable without revealing order.

This is the foundation of combat 3.0, not a complete generalized status/event engine. Multi-hit cards, channeling, curses, card-specific upgrade branches and full playtesting remain follow-ups.

## Combat rules and balance lab

Double Cross and Razor Dance now have two native hits: base damage and class/special bonuses are split between hits; Strength and flat attack relics apply per hit, and weakness/vulnerability round per hit. Native previews use the same damage function. End-turn forecasts resolve an isolated copy of the run and report the resulting HP or defeat/victory without advancing saved randomness. Status application, poison ticks, damage modifiers and expiry are centralized in GambitStatusRules while keeping save fields intact.

Run the headless baseline policy on Windows with .NET 10 and the repository's existing build prerequisites:

```powershell
dotnet run --project tools/GambitBalanceLab -c Release -- 10 > gambit-balance.csv
````

The argument is seeds per combination (4 heroes × 3 starters × 8 difficulties). The CSV records wins, losses, bounded runs, rule errors, mean battles, cards and remaining HP. It is a deterministic heuristic baseline, not an optimal player or a measured human win rate. Increase to 1000 for 96,000 runs. No measured win rates are asserted here.

## Combat 3.0 mechanics
All 160 collectible upgrades have individual entries in GambitUpgrades.cs. Wound (320), Dazed (321) and Cursed Debt (322) occupy a separate negative-card catalog. Only Debt persists in the permanent deck. The blood contract event offers 65 Gold in exchange for Debt (2 HP when held at turn end). At difficulty 3+, frost attacks add Dazed and Act 2+ weakening attacks add Wound. Generated cards have a 16-per-encounter safety limit. Status cards cannot be played; the curse can be removed at shops but never upgraded.

Innate replaces normal opening draws; Ethereal exhausts unplayed cards. Scry reveals and detaches the top cards until discarded or kept. Discover presents three unique same-class options and creates one temporary card; Transform replaces a chosen non-negative hand card only for this encounter. Choices persist in saves and block card play/end-turn. X-Cost spends all energy (Frost subtracts one from X; six-hit cap); it is excluded from Blood Contract. Echo repeats the next non-power card's base numeric effects once, not class triggers or decisions. Channel banks energy for the next turn. Guard grants +2 card block and reduces outgoing attack damage by 10%; Assault adds 2 damage per incoming/outgoing hit. Evasion negates the next hit, including debuffs when all hits evade.

The native journal persists the last 1024 structured combat events, with an explicit omitted-event counter. Card forecasts resolve a copy through the actual play routine, showing immediate HP/block/energy and status deltas without exposing hidden draw or discovery results. Balance Lab accepts a second argument (balanced, aggressive, defensive). These are heuristic policies, not human or optimal win rates; measured tuning requires actual simulation results.
