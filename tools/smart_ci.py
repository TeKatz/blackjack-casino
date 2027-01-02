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
WEB_SMOKE = "src/BlackjackCasino.NativeShell/NativeShellWebSmoke.cs"
SMOKE_AREAS = {"billiards", "pinball", "singularity"}
SMOKE_MARKER = re.compile(r"\s*// SMART-CI (BEGIN|END) ([a-z]+)\s*")
DEEPWELL_ART = "src/BlackjackCasino.Assets/Deepwell/"
DEEPWELL_ALIASES = "frontend/public/deepwell/art/"
CURIO_ART = "src/BlackjackCasino.Assets/CurioHouse/"
CURIO_ALIASES = "frontend/public/curio-house/art/"
CURIO_NATIVE = {
    "src/BlackjackCasino.NativeShell/NativeCasinoRuntime.CurioHouse.cs",
    "src/BlackjackCasino.NativeShell/NativeCurioHouseWebSmoke.cs",
}
ASSET_MAP = "frontend/shared-assets.json"
IGNORE = ".gitignore"
ART_FILE = re.compile(r"\.(?:png|jpe?g|webp|svg|gif|wav|ogg|mp3|obj|mtl|gltf|glb)$", re.I)
SAFE_ASSET_PATH = re.compile(r"(?:[A-Za-z0-9_-][A-Za-z0-9_.-]*/)*[A-Za-z0-9_-][A-Za-z0-9_.-]*")
ASSET_COMPLIANCE = {"docs/legal/THIRD-PARTY-NOTICES.txt", "frontend/src/lobby/asset-licenses.json"}
SLOTS = {"reels", "ruby", "neonvault", "ninelives", "manor"}
LOUNGE = {"jewels", "chess", "sudoku", "solitaire", "wordsearch", "memory",
          "jigsaw", "minesweeper", "puzzles", "adventure", "towerdefense", "singularity",
          "billiards", "pinball"}
FRONT_DIRS = {"curioHouse": "curio-house", "blackjack": "blackjack", "deepwell": "deepwell", "dice": "dice", "empire": "empire",
              "hotline": "hotline", "indianRuby": "ruby", "merge": "merge",
              "neonVault": "neonvault", "nineLives": "ninelives", "poker": "poker",
              "reels": "reels", "roulette": "roulette"}
CORE_DIRS = {"CurioHouse": "curio-house", "Adventure": "adventure", "Chess": "chess", "Deepwell": "deepwell", "Empire": "empire",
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
# Reviewed leaf-only tests whose names previously matched a broad baseline word.
# Shared protocol, economy, profile, progression, and unknown tests remain baseline.
# The static reverse-reference scan still selects affected tests outside their owner.
FRONT_TEST_OWNERS = {
    "frontend/tests/curioHouseBridge.test.ts": "curio-house",
    "frontend/tests/adventureBridge.test.ts": "adventure",
    "frontend/tests/blackjackBridge.test.ts": "blackjack",
    "frontend/tests/diceBridge.test.ts": "dice",
    "frontend/tests/empireBridge.test.ts": "empire",
    "frontend/tests/indianRubyBridge.test.ts": "ruby",
    "frontend/tests/jewelsBridge.test.ts": "jewels",
    "frontend/tests/jigsawBridge.test.ts": "jigsaw",
    "frontend/tests/memoryBridge.test.ts": "memory",
    "frontend/tests/mergeBridge.test.ts": "merge",
    "frontend/tests/minesweeperBridge.test.ts": "minesweeper",
    "frontend/tests/neonVaultBridge.test.ts": "neonvault",
    "frontend/tests/nineLivesBridge.test.ts": "ninelives",
    "frontend/tests/pokerBridge.test.ts": "poker",
    "frontend/tests/puzzleStudioBridge.test.ts": "puzzles",
    "frontend/tests/reelsBridge.test.ts": "reels",
    "frontend/tests/solitaireBridge.test.ts": "solitaire",
    "frontend/tests/sudokuBridge.test.ts": "sudoku",
    "frontend/tests/sudokuVariantBridge.test.ts": "sudoku",
    "frontend/tests/towerDefenseBridge.test.ts": "towerdefense",
    "frontend/tests/wordSearchBridge.test.ts": "wordsearch",
    "frontend/src/lobby/district/districtEconomy.test.ts": "district",
    # Lobby-only presentation; production lobby changes still fail open to full.
    **{"frontend/src/lobby/" + name: "lobby-ui" for name in (
        "LobbyHero.test.tsx",
        "LobbyModeArt.test.tsx", "ModeScenes.test.ts", "NavIcon.test.tsx",
        "PremiumTileLayers.test.tsx", "heroResolution.test.tsx",
        "EditorialHome.test.tsx",
    )},
}
# These games implement their simulation entirely in the browser. Their native
# startup/authorization and packaged route smoke remain mandatory.
BROWSER_LOCAL = {"pinball", "billiards", "singularity"}

# Prefixes remain intentionally narrow; only reviewed exact exceptions above
# can override the shared-test baseline.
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
    "billiards": ("billiards",), "pinball": ("pinball",),
    "curio-house": ("curiohouse",), "scratchcards": ("scratchcard",), "deepwell": ("deepwell",),
}
BASELINE_WORDS = ("challenge", "progression", "economy", "profile", "persistence",
                  "transaction", "audio", "bankroll", "recovery", "collection",
                  "cosmetic", "mastery", "protocol", "balance", "shop", "shared",
                  "localization", "bridge", "integration", "career")


