"""Conservative Development test impact selection and validated Manor export cache.

Only known leaf areas may select tests. Unclassified tests are never excluded.
Frontend ownership is augmented by a reverse graph of local static references.
This is not coverage-derived C# call-graph analysis; shared/unknown code runs all.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import posixpath
import re
import shutil
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[1]
FRONT_TEST = re.compile(r"\.test\.[cm]?[jt]sx?$")
SOURCE = re.compile(r"\.(?:[cm]?[jt]sx?|css|scss|json|html)$", re.I)
REFERENCE = re.compile(r"""['"]((?:\.{1,2}/|/)[^'"\r\n]+)['"]""")
CS_TYPE = re.compile(r"\b(?:class|struct|interface|enum|record(?:\s+(?:class|struct))?)\s+([A-Z]\w*)")
DOTNET_DIR = "tests/BlackjackCasino.Tests/"
CORE = "src/BlackjackCasino.Core/"
ASSET_COMPLIANCE = {"docs/legal/THIRD-PARTY-NOTICES.txt", "frontend/src/lobby/asset-licenses.json"}
SLOTS = {"reels", "ruby", "neonvault", "ninelives", "manor"}
LOUNGE = {"jewels", "chess", "sudoku", "solitaire", "wordsearch", "memory",
          "jigsaw", "minesweeper", "puzzles", "adventure", "towerdefense", "singularity"}
FRONT_DIRS = {"blackjack": "blackjack", "dice": "dice", "empire": "empire",
              "hotline": "hotline", "indianRuby": "ruby", "merge": "merge",
              "neonVault": "neonvault", "nineLives": "ninelives", "poker": "poker",
              "reels": "reels", "roulette": "roulette"}
CORE_DIRS = {"Adventure": "adventure", "Chess": "chess", "Empire": "empire",
             "Gambit": "gambit", "Jewels": "jewels", "Jigsaw": "jigsaw",
             "Kniffel": "dice", "LoungePuzzles": "puzzles", "Manor": "slots",
             "Memory": "memory", "MidnightMerge": "merge", "Minesweeper": "minesweeper",
             "Poker": "poker", "Scratchcards": "scratchcards", "Solitaire": "solitaire",
             "Sudoku": "sudoku", "TowerDefense": "towerdefense", "Valley": "valley",
             "WordSearch": "wordsearch"}
CORE_FILES = {"BlackjackHand.cs": "tables", "BlackjackRound.cs": "tables",
              "BasicStrategy.cs": "tables", "AiPlayer.cs": "tables",
              "GameRules.cs": "tables", "TablePresets.cs": "tables",
              "Roulette.cs": "roulette", "IndianRuby.cs": "slots",
              "NeonVault.cs": "slots", "NineLives.cs": "slots",
              "AdaptiveSlotBalance.cs": "slots", "SlotMachine.cs": "slots",
              "SlotPlayController.cs": "slots"}
# Prefixes are intentionally narrow. Progression, economy, shared bridges,
# challenges, recovery, profiles, audio and unknown test names stay in the baseline.
TEST_PREFIXES = {
    "blackjack": ("blackjack", "premiumtable", "visualupgrade", "hand evaluator", "handevaluator", "fulltable", "shoe", "tablerules"),
    "poker": ("poker", "holdem"), "roulette": ("roulette", "sharedroulette"),
    "reels": ("reels", "slotmachine", "slotplay", "modernreels"),
    "ruby": ("indianruby", "sunsetruby"), "neonvault": ("neonvault", "modernneonvault", "adaptiveneonvault"),
    "ninelives": ("ninelives", "modernninelives"), "manor": ("manor", "adaptivemanor"),
    "dice": ("dice", "kniffel", "moderndice"), "empire": ("empire",),
    "merge": ("merge", "midnightmerge", "modernmerge"), "gambit": ("gambit",),
    "arcade": ("arcade", "neonblocks", "screenshotalignment"),
    "district": ("district",), "valley": ("valley",), "hotline": ("hotline", "hollander", "investigationregistry", "windowgeometry"),
    "jewels": ("jewel", "royaljewel", "royaljourney", "midnightjewel"), "chess": ("chess", "midnightchess"),
    "sudoku": ("sudoku", "modernsudoku"), "solitaire": ("solitaire", "modernsolitaire"),
    "wordsearch": ("wordsearch", "modernwordsearch"), "memory": ("memory", "modernmemory"),
    "jigsaw": ("jigsaw", "modernjigsaw"), "minesweeper": ("minesweeper",),
    "puzzles": ("puzzlestudio", "puzzlegeometry", "nonogram", "mahjong"),
    "adventure": ("adventure", "deadmanshand", "modernadventure"),
    "towerdefense": ("towerdefense",), "singularity": ("singularity",),
    "scratchcards": ("scratchcard",),
}
BASELINE_WORDS = ("challenge", "progression", "economy", "profile", "persistence",
                  "transaction", "audio", "bankroll", "recovery", "collection",
                  "cosmetic", "mastery", "protocol", "balance", "shop", "shared",
                  "localization", "bridge", "integration", "career")


def test_group(path):
    name = PurePosixPath(path).name.lower()
    if any(word in name for word in BASELINE_WORDS):
        return None
    if path.startswith("frontend/src/"):
        group = source_group(path)
        if group and group not in {"slots", "lounge", "lounge-shared", "tables"}:
            return group
    for group, prefixes in TEST_PREFIXES.items():
        if name.startswith(prefixes):
            return group
    return None


def source_group(path):
    # These are reviewed data/notice inputs, not license-checker executable code.
    # Repository, frontend and package license gates remain unconditional.
    if path in ASSET_COMPLIANCE:
        return "asset-compliance"
    if path.startswith("frontend/src/"):
        rest = path[len("frontend/src/"):]
        folder, _, name = rest.partition("/")
        if folder in FRONT_DIRS and name:
            return FRONT_DIRS[folder]
        if folder == "lounge" and name:
            name = name.lower()
            for group, prefixes in {
                "jewels": ("jewel", "royaljewel", "royaljourney"),
                "chess": ("chess",), "sudoku": ("sudoku",),
                "solitaire": ("solitaire",), "wordsearch": ("wordsearch",),
                "memory": ("memory",), "jigsaw": ("jigsaw",),
                "minesweeper": ("minesweeper", "sweep"),
                "puzzles": ("nonogram", "puzzlestudio", "puzzlegeometry"),
                "adventure": ("adventure", "backroom"), "towerdefense": ("towerdefense",),
                "singularity": ("singularity",),
            }.items():
                if name.startswith(prefixes):
                    return group
            return "lounge-shared"
        if folder == "lobby":
            if name.startswith("district/"):
                return "district"
            name = name.lower()
            for group, prefixes in {
                "arcade": ("arcade", "bladegeometry", "circuitvisual", "neonblocks"),
                "gambit": ("gambit", "ledgerpanel", "ledgerscenery"),
                "valley": ("valley", "usevalley"),
                "poker": ("poker",), "roulette": ("roulette",),
                "scratchcards": ("scratchcard", "modernscratchcard"),
            }.items():
                if name.startswith(prefixes):
                    return group
        # Manor's entry and shared graphics/boot/layout remain global.
    if path.startswith(CORE):
        rest = path[len(CORE):]
        folder, sep, _ = rest.partition("/")
        if sep:
            return CORE_DIRS.get(folder)
        return CORE_FILES.get(rest)
    if path.startswith("games/manor-bonus-3d/"):
        return "manor"
    if (re.search(r"\.(?:png|jpe?g|webp|svg|gif|wav|ogg|mp3|obj|mtl|gltf|glb)$", path, re.I)
            or re.fullmatch(r"(?:licen[cs]e|copying|notice|copyright)(?:[._-][\w.-]+)?\.(?:txt|md)", PurePosixPath(path).name, re.I)):
        # Only known asset roots are eligible; unknown executable/config files stay full.
        for prefix, group in {
            "src/BlackjackCasino.Assets/NineLives/": "ninelives",
            "src/BlackjackCasino.Assets/Empire/": "empire",
            "src/BlackjackCasino.Assets/Gambit/": "gambit",
            "src/BlackjackCasino.Assets/Jewels/": "jewels",
            "src/BlackjackCasino.Assets/JigsawScenes/": "jigsaw",
            "src/BlackjackCasino.Assets/Valley/": "valley",
            "src/BlackjackCasino.Assets/Lounge/": "lounge-shared",
            "frontend/public/district/": "district",
            "frontend/public/tower-defense/": "towerdefense",
            "frontend/public/lounge/": "lounge-shared",
        }.items():
            if path.startswith(prefix):
                return group
    return None


def documentation_only(path):
    """Non-packaged prose; release notes and legal inputs are not included."""
    return (path in {"README.md", "AGENTS.md", "CONTRIBUTING.md"}
            or bool(re.fullmatch(r"docs/development/[^/]+\.md", path))
            or bool(re.fullmatch(r"docs/games/(?:[^/]+/)*[^/]+\.md", path)))


def metadata(path):
    return (documentation_only(path)
            or path.startswith("docs/patchnotes/") and path.endswith(".json"))


def changed_group(path):
    # A test can remain mandatory for every build while having clear ownership
    # when edited (e.g. districtEconomy.test.ts). Do not use its baseline status
    # as a reason to run every unrelated game. Cross-domain/unknown tests still
    # fall back to full, and the changed test itself is always retained.
    if FRONT_TEST.search(path):
        return source_group(path) or test_group(path)
    if path.startswith(DOTNET_DIR):
        return test_group(path)
    return source_group(path)


def expand_groups(groups):
    groups = set(groups)
    if "slots" in groups:
        groups.update(SLOTS)
    if "tables" in groups:
        groups.update({"blackjack", "poker", "roulette"})
    if "lounge-shared" in groups:
        groups.update(LOUNGE)
        groups.add("lounge")
    if groups & LOUNGE:
        groups.add("lounge")
    return groups


def groups_for(paths):
    if not paths:
        return None, "empty or unavailable comparison"
    groups = set()
    unknown = []
    for path in paths:
        if metadata(path):
            continue
        group = changed_group(path)
        if group is None:
            unknown.append(path)
        else:
            groups.add(group)
    if unknown:
        return None, "shared or unclassified paths: " + ", ".join(sorted(set(unknown)))
    if not groups:
        return None, "metadata-only or empty runtime scope"
    # Cross-domain dependencies intentionally widen the selected families.
    return expand_groups(groups), "known leaf areas"


def tracked_files():
    return set(subprocess.check_output(["git", "ls-files", "-z"], cwd=ROOT)
               .decode("utf-8").rstrip("\0").split("\0"))


def front_dependencies(files, changed):
    """Over-approximate static local imports, exports, URLs and CSS references."""
    reverse = {}
    # Generated canonical aliases are not tracked but can be imported by tests/UI.
    aliases = json.loads((ROOT / "frontend/shared-assets.json").read_text(encoding="utf-8-sig"))
    resolution_files = files | {item["target"] for item in aliases}
    changed = set(changed) | {item["target"] for item in aliases if item["source"] in changed}
    front = [p for p in files if p.startswith("frontend/") and SOURCE.search(p)
             and not p.startswith("frontend/public/")]
    for path in front:
        text = (ROOT / path).read_text(encoding="utf-8-sig")
        for raw in REFERENCE.findall(text):
            relative = raw.split("?", 1)[0].split("#", 1)[0]
            base = ("frontend/public" + relative if relative.startswith("/")
                    else posixpath.normpath(posixpath.join(posixpath.dirname(path), relative)))
            candidates = [base]
            candidates.extend(base + ext for ext in (".ts", ".tsx", ".js", ".jsx", ".mjs", ".json", ".css"))
            candidates.extend(base + "/index" + ext for ext in (".ts", ".tsx", ".js", ".jsx"))
            if base.endswith(".js"):
                candidates.extend([base[:-3] + ".ts", base[:-3] + ".tsx"])
            for candidate in candidates:
                if candidate in resolution_files:
                    reverse.setdefault(candidate, set()).add(path)
    affected = set(changed)
    stack = list(changed)
    while stack:
        for dependent in reverse.get(stack.pop(), ()):
            if dependent not in affected:
                affected.add(dependent)
                stack.append(dependent)
    return affected


def core_impact(files, changed):
    """Conservative reverse type-reference scan, not a C# semantic call graph."""
    initial = {p for p in changed if p.startswith(CORE) and p.endswith(".cs")}
    if not initial:
        return set(), set()
    source = {p: (ROOT / p).read_text(encoding="utf-8-sig")
              for p in files if p.startswith(CORE) and p.endswith(".cs")}
    names = {name for p in initial for name in CS_TYPE.findall(source[p])}
    if not names:
        return None, set()
    affected = set(initial)
    groups = set()
    while names:
        matcher = re.compile(r"\b(?:" + "|".join(sorted(map(re.escape, names))) + r")\b")
        new = {p for p, content in source.items() if p not in affected and matcher.search(content)}
        if not new:
            break
        for path in new:
            group = source_group(path)
            if group is None:
                # A shared Core type now depends on this change. Do not select.
                return None, set()
            groups.add(group)
        affected.update(new)
        names.update(name for p in new for name in CS_TYPE.findall(source[p]))
    return groups, names


