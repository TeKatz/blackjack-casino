# Development updates and installation compatibility

## Current release sources

| Channel | Source | Publication |
| --- | --- | --- |
| **Development** | `dev` | Tested Windows workflow publishes the mutable `development` GitHub release |
| **Stable** | Reviewed `main` and explicit `vX.Y.Z` version tag | Stable release workflow; **not** triggered merely by merging `dev` |
| **Feature branches** | `feature/*`, `fix/*`, other PR branches | CI previews only; **not** in-app updates |

**Availability (November 2026):** The public Releases list currently offers the `development` pre-release, not a newly tagged native Stable build. The `main` source now contains the native host cutover; an explicit tagged build and release validation are still required before advertising a new native Stable version.

The Development workflow in `.github/workflows/development-release.yml` has matching **`dev` push filter and job-level guard**. The publisher calls the reusable `ci.yml` workflow, which runs repository validation before Windows build/test/package validation and the change-dependent Gambit Balance Lab. The publication job consumes only the verified candidate from the same run and rechecks the `dev` head, version, SHA-256 and size before modifying the mutable release. Unambiguously non-packaged documentation-only pushes run the repository checks without publishing a new package, but only if no unpublished production changes remain relative to the published Development commit. Development runs are serialized to avoid canceling release replacement halfway through; obsolete candidates cannot publish. Manual Development dispatch forces full validation. A failed CI/job/package verification is not a published Development update. The published in-app manifest remains:

`https://github.com/TeKatz/blackjack-casino/releases/download/development/update-manifest.json`

