# Architecture

**Current Development architecture (November 2026).** The published Development casino runs directly as
`BlackjackCasino.NativeShell.exe` (.NET 10 WinForms + offline WebView2), with no
WPF, XAML or PresentationFramework references in that Development package. The `main` integration baseline now contains the same WPF-free native architecture. Stable publication still requires an explicit tagged release and verification.

## Layers and ownership

| Layer | Source | Responsibility |
| --- | --- | --- |
| Native Windows host | `src/BlackjackCasino.NativeShell/` | Real window, F11/focus, lifecycle, exact-origin WebView2, navigation, native emergency UI, separate Empire and Tales windows |
| Authoritative C# games | `src/BlackjackCasino.Core/` | RNG, wagers, settlement, completion, progression and game catalogs |
| Shared host sources | `src/BlackjackCasino.HostShared/` | Original save formats, preference/profile storage, validated command protocols, receipts and sound synthesis; linked as source into NativeShell, unit tests and AudioRender through an explicit shared-source manifest, under the `BlackjackCasino.HostShared` namespace |
| React/PixiJS UI | `frontend/` | The packaged local lobby, casino machines, Lounge activities, Arcade, Album and account screens |
| Godot games | `games/` | Integrated Manor 3D bonus, exported for offline use |
| Audio and artwork | `src/BlackjackCasino.Assets/` | Offline graphics, music, licensed material, icons, localization provenance |
| Update protocol | `src/BlackjackCasino.Update/` | Version/channel/manifest parsing and SHA-256 verification |
| External updater | `src/BlackjackCasino.Updater/` | Atomic staged replacement, rollback, restart of NativeShell |
| Compatibility name | `src/BlackjackCasino.CompatLauncher/` | **WPF-free** `BlackjackCasino.Desktop.exe` that starts NativeShell for older installed shortcuts/update helpers |

Shared browser artwork is materialized during the frontend build from the canonical asset directory. Existing URLs and package paths are preserved; see [asset pipeline](asset-pipeline.md).

## Game authority and browser trust

All wagers, spin results, level rewards, profile changes, shop purchases,
Roulette receipts, Blackjack settlements, Empire transactions, Manor checkpoints
and Lounge completions are resolved in C# before the browser is updated.
React/PixiJS and local Godot display settled state; they do not determine balances.
Each WebView2 page is loaded from local packaged assets and uses restricted,
versioned command protocols with exact page-origin checks, session/revision tokens
and idempotent request receipts. External navigation, popups, browser privileges
and WebView2 host objects are denied.

On a browser fault, the WinForms recovery surface provides retry/lobby or a
native game route where safe. There is **no WPF game fallback**.

## Player profiles

Settings → Player Profiles opens the local profile manager. The existing native career is registered in place as Main Profile. Additional careers use separate GUID-named directories under the existing native save root, including their own preferences, profile, history, game files, transaction journals and WebView2 storage. A registry writer lease and atomic selection record prevent concurrent profile switching; a switch saves the current runtime, releases its writer lock and restarts the full application with the chosen profile. Language, audio and presentation preferences are carried across the switch without copying progression. An initialized profile missing required save mirrors or with invalid JSON is not reset; a failed pending load reverts the selection. Profile names and developer status are local registry metadata. No delete, reset or cloning operation is provided in v1. The developer profile flag enables native F8 and unfinished game availability; it is an offline convenience gate, not security authentication. See the [profile manager guide](../systems/player-profiles.md).

## Saves and migration

Save and browser data are outside the installation folder under
`%LOCALAPPDATA%\BlackjackCasino`.
The existing Development NativeShell profile
`NativeShellPreview\Candidates\development` remains authoritative when present:
it must **never** be overwritten by a fresh copy of older legacy/WPF saves.
On first native launch without such a profile, the verified source importer stages
existing `player-state.json`, `profile.json`, `hand-history.json`, Manor
checkpoints and Arcade WebView2 localStorage. Fresh players use the existing
NativeShell default directory for compatibility.

The native runtime takes an OS-exclusive file writer lock; journals recover
interrupted receipt/payout state before gameplay. Invalid or incomplete imports
block the new host without starting the retired WPF client or destroying data.
Historical offline rollback/rehearsal commands remain available but are
**not** permission for concurrent native/legacy writers.

## Distribution

Development publishes the WPF-free NativeShell directly from `dev`.
Stable requires an explicit reviewed tag from verified `main`; merging Development into `main` alone does not publish Stable. The current **Development** package also carries a small WPF-free legacy-name compatibility executable, because already-installed older updaters validate
the existence of `BlackjackCasino.Desktop.exe` before atomic activation.
Modern updaters restart `BlackjackCasino.NativeShell.exe` directly.

CI gates include frontend tests, locale/art integrity, .NET unit and receipt
tests, native WebView2 startup/game navigation, packaged native album/Empire/Nine
Lives music and artwork hashes, and release SHA-256 verification.
Hardware Windows 10/11, accessibility, extended sessions and audio/device QA
are additional release acceptance tasks, not implied by a passing CI.

See [native migration history](native-shell-migration.md),
[Development delivery](development-update-delivery.md) and
[release branch policy](branching-and-release-policy.md).

## Post-cutover source hygiene

The former `BlackjackCasino.Desktop` C# namespace was retired from current
shared service, NativeShell and test sources. This is a compile-time rename;
no casino IDs, JSON fields, localized resource base names or player-data paths
were changed. `NativeShellPreview` remains the **existing on-disk save folder**
for compatibility with installed Development builds. The
`BlackjackCasino.Desktop.exe` WinForms alias is still required by older
updaters and pinned Windows shortcuts. The old all-false Phase A release
approval matrix was removed; runtime acceptance is enforced by CI, native
WebView2 and receipt smoke tests rather than a stale in-memory flag.

### Historical diagnostics are not shipped

The legacy cutover checkpoint, promotion rehearsal, WPF-compatible export and
simulated rollback code lives in `tools/NativeMigrationDiagnostics/`, an
**offline-only developer tool** referencing NativeShell's shared internal save
contracts. The published NativeShell no longer embeds these four workflows or
their old command-line entrypoints. CI runs the synthetic migration/rollback
rehearsal separately alongside the native casino smoke and real WebView2 tests.

The production runtime and the native form are organized as responsibility-specific partial classes. See [native host maintenance](native-maintenance.md) for the source layout and compatibility boundaries.

The production runtime is named `NativeCasinoRuntime`; navigation uses `NativeRouteCatalog` and update transport uses `CasinoUpdateService`. This internal naming cleanup does **not**
change the existing `NativeShellPreview` on-disk save location, the
`Candidates/development` import manifest, JSON fields, Frontend `nativePreview`
capability, exact page origins or write-ahead journal format.

## Documentation guide

The [documentation index](../index.md) separates current gameplay and engineering guides from preserved WPF migration history. The [project README](../../README.md) intentionally focuses on player features, download and getting started, not individual migration milestones.
