"""Verify the shipped notices in an actual Windows release ZIP."""
import argparse
import json
from pathlib import Path
from zipfile import ZipFile
from native_license_notices import verify_zip

ROOT = Path(__file__).resolve().parents[1]
FILES = {
    "THIRD-PARTY-NOTICES.txt": "THIRD-PARTY-NOTICES.txt",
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
    with ZipFile(args.package) as archive:
        verify_zip(archive)
        names = {name.replace(chr(92), "/"): name for name in archive.namelist()}
        for target, source in FILES.items():
            if target not in names or archive.read(names[target]) != (ROOT / source).read_bytes():
                raise SystemExit("Missing or altered license notice: " + target)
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