def plan(paths, force_full=False):
    groups, reason = groups_for(paths)
    if force_full or groups is None:
        return {"mode": "full", "reason": "explicit/full safety gate" if force_full else reason,
                "groups": [], "frontend": [], "dotnet_filter": "", "excluded_dotnet_classes": 0}
    files = tracked_files()
    # Removed/renamed source may invalidate a dependency edge. Do not select.
    if any(p not in files and not metadata(p) for p in paths):
        return plan(paths, True)
    affected = front_dependencies(files, paths)
    cs_groups, cs_names = core_impact(files, paths)
    if cs_groups is None:
        return plan(paths, True)
    # Known dependent UI areas join the selection; global mixed tests are baseline.
    groups = expand_groups(groups | cs_groups | {g for p in affected if (g := source_group(p)) is not None and g != "lounge-shared"})
    cs_match = re.compile(r"\b(?:" + "|".join(sorted(map(re.escape, cs_names))) + r")\b") if cs_names else None
    frontend = sorted(p.removeprefix("frontend/") for p in files
                      if p.startswith("frontend/") and FRONT_TEST.search(p)
                      and (test_group(p) is None or test_group(p) in groups or p in affected))
    excluded = []
    for path in sorted(files):
        if not path.startswith(DOTNET_DIR) or not path.endswith("Tests.cs"):
            continue
        group = test_group(path)
        if group is None or group in groups or path in paths:
            continue
        name = PurePosixPath(path).stem
        # Exclude only the exact, verified conventional test class. Extra or
        # newly named classes are still executed even if this file is excluded.
        text = (ROOT / path).read_text(encoding="utf-8-sig")
        if cs_match is not None and cs_match.search(text):
            continue
        if (re.search(r"\bnamespace\s+BlackjackCasino\.Tests\s*[;{]", text)
                and re.search(r"\bclass\s+" + re.escape(name) + r"\b", text)):
            excluded.append("FullyQualifiedName!~BlackjackCasino.Tests." + name + ".")
    if not frontend:
        return plan(paths, True)
    # A valid frontend plan still saves time if no .NET classes can be safely
    # excluded. An empty .NET filter deliberately runs the entire .NET suite.
    return {"mode": "selective", "reason": reason, "groups": sorted(groups),
            "frontend": frontend, "dotnet_filter": "&".join(excluded),
            "excluded_dotnet_classes": len(excluded)}


