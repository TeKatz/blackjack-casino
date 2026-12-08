"""One-time, read-only audio identity comparison; never replaces game audio."""
import argparse
import hashlib
import html
import json
import re
import subprocess
import tempfile
from pathlib import Path
from urllib.parse import urljoin, urlsplit, urlunsplit

import numpy as np
from scipy import signal
import requests
from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "src/BlackjackCasino.Assets/Music/Licensed"
REPORT = ROOT / "docs/development/audio-comparison.json"
REGISTRY = ROOT / "frontend/src/lobby/asset-licenses.json"
ALBUM = "https://holiznacc0.bandcamp.com/album/lofi-and-chill"
FMA = "https://freemusicarchive.org/music/holiznacc0/lo-fi-and-chill/"
TRACKS = (
    ("midnight-manor.mp3", "Creepy Forest (F)", "https://opengameart.org/content/creepy-forest-f", "https://opengameart.org/sites/default/files/forest.ogg"),
    ("lobby.mp3", "Pretty Little Lies", FMA + "pretty-little-lies-1/", None),
    ("chill-lounge.mp3", "Glad To Be Stuck Inside", FMA + "glad-to-be-stuck-insidemp3/", None),
    ("midnight-dice.mp3", "Everything You Ever Dreamed", FMA + "everything-you-ever-dreamed/", None),
)
RATE = 8000
SESSION = requests.Session()
SESSION.headers.update({"User-Agent": "TheMidnightClub-AudioProvenance/1.0", "Accept": "*/*"})


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def safe_url(url):
    p = urlsplit(url)
    return urlunsplit((p.scheme, p.netloc, p.path, "", ""))


def normalized(s):
    return re.sub(r"[^a-z0-9]", "", s.lower())


def get_page(url):
    response = SESSION.get(url, timeout=(10, 25))
    response.raise_for_status()
    return response.text


def fma_candidates(page, title):
    raw = get_page(page)
    soup = BeautifulSoup(raw, "html.parser")
    candidates = []
    # Public audio/download links and JSON metadata, not arbitrary page resources.
    for tag in soup.find_all(True):
        for attr, value in tag.attrs.items():
            if not isinstance(value, str):
                continue
            if attr in {"href", "src", "data-url", "data-src", "data-file", "data-mp3", "data-download-url"}:
                candidates.append(urljoin(page, html.unescape(value)))
            elif attr.startswith("data-") and ("mp3" in value or "download" in value):
                candidates.extend(re.findall(r'https?://[^"\s<>]+', html.unescape(value).replace("\\/", "/")))
    clean = html.unescape(raw).replace("\\/", "/")
    candidates.extend(re.findall(r'https?://[^"\s<>]+?\.mp3(?:\?[^"\s<>]*)?', clean, re.I))
    valid = []
    for url in dict.fromkeys(candidates):
        p = urlsplit(url)
        if p.scheme != "https" or not (p.hostname == "freemusicarchive.org" or (p.hostname or "").endswith(".freemusicarchive.org")):
            continue
        if p.path.lower().endswith((".mp3", ".ogg", ".wav")) or "/music/download/" in p.path.lower():
            valid.append(url)
    key = normalized(title)
    return sorted(valid, key=lambda x: (key not in normalized(x), "download" not in x))[:8]


def bandcamp_candidates(title):
    soup = BeautifulSoup(get_page(ALBUM), "html.parser")
    for element in soup.find_all(attrs={"data-tralbum": True}):
        record = json.loads(element["data-tralbum"])
        for track in record.get("trackinfo", []):
            if normalized(track.get("title", "")) != normalized(title):
                continue
            # Only a publicly available stream exposed by the artist page.
            for url in (track.get("file") or {}).values():
                if isinstance(url, str) and url.startswith("https://"):
                    yield url


