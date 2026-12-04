#!/usr/bin/env python3
"""Compile original PNG sprites into the Midnight Valley Asset Lab interchange format."""
import argparse
import base64
import json
from pathlib import Path
import re

MAX_BYTES = 3_000_000
AREA_SIZES = {"farm": (18, 18), "village": (52, 36), "woods": (36, 28), "home": (14, 12), "shop": (14, 12)}
TERRAIN = {"terrain-" + k for k in ("grass", "path", "water", "soil", "wet", "floor", "wall", "bridge-wood", "bridge-stone")}
SLOTS = TERRAIN | {"house", "tree", "fence"} | {
    f"crop-{k}-{i}" for k in ("carrot", "tomato", "pumpkin", "sunflower", "cabbage") for i in range(5)
} | {f"farmer-{d}-{a}" for d in ("up", "down", "left", "right") for a in ("idle", "walk")}


def integer(value, low, high):
    return type(value) is int and low <= value <= high


def valid_id(value):
    return isinstance(value, str) and (value in SLOTS or re.fullmatch(r"prop-[a-z0-9][a-z0-9-]{0,40}", value))


def validate(bundle):
    if not isinstance(bundle, dict) or bundle.get("schemaVersion") != 1:
        raise ValueError("Invalid schema")
    assets, placements = bundle["assets"], bundle["placements"]
    if not isinstance(assets, list) or not isinstance(placements, list) or len(assets) > 100 or len(placements) > 400:
        raise ValueError("Workspace limit")
    ids, tiles, total = set(), set(), 0
    for a in assets:
        key, w, h = a["id"], a["w"], a["h"]
        if not valid_id(key) or key in ids or not integer(w, 1, 96) or not integer(h, 1, 96):
            raise ValueError("Invalid asset: " + str(key))
        ids.add(key)
        if not integer(a["ax"], 0, w) or not integer(a["ay"], 0, h) or not integer(a["fps"], 1, 20):
            raise ValueError("Invalid anchor or FPS")
        if key in TERRAIN and (w, h, a["ax"], a["ay"]) != (16, 16, 0, 0):
            raise ValueError("Terrain must be 16x16, anchor 0,0")
        if not isinstance(a["frames"], list) or not 1 <= len(a["frames"]) <= 16:
            raise ValueError("Invalid frames")
        for frame in a["frames"]:
            if not isinstance(frame, str) or len(frame) != ((w*h*4+2)//3)*4 or len(base64.b64decode(frame, validate=True)) != w*h*4:
                raise ValueError("Invalid RGBA frame")
            total += len(frame)
        if "collision" in a:
            rects = a["collision"]
            if key.startswith("farmer-") or not isinstance(rects, list) or len(rects) > 16:
                raise ValueError("Invalid collision metadata")
            for r in rects:
                if not integer(r["x"], 0, w-1) or not integer(r["y"], 0, h-1) or not integer(r["w"], 1, w-r["x"]) or not integer(r["h"], 1, h-r["y"]):
                    raise ValueError("Collision outside sprite")
    for p in placements:
        key, x, y = p["id"], p["x"], p["y"]
        area = p.get("area", "farm")
        if area not in AREA_SIZES:
            raise ValueError("Invalid placement area")
        w, h = AREA_SIZES[area]
        if key not in ids or not key.startswith("prop-") or not integer(x, 0, w-1) or not integer(y, 0, h-1) or (area,x,y) in tiles:
            raise ValueError("Invalid placement")
        tiles.add((area,x,y))
    if total > MAX_BYTES-100000 or len(json.dumps(bundle, separators=(",", ":")).encode("utf-8")) > MAX_BYTES:
        raise ValueError("Workspace byte limit")
    return bundle


def compile_batch(manifest):
    from PIL import Image
    root = manifest.parent.resolve()
    data = json.loads(manifest.read_text(encoding="utf-8"))
    if data.get("schemaVersion") != 1:
        raise ValueError("Invalid source manifest version")
    assets = []
    for source in data["assets"]:
        a = {k: source[k] for k in ("id", "w", "h", "ax", "ay", "fps")}
        if "collision" in source:
            a["collision"] = source["collision"]
        w, h = a["w"], a["h"]
        if not integer(w,1,96) or not integer(h,1,96):
            raise ValueError("Invalid frame dimensions")
        path = (root / source["png"]).resolve()
        if root not in path.parents or path.suffix.lower() != ".png" or not path.is_file() or path.stat().st_size > 4_000_000:
            raise ValueError("Invalid PNG path or size")
        with Image.open(path) as image:
            sw, sh = image.size
            if image.format != "PNG" or getattr(image, "n_frames", 1) != 1 or sw % w or sh % h or not 1 <= sw//w * (sh//h) <= 16:
                raise ValueError("PNG must be a static, complete grid of 1–16 frames")
            rgba = image.convert("RGBA")
            a["frames"] = [base64.b64encode(rgba.crop((x,y,x+w,y+h)).tobytes()).decode("ascii")
                           for y in range(0,sh,h) for x in range(0,sw,w)]
        assets.append(a)
    return validate({"schemaVersion": 1, "assets": assets, "placements": data.get("placements", [])})


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input", type=Path)
    parser.add_argument("--output", type=Path, help="Compile a PNG source manifest to a workspace JSON")
    args = parser.parse_args()
    if args.input.stat().st_size > MAX_BYTES:
        raise ValueError("Input exceeds workspace limit")
    if args.output:
        if args.output.exists():
            raise ValueError("Output already exists; choose a fresh batch filename")
        result = compile_batch(args.input)
        text = json.dumps(result, indent=2) + "\n"
        if len(text.encode("utf-8")) > MAX_BYTES:
            raise ValueError("Export exceeds workspace limit")
        args.output.write_text(text, encoding="utf-8")
    else:
        result = validate(json.loads(args.input.read_text(encoding="utf-8")))
    print(f"PASS: {len(result['assets'])} assets, {len(result['placements'])} placements")


if __name__ == "__main__":
    main()
