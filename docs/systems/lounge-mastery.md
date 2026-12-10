# Lounge Mastery v1

The Chill Lounge overview opens a dedicated career and Exchange page. Every registered mode has permanent points and a level with increasing thresholds; the shared redeemable balance is lifetime points less spent points. The fixed v1 conversion is 1 MP = $5 fictional bankroll, with no wager or random outcome. Cosmetic coins, player/season XP, existing payouts and challenges remain unchanged.

## Presentation

The premium cabinet keeps the Lounge header and both mastery balances visible. The twelve current careers and Exchange fit the full desktop viewport at FHD/QHD, with independent career-list overflow for future providers and a content-only scroll fallback at smaller window sizes. Game emblems use fixed-box vectors and unknown providers receive a generic crest. Native WebView2 regression checks the desktop geometry and return navigation; manual visual acceptance remains separate.

## Providers and balancing

The native C# registry owns stable game and observation keys. Providers read authoritative completion ledgers and cumulative statistics; the engine observes monotonic counter deltas, stores per-game totals and never revalues earned points. Missing historical data is not guessed. First Lounge entry credits available historical facts once. A smaller source never lowers a watermark. New games register their own fact provider and names; the menu enumerates native snapshots, including retained points of retired modes. The registry balance version applies to future deltas; keep observation keys stable across balancing changes.

- Sudoku: six difficulties (20–350 MP), daily bonus, hintless facts; X, Killer, Jigsaw, Samurai and Mini use variant/difficulty/size profiles.
- Solitaire: all six variants and Spider 1/2/4 suits (60–400 MP).
- Word Search: all six difficulties (15–120 MP), hintless bonus from matching receipts.
- Memory: all five difficulties (15–165 MP), perfect-run bonus from matching receipts.
- Jigsaw: eight sizes (30–2,400 MP).
- Midnight Chess: wins against Easy / Normal / Hard / Expert award 40 / 90 / 180 / 320 MP; no points for draws, losses or resignations.
- Midnight Jewels: 30 MP per new permanent campaign star (30/60/90 MP for a first one-/two-/three-star clear). Upgrading a level grants only the additional stars; Cozy clears grant none. Existing earned stars count once, with up to 9,000 MP for the current 100 levels.
- Midnight Sweep: three difficulties (35/95/200 MP), no-scan and fast expert wins.
- Nonograms: all five raster sizes, one-time per puzzle, additional durable hintless/clean quality flags.
- Mahjong: individual layout size and tier, one-time per layout, hintless/flawless flags.
- Bastion: completed waves, first-stage clears, best waves, victories and perfect/minimal wins. New waves record stage for additional difficulty weighting.
- Tales from the Backroom: completed runs, unique endings and campaign-specific weighting for new runs. Chapter rewards are not yet tracked.

Rates are initial design values, not measured earnings per hour. Historical campaign and stage-specific detail that was not recorded before this version is not reconstructed. Finite puzzles grant their existing unique completion facts; repeatable games use the native game receipts. No time-based or AFK rewards.

## Transactions and maintenance

The native Lounge aggregate journal commits earned masteries and Exchange spending with the profile and bankroll. Exchange requires a valid Lounge session, current spent counter, positive available points, and overview context. A replay of an already accepted spent counter cannot pay twice. Browser commands never determine the rate or write reward amounts. Existing profile transaction snapshots preserve the new state. No new standalone save file.

Add provider tests for each new game and variant, stable observation keys, repeat/recovery behavior and reasonable time-to-reward estimates. Validate actual Windows UI at FHD/QHD before manual acceptance. Independent milestone cash rewards and exclusive cosmetics are not included in v1.
