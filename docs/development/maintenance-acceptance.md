# Repository maintenance — final acceptance

The maintenance series preserves the native WinForms/WebView2 host, authoritative C# rules, existing game identities, player data, updater checks and the independently editable Godot projects. Midnight Industries is retired and excluded from active source and releases.

## Performance evidence

The Development package at commit `6ad11b0` is the pre-optimization baseline: 386,319,479 bytes (ZIP). Twelve redundant lobby aliases contained 30,786,848 bytes of original art. They now resolve directly to the existing Empire, Nine Lives and album files. No images or soundtracks were downsampled or recompressed. The [asset pipeline](asset-pipeline.md) checks source and output bytes. The next release's package-size-report measures actual ZIP and expanded sizes; do not infer working set or frame rate from ZIP size.

The update downloader bounds intermediate progress reports to 100 whole-percent buckets, plus completion after size and SHA-256 verification. It rejects data exceeding the manifest size before writing that chunk; the separate on-disk verification and failure cleanup remain intact. This is a bounded callback improvement, not a network bandwidth claim.

## Acceptance gates

| Layer | Required evidence |
| --- | --- |
| Repository | Required docs/links, canonical source mappings, retired game exclusion, source layout and compatibility guards |
| Frontend | Asset synchronization self-check, typecheck, unit tests, Vite build |
| Native | .NET build and unit tests, native and WebView2 smoke, original profile/receipt and migration rehearsal |
| Godot | Independent import, menu/model/gameplay smoke, Manor geometry and Web export, Descent Windows export |
| Distribution | Original art/audio verification, final ZIP artwork hash verification, no retired aliases, package report, update manifest and checksum |
| Visual | Existing presentation regression and manual Windows review of lobby, Empire, Nine Lives, album, both Godot modes |
| Update | Development install/update from the previous release, restart, profile and balances retained |

Automated results belong to the exact commit's GitHub Actions runs; do not record a pending test as passed. Real-device memory, startup latency and FPS must be measured separately on comparable hardware. Do not trade image fidelity or transaction durability for speculative performance improvements. Existing journaled in-place update fallback deliberately retains unknown files, so an older installation can retain unused files after a fallback update; new packages omit them.

## Release boundary

Development publishes from `dev`; Stable remains a separate explicit release from an appropriate stable tag. See [branch and release policy](../branching-and-release-policy.md), [native maintenance](native-maintenance.md), [Godot maintenance](godot-maintenance.md) and [presentation validation](../presentation-regression.md).
