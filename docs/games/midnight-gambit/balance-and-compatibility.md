# Midnight Gambit — balance and compatibility

Versioned save contracts are intentional, not obsolete code. New campaigns use the latest native rules; existing campaigns retain their saved rule versions. Do not silently migrate rules, reassign IDs, reroll routes, rewrite cards or reinterpret old achievements.

| Contract | Versioned behavior |
| --- | --- |
| WorldVersion | v0: six encounters per act; v1: eight with expanded rooms; v2: seeded corridor layouts, 20-event bag, expanded merchant/services. Preserve old topology/economy. |
| ClassVersion | v1: twelve authored starters, once-per-turn specialization reactions and synergy reward weighting. Older runs keep saved decks and reactions. |
| EncounterVersion | v1: authored rosters and phase-specific guardian signatures; old generator and enemy plans remain valid. |
| EquipmentVersion | v1: expanded rarity/affinity loot, potions and replacement offers; older loot/shop rules remain. |
| LegacyVersion | v1: Ascension, trials and mastery; historical difficulty wins must not be recategorized as Ascension. |
| BalanceVersion | v0/v1/v2 retain separate effective card values, enemy budgets and class tuning. Native play, preview and snapshots share the applicable version. |

Base card IDs 0–79 and upgraded IDs 80–159 stay fixed; expansion base IDs 160–239 map to upgrades 240–319. Wound/Dazed/Debt occupy 320–322. Relic and enemy IDs remain stable. New runs use four saved independent RNG streams; old runs retain their sequence. Inspection and forecasts must not advance committed RNG. The journal stores a bounded event history and the native host commits aggregate profile/progression updates atomically. Legacy missing fields use their documented defaults.

## Verification

Run the headless Balance Lab using the .NET SDK, e.g.:

```powershell
dotnet run --project tools/GambitBalanceLab -c Release -- 10 > gambit-balance.csv
```

Ten seeds per combination across four heroes, three starters and eight difficulties give 960 campaigns per policy. The workflow evaluates multiple policies and additional gauntlet/trial scenarios. Rule errors and capped runs are failures; simulation results are heuristic, not human win rates. Verify deterministic replay, save/resume, old version behavior, stable IDs, reward claims, target validation and purchase/choice idempotency before tuning. Do not claim final balance from historical runs.

## Detailed version records

- [gambit-balance-foundation](https://github.com/TeKatz/blackjack-casino/blob/cf2e7fd2eab90d60b26eec4b2f724f96494783c4/docs/gambit-balance-foundation.md)
- [gambit-class-identity](https://github.com/TeKatz/blackjack-casino/blob/cf2e7fd2eab90d60b26eec4b2f724f96494783c4/docs/gambit-class-identity.md)
- [gambit-class-identity-2](https://github.com/TeKatz/blackjack-casino/blob/cf2e7fd2eab90d60b26eec4b2f724f96494783c4/docs/gambit-class-identity-2.md)
- [gambit-combat](https://github.com/TeKatz/blackjack-casino/blob/cf2e7fd2eab90d60b26eec4b2f724f96494783c4/docs/gambit-combat.md)
- [gambit-content-expansion](https://github.com/TeKatz/blackjack-casino/blob/cf2e7fd2eab90d60b26eec4b2f724f96494783c4/docs/gambit-content-expansion.md)
- [gambit-encounters-guardians](https://github.com/TeKatz/blackjack-casino/blob/cf2e7fd2eab90d60b26eec4b2f724f96494783c4/docs/gambit-encounters-guardians.md)
- [gambit-enemies](https://github.com/TeKatz/blackjack-casino/blob/cf2e7fd2eab90d60b26eec4b2f724f96494783c4/docs/gambit-enemies.md)
- [gambit-equipment](https://github.com/TeKatz/blackjack-casino/blob/cf2e7fd2eab90d60b26eec4b2f724f96494783c4/docs/gambit-equipment.md)
- [gambit-journey](https://github.com/TeKatz/blackjack-casino/blob/cf2e7fd2eab90d60b26eec4b2f724f96494783c4/docs/gambit-journey.md)
- [gambit-world-expansion](https://github.com/TeKatz/blackjack-casino/blob/cf2e7fd2eab90d60b26eec4b2f724f96494783c4/docs/gambit-world-expansion.md)
- [gambit-world-economy-2](https://github.com/TeKatz/blackjack-casino/blob/cf2e7fd2eab90d60b26eec4b2f724f96494783c4/docs/gambit-world-economy-2.md)
- [gambit-ascension-legacy](https://github.com/TeKatz/blackjack-casino/blob/cf2e7fd2eab90d60b26eec4b2f724f96494783c4/docs/gambit-ascension-legacy.md)
- [gambit-endgame-final-balance](https://github.com/TeKatz/blackjack-casino/blob/cf2e7fd2eab90d60b26eec4b2f724f96494783c4/docs/gambit-endgame-final-balance.md)
