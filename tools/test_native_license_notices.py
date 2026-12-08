"""Regression tests for exact selected native licenses and verification."""
import json
import tempfile
import unittest
from pathlib import Path
from native_license_notices import (collect, verify, verify_zip, PROJECTS, RUNTIME_IDS,
                                    HOST_ID, WEBVIEW_ID, INDEX)
from zipfile import ZipFile


class NativeLicenseTests(unittest.TestCase):
    def test_selected_pack_and_package_notices(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            app = root / "app"
            app.mkdir()
            (app / "BlackjackCasino.NativeShell.exe").write_bytes(b"fixture")
            cache = root / "cache"

            def pack(name, version):
                directory = cache / name / version
                directory.mkdir(parents=True)
                (directory / "LICENSE.txt").write_text(f"License {name} {version}", encoding="utf-8")
                (directory / "THIRD-PARTY-NOTICES.TXT").write_text("Original notices", encoding="utf-8")
                return directory

            runtime = [pack(name, "10.0.8") for name in sorted(RUNTIME_IDS)]
            for name in RUNTIME_IDS:
                pack(name, "10.0.99")
            host = pack(HOST_ID, "10.0.8") / "runtimes/win-x64/native/singlefilehost.exe"
            host.parent.mkdir(parents=True)
            host.write_bytes(b"host")
            web = pack(WEBVIEW_ID, "1.0.4314.35")
            identity = WEBVIEW_ID + "/1.0.4314.35"
            for project in PROJECTS:
                obj = root / "src" / project / "obj"
                obj.mkdir(parents=True)
                libs = {identity: {"type": "package", "path": web.relative_to(cache).as_posix()}} if project == PROJECTS[0] else {}
                assets = obj / "project.assets.json"
                assets.write_text(json.dumps({"packageFolders": {str(cache): {}}, "libraries": libs,
                    "targets": {"net10.0-windows7.0/win-x64": {key: {} for key in libs}}}), encoding="utf-8")
                (obj / "native-license-inputs.txt").write_text("\n".join(
                    [f"runtime|{p}" for p in runtime] + [f"host|{host}", f"assets|{assets}"]), encoding="utf-8")

            collect(root, app, PROJECTS)
            index = json.loads((app / INDEX).read_text(encoding="utf-8"))
            self.assertEqual(len(index["packages"]), 4)
            self.assertNotIn("10.0.99", json.dumps(index))
            archive_path = root / "release.zip"
            with ZipFile(archive_path, "w") as archive:
                for path in app.rglob("*"):
                    if path.is_file():
                        archive.write(path, path.relative_to(app).as_posix())
            with ZipFile(archive_path) as archive:
                verify_zip(archive)
            path = app / index["packages"][0]["files"][0]["path"]
            path.write_bytes(b"changed")
            with self.assertRaises(ValueError):
                verify(lambda name: (app / name).read_bytes())
            (web / "LICENSE.txt").unlink()
            with self.assertRaises(ValueError):
                collect(root, app, PROJECTS)


if __name__ == "__main__":
    unittest.main()
