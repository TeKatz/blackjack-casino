#!/usr/bin/env python3
"""Build bilingual player-facing patch notes from the actual release delta."""
from __future__ import annotations

import argparse
import datetime as dt
import json
import os
from pathlib import Path
import re
import subprocess
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
FRAGMENTS = "docs/patchnotes/"
CATEGORIES = ("feature", "improvement", "fix", "performance", "maintenance")
HEADINGS = {
    "feature": ("New features", "Neue Inhalte"),
    "improvement": ("Improvements", "Verbesserungen"),
    "fix": ("Bug fixes", "Fehlerbehebungen"),
    "performance": ("Performance", "Leistung & Stabilität"),
    "maintenance": ("Maintenance", "Wartung"),
}
ACCENTS = dict(zip(CATEGORIES, ("#e7c486", "#9cc9b0", "#b8cfe2", "#a9d8bd", "#b1b8b2")))
MAX_ENTRIES = 24
FIELDS = ("category", "title", "titleDe", "description", "descriptionDe")

def git(*args: str) -> str:
    return subprocess.check_output(["git", *args], cwd=ROOT, encoding="utf-8", errors="replace").strip()

def valid_ref(reference: str) -> bool:
    return bool(reference) and subprocess.run(
        ["git", "rev-parse", "--verify", "--quiet", reference + "^{commit}"],
        cwd=ROOT, capture_output=True).returncode == 0

def ancestor(base: str, head: str = "HEAD") -> bool:
    return subprocess.run(["git", "merge-base", "--is-ancestor", base, head],
                          cwd=ROOT, capture_output=True).returncode == 0

def previous_stable_tag() -> str:
    current = os.environ.get("GITHUB_REF_NAME", "")
    for tag in git("tag", "--list", "v*.*.*", "--sort=-version:refname").splitlines():
        if tag != current and valid_ref(tag) and ancestor(tag):
            return tag
    return ""

def resolve_base(previous_ref: str, channel: str) -> str:
    if previous_ref and not valid_ref(previous_ref):
        raise ValueError("Previous published release commit is not available.")
    base = previous_ref or (previous_stable_tag() if channel == "stable" else "")
    if base and not ancestor(base):
        base = git("merge-base", base, "HEAD")
    return git("rev-parse", base) if base else ""

def validate_entry(entry: dict) -> dict:
    if not isinstance(entry, dict) or entry.get("category") not in CATEGORIES:
        raise ValueError("Invalid patchnote category.")
    for key, limit in (("title",90),("titleDe",90),("description",280),("descriptionDe",280)):
        value = entry.get(key)
        if not isinstance(value, str) or not value.strip() or len(value) > limit or "\n" in value or "\r" in value:
            raise ValueError("Invalid patchnote field: " + key)
        if re.search(r"\b(?:feat|fix|perf|refactor|chore|ci|test)\([^)]*\):|(?:src|frontend|tools)/|\b[0-9a-f]{40}\b", value, re.I):
            raise ValueError("Developer-only text in player patchnote: " + key)
    return {**{key: entry[key].strip() for key in FIELDS}, "accent": ACCENTS[entry["category"]]}

def read_fragment(path: str) -> tuple[str, set[str], list[dict]]:
    item = json.loads(git("show", "HEAD:" + path))
    areas = item.get("areas")
    if item.get("schemaVersion") != 1 or not isinstance(areas, list) or not areas or not all(isinstance(a, str) for a in areas):
        raise ValueError("Invalid patchnote fragment: " + path)
    entries = item.get("entries")
    if not isinstance(entries, list) or not 1 <= len(entries) <= MAX_ENTRIES:
        raise ValueError("Invalid patchnote entries: " + path)
    return path, set(areas), [validate_entry(entry) for entry in entries]

