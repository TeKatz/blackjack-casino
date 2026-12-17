#!/usr/bin/env python3
"""Record actual ZIP component sizes and byte-identical packaged files; never modify a release."""
import argparse
import hashlib
import json
from pathlib import Path
from collections import defaultdict
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]

def verify_district(archive, root, folded):
    library = root / "frontend/public/district/kenney"
    prefix = "ModernFrontend/district/kenney/"
    manifest = json.loads((library / "manifest.json").read_bytes())
    live = set(json.loads(archive.read(prefix + "runtime.json")))
    if not live:
        raise ValueError("Empty district runtime inventory")
    for pack in manifest["packs"]:
        for model in pack["models"]:
            key = f"kenney/{pack['pack']}/{model['id']}"
            for field in ("obj", "mtl", "preview"):
                relative = pack["pack"] + "/" + model[field]
                path = prefix + relative
                if key in live:
                    if archive.read(path) != (library / relative).read_bytes():
                        raise ValueError(f"District asset differs from source: {path}")
                elif path.casefold() in folded:
                    raise ValueError(f"Unused district asset in ZIP: {path}")
            live.discard(key)
    if live:
        raise ValueError(f"Unknown district models: {sorted(live)}")


def verify_artwork(archive, root=ROOT):
    """Validate the final ZIP, not just its pre-compression staging directory."""
    entries = json.loads((root / "frontend/shared-assets.json").read_text(encoding="utf-8"))
    retired = json.loads((root / "frontend/retired-artwork.json").read_text(encoding="utf-8"))
    names = [entry.filename for entry in archive.infolist() if not entry.is_dir()]
    folded = {name.casefold() for name in names}
    if len(folded) != len(names):
        raise ValueError("Package contains duplicate or case-conflicting file paths")
    for name in folded:
        if name.startswith('midnightdescent/'):
            raise ValueError(f"Retired standalone game in ZIP: {name}")
    for entry in retired:
        path = "ModernFrontend/" + entry["target"].removeprefix("frontend/public/")
        if path.casefold() in folded:
            raise ValueError(f"Retired duplicate artwork in ZIP: {path}")
    reserve = tuple(json.loads((root / "frontend/reserve-art.json").read_bytes()))
    if (root / "frontend/public/district/kenney").is_dir():
        verify_district(archive, root, folded)
    checked = 0
    for entry in entries:
        target = entry["target"]
        if not target.startswith("frontend/public/"):
            continue
        relative = target.removeprefix("frontend/public/")
        path = "ModernFrontend/" + relative
        if relative.endswith(".png") and relative.startswith(reserve):
            if path.casefold() in folded:
                raise ValueError(f"Reserve artwork in ZIP: {path}")
            continue
        expected = hashlib.sha256((root / entry["source"]).read_bytes()).digest()
        with archive.open(path) as stream:
            actual = hashlib.file_digest(stream, "sha256").digest()
        if actual != expected:
            raise ValueError(f"Artwork differs from source in ZIP: {path}")
        checked += 1
    return checked

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("package", type=Path)
    parser.add_argument("--output", required=True, type=Path)
    parser.add_argument("--verify-artwork", action="store_true", help="Verify canonical artwork bytes and retired paths in the final ZIP")
    args = parser.parse_args()
    groups = defaultdict(lambda: {"files": 0, "bytes": 0, "compressedBytes": 0})
    candidates = defaultdict(list)
    duplicates = []
    with ZipFile(args.package) as archive:
        verified = verify_artwork(archive) if args.verify_artwork else None
        files = [entry for entry in archive.infolist() if not entry.is_dir()]
        for entry in files:
            parts = entry.filename.split("/")
            group = parts[0] if len(parts) > 1 else "(root)"
            if group == "ModernFrontend" and len(parts) > 2:
                group += "/" + parts[1]
            stats = groups[group]
            stats["files"] += 1
            stats["bytes"] += entry.file_size
            stats["compressedBytes"] += entry.compress_size
            if entry.file_size:
                candidates[(entry.file_size, entry.CRC)].append(entry)
        for matches in candidates.values():
            if len(matches) < 2:
                continue
            hashes = defaultdict(list)
            for entry in matches:
                digest = hashlib.sha256()
                with archive.open(entry) as stream:
                    for block in iter(lambda: stream.read(1024 * 1024), b""):
                        digest.update(block)
                hashes[digest.hexdigest()].append(entry)
            for same in hashes.values():
                if len(same) > 1:
                    duplicates.append({"paths": [e.filename for e in same], "bytesPerFile": same[0].file_size,
                                       "redundantBytes": sum(e.file_size for e in same[1:])})
        report = {"zipBytes": args.package.stat().st_size, "files": len(files),
                  "uncompressedBytes": sum(e.file_size for e in files), "groups": dict(sorted(groups.items())),
                  "duplicateBytes": sum(g["redundantBytes"] for g in duplicates),
                  "duplicates": sorted(duplicates, key=lambda g: -g["redundantBytes"]),
                  "largest": [{"path": e.filename, "bytes": e.file_size, "compressedBytes": e.compress_size}
                              for e in sorted(files, key=lambda e: -e.file_size)[:30]]}
    if verified is not None:
        report["verifiedArtworkFiles"] = verified
        print(f"PASS: {verified} original artwork files verified in final ZIP; retired aliases absent.")
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    print(f"Package: {report['zipBytes']:,} bytes, {report['files']} files, {report['duplicateBytes']:,} identical uncompressed bytes.")

if __name__ == "__main__":
    main()
