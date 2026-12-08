"""Import only the exact, licensed Gambit originals approved in the manifest.
No archive code is executed; no runtime network dependency is introduced.
"""
import argparse
import hashlib
import io
import json
import re
import sys
import urllib.parse
import urllib.request
import zipfile
from html.parser import HTMLParser
from pathlib import Path, PurePosixPath

ROOT = Path(__file__).resolve().parents[1]
CANON = "src/BlackjackCasino.Assets/Gambit/external"
PUBLIC = "frontend/public/gambit/external"
MAX_DOWNLOAD = 48 * 1024 * 1024
MAX_EXPANDED = 300 * 1024 * 1024
HOSTS = {"opengameart.org", "www.opengameart.org", "kenney.nl", "www.kenney.nl"}

class Links(HTMLParser):
    def __init__(self):
        super().__init__()
        self.links = []
    def handle_starttag(self, tag, attrs):
        if tag == "a":
            href = dict(attrs).get("href")
            if href:
                self.links.append(href)

def permitted(url):
    p = urllib.parse.urlsplit(url)
    return p.scheme == "https" and p.hostname in HOSTS and not p.username and not p.password and p.port in (None, 443)

class SafeRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        if not permitted(newurl):
            raise ValueError("Unapproved redirect")
        return super().redirect_request(req, fp, code, msg, headers, newurl)

def fetch(url, limit):
    if not permitted(url):
        raise ValueError("Unapproved URL")
    opener = urllib.request.build_opener(SafeRedirect())
    with opener.open(urllib.request.Request(url, headers={"User-Agent": "MidnightGambitAssetImporter/1.0"}), timeout=35) as response:
        data = response.read(limit + 1)
    if len(data) > limit:
        raise ValueError("Download too large")
    return data

def verified(data, pack):
    if hashlib.sha256(data).hexdigest() != pack["sha256"]:
        raise ValueError("SHA-256 mismatch for " + pack["file"])
    return data

def obtain(pack, local):
    if local is not None:
        return verified((local / pack["file"]).read_bytes(), pack)
    candidates = []
    if pack.get("url"):
        candidates.append(pack["url"])
    if "opengameart.org" in pack["page"]:
        candidates.append("https://opengameart.org/sites/default/files/" + urllib.parse.quote(pack["file"]))
    try:
        parser = Links()
        parser.feed(fetch(pack["page"], 4 * 1024 * 1024).decode("utf-8", "replace"))
        expected = Path(pack["file"])
        for href in parser.links:
            url = urllib.parse.urljoin(pack["page"], href)
            name = Path(urllib.parse.unquote(urllib.parse.urlsplit(url).path)).name
            if permitted(url) and re.fullmatch(re.escape(expected.stem) + r"(?:[_-]\d+)?"+ re.escape(expected.suffix), name, re.I):
                candidates.append(url)
    except Exception as exc:
        print("Source page:", type(exc).__name__)
    for url in dict.fromkeys(candidates):
        try:
            return verified(fetch(url, MAX_DOWNLOAD), pack)
        except Exception as exc:
            print("Candidate rejected:", url, type(exc).__name__, str(exc))
    raise ValueError("No matching original available for " + pack["file"])

def normalized(name):
    parts = PurePosixPath(name).parts
    if not parts or name.startswith("/") or "\\" in name or any(x in (".", "..") for x in parts):
        raise ValueError("Unsafe path")
    return "/".join(re.sub(r"[^a-z0-9._-]", "-", x.lower()) for x in parts)

