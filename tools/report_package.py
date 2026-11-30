#!/usr/bin/env python3
"""Record actual ZIP component sizes and byte-identical packaged files; never modify a release."""
import argparse
import hashlib
import json
from pathlib import Path
from collections import defaultdict
from zipfile import ZipFile

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("package", type=Path)
    parser.add_argument("--output", required=True, type=Path)
    args = parser.parse_args()
    groups = defaultdict(lambda: {"files": 0, "bytes": 0, "compressedBytes": 0})
    candidates = defaultdict(list)
    duplicates = []
    with ZipFile(args.package) as archive:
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
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    print(f"Package: {report['zipBytes']:,} bytes, {report['files']} files, {report['duplicateBytes']:,} identical uncompressed bytes.")

if __name__ == "__main__":
    main()
