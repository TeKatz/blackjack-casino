# Godot maintenance

The remaining Godot project can be opened directly in the editor:

| Project | Renderer and output |
| --- | --- |
| [Manor bonus](../../games/manor-bonus-3d/project.godot) | Compatibility, single-threaded Web export for the native WebView2 host |

## Common build tooling

[games/godot-version.txt](../../games/godot-version.txt) pins the editor and export templates. The Manor Windows build entry point uses [godot_toolchain.ps1](../../tools/godot_toolchain.ps1), including selective template extraction, consistent failure reporting and shared legal notices. Each Windows CI/release job restores one editor/template cache before the Manor export. No generated export is tracked. The Manor Web output location and smoke tests are unchanged.

The Linux Godot smoke workflow covers Manor, including the Manor geometry test. All Windows export and native-host smoke gates remain in place. Engine upgrades require a separate validation of the Manor Web export target.

## Common cursor

Canonical artwork lives in `frontend/public/cursor/`. The common script template is [casino_cursor.gd.in](../../games/shared/cursor/casino_cursor.gd.in). Run `python tools/sync_godot_cursor.py` after changing the template or canonical SVGs; `--check` verifies the mirrors without rewriting them. Three tracked mirrors (one script and two SVGs) intentionally remain editor-ready inside Manor, including inline art for early autoload. This avoids symlink and external resource-loading problems, particularly on Windows. The existing native and browser PNG representations remain unchanged.

The shared [Godot license](../../games/shared/licenses/GODOT-LICENSE.txt) and [copyright notices](../../games/shared/licenses/GODOT-COPYRIGHT.txt) are copied to the Manor Web export. Game-specific assets, save locations, scene structure, protocol and gameplay are not changed by the shared infrastructure.

## Font import stability

The former standalone Descent project is paused and archived in [Casino Anomaly](https://github.com/TeKatz/casino-anomaly/tree/5aaee782c7a1cb5ba8bdc5584ff0c887a32a365f/experiments/midnight-descent). Its original engine settings and source notices remain with that project.
