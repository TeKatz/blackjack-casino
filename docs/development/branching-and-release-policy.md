# Branching, integration and releases

**Current policy (December 2026):** `dev` is the active long-lived Development branch, currently publishing the native WPF-free casino. `main` is the integration baseline for explicitly tagged Stable releases and now includes the WPF-free native cutover from `dev`. The historical `develop` branch was consolidated through [PR #59](https://github.com/TeKatz/blackjack-casino/pull/59); it is not the current Development publisher.

| Source | Responsibility |
| --- | --- |
| `main` | Tested, reviewed integration baseline; source for explicitly tagged Stable releases |
| `dev` | Active cumulative development branch; only source of the mutable in-app Development release |
| `feature/*`, `fix/*` | Exceptional, explicitly approved branches; no routine development or direct in-app updates |
| `vX.Y.Z` tags | Opt-in Stable release workflow from reviewed integration code |

The Development workflow has a **single `dev` push filter and matching job-level guard**. It invokes the shared `ci.yml` pipeline once, then publishes its exact validated Windows candidate only after all invoked checks succeed. Ordinary `dev` pushes do not launch a duplicate CI run. Documentation-only pushes retain repository validation; explicit dispatch runs full validation. Stable retains an independent tagged release build. A build that fails does not create a valid Development update. The installed update-manifest path is unchanged:

`https://github.com/TeKatz/blackjack-casino/releases/download/development/update-manifest.json`

The on-demand CC0 music importer is launched from default `main`, but it checks out/commits to `dev` and may explicitly dispatch Development Release on `dev`. A commit to `main` does not auto-publish Stable; an explicit version tag and release verification are required before advertising a NativeShell Stable build.

**History:** The earlier frontend integration (PR #36) and branch consolidation (PR #59) led to the current NativeShell-only architecture. Further post-cutover cleanup runs on `dev`; old WPF host code is not an alternative Development release path. For its timeline, see the [migration archive](https://github.com/TeKatz/blackjack-casino/blob/cf2e7fd2eab90d60b26eec4b2f724f96494783c4/docs/archive/native-shell-migration-phases.md).

Routine development uses focused commits directly on `dev`, with the current branch head verified before each update. Do not create a feature branch or pull request without explicit approval. The existing CI and Development release gates remain in force.

## Integration checklist

1. Synchronize with the newest integration baseline, inspect divergent commits, resolve conflicts deliberately without silently discarding changes, and keep save/RNG/payout contracts stable.
2. Run repository documentation and WPF-free architecture checks, localization parity, frontend tests/build, .NET tests, native WinForms/WebView2 game/navigation regression, plus updater/checksum validation for releases.
3. Confirm **the exact development or integration SHA** has completed required checks before reporting a verified update. Passing automation does not substitute for manual visual/audio/DPI/extended-session acceptance.
4. Use reviewed PRs only for explicitly approved integrations (including Stable). No unrelated force-push, tag, release-channel switch or deletion of historical branches.

For implementation details see [Development delivery](development-update-delivery.md), [architecture](architecture.md), and [contribution guide](../../CONTRIBUTING.md).