# Fallback rules name actual affected areas, but deliberately do not invent
# concrete features or bugs from a path or a conventional commit prefix.
AREAS = (
    ("dice", "Fivefold Dice", "Fivefold Dice", ("dice", "kniffel", "midnight-dice"), ("frontend/src/dice/", "src/blackjackcasino.core/kniffel/", "nativecasinoruntime.dice.cs")),
    ("frankenstein", "Frankenstein", "Frankenstein", ("frankenstein",), ("frontend/src/frankenstein/", "src/blackjackcasino.core/frankenstein.cs")),
    ("ruby", "Sunset Ruby", "Sunset Ruby", ("ruby", "indian-ruby", "sunset-ruby"), ("frontend/src/indianruby/",)),
    ("empire", "Casino Empire", "Casino Empire", ("empire",), ("frontend/src/empire/", "src/blackjackcasino.core/empire/")),
    ("manor", "The Hollow Manor", "The Hollow Manor", ("manor",), ("games/manor-bonus-3d/", "frontend/src/manor/")),
    ("descent", "Midnight Descent", "Midnight Descent", ("descent",), ("games/midnight-descent/",)),
    ("merge", "Midnight Merge", "Midnight Merge", ("merge", "midnight-merge"), ("frontend/src/merge/", "src/blackjackcasino.core/midnightmerge/")),
    ("reels", "Midnight Reels", "Midnight Reels", ("reels",), ("frontend/src/reels/",)),
    ("neon", "Neon Vault", "Neon Vault", ("neon", "neon-vault"), ("frontend/src/neonvault/",)),
    ("nine-lives", "Nine Lives", "Nine Lives", ("nine-lives", "ninelives"), ("frontend/src/ninelives/",)),
    ("blackjack", "Blackjack", "Blackjack", ("blackjack",), ("frontend/src/blackjack/",)),
    ("roulette", "Roulette", "Roulette", ("roulette",), ("frontend/src/roulette/", "frontend/src/lobby/roulette")),
    ("lounge", "Chill Lounge", "Chill Lounge", ("lounge",), ("frontend/src/lounge/",)),
    ("news", "Casino news", "Casino-News", ("news", "patchnotes"), ("frontend/src/lobby/modernnews", "frontend/src/lobby/news.css", "nativeplayernews.cs")),
    ("album", "Collection album", "Sammelalbum", ("album", "collection"), ("frontend/src/lobby/album", "frontend/src/lobby/modernalbum")),
    ("scratchcards", "Scratchcards", "Rubbellose", ("scratchcards", "scratchcard"), ("frontend/src/lobby/scratchcards", "frontend/src/lobby/modernscratchcards")),
    ("arcade", "Arcade", "Arcade", ("arcade",), ("frontend/src/lobby/arcade",)),
    ("hotline", "ASTER: Night Shift", "ASTER: Night Shift", ("hotline", "aster", "hollander"), ("frontend/src/hotline/", "nativecasinoruntime.hotline")),
    ("gambit", "Midnight Gambit", "Midnight Gambit", ("gambit",), ("frontend/src/lobby/gambit", "nativecasinoruntime.gambit", "src/blackjackcasino.core/gambit/")),
    ("valley", "Willowbrook Valley", "Willowbrook Valley", ("valley", "asset-lab"), ("frontend/src/lobby/valley", "frontend/src/lobby/usevalley", "nativecasinoruntime.valley", "src/blackjackcasino.core/valley/")),
    ("audio", "Sound and music", "Sound und Musik", ("audio", "sound"), ("frontend/src/audio/", "nativeaudio", "src/blackjackcasino.assets/music/")),
    ("little-worlds", "Little Worlds", "Little Worlds", ("little-worlds",), ("frontend/src/worlds/", "frontend/public/lobby/keyart-formats/little-worlds-")),
    ("curio-house", "Curio House", "Curio House", ("curio-house",), ("frontend/src/curiohouse/", "src/blackjackcasino.core/curiohouse/")),
    ("deepwell", "Deepwell", "Deepwell", ("deepwell",), ("frontend/src/deepwell/", "src/BlackjackCasino.Core/Deepwell/")),
    ("district", "Civic Horizon", "Civic Horizon", ("district", "midnight-district"), ("frontend/src/lobby/district/", "frontend/public/district/")),
    ("lobby", "Casino lobby", "Casino-Lobby", ("lobby",), ("frontend/src/lobby/",)),
    ("updates", "Updates", "Updates", ("updates", "updater"), ("src/blackjackcasino.update/", "src/blackjackcasino.updater/")),
)
AREA_IDS = {row[0] for row in AREAS} | {"general", "assets", "audio"}

