#!/usr/bin/env python3
"""Exercise the release inventory on a synthetic ZIP without modifying a release."""
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from zipfile import ZIP_DEFLATED, ZipFile
from report_package import verify_artwork

class PackageReportTests(unittest.TestCase):
    def test_sizes_and_byte_identical_entries(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            package = root / "example.zip"
            output = root / "report.json"
            with ZipFile(package, "w", compression=ZIP_DEFLATED) as archive:
                archive.writestr("ModernFrontend/album/a.png", b"sample")
                archive.writestr("ModernFrontend/lobby/a.png", b"sample")
                archive.writestr("ModernFrontend/manor3d/game.pck", b"unique")
                archive.writestr("empty/", b"")
            subprocess.run([sys.executable, str(Path(__file__).with_name("report_package.py")),
                            str(package), "--output", str(output)], check=True)
            data = json.loads(output.read_text(encoding="utf-8"))
            self.assertEqual(data["zipBytes"], package.stat().st_size)
            self.assertEqual(data["files"], 3)
            self.assertEqual(data["uncompressedBytes"], 18)
            self.assertEqual(data["duplicateBytes"], 6)
            self.assertEqual(data["groups"]["ModernFrontend/album"]["bytes"], 6)
            self.assertEqual(len(data["duplicates"]), 1)
            self.assertEqual(set(data["duplicates"][0]["paths"]),
                             {"ModernFrontend/album/a.png", "ModernFrontend/lobby/a.png"})

    def test_final_artwork_contract(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / "frontend").mkdir()
            (root / "frontend/reserve-art.json").write_text('["reserve/"]', encoding="utf-8")
            (root / "source.png").write_bytes(b"original")
            (root / "frontend/shared-assets.json").write_text(json.dumps([
                {"source": "source.png", "target": "frontend/public/art/source.png"},
                {"source": "unused.png", "target": "frontend/public/reserve/unused.png"}
            ]), encoding="utf-8")
            (root / "frontend/retired-artwork.json").write_text(json.dumps([
                {"source": "source.png", "target": "frontend/public/lobby/art/old.png"}
            ]), encoding="utf-8")
            package = root / "example.zip"
            path = "ModernFrontend/art/source.png"
            old = "ModernFrontend/lobby/art/old.png"
            for contents, extra, valid in (
                (b"original", None, True),
                (b"changed", None, False),
                (b"original", old, False),
                (b"original", "ModernFrontend/reserve/unused.png", False),
                (b"original", path.upper(), False),
                (b"original", "MidnightDescent/MidnightDescent.pck", False),
            ):
                with ZipFile(package, "w") as archive:
                    archive.writestr(path, contents)
                    if extra:
                        archive.writestr(extra, contents)
                with ZipFile(package) as archive:
                    if valid:
                        self.assertEqual(verify_artwork(archive, root), 1)
                    else:
                        with self.assertRaises(ValueError):
                            verify_artwork(archive, root)

if __name__ == "__main__":
    unittest.main()