The full historical migration between `feature/*`, `develop` and `dev`, along with earlier updater repairs, is preserved in the [release history archive](https://github.com/TeKatz/blackjack-casino/blob/cf2e7fd2eab90d60b26eec4b2f724f96494783c4/docs/archive/development-release-history.md).

## Smart CI: dependency-aware validation

Ordinary Development builds compare against the exact published Development SHA, not only the preceding push. Known leaf areas select their frontend test families and reverse static local-reference dependents (including generated asset aliases); .NET uses explicit conservative family exclusions and reverse Core type-reference scanning, leaving shared, unclassified and non-conventional tests active. Shared/unknown source, deleted files, manual/integration runs and classifier failures use full suites. Core slot changes select all five slots; shared lounge changes select its activities. This is conservative path/ownership and type-reference-based C# selection, not runtime coverage or a complete semantic call graph. Cross-references to unclassified Core types force full validation. Build, type checking, native protocol smoke, packaged WebView2 startup, baseline Blackjack and selected route checks, developer authorization, asset integrity, licensing, package verification and publication checks remain required.

Deepwell-only changes select its native units, including standalone save migrations, the shared baseline and the packaged Deepwell WebView2 probe. The historical WPF cutover rehearsal remains tied to shared migration and host impact. A change to shared asset metadata can join this scope only when the exact published-base and head objects prove that the manifest adds local generated Deepwell aliases and that any ignore additions are exact paths for those aliases. Unknown, removed or cross-mode paths and full or manual validation retain their existing safety rules.

Game documentation in `docs/games/` is non-packaged prose and does not widen test selection (a documentation-only push can skip the Windows build). Packaged patchnotes, original asset license files and reviewed license data/notices still trigger packaging and every existing license/asset gate, but do not by themselves require unrelated game regressions. Recognized model/material files in known asset roots are assigned to their game, and baseline test files with known frontend ownership retain their area when edited. Executable licensing tools, shared asset routing, unknown files, and critical shared systems still fail open to full. The classifier self-check exercises a mixed District content change against the tracked dependency graph without requiring a fixed test count.

Reviewed game-specific bridge tests and District's local economy suite now follow their owning game (shared protocol and currency/save contracts remain baseline). Local lobby presentation tests follow their own area and reverse references rather than running for every leaf patch. Only an entirely browser-local Pinball, Billiards or Singularity change with a successful selective plan can omit .NET unit execution; any unknown/shared or native production change still requires it. Native compilation, protocol/storage smoke, packaged WebView2 route checks and package verification remain mandatory. Frontend type checking and production build precede Vitest so compilation failures stop before test execution. Historical mixed patch suites are consolidated into their owning tests; decorative artwork structure and fixed visual counts are not release contracts.

The repository job logs the selected areas and test mode; the job summary reports the selected frontend file count and excluded .NET class count. The Windows job checks for actual test results. Non-Development CI and Stable remain full; manually dispatch Development for full validation. Do not broaden the known-leaf allowlist without checking cross-system dependencies.

The Manor Web export is reused only in selective builds, with an exact key covering the Godot project, version, scripts, notices and cache implementation, plus a verified complete SHA-256 file inventory. Missing or invalid cache regenerates and smoke-tests the export. Full validation always regenerates it. No partial cache key or stale export is accepted.

## What is published

- A self-contained Windows `blackjack-casino-win-x64.zip` application archive.
- `BlackjackCasino.NativeShell.exe`, locally bundled React/PixiJS pages, the required Godot programs/assets and the external updater.
- A **WPF-free** `BlackjackCasino.Desktop.exe` compatibility alias for older shortcuts and pre-cutover updater contracts.
- Versioned release notes, the update manifest and package integrity metadata (including exact size and SHA-256).

`BlackjackCasino.MigrationDiagnostics.exe` is **not** published. It is a developer-only offline rehearsal program.

## Player-facing News and technical release notes

The NativeShell displays **News once per new process start**, after the genuine React lobby receives the first native snapshot. Returning from a game to the lobby does not reopen the dialog; the sidebar **News** entry can always reopen it manually. This is a session-only flag and is not written to the player's profile.

Both release channels generate the same bilingual, categorized editorial patchnotes for GitHub and the installed casino. The generator compares the actual previous published Development commit (or previous reachable Stable tag) with the build commit, collects new or revised structured entries from `docs/patchnotes/`, and uses conservative affected-area descriptions for undocumented production changes. Tests, build-only and documentation commits never become raw player news. Unknown changes do not acquire invented features. Maintenance-only builds receive an explicitly labeled maintenance entry.

The generated `release-notes.json` is produced before the native build and copied to both output and publish directories through the MSBuild `PlayerNewsFile` property. Release WebView2 smoke requires the version-matched file to be visible in the actual lobby. ZIP verification compares the local and packaged bytes and verifies the exact source commit, version and channel; Development repeats the check on downloaded published assets. Runtime News is offline and does not request GitHub. Missing or stale files display clearly labeled general highlights. The updater manifest and integrity checks are unchanged.

See [patchnote authoring](../patchnotes/README.md) for the required bilingual entries and the generation workflow.

## In-app updates and safety

The update service reads the selected Stable or Development manifest and checks semantic-version ordering, channel compatibility and minimum updater version. Downloads are staged outside the running application directory, validated before activation, and installed by the separate updater process. Transient file locks are retried; an activation failure attempts to restore the previous installation, and diagnostics are written to the local updater log.

The existing `NativeShellPreview` player-data root and `Candidates/development` profile are **not** installation files and must never be replaced by a ZIP update. The normal native startup selects existing progress before attempting a one-time copy-only import of older saves. Modern updates restart NativeShell directly; the WPF-free old-name alias supports legacy upgrades.

A GitHub PR build or CI artifact is **not** the same as a successful published Development release. For checking current delivery, inspect the workflow run and the assets on the [Development release](https://github.com/TeKatz/blackjack-casino/releases/tag/development).

## Contributor verification

1. Check the exact `dev` HEAD and all required Windows/frontend/contract checks.
2. Verify Godot and native package assets, both executable names, version metadata and checksum.
3. Verify the manifest and downloadable release assets; separately test updates from older installed versions.
4. Do not change the Development source branch or Stable tag policy without an explicit reviewed release-routing change.

See [branch policy](branching-and-release-policy.md), [architecture](architecture.md), [Contributing](../../CONTRIBUTING.md), and [current roadmap](modernization-roadmap.md).

## Historical updater compatibility

Schema-v1 release compatibility is independent of the application version. Preserve the supported preview-era minimum updater version until the protocol changes; see the [original compatibility note](https://github.com/TeKatz/blackjack-casino/blob/cf2e7fd2eab90d60b26eec4b2f724f96494783c4/docs/update-compatibility.md).