REQUIRED_EXPORT = {"index.html", "index.js", "index.wasm", "index.pck",
                   "GODOT-LICENSE.txt", "GODOT-COPYRIGHT.txt"}


def inventory(directory):
    if not directory.is_dir():
        raise ValueError("Missing export directory")
    result = {}
    for file in sorted(directory.rglob("*")):
        if file.is_symlink():
            raise ValueError("Unexpected export symlink")
        if file.is_file():
            digest = hashlib.sha256()
            with file.open("rb") as stream:
                for chunk in iter(lambda: stream.read(1024 * 1024), b""):
                    digest.update(chunk)
            result[file.relative_to(directory).as_posix()] = {
                "size": file.stat().st_size, "sha256": digest.hexdigest()}
    if not REQUIRED_EXPORT <= result.keys() or any(not result[f]["size"] for f in REQUIRED_EXPORT):
        raise ValueError("Incomplete Godot export")
    if result["index.wasm"]["size"] < 1000000:
        raise ValueError("Suspiciously small Godot engine")
    return result


def seal_cache(source, cache, key):
    manifest = inventory(source)
    if cache.exists():
        shutil.rmtree(cache)
    shutil.copytree(source, cache / "export")
    (cache / "manifest.json").write_text(json.dumps({"key": key, "files": manifest},
                                                    sort_keys=True), encoding="utf-8")