def inferred_notes(records: list[tuple[str, list[str]]], covered: set[str]) -> list[dict]:
    found = {}
    for subject, paths in records:
        match = re.match(r"^(feat|fix|perf|refactor|style|docs|test|chore|build|ci)(?:\(([^)]*)\))?!?:", subject, re.I)
        kind, scope = (match.group(1).lower(), (match.group(2) or "").lower()) if match else ("", "")
        production = [p.casefold() for p in paths if
                      (p.startswith("frontend/src/") and not re.search(r"\.(test|spec)\.", p))
                      or p.startswith(("src/", "games/", "frontend/public/"))]
        if not production:
            continue
        candidates = []
        for area, en, de, scopes, prefixes in AREAS:
            if scope in scopes or any(any(prefix in p for prefix in prefixes) for p in production):
                candidates.append((area,en,de))
        # Prefer specific lobby subsections over a duplicate generic lobby note.
        if any(a in ("news","album","scratchcards","arcade","roulette","gambit","valley") for a,_,_ in candidates):
            candidates = [c for c in candidates if c[0] != "lobby"]
        if not candidates:
            candidates = [("general","Casino","Casino")]
        for area,en,de in candidates:
            if area in covered or "general" in covered:
                continue
            category = {"feat":"feature", "perf":"performance", "fix":"fix"}.get(kind, "improvement")
            # Describe verified changed file groups, not developer commit messages.
            details = []
            if area == "hotline":
                groups = (
                    (("registry", "personnel", "archive"), "registry and archive", "Register und Archiv"),
                    (("investigation", "evidence", "hollandercase"), "investigation and evidence", "Ermittlungen und Beweise"),
                    (("dialogue", "story", "documents"), "story and dialogue", "Handlung und Dialoge"),
                    (("save",), "saved progress", "Spielstände"),
                )
                details = [(e,d) for needles,e,d in groups if any(
                    "frontend/src/hotline/" in p and any(n in p for n in needles) for p in production)]
            if area not in found:
                found[area] = (category,en,de,set())
            found[area][3].update(details)
    result = []
    for category,en,de,details in found.values():
        ordered = sorted(details)
        if ordered:
            description = "Updated areas: " + ", ".join(e for e,_ in ordered) + "."
            description_de = "Überarbeitete Bereiche: " + ", ".join(d for _,d in ordered) + "."
        else:
            description = "Changes to this game's or area's implementation are included in this build."
            description_de = "Diese Version enthält Änderungen an diesem Spiel oder Bereich."
        result.append(validate_entry(dict(category=category,title=en,titleDe=de,
            description=description,descriptionDe=description_de)))
    return result

def fallback() -> dict:
    return validate_entry(dict(category="maintenance",title="Maintenance update",titleDe="Wartungsupdate",
        description="This build contains no separately documented gameplay or presentation changes. It may include build, test or maintenance work.",
        descriptionDe="Für diesen Build sind keine separaten Spiel- oder Darstellungsänderungen ausgewiesen. Er kann Build-, Test- oder Wartungsarbeiten enthalten."))

def collect(base: str, *, sort_categories: bool = True) -> list[dict]:
    # First published build has no known predecessor: don't claim its entire
    # history is new. Use only its current commit and newly added fragments.
    span = f"{base}..HEAD" if base else "HEAD"
    if base:
        paths = git("diff", "--name-only", "--diff-filter=AM", base, "HEAD", "--", FRAGMENTS).splitlines()
        commits = git("log", "--no-merges", "--format=%H", span).splitlines()
    else:
        paths = git("diff-tree", "--root", "--no-commit-id", "--name-only", "-r", "--diff-filter=AM", "HEAD", "--", FRAGMENTS).splitlines()
        commits = [git("rev-parse", "HEAD")]
    entries, covered = [], set()
    for path in sorted(paths):
        if not path.endswith(".json"):
            continue
        _, areas, notes = read_fragment(path)
        if not areas <= AREA_IDS:
            raise ValueError("Unknown patchnote area: " + path)
        covered.update(areas)
        entries.extend(notes)
    records = [(git("show", "-s", "--format=%s", commit),
                git("diff-tree", "--root", "--no-commit-id", "--name-only", "-r", commit).splitlines())
               for commit in commits]
    # Also inspect the actual release delta: merge-only changes and changes
    # hidden behind technical commit prefixes must not become empty news.
    if base:
        changed = git("diff", "--name-only", base, "HEAD").splitlines()
    else:
        changed = git("diff-tree", "--root", "-m", "--no-commit-id", "--name-only", "-r", "HEAD").splitlines()
    actual = set(changed)
    records = [(subject, [p for p in paths if p in actual]) for subject, paths in records]
    seen_paths = {p for _, paths in records for p in paths}
    records.append(("", [p for p in changed if p not in seen_paths]))
    entries.extend(inferred_notes(records, covered))
    return order_notes(entries, sort_categories=sort_categories)

