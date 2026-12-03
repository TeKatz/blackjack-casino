# Agent working agreement — The Midnight Club

This file is the repository-level instruction for coding assistants and ChatGPT Work. Read it before modifying code, workflows, releases, or documentation. See [CONTRIBUTING.md](CONTRIBUTING.md) for the human-facing checklist and the [documentation index](docs/index.md) for current game, architecture and historical guides.

## Responsibilities and product contract

- The product owner is the game director and hands-on game/bug tester; coding agents own technical investigation, implementation, integration, automated testing, documentation and CI. Do not require the owner to edit code, run terminal commands, or understand implementation terminology.
- Translate gameplay and visual feedback into concrete technical acceptance criteria. Ask the owner only for genuine product/design choices, not routine technical decisions.
- This is an offline-first Windows single-player **play-money** casino. Do not introduce real-money gambling, payment integrations, accounts, ads, tracking, or network requirements.
- Preserve existing player saves, rewards, cosmetics, accumulated statistics, stable IDs, languages and existing playable modes. Changes to probabilities, RTP, bet limits, reward math and save schemas require explicit documented intent and tests.

## Before any edit

1. Inspect current repository branches, open PRs, active Development release pin, and the source files involved; never infer the freshest branch from its name.
2. Identify concurrent work and base focused feature/fix changes on `dev` rather than historical migration branches. Do not delete, squash, force-push, reset, merge or repoint active branches without an explicit instruction.
3. Define a bounded scope, acceptance criteria, rollback and the tests that should prove it works. Use focused, reversible commits directly on `dev` and verify the expected branch head before updating it. Do not create new feature branches or pull requests for routine development; a separate branch requires explicit approval.
4. Review architecture and feature-specific docs; update the README and documentation when they are stale. Write from the perspective of the project, not from a transcript of decisions.
5. If a previously available GitHub write action fails or appears unavailable, rediscover the available GitHub tools, verify repository permissions and the current branch head, and retry transient failures safely. Do not equate missing tooling with denied access; report an actual blocker only after rechecking. Never overwrite concurrent changes or force-push to recover.

## Current product and release baseline

- **`dev`** is the permanent Development publisher and base for new work; `main` is the reviewed Stable integration baseline. The WPF host and its first-run cutover have been completed on `dev`, not merely piloted. `main` now contains the reviewed WPF-free NativeShell integration; a tagged Stable release remains a separate, explicitly verified operation. See [branching policy](docs/branching-and-release-policy.md).
- The Development publisher's push filter and job guard both select `dev`; the in-app update-manifest URL, channel and Stable tag requirements remain unchanged. Feature branches cannot publish through the Development workflow.
- Modern React/TypeScript/PixiJS local WebView2 surfaces cover the lobby and all casino games. The WinForms/WebView2 `BlackjackCasino.NativeShell` is the native Development release host. C# continues to own outcomes, payouts, progression and persistent receipts. On `dev`, the WPF project, XAML and legacy WPF game fallbacks have been retired.
- The four historical cutover/rollback tools live in `tools/NativeMigrationDiagnostics/` and run against synthetic data in CI; **they are not included in the shipped casino**. Existing player-data folders and the WPF-free compatibility launcher remain stable.
- Midnight Industries is discontinued: do not restore its sources, assets, routes, launcher or export workflows. Keep historical Git history and local player data intact. The remaining standalone game is Midnight Descent; Midnight Manor includes an integrated Godot Web bonus.
- The nine-phase repository maintenance series is implemented on `dev`. The acceptance baseline at `1cc34bd` passed all five triggered workflows and published a 355,889,283-byte Development ZIP. Phase 7 Godot smoke and Windows export checks passed at `6ad11b0`. These are historical verified checkpoints, not substitutes for checking the current head. See [maintenance acceptance](docs/development/maintenance-acceptance.md).
- Device-specific visual/audio quality, DPI, measured runtime performance, real-installation upgrade behavior and remaining localization still require validation.

## Architecture and modernization rules

- `BlackjackCasino.Core` remains UI-independent and authoritative for game outcomes, bet settlement, progression and durable state; no WPF/DOM/Pixi types in Core.
- Use TypeScript + React/HTML/CSS for text, controls and layout; PixiJS for sprite-based visuals, with local WebView2 in the native WinForms host. Do not reintroduce WPF, XAML or a second game-rules engine.
- Build a versioned, validated bridge from frontend commands to the C# application layer. The client does not set balance or payouts. Round IDs and commands must be idempotent, crash-safe and replay/recovery tested.
- RNG/outcome determination precedes visualization; no animation, skip, sound or speed preference may alter outcomes.
- No full-window scaling of text UI as raster content. Check legibility, pointer targets, keyboard behavior, reduced-motion preferences, resize/DPI, and Win10/Win11 behavior where practical.
- Maintain the WPF-free NativeShell, protected player-data import, receipt journals and old-updater-compatible executable alias. Do not reintroduce a silent legacy fallback or let a fresh import overwrite an existing native profile.