def restore_cache(cache, target, key):
    manifest = json.loads((cache / "manifest.json").read_text(encoding="utf-8"))
    if manifest.get("key") != key or manifest.get("files") != inventory(cache / "export"):
        raise ValueError("Cached Godot export identity or checksum mismatch")
    if target.exists():
        shutil.rmtree(target)
    shutil.copytree(cache / "export", target)
    if inventory(target) != manifest["files"]:
        raise ValueError("Restored export failed checksum verification")


def self_test():
    assert groups_for(["frontend/src/lobby/district/districtModel.ts"])[0] == {"district"}
    assert groups_for(["frontend/src/nineLives/reelMotion.ts"])[0] == {"ninelives"}
    assert groups_for(["src/BlackjackCasino.Assets/NineLives/cat.png"])[0] == {"ninelives"}
    assert SLOTS <= groups_for([CORE + "AdaptiveSlotBalance.cs"])[0]
    assert groups_for([CORE + "Jewels/Match.cs"])[0] == {"jewels", "lounge"}
    assert groups_for(["frontend/src/lounge/jewels.tsx"])[0] == {"jewels", "lounge"}
    assert LOUNGE <= groups_for(["frontend/src/lounge/main.tsx"])[0]
    assert groups_for(["frontend/src/bridge/protocol.ts"])[0] is None
    assert groups_for(["src/BlackjackCasino.Core/ProfileNormalization.cs"])[0] is None
    assert groups_for(["frontend/src/lobby/unknown.ts"])[0] is None
    assert test_group("frontend/tests/quickFixesPackage2.test.ts") is None
    assert test_group(DOTNET_DIR + "ChessJewelsChallengeTests.cs") is None
    assert test_group(DOTNET_DIR + "GambitTests.cs") == "gambit"
    # Mixed real-world content changes must not turn a known leaf into full CI.
    district_content = [
        "docs/games/midnight-district.md",
        "docs/legal/THIRD-PARTY-NOTICES.txt",
        "docs/patchnotes/2026-12-12-district-living-streets.json",
        "frontend/src/lobby/asset-licenses.json",
        "frontend/public/district/cars/License.txt",
        "frontend/public/district/cars/Textures/colormap.png",
        "frontend/public/district/cars/delivery.obj",
        "frontend/public/district/cars/delivery.mtl",
        "frontend/src/lobby/district/districtEconomy.test.ts",
        "frontend/src/lobby/district/districtTraffic.test.ts",
        "frontend/src/lobby/district/DistrictScreen.tsx",
    ]
    assert groups_for(district_content)[0] == {"district", "asset-compliance"}
    assert documentation_only("docs/games/midnight-gambit/gameplay.md")
    assert not documentation_only("docs/legal/THIRD-PARTY-NOTICES.txt")
    assert not documentation_only("docs/patchnotes/example.json")
    assert test_group("frontend/src/lobby/district/districtEconomy.test.ts") is None
    assert groups_for(district_content + ["frontend/src/bridge/protocol.ts"])[0] is None
    assert groups_for(district_content + ["frontend/public/district/unknown.js"])[0] is None
    assert groups_for(district_content + ["tools/check_asset_licenses.py"])[0] is None
    assert groups_for(district_content + ["frontend/shared-assets.json"])[0] is None
    # Exercise the actual dependency graph and test selection on the current
    # checkout, without pinning test counts or requiring historical assets.
    files = tracked_files()
    current_content = [p for p in district_content if p in files]
    if any(p.startswith("frontend/src/lobby/district/") for p in current_content):
        selection = plan(current_content)
        assert selection["mode"] == "selective", selection["reason"]
        assert "district" in selection["groups"]
        assert any("district" in p.lower() for p in selection["frontend"])
        assert all(p.removeprefix("frontend/") in selection["frontend"]
                   for p in current_content if FRONT_TEST.search(p))
        assert plan(current_content, True)["mode"] == "full"
        print("Smart CI content replay:", selection["groups"],
              "frontend files:", len(selection["frontend"]),
              "excluded .NET classes:", selection["excluded_dotnet_classes"])
    with tempfile.TemporaryDirectory() as tmp:
        base = Path(tmp)
        source, cache, target = base / "src", base / "cache", base / "restored"
        source.mkdir()
        for name in REQUIRED_EXPORT:
            (source / name).write_bytes(b"x" * (1000000 if name == "index.wasm" else 1))
        seal_cache(source, cache, "key")
        restore_cache(cache, target, "key")
        assert inventory(source) == inventory(target)
        (cache / "export/index.js").write_bytes(b"corrupted")
        try:
            restore_cache(cache, target, "key")
        except ValueError:
            pass
        else:
            raise AssertionError("Corrupt export was accepted")
    print("Smart CI selection/cache safety self-check PASS")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--self-test", action="store_true")
    parser.add_argument("--plan", nargs="+", metavar="PATH")
    parser.add_argument("--seal", nargs=3, metavar=("SOURCE", "CACHE", "KEY"))
    parser.add_argument("--restore", nargs=3, metavar=("CACHE", "TARGET", "KEY"))
    args = parser.parse_args()
    if args.self_test:
        self_test()
    elif args.plan:
        try:
            print(json.dumps(plan(args.plan), indent=2))
        except Exception as error:
            print("Selection unavailable: " + str(error), file=sys.stderr)
            print(json.dumps(plan([], True), indent=2))
    elif args.seal:
        source, cache, key = args.seal
        seal_cache(Path(source), Path(cache), key)
    elif args.restore:
        cache, target, key = args.restore
        restore_cache(Path(cache), Path(target), key)
    else:
        parser.error("Choose --self-test, --plan, --seal or --restore")


if __name__ == "__main__":
    main()