def extract(pack, data):
    prefix = pack["folder"]
    if pack["file"].endswith(".ogg"):
        if not data.startswith(b"OggS"):
            raise ValueError("Invalid OGG")
        return {prefix + "/" + normalized(pack["file"]): data}
    output = {}
    with zipfile.ZipFile(io.BytesIO(data)) as archive:
        if sum(x.file_size for x in archive.infolist()) > MAX_EXPANDED:
            raise ValueError("Archive exceeds limit")
        for entry in archive.infolist():
            name = entry.filename
            if entry.is_dir() or name.startswith("__MACOSX/"):
                continue
            path = PurePosixPath(name)
            lower = path.name.lower()
            if "preview" in lower:
                continue
            if path.suffix.lower() not in (".png", ".ogg", ".txt"):
                continue
            if path.suffix.lower() == ".txt" and not any(k in lower for k in ("license", "read me", "readme")):
                continue
            target = prefix + "/" + normalized(name)
            if target in output:
                raise ValueError("Duplicate normalized path")
            blob = archive.read(entry)
            if path.suffix.lower() == ".png" and not blob.startswith(b"\x89PNG\r\n\x1a\n"):
                raise ValueError("Invalid PNG")
            if path.suffix.lower() == ".ogg" and not blob.startswith(b"OggS"):
                raise ValueError("Invalid OGG")
            output[target] = blob
    if not output:
        raise ValueError("Empty asset selection")
    return output

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--local-dir", type=Path)
    parser.add_argument("--check-only", action="store_true")
    args = parser.parse_args()
    manifest = json.loads((ROOT / "tools/gambit-asset-import.json").read_text(encoding="utf-8"))
    catalog_file = ROOT / CANON / "catalog.json"
    catalog = json.loads(catalog_file.read_text(encoding="utf-8")) if catalog_file.exists() else {"paths": [], "packs": []}
    paths = set(catalog["paths"])
    completed = {p["file"]: p for p in catalog["packs"]}
    mappings_file = ROOT / "frontend/shared-assets.json"
    mappings = json.loads(mappings_file.read_text(encoding="utf-8"))
    known = {x["target"]: x["source"] for x in mappings}
    ignore = ROOT / ".gitignore"
    ignores = set(ignore.read_text(encoding="utf-8").splitlines())
    added_ignores = []
    success = 0

    def store(relative, blob):
        source, target = CANON + "/" + relative, PUBLIC + "/" + relative
        if target in known and known[target] != source:
            raise ValueError("Existing mapping conflict: " + target)
        dest = ROOT / source
        if dest.exists() and dest.read_bytes() != blob and relative not in ("catalog.json", "credits.txt"):
            raise ValueError("Existing asset differs: " + source)
        if not args.check_only:
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_bytes(blob)
        if target not in known:
            mappings.append({"source": source, "target": target})
            known[target] = source
        if '/' + target not in ignores:
            added_ignores.append('/' + target)
            ignores.add('/' + target)

    for pack in manifest:
        if pack["file"] in completed and not args.check_only:
            continue
        try:
            data = obtain(pack, args.local_dir)
            files = extract(pack, data)
            for relative, blob in files.items():
                store(relative, blob)
            paths.update(files)
            completed[pack["file"]] = pack
            success += 1
            print("Verified", pack["file"], len(files), "files", sum(map(len, files.values())), "bytes")
        except Exception as exc:
            print("NOT IMPORTED:", pack["file"], str(exc), file=sys.stderr)
    if args.check_only:
        return 0 if success == len(manifest) else 1
    if not success:
        if len(completed) == len(manifest):
            print("All packs already imported.")
            return 0
        return 1
    catalog = {"paths": sorted(paths), "packs": sorted(completed.values(), key=lambda p:p["file"])}
    store("catalog.json", (json.dumps(catalog, indent=2, ensure_ascii=False) + "\n").encode())
    license_urls = {"CC0-1.0":"https://creativecommons.org/publicdomain/zero/1.0/", "CC-BY-4.0":"https://creativecommons.org/licenses/by/4.0/"}
    credit = "Midnight Gambit - original third-party assets\n\n" + "\n\n".join(f'{p["file"]}: {p["author"]}\n{p["page"]}\n{p["license"]} {license_urls[p["license"]]}\nSHA-256: {p["sha256"]}\nOriginal media unchanged; paths normalized.' for p in catalog["packs"])
    store("credits.txt", (credit + "\n").encode())
    mappings_file.write_text(json.dumps(mappings, indent=2) + "\n", encoding="utf-8")
    if added_ignores:
        with ignore.open("a", encoding="utf-8") as f:
            f.write("\n# Gambit licensed original assets (generated copies)\n" + "\n".join(sorted(added_ignores)) + "\n")
    print("Imported packs:", success, "of", len(manifest), "remaining:", len(manifest)-len(completed))
    return 0

if __name__ == "__main__":
    sys.exit(main())
