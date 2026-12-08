"""Regression tests for exact selected native licenses and verification."""
import json
from io import BytesIO
import tempfile
import unittest
from pathlib import Path
from native_license_notices import (collect, verify, verify_zip, PROJECTS, RUNTIME_IDS,
                                    HOST_ID, WEBVIEW_ID, INDEX, official_host_notices, package_notices,
                                    desktop_component_notices, DESKTOP_ID, original_notices)
from zipfile import ZipFile
from unittest.mock import patch


class NativeLicenseTests(unittest.TestCase):
    def test_sdk_host_without_notice_uses_exact_official_package(self):
        with tempfile.TemporaryDirectory() as tmp:
            host = Path(tmp).resolve()
            version = "10.0.16"
            def fixture(package_version):
                stream = BytesIO()
                with ZipFile(stream, "w") as archive:
                    archive.writestr("host.nuspec", f"<package><metadata><id>{HOST_ID}</id><version>{package_version}</version><license type='file'>LICENSE.TXT</license></metadata></package>")
                    archive.writestr("LICENSE.TXT", "Original Microsoft license")
                    archive.writestr("ThirdPartyNotices.txt", "Original third party notices")
                return stream.getvalue()
            data, source = official_host_notices(host, version, lambda url: fixture(version))
            self.assertIn(f"/{version}/", source)
            self.assertEqual(data["LICENSE.TXT"], b"Original Microsoft license")
            self.assertIn("ThirdPartyNotices.txt", data)
            with self.assertRaisesRegex(ValueError, "identity mismatch"):
                official_host_notices(host, version, lambda url: fixture("10.0.99"))
            with patch("native_license_notices.official_host_notices", return_value=(data, source)) as fallback:
                self.assertEqual(package_notices(host, HOST_ID, version), (data, source))
                fallback.assert_called_once_with(host, version)
                with self.assertRaises(ValueError):
                    package_notices(host, WEBVIEW_ID, version)

    def test_desktop_missing_package_notices(self):
        with tempfile.TemporaryDirectory() as tmp:
            package = Path(tmp).resolve()
            (package / "LICENSE.TXT").write_bytes(b"Actual Windows distribution license")
            # Exercise the actual shipped fallback for the runner's version.
            extra, urls = desktop_component_notices("10.0.16", fetch=lambda _: self.fail("Vendored notices must be used"))
            self.assertEqual(len(extra), 2)
            self.assertTrue(all("/v10.0.16/" in url for url in urls))
            data, source = package_notices(package, DESKTOP_ID, "10.0.16")
            self.assertEqual(data["LICENSE.TXT"], b"Actual Windows distribution license")
            self.assertEqual(data["winforms-THIRD-PARTY-NOTICES.TXT"], extra["winforms-THIRD-PARTY-NOTICES.TXT"])
            self.assertEqual(data["wpf-THIRD-PARTY-NOTICES.TXT"], extra["wpf-THIRD-PARTY-NOTICES.TXT"])
            self.assertIn("dotnet/winforms/v10.0.16", source)
            with self.assertRaises(ValueError):
                desktop_component_notices("10.0.99", fetch=lambda _: b"not a notice")
            with self.assertRaises(ValueError):
                package_notices(package, "microsoft.netcore.app.runtime.win-x64", "10.0.16")

    def test_declared_license_with_noncanonical_root(self):
        with tempfile.TemporaryDirectory() as tmp:
            canonical = Path(tmp).resolve()
            (canonical / "nested").mkdir()
            (canonical / "LICENSE.TXT").write_bytes(b"Original license")
            (canonical / "package.nuspec").write_text("<package><metadata><license type='file'>LICENSE.TXT</license></metadata></package>", encoding="utf-8")
            alias = canonical / "nested" / ".."
            self.assertEqual(original_notices(alias), [canonical / "LICENSE.TXT"])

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
