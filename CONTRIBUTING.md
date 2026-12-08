# Contributing to The Midnight Club

The project is publicly readable, proprietary software. See [LICENSE](LICENSE) and [license and credits](docs/legal/index.md). Contributions require verified rights and recorded permission suitable for commercial distribution; no automatic copyright transfer is implied.

## Workflow

Read [AGENTS.md](AGENTS.md) and [current docs](docs/index.md). Verify active branches and release state. Use focused reversible commits on `dev`; `main` is the reviewed integration baseline. Preserve game rules, save compatibility and license notices. Branch/PR creation requires explicit approval.

## Windows validation

Use .NET 10 SDK from [global.json](global.json), the pinned Godot toolchain and Node.js matching the frontend package requirements. WebView2 Runtime is needed for native UI tests.

```powershell
python tools/check_repo_contract.py
python tools/check_asset_layout.py
python tools/check_native_cutover.py
python tools/check_localization.py
python tools/check_localization_coverage.py --strict-shell
python tools/check_adventure_localization.py
cd frontend
npm ci --no-audit --no-fund
npm test
npm run build
npm run assets:check
cd ..
python tools/check_asset_layout.py --generated
python tools/check_collection_art.py --check-generated
dotnet restore BlackjackCasino.sln
dotnet build BlackjackCasino.sln -c Release
dotnet test BlackjackCasino.sln -c Release --no-build
dotnet run --project src/BlackjackCasino.NativeShell -- --smoke
dotnet run --project src/BlackjackCasino.NativeShell -- --web-smoke
dotnet run --project tools/NativeMigrationDiagnostics -- --rehearsal-smoke
```

Run affected Godot and packaging gates using [Godot maintenance](docs/development/godot-maintenance.md) and [release policy](docs/development/branching-and-release-policy.md). Use synthetic data for migration rehearsal. Manual Windows layout, audio, resize/DPI, navigation, save/reopen and both languages remain separate from automated acceptance.

## Documentation and release

- Describe current behavior in the appropriate guide, not new dated Markdown worklogs. [Patchnotes](docs/patchnotes/README.md) are bilingual JSON fragments for player-visible changes.
- Preserve [asset pipeline](docs/development/asset-pipeline.md) and [licensing](docs/legal/index.md); never commit generated browser copies.
- Review exact CI logs, fix root causes, verify package and release target, document checks and limitations. No unreviewed Stable tags.
