# Midnight Dice

**Midnight Dice** is the casino's five-dice, Kniffel-style game, playable for relaxation or at a paid table against **three AI opponents**. Its current interface is a local React/PixiJS page in NativeShell, backed by the C# dice rules and saved receipts.

## Game modes

- **Casual:** Play a complete 13-category score sheet without wagering virtual credits.
- **Casino table:** Pay an entry fee, play against three AI players and receive prizes according to the final results. Entries and settlements use the shared casino bankroll.
- **Save and resume:** Existing ongoing games, score sheets, statistics and challenge progress are preserved.

## Playing and scoring

Roll five dice up to three times per turn. Hold selected dice between rolls, then record a legal category or scratch it for zero. The interface shows possible scores and keeps completed boxes locked. The underlying C# rules remain the established German-style Kniffel contract, including its additional-five-of-a-kind scoring.

The shop contains cosmetic dice sets. Equipped visual designs affect the display, not the random rolls or scoring. German and English UI, animation/audio preferences, and completion summaries are supported.

## Roll and score presentation

The 620 ms throw matches the existing 620 ms native dice cue, with diminishing
contacts around 85, 170, 290 and 430 ms. The six-sided cube uses a persistent
renderer and a single visible surface; at the final face-on position it
hands back to the flat SVG without an alpha crossfade. Held dice stay still.
The selection/focus outline follows the square die stage, not its caption.
A native roll token starts motion only once; reduced-motion and disabled
animations reveal the saved result immediately. Actual audio-device latency
and perceived smoothness remain Windows hardware acceptance checks.

The score sheet keeps its previous previews while the dice move. Positive
available entries use green score chips, zero-value scratch-only boxes use
a muted warm highlight, booked and not-yet-available rows remain neutral.
Selection changes color and inset borders without changing row dimensions.
Commands remain serialized until both receipt and matching-or-newer snapshot
arrive; identical snapshots do not restart presentation. The native sound
cue is prewarmed and is queued only for a newly committed action.

## Safety and testing

The browser sends only validated roll, hold and score intents. C# resolves each result, persists it and returns a receipt; browser refreshes cannot award the casino entry/prize twice. Windows smoke and .NET unit tests cover AI turns, exactly-once cash and XP accounting, saves, forfeit and recovery.

The former WPF dice view and WPF-only feedback smoke were retired. Their design and migration history are preserved in the [historical Midnight Dice implementation](https://github.com/TeKatz/blackjack-casino/blob/cf2e7fd2eab90d60b26eec4b2f724f96494783c4/docs/archive/midnight-dice-history.md). See [architecture](../development/architecture.md).