def test_group(path):
    if path in FRONT_TEST_OWNERS:
        return FRONT_TEST_OWNERS[path]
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
        if folder in {"deepwell", "curioHouse"} and not name.endswith((".ts", ".tsx", ".css")):
            return None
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
                "billiards": ("billiards",), "pinball": ("pinball",),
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
            if folder in {"Deepwell", "CurioHouse"} and not rest.endswith(".cs"):
                return None
            return CORE_DIRS.get(folder)
        return CORE_FILES.get(rest)
    if path.startswith("games/manor-bonus-3d/"):
        return "manor"
    if path in CURIO_NATIVE:
        return "curio-house"
    if path.startswith(CURIO_ART):
        local = path.removeprefix(CURIO_ART)
        if curio_art_file(local) or local in {"README.md", "PROMPTS.txt", "Refinement/README.md", "Refinement/PROMPTS.md", "Restoration/README.md", "Restoration/PROMPTS.txt", "Diegetic/README.md", "Diegetic/PROMPTS.txt", "Antiquities/README.md", "Antiquities/PROMPTS.txt"}:
            return "curio-house"
    if path.startswith(DEEPWELL_ART):
        name = PurePosixPath(path).name
        if ART_FILE.search(path) or name in {"atlas-manifest.json", "README.md", "PROMPTS.md"}:
            return "deepwell"
    if (ART_FILE.search(path)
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


def changed_group(path, reviewed=None):
    if reviewed and path in reviewed:
        return alias_target_group(next(iter(reviewed[path])))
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


def split_smoke_regions(source):
    """Only explicitly reviewed probe bodies may narrow a changed native smoke.
    Preserve the complete exterior (including markers, gates and setup).
    Missing, duplicate, nested or unknown markers fail closed to full smoke.
    """
    exterior = []
    regions = {}
    current = None
    for line in source.splitlines(keepends=True):
        marker = SMOKE_MARKER.fullmatch(line)
        if marker:
            action, area = marker.groups()
            if area not in SMOKE_AREAS:
                return None
            if action == "BEGIN":
                if current is not None or area in regions:
                    return None
                current = area
                regions[area] = []
            else:
                if current != area:
                    return None
                current = None
            exterior.append(line)
        elif "SMART-CI" in line:
            return None
        elif current is None:
            exterior.append(line)
        else:
            regions[current].append(line)
    if current is not None or set(regions) != SMOKE_AREAS:
        return None
    return exterior, regions


def changed_smoke_regions(old, new):
    before, after = split_smoke_regions(old), split_smoke_regions(new)
    if before is None or after is None or before[0] != after[0]:
        return None
    changed = {area for area in SMOKE_AREAS if before[1][area] != after[1][area]}
    return changed or None


def smoke_impact(paths, before, after):
    if WEB_SMOKE not in paths:
        return None
    try:
        # Use the same exact published SHA as the rest of the change plan.
        old, new = (subprocess.check_output(["git", "show", f"{ref}:{WEB_SMOKE}"],
                                             cwd=ROOT).decode("utf-8-sig")
                    for ref in (before, after))
    except (OSError, UnicodeError, subprocess.CalledProcessError):
        return None
    return changed_smoke_regions(old, new)


def additions_only(before, after):
    """Find inserted entries without accepting edits, deletions or reordering."""
    additions = []
    index = 0
    for entry in after:
        if index < len(before) and before[index] == entry:
            index += 1
        else:
            additions.append(entry)
    return additions if index == len(before) else None


def asset_entries(text):
    def unique_keys(pairs):
        result = dict(pairs)
        if len(result) != len(pairs):
            raise ValueError("Duplicate asset field")
        return result

    value = json.loads(text, object_pairs_hook=unique_keys)
    if (not isinstance(value, list) or any(
            not isinstance(item, dict) or item.keys() != {"source", "target"}
            or any(not isinstance(path, str) or not SAFE_ASSET_PATH.fullmatch(path)
                   for path in item.values()) for item in value)
            or len({item["target"].casefold() for item in value}) != len(value)):
        raise ValueError("Invalid shared asset aliases")
    return value


def local_deepwell_alias(entry):
    return (entry["source"].startswith(DEEPWELL_ART)
            and entry["target"].startswith(DEEPWELL_ALIASES)
            and ART_FILE.search(entry["source"]) and ART_FILE.search(entry["target"])
            and PurePosixPath(entry["source"]).suffix.lower() == PurePosixPath(entry["target"]).suffix.lower())


def curio_art_file(path):
    if path.startswith("Antiquities/"):
        local = path.removeprefix("Antiquities/")
        return local == "manifest.json" or bool(re.fullmatch(
            r"(?:items|states|clues)/[a-z][a-z0-9_]*\.png", local))
    if path.startswith("Diegetic/"):
        local = path.removeprefix("Diegetic/")
        return local == "manifest.json" or bool(re.fullmatch(
            r"(?:cat|props)/[a-z][a-z0-9_]*\.png", local))
    if path.startswith("Restoration/"):
        local = path.removeprefix("Restoration/")
        return local == "manifest.json" or bool(re.fullmatch(
            r"(?:cat|restoration|scenes)/[a-z][a-z0-9_]*\.png", local))
    if path.startswith("Refinement/"):
        local = path.removeprefix("Refinement/")
        return local == "manifest.json" or bool(re.fullmatch(
            r"(?:props|passerby|reading)/[a-z][a-z0-9_]*\.png", local))
    return path == "manifest.json" or bool(re.fullmatch(
        r"(?:characters|environment|props|scenes)/[a-z][a-z0-9_]*\.png", path))


def alias_target_group(target):
    if target.startswith(DEEPWELL_ALIASES):
        return "deepwell"
    if target.startswith(CURIO_ALIASES):
        return "curio-house"
    return None


def local_curio_alias(entry):
    source, target = entry["source"], entry["target"]
    return (source.startswith(CURIO_ART) and target.startswith(CURIO_ALIASES)
            and source.removeprefix(CURIO_ART) == target.removeprefix(CURIO_ALIASES)
            and curio_art_file(source.removeprefix(CURIO_ART)))


def leaf_asset_impact(paths, before, after):
    """Review global asset metadata only from the exact compared Git objects.

    Returning no ownership sends questionable global changes through fallback.
    Generated targets participate in the existing reverse-reference scan.
    """
    candidates = {ASSET_MAP, IGNORE} & set(paths)
    if not candidates or not all(re.fullmatch(r"[0-9a-f]{40}", ref) for ref in (before, after)):
        return {}
    try:
        def tree(ref, *prefixes):
            entries = subprocess.check_output(
                ["git", "ls-tree", "-r", "-z", ref, "--", *prefixes], cwd=ROOT, stderr=subprocess.DEVNULL)
            return {entry.split("\t", 1)[1]: entry.split(" ", 1)[0]
                    for entry in entries.decode("utf-8").split("\0") if entry}

        def read(ref, path, entries):
            if entries.get(path) != "100644":
                raise ValueError("Expected a regular tracked asset metadata file")
            return subprocess.check_output(
                ["git", "show", f"{ref}:{path}"], cwd=ROOT).decode("utf-8")

        old_tree = tree(before, ASSET_MAP, IGNORE)
        new_tree = tree(after, ASSET_MAP, IGNORE, DEEPWELL_ART, DEEPWELL_ALIASES, CURIO_ART, CURIO_ALIASES)
        old_aliases = asset_entries(read(before, ASSET_MAP, old_tree))
        new_aliases = asset_entries(read(after, ASSET_MAP, new_tree))
        tracked_targets = {path.casefold() for path in new_tree}
        verified = {entry["target"] for entry in new_aliases if (local_deepwell_alias(entry) or local_curio_alias(entry))
                    and new_tree.get(entry["source"]) == "100644" and entry["target"].casefold() not in tracked_targets}
        if (ASSET_MAP not in candidates and old_aliases != new_aliases):
            return {}
        reviewed = {}
        if ASSET_MAP in candidates:
            added = additions_only(old_aliases, new_aliases)
            if not added or any(item["target"] not in verified for item in added):
                return {}
            reviewed[ASSET_MAP] = {item["target"] for item in added}
        if IGNORE in candidates:
            # Compare original line endings too. A normal comment starts with
            # '#' in column one; a glob, negation or directory rule is unsafe.
            old = read(before, IGNORE, old_tree).splitlines(keepends=True)
            new = read(after, IGNORE, new_tree).splitlines(keepends=True)
            added = additions_only(old, new)
            ignores = set()
            if not added:
                return {}
            existing = {line.rstrip("\r\n") for line in old}
            for line in added:
                line = line.removesuffix("\n").removesuffix("\r")
                if not line or re.fullmatch(r"#[ -~]*", line):
                    continue
                if (not line.startswith("/") or line[1:] not in verified or line[1:] in ignores
                        or line in existing):
                    return {}
                ignores.add(line[1:])
            if not ignores:
                return {}
            reviewed[IGNORE] = ignores
        # Keep a mixed or ambiguous edit to the shared map on full CI.
        if len({alias_target_group(target) for targets in reviewed.values() for target in targets}) != 1:
            return {}
        return reviewed
    except (OSError, ValueError, subprocess.CalledProcessError):
        return {}


# Keep the existing workflow import when adding other reviewed asset leaves.
deepwell_asset_impact = leaf_asset_impact

def validation_flags(paths, full, reviewed=None):
    """Independent expensive gates. Full test selection alone is not a reason
    to run the balance lab, historical migration or regenerate Godot.
    Unknown non-frontend production/config changes retain the old safety net.
    """
    def test_only(path):
        return (path == WEB_SMOKE or path.startswith(DOTNET_DIR)
                or bool(FRONT_TEST.search(path))
                or path.startswith("frontend/tests/"))

    unknown_production = any(
        not metadata(p) and not test_only(p) and not p.startswith("frontend/")
        and changed_group(p, reviewed) is None for p in paths)
    broad = full or not paths or unknown_production
    balance = broad or any(
        p.startswith((CORE + "Gambit/", "tools/GambitBalanceLab/")) or
        p in (".github/workflows/gambit-balance-lab.yml", ".github/workflows/ci.yml",
              "Directory.Build.props", "Directory.Packages.props", "global.json")
        for p in paths)
    migration = broad or any(
        p.startswith(("tools/NativeMigrationDiagnostics/", "src/BlackjackCasino.Updater/",
                      "src/BlackjackCasino.CompatLauncher/")) or
        # The historical WPF cutover rehearsal does not exercise DeepwellStore.
        # Its isolated save migrations are covered by mandatory DeepwellTests.
        (p != CORE + "Deepwell/DeepwellSave.cs" and p.startswith("src/") and re.search(
            r"Migration|Persistence|Profile|PlayerState|Store|Save|Updater|PackageInstaller|PackageDownloader", p, re.I)) or
        p in ("Directory.Build.props", "Directory.Packages.props", "global.json", "HostSharedSources.props")
        for p in paths)
    regression = broad or any(
        p.startswith("src/BlackjackCasino.NativeShell/") and (
            p.endswith(("NativeShellForm.cs", "NativeShellForm.Bridge.cs", "NativeShellForm.Navigation.cs",
                        "NativeShellForm.Recovery.cs", "NativeShellForm.ResolutionPreview.cs", "Program.cs"))
            or "/NativeHostMigration" in p or "/NativeProfileManager" in p)
        or p.startswith(CORE + "Hosting/") or p.startswith("frontend/src/bridge/")
        for p in paths)
    # The exact export cache already keys all Godot source/toolchain inputs.
    # Manual/integration full validation may explicitly request a fresh export.
    manor = full or not paths or any(
        p.startswith("games/") or p in (
            "tools/build_manor_bonus_web.ps1", "tools/godot_toolchain.ps1",
            "tools/sync_godot_cursor.py", ".github/actions/godot-toolchain-cache/action.yml")
        for p in paths)
    return balance, regression, migration, manor


def groups_for(paths, smoke_areas=None, reviewed=None):
    if not paths:
        return None, "empty or unavailable comparison"
    groups = set()
    unknown = []
    for path in paths:
        if metadata(path):
            continue
        if path == WEB_SMOKE and smoke_areas and smoke_areas <= SMOKE_AREAS:
            groups.update(smoke_areas)
            continue
        group = changed_group(path, reviewed)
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


def native_unit_required(paths, selection, smoke_areas=None):
    """Skip C# unit execution only for proven browser-local leaf changes.
    A full/unknown plan, a native production change, any other area, or a
    shared smoke edit requires native units. Build and runtime smoke are
    independent mandatory gates.
    """
    if selection["mode"] != "selective" or not paths:
        return True
    if not set(selection["groups"]) <= BROWSER_LOCAL | {"lounge"}:
        return True
    local = False
    for path in paths:
        if metadata(path):
            continue
        if path == WEB_SMOKE:
            if not smoke_areas or not smoke_areas <= BROWSER_LOCAL:
                return True
            local = True
            continue
        if not path.startswith("frontend/") or changed_group(path) not in BROWSER_LOCAL:
            return True
        local = True
    return not local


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


def plan(paths, force_full=False, smoke_areas=None, reviewed=None):
    groups, reason = groups_for(paths, smoke_areas, reviewed)
    if force_full or groups is None:
        return {"mode": "full", "reason": "explicit/full safety gate" if force_full else reason,
                "groups": [], "frontend": [], "dotnet_filter": "", "excluded_dotnet_classes": 0}
    files = tracked_files()
    # Removed/renamed source may invalidate a dependency edge. Do not select.
    if any(p not in files and not metadata(p) for p in paths):
        return plan(paths, True)
    if any(p.startswith((DEEPWELL_ART, CURIO_ART)) and ((ROOT / p).is_symlink() or not (ROOT / p).is_file()) for p in paths):
        return plan(paths, True)
    alias_targets = set().union(*(reviewed or {}).values())
    affected = front_dependencies(files, set(paths) | alias_targets)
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


def leaf_asset_self_test(root, group, source, target):
    """Exercise actual Git blobs, including rejected global or missing diffs."""
    from unittest.mock import patch

    def git(*args):
        return subprocess.check_output(["git", *args], cwd=root).decode().strip()

    def put(path, content):
        file = root / path
        file.parent.mkdir(parents=True, exist_ok=True)
        file.write_text(content, encoding="utf-8")

    def commit():
        git("add", "-A")
        git("-c", "user.name=Smart CI", "-c", "user.email=smart-ci@example.invalid",
            "-c", "commit.gpgsign=false", "commit", "--quiet", "-m", "Synthetic scope")
        return git("rev-parse", "HEAD")

    git("init", "--quiet")
    shared = {"source": "src/BlackjackCasino.Assets/Empire/button.png",
              "target": "frontend/public/empire/button.png"}
    alias = {"source": source, "target": target}
    put(source, "synthetic tracked image")
    put(IGNORE, "/other/generated.png\n")
    put(ASSET_MAP, json.dumps([shared]))
    base = commit()
    put(IGNORE, "/other/generated.png\n\n# Painted panels\n/" + target + "\n")
    put(ASSET_MAP, json.dumps([alias, shared]))
    good = commit()

    with patch(__name__ + ".ROOT", root):
        both = [ASSET_MAP, IGNORE]
        accepted = leaf_asset_impact(both, base, good)
        assert accepted == {ASSET_MAP: {target}, IGNORE: {target}}
        assert groups_for(both, reviewed=accepted)[0] == {group}
        assert validation_flags(both, False, accepted) == (False, False, False, False)
        assert not leaf_asset_impact(both, "HEAD", good)
        assert not leaf_asset_impact(both, good, base)
        assert not leaf_asset_impact(both, good, "c" * 40)

        put(ASSET_MAP, json.dumps([alias, {**shared, "target": "frontend/public/empire/new.png"}]))
        assert not leaf_asset_impact([ASSET_MAP], good, commit())
        put(ASSET_MAP, json.dumps([alias, shared, {**alias, "target": target.upper()}]))
        assert not leaf_asset_impact([ASSET_MAP], good, commit())
        put(ASSET_MAP, '{"source":"invalid"}')
        assert not leaf_asset_impact([ASSET_MAP], good, commit())
        put(ASSET_MAP, json.dumps([alias, shared]))
        put(IGNORE, "/other/generated.png\n/" + target + "\n/frontend/public/deepwell/art/*.png\n")
        assert not leaf_asset_impact(both, base, commit())
        put(IGNORE, "/other/generated.png\n/" + target + "\n!" + target + "\n")
        assert not leaf_asset_impact(both, base, commit())
        put(IGNORE, "/" + target + "\n")
        assert not leaf_asset_impact(both, base, commit())
        (root / source).unlink()
        assert not leaf_asset_impact([ASSET_MAP], base, commit())

        deepwell_source = CORE + "Deepwell/DeepwellSave.cs"
        put(deepwell_source, "public class DeepwellSave { }")
        put(CORE + "SharedProfile.cs", "public class SharedProfile { DeepwellSave save; }")
        assert core_impact(tracked_files() | {deepwell_source, CORE + "SharedProfile.cs"},
                           [deepwell_source])[0] is None


def self_test():
    assert groups_for(["frontend/src/lobby/district/districtModel.ts"])[0] == {"district"}
    assert groups_for(["frontend/src/nineLives/reelMotion.ts"])[0] == {"ninelives"}
    assert groups_for(["src/BlackjackCasino.Assets/NineLives/cat.png"])[0] == {"ninelives"}
    assert SLOTS <= groups_for([CORE + "AdaptiveSlotBalance.cs"])[0]
    assert groups_for([CORE + "Jewels/Match.cs"])[0] == {"jewels", "lounge"}
    assert groups_for(["frontend/src/lounge/jewels.tsx"])[0] == {"jewels", "lounge"}
    assert groups_for(["frontend/src/lounge/billiardsPhysics.ts"])[0] == {"billiards", "lounge"}
    assert groups_for(["frontend/src/lounge/pinball.tsx"])[0] == {"pinball", "lounge"}
    assert test_group("frontend/src/lounge/pinballPhysics.test.ts") == "pinball"
    assert test_group("frontend/src/lounge/billiardsPhysics.test.ts") == "billiards"
    # Real smoke gates and all common code remain outside reviewed regions.
    smoke = "\\n".join(f"// SMART-CI BEGIN {area}\\nold {area}\\n// SMART-CI END {area}"
                      for area in sorted(SMOKE_AREAS)) + "\\nshared setup\\n"
    smoke = smoke.replace("\\n", "\n")
    assert changed_smoke_regions(smoke, smoke.replace("old pinball", "new pinball")) == {"pinball"}
    assert changed_smoke_regions(smoke, smoke.replace("shared setup", "changed setup")) is None
    assert changed_smoke_regions(smoke, smoke.replace("END pinball", "END billiards")) is None
    assert changed_smoke_regions(smoke, smoke.replace("BEGIN pinball", "BEGIN unknown")) is None
    assert groups_for([WEB_SMOKE])[0] is None
    assert groups_for([WEB_SMOKE, "frontend/src/lounge/pinball.tsx"], {"pinball"})[0] == {"pinball", "lounge"}
    assert groups_for([WEB_SMOKE], {"billiards", "pinball"})[0] == {"billiards", "pinball", "lounge"}
    assert validation_flags([WEB_SMOKE, "frontend/src/lounge/pinball.tsx"], False) == (False, False, False, False)
    assert validation_flags(["frontend/src/unknown.ts"], False) == (False, False, False, False)
    assert validation_flags([CORE + "ProfileNormalization.cs"], False)[:3] == (True, True, True)
    assert validation_flags([CORE + "Gambit/Simulation.cs"], False)[0]
    assert validation_flags(["games/manor-bonus-3d/project.godot"], False)[3]
    assert validation_flags(["frontend/src/lounge/pinball.tsx"], True) == (True, True, True, True)
    assert LOUNGE <= groups_for(["frontend/src/lounge/main.tsx"])[0]
    assert groups_for(["frontend/src/bridge/protocol.ts"])[0] is None
    assert groups_for(["src/BlackjackCasino.Core/ProfileNormalization.cs"])[0] is None
    assert groups_for(["frontend/src/lobby/unknown.ts"])[0] is None
    assert test_group("frontend/tests/protocol.test.ts") is None
    assert test_group("frontend/tests/lobbyBridge.test.ts") is None
    assert test_group("frontend/tests/diceBridge.test.ts") == "dice"
    assert test_group(DOTNET_DIR + "ChessJewelsChallengeTests.cs") is None
    assert test_group(DOTNET_DIR + "GambitTests.cs") == "gambit"
    deepwell_paths = [CORE + "Deepwell/DeepwellSave.cs", "frontend/src/deepwell/renderMine.ts",
                      DEEPWELL_ART + "QoL/atlas-manifest.json", DOTNET_DIR + "DeepwellTests.cs"]
    for path in deepwell_paths:
        assert groups_for([path])[0] == {"deepwell"}, path
    assert test_group("frontend/src/deepwell/lighting.test.ts") == "deepwell"
    assert validation_flags(deepwell_paths, False) == (False, False, False, False)
    assert validation_flags(deepwell_paths, True) == (True, True, True, True)
    assert groups_for(deepwell_paths + [CORE + "Gambit/Simulation.cs"])[0] == {"deepwell", "gambit"}
    assert validation_flags(deepwell_paths + [CORE + "Gambit/Simulation.cs"], False)[0]
    for global_path in (ASSET_MAP, IGNORE, "frontend/src/bridge/protocol.ts", "HostSharedSources.props",
                        CORE + "Hosting/ProfilePaths.cs", "src/BlackjackCasino.NativeShell/NativeCasinoRuntime.Deepwell.cs",
                        DEEPWELL_ART + "QoL/unknown.config", CORE + "Deepwell/unknown.config"):
        assert groups_for(deepwell_paths + [global_path])[0] is None, global_path
    assert plan([CORE + "Deepwell/RemovedSource.cs"])["mode"] == "full"
    with tempfile.TemporaryDirectory() as tmp:
        leaf_asset_self_test(Path(tmp), "deepwell", DEEPWELL_ART + "QoL/panel.png", DEEPWELL_ALIASES + "panel.png")
    with tempfile.TemporaryDirectory() as tmp:
        leaf_asset_self_test(Path(tmp), "curio-house", CURIO_ART + "manifest.json", CURIO_ALIASES + "manifest.json")
    curio_paths = [CORE + "CurioHouse/CurioHouseSession.cs", "frontend/src/curioHouse/renderRoom.ts",
                   CURIO_ART + "manifest.json", DOTNET_DIR + "CurioHouseTests.cs",
                   "frontend/tests/curioHouseBridge.test.ts",
                   "src/BlackjackCasino.NativeShell/NativeCurioHouseWebSmoke.cs",
                   "docs/games/curio-house.md", "docs/patchnotes/curio-house.json"]
    assert groups_for(curio_paths)[0] == {"curio-house"}
    assert local_curio_alias({"source": CURIO_ART + "Refinement/reading/ledger_reading.png",
                             "target": CURIO_ALIASES + "Refinement/reading/ledger_reading.png"})
    assert not curio_art_file("Refinement/reading/unknown.js")
    assert local_curio_alias({"source": CURIO_ART + "Restoration/cat/idle_rest.png",
                             "target": CURIO_ALIASES + "Restoration/cat/idle_rest.png"})
    assert not curio_art_file("Restoration/cat/unknown.js")
    assert local_curio_alias({"source": CURIO_ART + "Diegetic/props/trade_tag.png",
                             "target": CURIO_ALIASES + "Diegetic/props/trade_tag.png"})
    assert not curio_art_file("Diegetic/unknown/menu_large.png")
    assert local_curio_alias({"source": CURIO_ART + "Antiquities/states/ebony_casket_forced.png",
                             "target": CURIO_ALIASES + "Antiquities/states/ebony_casket_forced.png"})
    assert not curio_art_file("Antiquities/unreviewed/ebony_casket.png")
    for unclassified in ("frontend/src/curioHouse/unknown.config", CURIO_ART + "unknown.json",
                         CORE + "CurioHouse/unknown.config", "frontend/src/lobby/main.tsx",
                         "src/BlackjackCasino.NativeShell/NativeShellForm.Bridge.cs", ASSET_MAP):
        assert groups_for(curio_paths + [unclassified])[0] is None
    assert documentation_only("docs/games/curio-house.md")
    if set(curio_paths) <= tracked_files():
        selection = plan(curio_paths)
        assert selection["mode"] == "selective" and selection["groups"] == ["curio-house"], selection
        assert native_unit_required(curio_paths, selection)
        assert "tests/curioHouseBridge.test.ts" in selection["frontend"]
        assert "tests/protocol.test.ts" in selection["frontend"]
        assert "tests/diceBridge.test.ts" not in selection["frontend"]
        assert "BlackjackCasino.Tests.CurioHouseTests." not in selection["dotnet_filter"]
        assert "BlackjackCasino.Tests.GambitTests." in selection["dotnet_filter"]
        print("Smart CI Curio House replay:", selection["groups"],
              "frontend files:", len(selection["frontend"]),
              "excluded .NET classes:", selection["excluded_dotnet_classes"])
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
    assert test_group("frontend/src/lobby/district/districtEconomy.test.ts") == "district"
    assert groups_for(district_content + ["frontend/src/bridge/protocol.ts"])[0] is None
    assert groups_for(district_content + ["frontend/public/district/unknown.js"])[0] is None
    assert groups_for(district_content + ["tools/check_asset_licenses.py"])[0] is None
    assert groups_for(district_content + ["frontend/shared-assets.json"])[0] is None
    # Exercise the actual dependency graph and test selection on the current
    # checkout, without pinning test counts or requiring historical assets.
    files = tracked_files()
    deepwell_present = [path for path in deepwell_paths if path in files]
    if deepwell_present:
        selection = plan(deepwell_present)
        assert selection["mode"] == "selective", selection
        assert "deepwell" in selection["groups"] and "gambit" not in selection["groups"]
        assert native_unit_required(deepwell_present, selection)
        assert "BlackjackCasino.Tests.DeepwellTests." not in selection["dotnet_filter"]
        assert "BlackjackCasino.Tests.GambitTests." in selection["dotnet_filter"]
        assert "tests/protocol.test.ts" in selection["frontend"]
        print("Smart CI Deepwell replay:", selection["groups"],
              "frontend files:", len(selection["frontend"]),
              "excluded .NET classes:", selection["excluded_dotnet_classes"])
    if WEB_SMOKE in files and "frontend/src/lounge/pinballPhysics.ts" in files:
        replay = plan(["frontend/src/lounge/pinballPhysics.ts", WEB_SMOKE], smoke_areas={"pinball"})
        assert replay["mode"] == "selective", replay["reason"]
        assert {"pinball", "lounge"} <= set(replay["groups"])
        assert "singularity" not in replay["groups"] and "billiards" not in replay["groups"], replay["groups"]
        assert "src/lounge/pinballPhysics.test.ts" in replay["frontend"]
        assert "src/lounge/billiardsPhysics.test.ts" not in replay["frontend"]
        assert "src/lobby/district/districtEconomy.test.ts" not in replay["frontend"]
        assert "tests/diceBridge.test.ts" not in replay["frontend"]
        assert "tests/protocol.test.ts" in replay["frontend"]
        assert not native_unit_required(["frontend/src/lounge/pinballPhysics.ts", WEB_SMOKE], replay, {"pinball"})
        assert native_unit_required(["frontend/src/lounge/pinballPhysics.ts", WEB_SMOKE], replay)
        assert native_unit_required(["frontend/src/lounge/pinballPhysics.ts", CORE + "ProfileNormalization.cs"], replay)
        assert native_unit_required(["frontend/src/lounge/pinballPhysics.ts"], plan([], True))
        print("Smart CI Pinball smoke replay:", replay["groups"],
              "frontend files:", len(replay["frontend"]),
              "excluded .NET classes:", replay["excluded_dotnet_classes"])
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
