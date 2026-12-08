# Godot maintenance

The two projects remain independent and can be opened directly in the Godot editor:

| Project | Renderer and output |
| --- | --- |
| [Manor bonus](../../games/manor-bonus-3d/project.godot) | Compatibility, single-threaded Web export for the native WebView2 host |
| [Midnight Descent](../../games/midnight-descent/project.godot) | Compatibility, Windows x64 executable and separate PCK |

## Common build tooling

[games/godot-version.txt](../../games/godot-version.txt) pins the editor and export templates. Both existing Windows build entry points use [godot_toolchain.ps1](../../tools/godot_toolchain.ps1), including selective template extraction, consistent failure reporting and shared legal notices. Each Windows CI/release job restores one editor/template cache before the Manor export and reuses the toolchain for Descent. No generated export is tracked. The Web output location, Windows executable names and all existing smoke tests are unchanged.

The Linux Godot smoke workflow now covers both projects, including the Manor geometry test. All Windows export and native-host smoke gates remain in place. Engine upgrades require a separate validation of both export targets.

## Common cursor

Canonical artwork lives in `frontend/public/cursor/`. The common script template is [casino_cursor.gd.in](../../games/shared/cursor/casino_cursor.gd.in). Run `python tools/sync_godot_cursor.py` after changing the template or canonical SVGs; `--check` verifies the mirrors without rewriting them. Six tracked mirrors (two scripts and four SVGs) intentionally remain editor-ready inside the projects, including inline art for early autoload. This avoids symlink and cross-project resource-loading problems, particularly on Windows. The existing native and browser PNG representations remain unchanged.

The shared [Godot license](../../games/shared/licenses/GODOT-LICENSE.txt) and [copyright notices](../../games/shared/licenses/GODOT-COPYRIGHT.txt) are copied to both export outputs. Game-specific assets, save locations, scene structure, protocol and gameplay are not changed by the shared infrastructure.

## Font import stability

Midnight Descent serializes editor resource imports with `editor/import/use_multiple_threads=false`. Godot 4.5.1 has a confirmed intermittent crash when importing multiple fonts concurrently ([upstream issue #111039](https://github.com/godotengine/godot/issues/111039)); a Windows CI import terminated with an access violation while importing Cinzel. The setting addresses the suspected concurrent import path without modifying the fonts, runtime threading, rendering settings, or export/acceptance requirements. All imports and smoke checks still must complete successfully. Reassess this setting separately when upgrading to an engine version containing the upstream fix.
