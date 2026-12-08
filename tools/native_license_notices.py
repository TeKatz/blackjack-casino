"""Collect exact Windows publish package notices and verify their integrity."""
import argparse
import hashlib
import json
import re
import shutil
import xml.etree.ElementTree as ET
from pathlib import Path, PurePosixPath
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
PREFIX = "Licenses/Native/"
INDEX = PREFIX + "manifest.json"
PROJECTS = ("BlackjackCasino.NativeShell", "BlackjackCasino.Updater",
            "BlackjackCasino.CompatLauncher")
RUNTIME_IDS = {"microsoft.netcore.app.runtime.win-x64",
               "microsoft.windowsdesktop.app.runtime.win-x64"}
HOST_ID = "microsoft.netcore.app.host.win-x64"
WEBVIEW_ID = "microsoft.web.webview2"
NOTICE = re.compile(r"^(?:licen[cs]e|copying|notice|copyright|third[-_ ]?party[-_ ]?notices?)(?:[._ -].*)?$", re.I)
LICENSE = re.compile(r"^(?:licen[cs]e|copying)(?:[._ -].*)?$", re.I)
THIRD_PARTY = re.compile(r"^third[-_ ]?party[-_ ]?notices?(?:[._ -].*)?$", re.I)


def sha(data):
    return hashlib.sha256(data).hexdigest()


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8-sig"))


def pack_identity(path):
    return path.parent.name.lower(), path.name


def host_root(path):
    for parent in path.parents:
        if parent.parent.name.lower() == HOST_ID:
            return parent
    raise ValueError(f"Cannot identify the selected single-file host pack: {path}")


def package_root(assets, relative):
    for folder in assets["packageFolders"]:
        candidate = Path(folder) / relative
        if candidate.is_dir():
            return candidate
    raise ValueError(f"Restored package directory not found: {relative}")


def selected_packages(assets):
    targets = [target for name, target in assets["targets"].items()
               if name.lower().endswith("/win-x64")]
    if len(targets) != 1:
        raise ValueError("Expected exactly one win-x64 restored target")
    for identity, entry in targets[0].items():
        lib = assets["libraries"].get(identity, {})
        if lib.get("type") != "package":
            continue
        name, version = identity.rsplit("/", 1)
        if name.lower() == WEBVIEW_ID or any(entry.get(k) for k in ("runtime", "native", "runtimeTargets")):
            yield name.lower(), version, package_root(assets, lib["path"])


def project_inputs(root, project):
    records = (root / "src" / project / "obj/native-license-inputs.txt").read_text(
        encoding="utf-8-sig").splitlines()
    runtime = {}
    host = []
    assets = []
    for row in records:
        if not row.strip():
            continue
        kind, raw = row.split("|", 1)
        if not raw:
            raise ValueError(f"Missing resolved {kind} path for {project}")
        path = Path(raw).resolve(strict=True)
        if kind == "runtime":
            name, version = pack_identity(path)
            runtime[name] = (name, version, path)
        elif kind == "host":
            host.append(host_root(path))
        elif kind == "assets":
            assets.append(read_json(path))
        else:
            raise ValueError(f"Unknown input type: {kind}")
    if not RUNTIME_IDS.issubset(runtime) or len(host) != 1 or len(assets) != 1:
        raise ValueError(f"Incomplete runtime or host inputs: {project}")
    yield from runtime.values()
    yield (*pack_identity(host[0]), host[0])
    yield from selected_packages(assets[0])


def original_notices(package):
    files = {path for path in package.iterdir() if path.is_file() and NOTICE.match(path.name)}
    for directory in package.iterdir():
        if directory.is_dir() and directory.name.lower() in {"license", "licenses", "notices"}:
            files.update(path for path in directory.rglob("*") if path.is_file())
    # Honor the package's own declared license file, including nonstandard names.
    declared = set()
    for nuspec in package.glob("*.nuspec"):
        for elem in ET.parse(nuspec).getroot().iter():
            if elem.tag.split("}")[-1] == "license" and elem.get("type") == "file":
                path = (package / (elem.text or "").replace(chr(92), "/")).resolve()
                if not path.is_relative_to(package.resolve()) or not path.is_file():
                    raise ValueError(f"Missing or invalid declared license: {nuspec}")
                declared.add(path)
    files.update(declared)
    if not declared and not any(LICENSE.match(path.name) for path in files):
        raise ValueError(f"No original license file in {package}")
    return sorted(files, key=lambda path: path.relative_to(package).as_posix().lower())