def download(url, target, referer):
    with SESSION.get(url, headers={"Referer": referer}, stream=True, timeout=(10, 45)) as response:
        response.raise_for_status()
        count = 0
        with target.open("wb") as file:
            for chunk in response.iter_content(65536):
                count += len(chunk)
                if count > 80 * 1024 * 1024:
                    raise ValueError("Reference audio exceeds size limit")
                file.write(chunk)
        if count < 1024:
            raise ValueError("Empty or incomplete reference")
        return safe_url(response.url)


def decode(path):
    p = subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-i", str(path),
        "-map", "0:a:0", "-ac", "1", "-ar", str(RATE), "-f", "f32le", "-"],
        check=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=90)
    samples = np.frombuffer(p.stdout, dtype="<f4").astype(np.float64)
    if len(samples) < RATE * 20 or not np.isfinite(samples).all():
        raise ValueError("Reference is not full-length usable audio")
    return samples


def fingerprint(path):
    # Chromaprint is independent of the waveform correlation and codec metadata.
    try:
        p = subprocess.run(["fpcalc", "-json", "-raw", "-length", "0", str(path)],
            stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=60)
        values = json.loads(p.stdout)["fingerprint"]
        if isinstance(values, str):
            values = [int(x) for x in values.split(",")]
        return values
    except (OSError, ValueError, KeyError, subprocess.SubprocessError):
        return []


def fp_agreement(a, b):
    if len(a) < 20 or len(b) < 20:
        return None
    best = 0.0
    for lag in range(-8, 9):
        x, y = a[max(0, -lag):], b[max(0, lag):]
        n = min(len(x), len(y))
        if n < 20:
            continue
        best = max(best, 1 - sum(((int(u) ^ int(v)) & 0xffffffff).bit_count()
                                  for u, v in zip(x[:n], y[:n])) / (32 * n))
    return round(best, 5)


def compare(a, b):
    # Filter out DC and ultrasonic codec differences, then align independent
    # windows across the entire recording. Reject partial previews and edits.
    a = signal.sosfilt(signal.butter(3, [80, 3200], fs=RATE, btype="bandpass", output="sos"), a)
    b = signal.sosfilt(signal.butter(3, [80, 3200], fs=RATE, btype="bandpass", output="sos"), b)
    duration_delta = abs(len(a) - len(b)) / RATE
    limit = min(len(a), len(b))
    scores, offsets = [], []
    window = 6 * RATE
    pad = RATE
    for start in np.linspace(pad, limit - window - pad, 16, dtype=int):
        if start < pad or start + window + pad > len(b):
            continue
        x = a[start:start + window]
        y = b[start-pad:start+window+pad]
        x = x - x.mean()
        norm = np.linalg.norm(x)
        if norm < 1e-5:
            continue
        cross = signal.correlate(y, x, mode="valid", method="fft")
        sums = np.concatenate(([0.], np.cumsum(y)))
        sq = np.concatenate(([0.], np.cumsum(y*y)))
        energy = np.maximum(0., sq[window:] - sq[:-window] - (sums[window:] - sums[:-window])**2 / window)
        corr = np.abs(cross) / np.maximum(norm * np.sqrt(energy), 1e-12)
        i = int(np.argmax(corr))
        scores.append(float(min(corr[i], 1.0)))
        offsets.append((i-pad)/RATE)
    median = float(np.median(scores)) if scores else 0.
    minimum = float(min(scores)) if scores else 0.
    spread = max(offsets)-min(offsets) if offsets else 999.
    ok = len(scores) >= 12 and duration_delta <= 1.0 and median >= .95 and minimum >= .85 and spread <= .04
    return {"durationSeconds": [round(len(a)/RATE, 4), round(len(b)/RATE, 4)],
            "durationDifferenceSeconds": round(duration_delta, 4), "windows": len(scores),
            "medianCorrelation": round(median, 5), "minimumCorrelation": round(minimum, 5),
            "offsetSpreadSeconds": round(spread, 5), "signalMatch": bool(ok)}


