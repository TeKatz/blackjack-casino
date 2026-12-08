#!/usr/bin/env python3
"""Check the exact original Pixemith PNGs and their declared nine-slice metadata."""
import hashlib
import json
from pathlib import Path
import struct

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "src/BlackjackCasino.Assets/Valley/Pixemith"

def main():
    manifest = json.loads((ASSETS / "manifest.json").read_text(encoding="utf-8"))
    assert manifest["license"] == "CC0-1.0"
    assert "CC0 1.0 Universal" in (ASSETS / "LICENSE.txt").read_text(encoding="utf-8")
    files = manifest["files"]
    names = {f["name"] for f in files}
    assert len(names) == len(files) >= 22
    assert names == {p.name for p in ASSETS.glob("*.png")}
    aliases = json.loads((ROOT / "frontend/shared-assets.json").read_text(encoding="utf-8"))
    by_source = {e["source"]: e["target"] for e in aliases}
    for f in files:
        name = f["name"]
        assert Path(name).name == name
        raw = (ASSETS / name).read_bytes()
        assert raw[:8] == b"\x89PNG\r\n\x1a\n" and raw[12:16] == b"IHDR", name
        digest = hashlib.sha1(f"blob {len(raw)}\0".encode() + raw).hexdigest()
        assert digest == f["gitBlobSha"], name
        w, h = struct.unpack(">II", raw[16:24])
        assert (w, h) == (f["width"], f["height"]), name
        border = f["nineSlice"]
        if border is not None:
            assert all(isinstance(v, int) and v >= 0 for v in border.values()), name
            assert border["left"] + border["right"] < w and border["top"] + border["bottom"] < h, name
        source = (ASSETS / name).relative_to(ROOT).as_posix()
        assert by_source[source] == "frontend/public/valley/ui/" + name
    print(f"PASS: {len(files)} original Pixemith UI PNGs, dimensions and provenance.")
if __name__ == "__main__":
    main()
