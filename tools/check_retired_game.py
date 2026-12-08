#!/usr/bin/env python3
"""Reject accidental reintroduction of the discontinued standalone game."""
from pathlib import Path
import re
import subprocess

ROOT = Path(__file__).resolve().parents[1]
TOKEN = re.compile(r"midnight[-_ ]?industries|NativeIndustriesLaunch|OpenIndustriesAsync|industries-submenu|industriesProcess", re.I)
TEXT_SUFFIXES = {".cs", ".csproj", ".props", ".ts", ".tsx", ".css", ".gd", ".godot", ".tscn", ".cfg", ".json", ".ps1", ".py", ".yml", ".yaml", ".html", ".svg", ".txt"}
PACKAGE_GUARDS = {".github/workflows/ci.yml", ".github/workflows/development-release.yml", ".github/workflows/release.yml"}

def check():
    problems = []
    paths = subprocess.check_output(["git", "ls-files", "-z"], cwd=ROOT).decode("utf-8").split("\0")
    for path in filter(None, paths):
        if TOKEN.search(path):
            problems.append(f"Retired path: {path}")
            continue
        file = ROOT / path
        if file.suffix.lower() not in TEXT_SUFFIXES or path == "tools/check_retired_game.py":
            continue
        for number, line in enumerate(file.read_text(encoding="utf-8-sig", errors="replace").splitlines(), 1):
            if TOKEN.search(line):
                if path in PACKAGE_GUARDS and "Retired game must not be packaged" in line:
                    continue
                problems.append(f"{path}:{number}: retired game reference")
    if problems:
        raise SystemExit("\n".join(problems))
    print("PASS: discontinued standalone game has no active source or build references")

if __name__ == "__main__":
    check()
