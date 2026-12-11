# Nine Lives — Moonlit Rooftop cabinet

The playable Nine Lives cabinet is React/WebView2. PixiJS renders the ambient night sky; the
C# `NineLivesSession` remains authoritative for every spin, stake, result, bonus and payout.

## Cabinet presentation (November 2026)

- The eight packaged 1024px JPG symbols remain unchanged. The shared velvet reel tile
  uses the available height for the original square artwork, with a narrow edge fade.
  No separate scene or decorative illustration is placed in the symbol gutters.
- The top-right moon now has crater texture, rim lighting and a restrained halo/hover.
- Reels render as **three independent compositor-transform tapes** with deterministic visual
  filler and final rows from the settled C# spin. No 85ms symbol replacement loop or motion
  blur is involved. Staggered easing and recoil are cosmetic only.
- **Normal / Fast / Turbo** alters reel/feature timing, never RNG or accounting, and persists
  locally per cabinet. Reduced-motion and the existing animation setting skip cosmetic movement.
- **Autospins:** 10, 20, 50, 100 or unlimited. Every spin is an individual native receipt;
  the loop stops for insufficient balance, failed receipts or confirmation timeouts.
- A verified line win or bonus trigger adds a pulsing gold/violet glow to the outer cabinet
  rim. Payline overlays continue to use the C# winning-lines result.
- Nine Lives owns **eight new offline-synthesized sound cues** in `NineLivesAudio` for spin,
  reel stop, loss, win, big win, pounce, bonus and frenzy. Generic `SlotAudio` sounds are
  not played by this cabinet.
- Triple Nine / three Bonus icons: native strip weights are expressed per **1000**, with a
  slight increase in per-cell Bonus probability from 3.0% to 3.1% (30 to 31 weight points),
  offset by Yarn (280 to 279). Free-spin length and payout multipliers are unchanged.

## Regression coverage

- TypeScript tests verify deterministic reel destinations, speed ordering and idle 3×3 image
  topology; WebView2 startup smoke verifies that the packaged artwork, three reels and new
  controls render in Windows.
- C# tests check the exact strip weights, bonus trigger, receipt recovery and all eight
  standalone PCM cues, including amplitude bounds and fade-out.

### Uniform reel tiles and fixed cabinet engraving

The same `ReelTile` component, opaque velvet material, border, inner frame and
image sizing are used by both the retained settled grid and the compositor tapes.
Only their placement classes differ. The first and last tape frames still match
the authoritative visible and landing symbols. Fractional viewport dimensions
are retained when measuring the tape step, avoiding integer rounding at QHD.
Celestial engraving is fixed to the cabinet header, and the large reel frame is
finished in gold; neither is swapped when a reel stops. The original source
images, normal compositing and local Black Cat/White Cat adjustments remain.
No new assets or changes to the native engine, odds, bet or reel timing.

## Reactive cabinet polish (December 2026)

The cabinet and meters respond to each newly revealed native result: green for positive net, red for an outright loss, amber for partial returns or break-even, gold/violet for bonus or frenzy. Free spins with no payout remain neutral. Net is explicitly displayed separately from gross payout. Both bankroll displays count to the post-stake value while the reels move, then to the authoritative final balance on reveal; animation frames update only their text nodes. Motion-off and reduced-motion skip the count and pulses. No additional spin delay or new game-state logic is introduced.

### Jewel-lit full-width reel inlay

The shared reel surface now fills the lateral space with symmetrical engraved metal fans and a continuous jewel-toned light gradient keyed to each of the eight original symbols. One original static vector texture is reused for every panel; it is not a separate scene or an idle-only illustration. CSS sizes both side inlays from the remaining space beside the square image, keeping the picture contained and centered. The same template and computed style apply to settled and moving tiles, with no new animation loops or blur filters. The native layout smoke retains its existing symbol bounds and additionally checks the inlay on wide tiles.


## Adaptive play-money balance

The native runtime opts into the shared `AdaptiveSlotBalanceService` on paid spins. The V2 Nine Lives policy assists paid base spins with any net loss, including partial returns: at most four stakes in the wallet and at least two stakes of prior unrecovered loss, or eight non-profit paid spins and at least four stakes of prior unrecovered loss. Break-even and profitable outcomes are untouched. A valid ordinary-line outcome must return more than the stake but at most 5x the stake and must fit the absolute unrecovered-loss budget. Otherwise the natural outcome stands. No natural total payout is reduced, no feature symbols are introduced or removed, and no extra stake or progression event is created. The per-slot history survives profile saves; the unassisted overload remains available for baseline tests. Original symbol weights are not effective assisted odds.
Nine Lives preserves Wild and Bonus cells; Pounce events, natural bonus triggers, free spins, retriggers and Full Grid Frenzy are never assisted. Unmodified free-spin payouts reduce the deficit and are included in natural/effective return without counting as paid spins.