def collect(root, app, projects):
    packages = {}
    for project in projects:
        for name, version, path in project_inputs(root, project):
            if not re.fullmatch(r"[a-z0-9._-]+", name) or not re.fullmatch(r"[A-Za-z0-9._+-]+", version):
                raise ValueError(f"Unsafe package identity: {name}/{version}")
            key = (name, version)
            if key not in packages:
                packages[key] = (path, set())
            packages[key][1].add(project)
    if not any(name == WEBVIEW_ID for name, version in packages):
        raise ValueError("The published NativeShell WebView2 package is missing")
    destination = app / PREFIX
    if destination.exists():
        shutil.rmtree(destination)
    destination.mkdir(parents=True)
    records = []
    for (name, version), (package, consumers) in sorted(packages.items()):
        originals = original_notices(package)
        if name in RUNTIME_IDS and not any(THIRD_PARTY.match(p.name) for p in originals):
            raise ValueError(f"Runtime pack has no third-party notice: {package}")
        files = []
        for original in originals:
            relative = original.relative_to(package).as_posix()
            target = f"{PREFIX}{name}/{version}/{relative}"
            data = original.read_bytes()
            if not data.strip():
                raise ValueError(f"Empty original notice: {original}")
            output = app / target
            output.parent.mkdir(parents=True, exist_ok=True)
            output.write_bytes(data)
            files.append({"path": target, "sha256": sha(data)})
        records.append({"id": name, "version": version,
                        "projects": sorted(consumers), "files": files})
    inventory = sorted(path.relative_to(app).as_posix() for path in app.rglob("*")
                       if path.is_file() and path.suffix.lower() in {".dll", ".exe", ".wasm", ".pck"})
    (app / INDEX).write_text(json.dumps({"schemaVersion": 1, "rid": "win-x64",
        "projects": list(projects), "packages": records, "binaryInventory": inventory},
        indent=2) + "\n", encoding="utf-8")
    verify(lambda path: (app / path).read_bytes(), projects)
    print(f"PASS: collected {len(records)} exact native package versions and original notices.")


def verify(read, projects=PROJECTS):
    index = json.loads(read(INDEX))
    if index.get("schemaVersion") != 1 or index.get("rid") != "win-x64":
        raise ValueError("Invalid native license manifest")
    if set(index["projects"]) != set(projects):
        raise ValueError("Native license manifest project coverage mismatch")
    coverage = {project: set() for project in projects}
    paths = set()
    for pkg in index["packages"]:
        name, version = pkg["id"], pkg["version"]
        if not pkg["files"]:
            raise ValueError(f"No notices recorded for {name}")
        for project in pkg["projects"]:
            coverage[project].add(name)
        for file in pkg["files"]:
            path = file["path"]
            if not path.startswith(f"{PREFIX}{name}/{version}/") or ".." in PurePosixPath(path).parts or path in paths:
                raise ValueError(f"Invalid or duplicate notice path: {path}")
            paths.add(path)
            data = read(path)
            if not data.strip() or sha(data) != file["sha256"]:
                raise ValueError(f"Missing or changed native license notice: {path}")
    for project, ids in coverage.items():
        required = RUNTIME_IDS | {HOST_ID}
        if project == PROJECTS[0]:
            required |= {WEBVIEW_ID}
        if not required.issubset(ids):
            raise ValueError(f"Incomplete native licensing coverage for {project}")
    if not index["binaryInventory"]:
        raise ValueError("Native binary inventory is empty")


def verify_zip(archive):
    names = {name.replace(chr(92), "/"): name for name in archive.namelist()}
    def read(path):
        return archive.read(names[path])
    verify(read)
    index = json.loads(read(INDEX))
    actual = sorted(name for name in names if PurePosixPath(name).suffix.lower() in {".dll", ".exe", ".wasm", ".pck"})
    if index["binaryInventory"] != actual:
        raise ValueError("Packaged native binary inventory differs from the collected inventory")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("app", type=Path)
    parser.add_argument("--without-updater", action="store_true",
                        help="CI artwork-only publish, not a distributable release")
    args = parser.parse_args()
    projects = tuple(p for p in PROJECTS if not args.without_updater or p != PROJECTS[1])
    collect(ROOT, args.app.resolve(), projects)


if __name__ == "__main__":
    main()
