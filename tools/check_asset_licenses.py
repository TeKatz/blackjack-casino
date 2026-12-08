"""Dependency-free consistency checks for documented asset rights and audio evidence."""
import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
REGISTRY = "frontend/src/lobby/asset-licenses.json"
AUDIO = "docs/legal/audio-comparison.json"
MUSIC = "src/BlackjackCasino.Assets/Music/Licensed"
TRACKS = {"midnight-manor.mp3", "lobby.mp3", "chill-lounge.mp3", "midnight-dice.mp3"}


def check(root=ROOT):
    registry = json.loads((root / REGISTRY).read_text(encoding="utf-8"))
    report = json.loads((root / AUDIO).read_text(encoding="utf-8"))
    notices = (root / "docs/legal/THIRD-PARTY-NOTICES.txt").read_text(encoding="utf-8")
    keys = set()
    for entry in registry["assets"]:
        key = (entry["area"], entry["title"])
        if key in keys:
            raise ValueError(f"Duplicate asset credit: {key}")
        keys.add(key)
        for field in ("title", "author", "license", "source", "identity"):
            if not entry.get(field):
                raise ValueError(f"Missing {field}: {key}")
        if entry["license"].startswith("CC-") and not entry.get("licenseUrl"):
            raise ValueError(f"Missing Creative Commons license URL: {key}")
        if f"{entry['area']}: {entry['title']} — {entry['author']}" not in notices or entry["source"] not in notices:
            raise ValueError(f"Missing distribution credit: {key}")
        patterns = entry.get("sourcePaths", [])
        if not patterns:
            raise ValueError(f"Missing source-file mapping: {key}")
        for pattern in patterns:
            if not any(path.is_file() for path in root.glob(pattern)):
                raise ValueError(f"No asset matches {pattern}: {key}")
    records = {record["file"]: record for record in report["tracks"]}
    if set(records) != TRACKS:
        raise ValueError("Soundtrack evidence must cover all four imported MP3s")
    for filename, record in records.items():
        entry = next((a for a in registry["assets"] if a["asset"] == f"Music/Licensed/{filename}"), None)
        actual = hashlib.sha256((root / MUSIC / filename).read_bytes()).hexdigest()
        match = record.get("match", {})
        if record["status"] != "verified" or not entry or entry["source"] != record["licensePage"]:
            raise ValueError(f"Soundtrack attribution/evidence mismatch: {filename}")
        if actual != record["packagedSha256"] or entry.get("audioEvidence") != {"packagedSha256": actual, **match}:
            raise ValueError(f"Soundtrack changed or evidence is stale: {filename}")
        if match.get("method") == "sha256-identical":
            if match.get("referenceSha256") != actual:
                raise ValueError(f"Invalid exact match: {filename}")
        elif match.get("method") == "decoded-full-recording-waveform-and-chromaprint":
            if not match.get("signalMatch") or match.get("windows", 0) < 12 or match.get("medianCorrelation", 0) < .95 or match.get("minimumCorrelation", 0) < .85 or match.get("durationDifferenceSeconds", 999) > 1 or match.get("offsetSpreadSeconds", 999) > .04:
                raise ValueError(f"Insufficient full-recording evidence: {filename}")
            if match.get("chromaprintBitAgreement") is not None and match["chromaprintBitAgreement"] < .85:
                raise ValueError(f"Insufficient fingerprint agreement: {filename}")
        else:
            raise ValueError(f"Unknown audio match method: {filename}")
    for group in registry["projectArtwork"]:
        if "pending" in group["status"].lower():
            raise ValueError(f"Unresolved recorded project artwork: {group['paths']}")
    return len(keys)


if __name__ == "__main__":
    print(f"PASS: {check()} asset credit entries, source paths and all four audio evidence records.")
