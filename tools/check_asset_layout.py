#!/usr/bin/env python3
"""Verify canonical shared assets, ignored aliases, and tracked build hygiene."""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess

ROOT = Path(__file__).resolve().parents[1]
def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--generated", action="store_true")
    args = parser.parse_args()
    entries = json.loads((ROOT / "frontend/shared-assets.json").read_text(encoding="utf-8"))
    tracked = set(subprocess.check_output(["git", "ls-files", "-z"], cwd=ROOT).decode("utf-8").split("\0"))
    ignore = (ROOT / ".gitignore").read_text(encoding="utf-8").splitlines()
    targets = set()
    for entry in entries:
        source, target = entry["source"], entry["target"]
        assert source.startswith("src/BlackjackCasino.Assets/") and ".." not in Path(source).parts, source
        assert target.startswith("frontend/public/") or target == "frontend/src/lobby/albumArtManifest.json", target
        assert ".." not in Path(target).parts and target not in targets, target
        targets.add(target)
        assert source in tracked and (ROOT / source).is_file() and (ROOT / source).stat().st_size, source
        assert target not in tracked and "/" + target in ignore, target
        if args.generated:
            assert (ROOT / target).read_bytes() == (ROOT / source).read_bytes(), target
    assert len(targets) >= 66, "Shared browser artwork coverage unexpectedly decreased"
    assert len({entry["source"] for entry in entries}) == len(entries), "Duplicate runtime artwork source"
    retired = json.loads((ROOT / "frontend/retired-artwork.json").read_text(encoding="utf-8"))
    by_source = {entry["source"]: entry["target"] for entry in entries}
    for entry in retired:
        target = entry["target"]
        assert target not in targets and target not in tracked and "/" + target in ignore, target
        if entry.get("removedSource") is True:
            assert any(entry["source"] == f"src/BlackjackCasino.Assets/Jewels/{name}" and
                       target == f"frontend/public/jewels/{name}"
                       for name in ("gemstones_128.png", "ding.ogg")), target
            assert entry["source"] not in by_source and entry["source"] not in tracked and not (ROOT / entry["source"]).exists(), target
        else:
            assert entry["source"] in by_source, target
        if args.generated:
            assert not (ROOT / target).exists(), target
    obsolete_urls = {entry["target"].removeprefix("frontend/public") for entry in retired}
    obsolete_references = []
    for path in sorted(tracked):
        if path.startswith("frontend/") and Path(path).suffix in {".ts", ".tsx", ".js", ".css", ".html"}:
            content = (ROOT / path).read_text(encoding="utf-8")
            for obsolete in sorted(obsolete_urls):
                if obsolete in content:
                    obsolete_references.append(f"Obsolete art URL: {path}: {obsolete}")
    assert not obsolete_references, "\n".join(obsolete_references)
    for path in tracked:
        parts = path.split("/")
        assert not any(part in {".godot", "node_modules", "bin", "obj", "dist", "TestResults"} for part in parts[:-1]), path
        if parts[0] == "games":
            assert "build" not in parts[:-1], path
    sources = {}
    extensions = {".png", ".jpg", ".jpeg", ".webp", ".svg", ".wav", ".mp3", ".ogg"}
    for path in sorted(tracked):
        if path.startswith("src/BlackjackCasino.Assets/") and Path(path).suffix.lower() in extensions:
            sources[hashlib.sha256((ROOT / path).read_bytes()).digest()] = path
    for path in sorted(tracked):
        if path.startswith("frontend/public/") and Path(path).suffix.lower() in extensions:
            digest = hashlib.sha256((ROOT / path).read_bytes()).digest()
            assert digest not in sources, f"Duplicate shared asset: {path} / {sources.get(digest)}"
    print(f"PASS: {len(targets)} canonical browser aliases; no tracked generated artifacts or cross-root artwork duplicates.")

if __name__ == "__main__":
    main()