def order_notes(entries: list[dict], *, sort_categories: bool = True) -> list[dict]:
    seen, result = set(), []
    ordered = sorted(entries, key=lambda e: CATEGORIES.index(e["category"])) if sort_categories else entries
    for entry in ordered:
        key = (entry["title"].casefold(), entry["description"].casefold())
        if key not in seen:
            seen.add(key)
            result.append(entry)
    return result or [fallback()]

def player_highlights(entries: list[dict]) -> list[dict]:
    """Keep the installed News view bounded without discarding published changes.

    Input is in collection order (dated fragments, followed by inferred notes).
    Keep the most recent end of that order, then restore editorial category order.
    The final slot explains the omitted count; full details remain in changes
    and in the published bilingual Markdown release notes.
    """
    entries = order_notes(entries, sort_categories=False)
    if len(entries) <= MAX_ENTRIES:
        return order_notes(entries)
    omitted = len(entries) - (MAX_ENTRIES - 1)
    notice = validate_entry(dict(category="maintenance",
        title="More changes in the full changelog", titleDe="Weitere Änderungen im vollständigen Changelog",
        description=f"{omitted} additional entries are listed in the full bilingual release notes published for this version. All changes are included there.",
        descriptionDe=f"{omitted} weitere Einträge stehen in den vollständigen zweisprachigen Patchnotes dieser Version. Dort sind alle Änderungen aufgeführt."))
    return [*order_notes(entries[-(MAX_ENTRIES - 1):]), notice]

def verify_package(package: Path, notes: Path, version: str, channel: str) -> None:
    raw = notes.read_bytes()
    data = json.loads(raw)
    if data["version"] != version or data["channel"] != channel or data["sourceCommit"] != git("rev-parse", "HEAD"):
        raise ValueError("Release notes do not identify the exact build.")
    entries = data["playerNews"]
    if not 1 <= len(entries) <= MAX_ENTRIES or any(validate_entry(entry) != entry for entry in entries):
        raise ValueError("Invalid packaged editorial notes.")
    with ZipFile(package) as archive:
        if archive.read("release-notes.json") != raw:
            raise ValueError("Installed and published patchnotes differ.")
    print("PASS: release notes match the packaged bytes, version, channel and source commit.")

def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--version", required=True)
    parser.add_argument("--channel", choices=["stable", "development"], required=True)
    parser.add_argument("--previous-ref", default="")
    parser.add_argument("--output-json", type=Path, required=True)
    parser.add_argument("--output-markdown", type=Path)
    parser.add_argument("--verify-package", type=Path)
    args = parser.parse_args()
    if args.verify_package:
        verify_package(args.verify_package, args.output_json, args.version, args.channel)
        return
    if args.output_markdown is None:
        parser.error("--output-markdown is required for generation")
    base = resolve_base(args.previous_ref, args.channel)
    collected = collect(base, sort_categories=False)
    notes = order_notes(collected)
    highlights = player_highlights(collected)
    # Retain the existing wire format for installed and older consumers.
    changes = [{**{k:e[k] for k in FIELDS if k!="category"},
                "category":HEADINGS[e["category"]][0]} for e in notes]
    document = dict(schemaVersion=1,version=args.version,channel=args.channel,
        publishedAt=dt.datetime.now(dt.timezone.utc).isoformat(),
        sourceCommit=git("rev-parse","HEAD"),previousCommit=base or None,
        changes=changes,playerNews=highlights)
    args.output_json.parent.mkdir(parents=True, exist_ok=True)
    args.output_json.write_text(json.dumps(document,indent=2,ensure_ascii=False)+"\n",encoding="utf-8")
    lines = [f"# The Midnight Club {args.version}", "", f"Channel: **{args.channel.capitalize()}**", ""]
    for language, suffix, index in (("Deutsch","De",1),("English","",0)):
        lines.extend([f"## {language}",""])
        for category in CATEGORIES:
            group = [e for e in notes if e["category"]==category]
            if group:
                lines.extend([f"### {HEADINGS[category][index]}",""])
                lines.extend(f"- **{e['title'+suffix]}** — {e['description'+suffix]}" for e in group)
                lines.append("")
    args.output_markdown.parent.mkdir(parents=True, exist_ok=True)
    args.output_markdown.write_text("\n".join(lines)+"\n",encoding="utf-8")
    print(f"Generated {len(notes)} bilingual release notes and {len(highlights)} installed News entries for {args.version} ({args.channel}).")

if __name__ == "__main__":
    main()