def run_track(filename, title, source, direct, temp):
    local = ASSETS / filename
    record = {"file": filename, "title": title, "licensePage": source, "packagedSha256": sha(local),
              "status": "unverified", "attempts": []}
    candidates = []
    if direct:
        candidates.append((direct, source))
    else:
        try:
            candidates.extend((u, source) for u in fma_candidates(source, title))
        except Exception as exc:
            record["attempts"].append({"source": source, "error": str(exc)[:400]})
    try:
        a = decode(local)
        local_fp = fingerprint(local)
    except Exception as exc:
        record["attempts"].append({"error": "packaged audio: " + str(exc)[:400]})
        return record
    if not direct:
        try:
            candidates.extend((u, ALBUM) for u in bandcamp_candidates(title))
        except Exception as exc:
            record["attempts"].append({"source": ALBUM, "error": str(exc)[:400]})
    for i, (url, referer) in enumerate(dict.fromkeys(candidates)):
        ref = temp / f"{filename}.{i}.audio"
        attempt = {"sourcePage": referer, "referenceUrl": safe_url(url)}
        try:
            attempt["referenceUrl"] = download(url, ref, referer)
            attempt["referenceSha256"] = sha(ref)
            if attempt["referenceSha256"] == record["packagedSha256"]:
                attempt["method"] = "sha256-identical"
                record["status"] = "verified"
            else:
                metrics = compare(a, decode(ref))
                metrics["chromaprintBitAgreement"] = fp_agreement(local_fp, fingerprint(ref))
                attempt.update(metrics)
                attempt["method"] = "decoded-full-recording-waveform-and-chromaprint"
                # Strong full-length signal identity suffices even if fpcalc
                # is unavailable; an available fingerprint must corroborate it.
                fp = metrics["chromaprintBitAgreement"]
                if metrics["signalMatch"] and (fp is None or fp >= .85):
                    record["status"] = "verified"
            record["attempts"].append(attempt)
            if record["status"] == "verified":
                record["match"] = attempt
                break
        except Exception as exc:
            attempt["error"] = str(exc)[:400]
            record["attempts"].append(attempt)
        finally:
            ref.unlink(missing_ok=True)
    return record


def self_test():
    rng = np.random.default_rng(42)
    a = rng.normal(size=RATE*45)
    b = np.concatenate((np.zeros(240), a, np.zeros(80))) + rng.normal(scale=.02, size=len(a)+320)
    assert compare(a, b)["signalMatch"]
    assert not compare(a, rng.normal(size=len(a)))["signalMatch"]
    assert not compare(a, a[:RATE*30])["signalMatch"]
    print("Audio identity self-test PASS")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--self-test", action="store_true")
    args = parser.parse_args()
    self_test()
    if args.self_test:
        return
    with tempfile.TemporaryDirectory() as tmp:
        records = [run_track(*track, Path(tmp)) for track in TRACKS]
    report = {"schemaVersion": 1, "sourceCommit": subprocess.check_output(["git", "rev-parse", "HEAD"], text=True).strip(),
              "method": "SHA-256 or full-length 16-window waveform identity, optional corroborating Chromaprint",
              "tracks": records}
    REPORT.write_text(json.dumps(report, indent=2, ensure_ascii=False)+"\n", encoding="utf-8")
    registry = json.loads(REGISTRY.read_text(encoding="utf-8"))
    for record in records:
        if record["status"] != "verified":
            continue
        entry = next(x for x in registry["assets"] if x["asset"] == "Music/Licensed/" + record["file"])
        entry["identity"] = "audio identity verified; see docs/development/audio-comparison.json"
        entry["audioEvidence"] = {"packagedSha256": record["packagedSha256"], **record["match"]}
    REGISTRY.write_text(json.dumps(registry, indent=2, ensure_ascii=False)+"\n", encoding="utf-8")
    for record in records:
        print("AUDIO_RESULT " + json.dumps(record, ensure_ascii=False))
    print(f"Verified {sum(r['status']=='verified' for r in records)} of {len(records)} soundtracks.")


if __name__ == "__main__":
    main()