## Native and frontend maintenance

- Maintain the existing assembly, namespaces, internal visibility and single-file packaging. Extend the responsibility-specific partial files of `NativeShellForm` and `NativeCasinoRuntime`; do not recreate monolithic classes, duplicate mutable state, or reorder initialization and disposal casually.
- Use `src/BlackjackCasino.HostShared/HostSharedSources.props` for explicitly shared source membership. Keep consumer-specific files in the respective project; preserve Link paths, embedded resource names and per-consumer visibility. Do not introduce a separate HostShared DLL without reviewing resource lookup and distribution compatibility.
- Prefer `frontend/src/bridge/guards.ts` and `transport.ts` for equivalent validation, V1 envelopes and listener cleanup. Preserve protocol versions, request IDs, sessions, revisions, mode-specific bounds and V2 contracts. Keep C# authoritative; never weaken validation to share code.
- Use `frontend/src/audio/contextLifecycle.ts` for equivalent optional audio context resume/close operations. Preserve per-game cue timing, gain, gesture unlock and ownership. Dispose timers, subscriptions, renderers and audio resources with their owning surface.
- Preserve first-paint inline loading masks and game-specific CSS cascade; shared visual extraction requires equivalent behavior and real WebView2 regression evidence. See [native maintenance](docs/development/native-maintenance.md) and [frontend maintenance](docs/development/frontend-maintenance.md).

## Assets, performance and packaging

- Keep original image resolution, crop coordinates, texture quality and audio fidelity. Do not downsample, lossy-reencode or remove source assets as a speculative optimization; separate quality-affecting changes from maintenance and obtain explicit agreement.
- `src/BlackjackCasino.Assets/` is the canonical shared artwork source. Add or modify entries in `frontend/shared-assets.json` instead of duplicating assets in public folders. Use one canonical runtime path per source; lobby artwork reuses `/empire-art/`, `/nine-lives-art/` and `/album/atlas/`. Never restore aliases listed in `frontend/retired-artwork.json`.
- Run `npm ci` in `frontend/` and `npm run assets:sync` after source-art changes; verify with `npm run assets:check`. Never hand-edit or commit generated browser copies or the generated album manifest. Vite supplies all frontend assets to NativeShell through `frontend/dist`; do not reintroduce separate MSBuild copies of Empire or Nine Lives artwork.
- Never track generated dependency folders, Godot imports, builds or release packages. Preserve asset provenance and license notices; do not assume an unverified soundtrack is licensed.
- Measure package size using the actual ZIP report; distinguish tracked bytes, compressed download size, expanded size and runtime memory. For hot paths, prioritize proven redundant work, bounded caches and deterministic resource ownership over speculative changes to rendering or gameplay timing.
- Preserve updater manifest size and on-disk SHA-256 verification, cancellation, failure cleanup, transaction journals and rollback. Intermediate download progress is bounded to whole-percent buckets; report 100% only after verification. Reject oversized data before writing it. Do not delete unknown local files to enforce new package layouts; the journaled in-place fallback intentionally preserves them.
- See [asset pipeline](docs/development/asset-pipeline.md), [asset provenance](docs/development/asset-provenance.md) and [maintenance acceptance](docs/development/maintenance-acceptance.md).

## Godot development and shared infrastructure

- Keep `games/manor-bonus-3d/` and `games/midnight-descent/` independently editable. Manor is a single-threaded Web export to `frontend/dist/manor3d`; Descent is a Windows x64 executable with a separate PCK. Preserve project-local resources, export paths, host integration and save locations.
- `games/godot-version.txt` pins the engine. Use `tools/godot_toolchain.ps1` and the existing `build_manor_bonus_web.ps1` / `build_midnight_descent.ps1` entry points; use shared notices under `games/shared/licenses/`. Reuse the common Windows cache action. Validate both export targets before any engine upgrade.
- The canonical Godot cursor script template is `games/shared/cursor/casino_cursor.gd.in` and the SVG sources are in `frontend/public/cursor/`. Run `python tools/sync_godot_cursor.py` after changes and verify with `--check`. The six tracked project-local mirrors intentionally remain editor-ready; do not replace them with symlinks or external resource dependencies.
- Keep Descent's `editor/import/use_multiple_threads=false` while the pinned engine is affected by the intermittent parallel font-import crash. This is editor-only; do not change game threading or font fidelity. Reassess on a verified engine upgrade.
- Keep the Linux Godot game smoke workflow covering both projects and all Windows import/export, Manor geometry, Descent menu/model/gameplay checks. Do not merge unrelated Godot gameplay models for the sake of sharing code. See [Godot maintenance](docs/development/godot-maintenance.md).

