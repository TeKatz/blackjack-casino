#!/usr/bin/env python3
"""Materialize the tracked Godot cursor mirrors from canonical browser SVGs."""
import argparse
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PROJECTS = ("manor-bonus-3d", "midnight-descent")


def expected_files(root):
    template = (root / "games/shared/cursor/casino_cursor.gd.in").read_text(encoding="utf-8")
    outputs = {}
    for state in ("normal", "pressed"):
        art = (root / f"frontend/public/cursor/casino-{state}.svg").read_bytes()
        marker = f"@@{state.upper()}_SVG@@"
        if template.count(marker) != 1:
            raise ValueError(f"Expected exactly one {marker} in cursor template")
        svg = art.decode("utf-8").replace("\r\n", "\n").rstrip("\n")
        if '"""' in svg or not svg.startswith("<svg ") or not svg.endswith("</svg>"):
            raise ValueError(f"Invalid cursor SVG: {state}")
        template = template.replace(marker, svg)
        for project in PROJECTS:
            outputs[root / f"games/{project}/art/casino-cursor-{state}.svg"] = art
    for project in PROJECTS:
        outputs[root / f"games/{project}/casino_cursor.gd"] = template.encode("utf-8")
    return outputs


def sync(root=ROOT, check=False):
    changed = []
    for path, content in expected_files(root).items():
        # Git may normalize text on Windows; compare logical text for .gd/.svg.
        normalize = lambda data: data.replace(b"\r\n", b"\n")
        if path.is_file() and normalize(path.read_bytes()) == normalize(content):
            continue
        changed.append(path.relative_to(root).as_posix())
        if not check:
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(content)
    if check and changed:
        raise SystemExit("Godot cursor mirrors differ; run python tools/sync_godot_cursor.py:\n" + "\n".join(changed))
    print(f"PASS: Godot cursor mirrors {'checked' if check else 'synchronized'} ({len(changed)} updated)")
    return changed


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true")
    sync(check=parser.parse_args().check)
