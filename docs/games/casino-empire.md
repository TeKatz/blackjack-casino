# Casino Empire

Casino Empire is a dedicated **active incremental clicker** within The Midnight Club. The lobby title and artwork are preserved, but the old idle management mode has been replaced.

## Core loop

- Click the growing chip stack to earn construction credits.
- Buy finite upgrades across twelve casino buildings (up to level 8 each).
- Buildings generate passive credits; the income also scales the value of active clicking. Either playstyle can make progress, but active clicking remains useful.
- Each building has four visible development tiers (levels 1, 3, 5 and 8), shown on its expandable card.
- A single permanent milestone display shows the next reachable construction goal and its credit progress. The interface gradually reveals new buildings.
- Every 25th tap earns a deterministic triple-click reward (which can be improved in the active Prestige path). Reaching twenty building levels and the run-credit requirement unlocks a prestige reset with a permanent production multiplier.
- **Prestige I** introduces a left-hand **Legacy** rail without adding any UI clutter to a fresh run. It contains fifteen permanent purchases in three paths: High Roller (active clicking), Tycoon (passive production), and Inner Circle (both systems). Only the next purchase in each chain is revealed.
- Each reset grants **two Legacy points**, and twenty once-per-profile milestones grant **one point each**. Milestone tracks cover lifetime clicks, lifetime credits, peak building levels and prestige count; the UI shows the next goal in each group.
- Prestige investments and earned milestones survive further resets. The existing `v4` clicker save is maintained. Earlier Prestige levels are credited retrospectively on first load, once, without changing saved credits or building progress.
- Unattended earning is limited to four hours; there are no automatic building purchases.

The 1.0 reboot intentionally removes the legacy property portfolio, level-200 rooms, management automation, research trees, staff, projects, contracts, events, and owner dividend system. It also **removes the 18 former challenge-to-Empire production boosts** without altering the challenges themselves or their regular coins/cosmetics/pack rewards.

## Architecture

The C# `EmpireService` is authoritative for taps, prices, passive income, unlock requirements and prestige. React renders the UI but cannot mint credits or purchase upgrades itself.

The WebView2 protocol is `empire.command` version **2**, accepting `tap` (1–20 taps per batch), `building.upgrade`, `prestige`, `legacy.buy`, `tour.invest`, `tour.train`, `tour.book`, `tour.power` and `tour.place`. Each successful command is saved durably before an acknowledgement. Request IDs and expected revisions prevent duplicate payouts after retries and reconnects. The receipt cache is bounded; stale revisions cannot replay evicted commands.

The old Empire save schema 3 is **not compatible** with the new economy. Before loading a legacy started save, `PlayerStateStore` makes a one-time backup `player-state.pre-empire-clicker.json` alongside the native profile. The new Empire begins fresh; all non-Empire profile data is retained.

NativeShell embedded and detached WebView2 windows continue to use the same trusted route and profile writer. The outer casino bankroll stays independent of Empire construction credits.

## World tour

Each destination has an opening, residency and gala. Meet both room levels, total levels and any Prestige requirement. Each stage also needs fresh taps **or** fresh passive credits. Offline income counts within the usual cap. Spend the listed credits to complete the stage. Reaching the goal alone never spends credits. Each gala adds two percentage points of production up to +100%.

- **First run** — Neon Pier through Riviera Palace. One energy per tap, up to 150. Spend 50 for double taps, a 25% build discount from seven levels or a production advance from twelve. Rush and permits count uses, so leaving the game costs no time.
- **Prestige 1–4** — Kingsbridge through Onyx Exchange. Invest stars in six staff tracks with five permanent ranks each. A gala also unlocks one switchable specialty. The second set of six destinations strengthens those specialties.
- **Prestige 6–12** — Mirage Resort through Crown Summit. The final gala requires 92 levels. After it, circuits rotate the starting venue, require maxed room pairs and raise investment budgets up to circuit 100. Two stars refill an empty energy meter.
- **Floor plan** — Choose an open room and a square. A room already placed swaps with its target. A new room replaces the occupant without losing building levels. Adjacent rooms of different groups add 2.5% each to base production per shared edge. For an extra star, place the requested rooms together and meet the link target before investing. The requested pair itself can belong to the same group.

Prestige preserves the tour, stage counters, floor, team, stars and powers. Rooms produce links only while open. All fields are additive on v4 saves. Legacy points, tour stars and the main bankroll remain separate.
