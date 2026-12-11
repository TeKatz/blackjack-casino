# Neon Vault

**Neon Vault** is a high-energy five-reel, four-row slot machine with **1,024 ways to win**, played entirely with virtual casino credits. The cyber-themed cabinet is rendered locally in React/PixiJS and hosted by NativeShell.

## Features

- A wide bet ladder, including High Roller and Vault Class tiers.
- **Vault Break** free spins, expanding Wilds and accumulated Vault Energy.
- Security Override, Blackout events and Access Key jackpot tiers.
- Animated reel stops, symbol highlights, sound and pace controls.
- A shared casino bankroll with native saved statistics and progression.

All five reels, reward combinations and bonus results are generated and settled in the original C# `NeonVaultSession` before visuals run. The browser does not calculate RNG, bet exposure, payouts or jackpots. Near-miss effects and presentation speed are cosmetic only.

## Recovery and validation

The validated `ModernNeonVaultProtocol` accepts strict origin-bound, session/revisioned intents and deduplicates request IDs. NativeShell preserves settled results and money transactions if WebView2 is closed or restarted. The former WPF cabinet is not a fallback.

Tests cover 1,024-ways math, legal stakes, bonus outcomes, payout continuity and browser command protection. Hardware QA additionally covers 1080p/1440p, different DPI levels, audio, rendering and long auto-spin sessions.

See the [historical Neon Vault design and visual iterations](https://github.com/TeKatz/blackjack-casino/blob/cf2e7fd2eab90d60b26eec4b2f724f96494783c4/docs/archive/neon-vault-history.md), [presentation contract](../development/presentation-regression.md) and [architecture](../development/architecture.md).


## Adaptive play-money balance

Neon Vault uses the shared `AdaptiveSlotBalanceService` with its own persistent profile history. The V2 Neon Vault policy assists paid base spins with any net loss, including partial returns, without a natural feature event: at most five stakes in the wallet and at least two stakes of prior unrecovered loss, or six non-profit paid spins and at least three stakes of prior unrecovered loss. Break-even and profitable outcomes are untouched. A bounded search of at most 240 ordinary-symbol grids uses the native 1,024-ways evaluator and selects a valid net win of at most 3x the stake within the absolute loss budget, or leaves the original unchanged. No special symbols are added or removed. Blackout, expanded Wild, jackpot, scatter-triggered free spins, Security Override and near-miss events are left intact; all free spins and retriggers remain natural. Free-spin returns reduce the loss deficit without increasing paid-spin or wager counts. Candidate evaluation does not draw additional random numbers, debit a stake, or advance features. Final base/final grids, ways and payout are calculated together, and live bonus state is committed only after the result is constructed. Existing paytable weights and bonus odds remain unchanged; the effective return can differ from the unassisted base return. `Spin(bet)` retains baseline behavior for tests, while NativeShell opts in on each spin.
