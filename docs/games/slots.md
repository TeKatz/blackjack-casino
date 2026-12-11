# Midnight Reels

**Midnight Reels** is a classic three-reel, single-payline slot machine in The Midnight Club. It opens inside the local React/WebView2 casino and uses the shared play-money bankroll.

## How to play

- Pick a stake from the available bets and spin using the on-screen controls or **Space**.
- Each reel initially draws from a weighted 32-stop symbol strip; the **middle horizontal line** determines the result. Midnight Reels uses disclosed player-friendly adaptive assistance for virtual play money. It can replace an otherwise losing outcome with a valid small win; it never reduces a natural payout.
- Matching symbols and the special two-Cherries result pay according to the in-game paytable. The C# engine, not the animations, chooses the stops and payout.
- The last stake, player statistics, sound and animation settings persist across sessions.

## Adaptive balance (Midnight Reels)

The original independent-reel mathematical return is 97.0458984375%; it is a baseline, not the effective return with assistance active. The native runtime opts in on paid Reels spins. Assistance changes only a zero-payout outcome to three Cherries (5× including stake), before wallet settlement. Natural wins and stake refunds remain untouched.

Version 1 uses the actual unrecovered play-money deficit, not points that can be multiplied by increasing a stake. A loss can be assisted when the wallet has at most two current stakes remaining and the previous deficit is at least four current stakes, or after at least 16 consecutive non-profit spins with a previous deficit of at least eight current stakes. The deficit is reduced by actual net profits (never used to force losses), and the counter resets on profit. These are experimental balance thresholds, not a guarantee against insolvency. Assistance does not create jackpot outcomes or introduce near-misses. No extra spin or progression event is generated.

`SlotStatistics.AdaptiveBalance` persists the opted-in spin count, total wagers, original and effective payouts, assistance count, unrecovered deficit and capped non-profit counter with the player profile; old profiles begin with fresh assistance history. Nine Lives and Sunset Ruby also opt in using their own histories and line-evaluated adapters; Neon Vault uses its own ways-evaluated adapter. Midnight Manor uses a reel-stop adapter and settles adaptive history once per completed paid cycle. All five slots are now opted in through their native runtime. Baseline callers of `SlotMachineSession.Spin(bet)` retain their original unassisted behavior for tests and mathematical analysis. The separate `Spin(bet, balance)` overload is used by NativeShell.

## Fair settlement and recovery

`ModernReelsProtocol` accepts only validated requests from the local `reels.html` page, with strict page origin, request ID and session revision. Each settled spin updates the native bankroll and progression exactly once, before any reel animation displays it. Repeated browser messages cannot trigger a second payout.

If the local browser fails, NativeShell offers its native recovery/lobby flow. **There is no WPF slot or automatic legacy-game fallback.**

## Testing

Automated regression covers weighted stops, payouts, insufficient funds, replay protection, updates to shared progression and native WebView2 routing. On Windows hardware, review reel alignment, mouse/keyboard interaction, sounds, DPI, accessibility options and save/reopen.

The full original paytable analysis and earlier renderer/host transition are in the [historical Reels notes](https://github.com/TeKatz/blackjack-casino/blob/cf2e7fd2eab90d60b26eec4b2f724f96494783c4/docs/archive/midnight-reels-history.md). See [presentation checks](../development/presentation-regression.md) and [architecture](../development/architecture.md).


Nine Lives and Neon Vault use individual V2 net-loss recovery policies (including partial returns) documented on their respective pages. Midnight Reels, Sunset Ruby and Midnight Manor retain the original thresholds and zero-return eligibility.
