# Agent working agreement — The Midnight Club

Read this file and [Contributing](CONTRIBUTING.md), then the relevant [current documentation](docs/index.md) before editing.

## Ownership and workflow

- Product direction and manual game acceptance belong to the game director. Agents implement, test, investigate and deliver; ask only for genuine design choices. No requirement for the owner to run commands or edit code.
- Verify branches, active Development release, open PRs, concurrent work and exact source. Routine work uses focused reversible commits on `dev`; `main` is the integration baseline. No separate branches, PRs, resets, merges, force pushes or deletion of branches without explicit instruction.
- If a GitHub operation fails or access appears missing, rediscover tools, check repository permissions and branch head, retry transient failures safely, then continue. Do not equate missing tooling with permission denial or overwrite concurrent changes.
- Define scope, acceptance and rollback. Preserve established game mechanics unless explicitly changing them. Do not claim unexecuted tests passed or a release is published until target and assets are confirmed.

## Product and architecture

- Offline single-player Windows play-money game. No real-money gambling, payments, accounts, ads, tracking or ordinary-play network requirements.
- C# Core owns RNG, results, balances, receipts, payouts and saves; React/TypeScript/PixiJS in local WinForms/WebView2 is presentation. Keep the bridge versioned and validated, requests/revisions idempotent and crash-safe. UI previews and animation cannot mutate outcomes or advance saved RNG.
- Preserve player saves, rewards, cosmetics, stats, stable IDs, languages, rule versions, compatible executable names, and all playable modes. Changes to probability, RTP, economy or persistence need explicit intent and tests. Do not resurrect retired WPF/XAML, Industries or an independent legacy rules engine.
- Maintain responsibility-specific native partials and explicit shared-source membership in HostSharedSources.props; no accidental resource/assembly changes. Reuse bridge guards/transport and audio lifecycle where equivalent. Preserve loading masks, CSS cascade, listener cleanup and game-specific timing.
- Preserve actual font/UI legibility, keyboard/pointer behavior, motion preferences and resize/DPI. Full HD and QHD are the release layout targets; no blanket raster UI scaling. Use shared fixed-box SVG navigation controls, with actual WebView2 geometry checks.
- See [architecture](docs/development/architecture.md), [native compatibility](docs/development/native-shell-migration.md), [frontend](docs/development/frontend-maintenance.md), [native maintenance](docs/development/native-maintenance.md) and [QHD](docs/development/qhd-layout.md).

## Assets, Godot and delivery

- Canonical shared art: `src/BlackjackCasino.Assets/`; use `frontend/shared-assets.json` and generated aliases, never duplicate source artwork or restore retired aliases. Keep original resolution, crop, texture and audio fidelity; no speculative lossy optimization. Preserve all [licensing and provenance](docs/legal/index.md).
- Do not track dependency/build/import outputs. Use the existing frontend action and locked dependencies; run asset synchronization/checks. Keep the Manor Web Godot project, pinned engine, existing toolchain/export scripts and shared cursor mirrors. Midnight Descent is archived separately and must not be reintroduced by routine development. See [asset pipeline](docs/development/asset-pipeline.md) and [Godot maintenance](docs/development/godot-maintenance.md).
- Development publisher must keep matching `dev` push filter and job guard. Stable requires explicitly reviewed tags. Preserve updater manifest SHA-256/size/semver checks, cancellation, journals, rollback, profile paths and old-name launcher; do not delete unknown local files. Diagnostic migration tools are development-only, synthetic-data tests, never shipped.
- Measure actual ZIP and runtime performance, not claims based on tracked file count. Preserve package/artwork/license checks and source notices. No blanket SDK/dependency upgrades.

## Documentation and tests

- Current docs describe product state, verified behavior and open work, not conversation or obsolete implementation chronology. Keep README short, use [historical links](docs/history/index.md) instead of one file per patch. Add bilingual structured [patchnote fragments](docs/patchnotes/README.md) for meaningful player-visible changes; preserve published fragments, accurate News version and ZIP identity.
- Run `python tools/check_repo_contract.py` for docs/workflow edits; for layout/assets also `check_asset_layout.py`, `check_native_cutover.py`, generated asset and collection checks. For packaging use `test_report_package.py` and actual ZIP gates.
- For functional changes use appropriate unit/contract tests, frontend npm tests/build/assets check, localization, Windows solution restore/build/test, NativeShell `--smoke` and `--web-smoke`, synthetic migration rehearsal, Godot smoke/export when affected. See [Contributing](CONTRIBUTING.md) and [presentation regression](docs/development/presentation-regression.md).
- Add regression tests selectively for durable behavior, game rules, save/transaction integrity, security or reproducible high-impact bugs. For ordinary visual, UI and content patches use existing checks and manual acceptance, not new permanent tests. Consolidate mixed patch suites into their owning game. Extend an existing relevant suite before adding another file; do not lock artwork formats, literal CSS/source, fixed catalog counts or decorative geometry. Prefer manual acceptance for visual taste and real rendered checks for functional layout. Run fast packaged smoke for ordinary dev delivery; full regression on integration/manual runs and critical host changes.
- Smart CI selects known leaf areas on Development only, with full checks for shared/unknown changes and manual/integration runs. Do not widen selection by guessing ownership; preserve shared tests and exact-key validated Godot caching. See [Development delivery](docs/development/development-update-delivery.md).
- Check actual failed job logs, fix root cause without weakening functional tests. Separate verified results, pending checks, skipped checks and manual acceptance. Report branch/commit, changed scope, risks and next steps. Never claim background work or final release readiness without evidence.
