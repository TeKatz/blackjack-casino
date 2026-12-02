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
