# Native host maintenance

The WPF-free Windows host keeps its original assembly, namespace, public and internal APIs, state ownership and release layout. Large classes are split into partial-class files by responsibility; no extra runtime instance is introduced.

| Class | Files and responsibilities |
| --- | --- |
| NativeShellForm | Core form construction, fields, acceptance interface and shutdown; Navigation, ExternalGames, Bridge, Lobby, Updates, GameSnapshots, SpinAudio and Recovery |
| NativeCasinoRuntime | Core state, construction, lobby entry and disposal; Lounge, Empire, Scratchcards, Tables, ReelsAndRuby, NeonAndNineLives, Merge, Dice, Manor and Persistence |

All existing mutable state remains on the original owning instance. Receipt commits, rollback, profile writer lock, RNG, settlement, reward progression, browser sessions, timers and update verification retain their existing code. Keep initialization order and shutdown order intact when adding or moving fields.

## Shared host sources

The explicit [HostShared source manifest](../../src/BlackjackCasino.HostShared/HostSharedSources.props) defines the common source membership for NativeShell, the unit test assembly and AudioRender. Consumer-specific sources remain explicitly linked in their own project. The common manifest preserves the previous per-project file sets and IDE link paths.

HostShared remains source-linked rather than being moved into a new DLL. Resource lookup, embedded music and translation resource names, internal visibility, namespaces and the single-file distribution are therefore unchanged. A future separate assembly requires an independent review of these compatibility boundaries.

The native cutover check now validates the shared-source manifest, its consumer imports and duplicate membership. The Windows solution build, unit tests, real WebView2 smoke, save migration rehearsal and package/updater checks remain required. See [Contributing](../../CONTRIBUTING.md) and [architecture](architecture.md).

## Retired standalone prototype

Midnight Industries has been discontinued. Its Godot source, art, native launcher, lobby route, and export pipelines are removed from the active product. Midnight Descent has also been relocated to [Casino Anomaly](https://github.com/TeKatz/casino-anomaly/tree/5aaee782c7a1cb5ba8bdc5584ff0c887a32a365f/experiments/midnight-descent); Manor retains its integrated bonus. Historical Git commits and local user data are not rewritten.

Full-directory updates replace the old installation with the new package. The existing journaled in-place fallback intentionally preserves unrecognized files; a previous installation may retain the retired executable and pack after such an update. These files are not advertised or launched by the current casino. Local Godot user data is not deleted.
