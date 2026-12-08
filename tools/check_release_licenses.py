"""Verify the shipped notices in an actual Windows release ZIP."""
import argparse
import hashlib
import json
from pathlib import Path
from zipfile import ZipFile
from native_license_notices import verify_zip
from check_asset_licenses import check as check_assets

ROOT = Path(__file__).resolve().parents[1]
FILES = {
    "LICENSE.txt": "LICENSE",
    "COMMUNITY-CONTENT.md": "docs/legal/COMMUNITY-CONTENT.md",
    "THIRD-PARTY-NOTICES.txt": "docs/legal/THIRD-PARTY-NOTICES.txt",
    "Licenses/ASSET-LICENSES.json": "frontend/src/lobby/asset-licenses.json",
    "Licenses/GeneralUser-GS-license.txt": "src/BlackjackCasino.Assets/Music/GeneralUser-GS-license.txt",
    "Licenses/OFL-AlegreyaSans.txt": "games/midnight-descent/fonts/OFL-AlegreyaSans.txt",
    "Licenses/OFL-Cinzel.txt": "games/midnight-descent/fonts/OFL-Cinzel.txt",
    "ModernFrontend/manor3d/GODOT-LICENSE.txt": "games/shared/licenses/GODOT-LICENSE.txt",
    "ModernFrontend/manor3d/GODOT-COPYRIGHT.txt": "games/shared/licenses/GODOT-COPYRIGHT.txt",
    "MidnightDescent/GODOT-LICENSE.txt": "games/shared/licenses/GODOT-LICENSE.txt",
    "MidnightDescent/GODOT-COPYRIGHT.txt": "games/shared/licenses/GODOT-COPYRIGHT.txt",
    "MidnightDescent/OFL-AlegreyaSans.txt": "games/midnight-descent/fonts/OFL-AlegreyaSans.txt",
    "MidnightDescent/OFL-Cinzel.txt": "games/midnight-descent/fonts/OFL-Cinzel.txt",
}

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("package", type=Path)
    args = parser.parse_args()
    check_assets(ROOT)
    with ZipFile(args.package) as archive:
        verify_zip(archive)
        names = {name.replace(chr(92), "/"): name for name in archive.namelist()}
        for target, source in FILES.items():
            if target not in names or archive.read(names[target]) != (ROOT / source).read_bytes():
                raise SystemExit("Missing or altered license notice: " + target)
        # Include the original per-pack credit/license files already mapped into Vite.
        aliases = json.loads((ROOT / "frontend/shared-assets.json").read_text(encoding="utf-8"))
        for alias in aliases:
            source = alias["source"]
            if not any(word in Path(source).name.lower() for word in ("credit", "license", "read-me")):
                continue
            if not alias["target"].startswith("frontend/public/"):
                continue
            target = "ModernFrontend/" + alias["target"][len("frontend/public/"):]
            if target not in names or archive.read(names[target]) != (ROOT / source).read_bytes():
                raise SystemExit("Missing or altered original asset notice: " + target)
        report = json.loads((ROOT / "docs/legal/audio-comparison.json").read_text(encoding="utf-8"))
        for track in report["tracks"]:
            target = "Music/Licensed/" + track["file"]
            if target not in names or hashlib.sha256(archive.read(names[target])).hexdigest() != track["packagedSha256"]:
                raise SystemExit("Missing or changed verified soundtrack: " + target)
        target = "ModernFrontend/licenses/frontend-dependencies.txt"
        if target not in names:
            raise SystemExit("Missing frontend dependency notices")
        content = archive.read(names[target]).decode("utf-8")
        lock = json.loads((ROOT / "frontend/package-lock.json").read_text(encoding="utf-8"))
        for path, meta in lock["packages"].items():
            if path and not meta.get("dev") and f"{path} @ {meta['version']} " not in content:
                raise SystemExit("Missing dependency notice: " + path)
    print("PASS: release ZIP contains required media, font, Godot, frontend and native runtime notices.")

if __name__ == "__main__":
    main()