## Documentation style

- Add a new bilingual structured fragment in `docs/patchnotes/` for every meaningful player-visible change in the same commit series. Use concrete player outcomes, not technical commit subjects. Follow [patchnote authoring](docs/patchnotes/README.md); keep published fragments immutable. Pure technical maintenance needs no fragment. The release generator reads the actual published-commit delta, supplements uncovered areas conservatively, and produces matching offline/GitHub notes. Never invent features or performance claims from commit names.
- Keep release-specific News version validation, pre-build generation, native WebView2 acceptance and packaged/published JSON identity checks enabled. A missing or stale feed must be labeled as general highlights, not as the current release.

- Document the **current product state, architecture, release policy, verified behavior, and outstanding work**. Historical sections must be clearly identified as such.
- Avoid conversational provenance and attributions of product decisions to individual participants. State what is implemented, enabled, approved for a channel, or awaiting verification without retelling who asked for it.
- Keep the README a concise entry point; place detailed milestones and technical decisions in linked documentation.
- The repository contract scans Markdown files for conversation-style directive phrasing. Resolve failures by rewriting the passage, not by excluding the affected file.

## Quality gates

- Every functional change needs tests at the appropriate layer: unit/contract tests for logic, state and wallet; host/UI smoke and screenshots for rendering; localization parity and German/English review for strings.
- Icon-only previous/next navigation must use a shared fixed-box SVG control rather than font arrow glyphs or a full-size text-button skin. For Gambit, reuse `GambitArrowButton`. Add or extend real WebView2 geometry checks for new navigation surfaces (center, containment, enabled/disabled states and stable dimensions). Markup tests alone do not prove visual correctness; see [presentation regression](docs/presentation-regression.md).
- For performance-sensitive UI, measure before/after and record environment, frame times, memory, CPU/GPU observations and resize scenarios. Never claim faster FPS without evidence.
- Run `python tools/check_repo_contract.py` whenever workflow or docs files change.
- On Windows, use `python tools/check_native_cutover.py`, `dotnet restore BlackjackCasino.sln`, `dotnet build BlackjackCasino.sln -c Release`, `dotnet test BlackjackCasino.sln -c Release --no-build`, `dotnet run --project src/BlackjackCasino.NativeShell -- --smoke` and `--web-smoke`, `dotnet run --project tools/NativeMigrationDiagnostics -- --rehearsal-smoke` (synthetic data only) plus affected frontend tests. Do not claim unexecuted checks passed.
- Run `python tools/check_asset_layout.py` and `python tools/check_native_cutover.py` for repository/layout changes. After frontend synchronization run `python tools/check_asset_layout.py --generated` and `python tools/check_collection_art.py --check-generated`; include `python tools/test_report_package.py` for packaging changes.
- Use the locked frontend dependencies and shared `.github/actions/frontend-build` action. Run `npm test`, `npm run build` and `npm run assets:check` in the frontend. Reuse `.github/actions/godot-toolchain-cache` rather than duplicating cache or download logic.
- For release packaging, retain the staged artwork verifier and final `python tools/report_package.py <package.zip> --output artifacts/package-size-report.json --verify-artwork` gate. Verify canonical artwork hashes, no retired aliases, no duplicate/case-conflicting ZIP paths, remaining Godot exports, original audio, manifest/checksum and updater compatibility. The size report is a CI artifact, not an update asset.
- Review all applicable workflows and the published artifact for the exact commit; inspect failing job logs and fix the root cause rather than disabling tests, analyzers or warnings-as-errors. Retry genuine transient failures only after checking their cause. Separate verified success, pending checks, skipped checks and manual acceptance. Do not claim a new release is available until its published target commit and assets are confirmed.
- Any dependency or SDK upgrade is an isolated, verified change. Prefer reviewed updates over untested blanket version bumps.

## Delivery, releases and reporting

- Leave `main` and `dev` protected from unverified updates. The Development workflow intentionally has both a branch push filter and a matching job guard; update **both** only when deliberately switching the channel.
- Do not bypass semver ordering, manifest integrity, updater compatibility or crash-recovery logic. Keep the existing updater and old installation migration path working until replacements pass real upgrade tests.
- A task report should include: changed paths/branch/PR, user-visible behavior, automated checks actually executed, checks not executed, known risks, and precise next steps for the game tester.
- Never describe proposed work as completed. Never silently change game mechanics to match a desired visual presentation.
