"""Import only the two already licensed evidence photographs; no runtime network dependency."""
import hashlib
import json
from pathlib import Path
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "frontend/src/hotline/assets/evidence"
ASSETS = (
    ("storage-room.webp", "https://upload.wikimedia.org/wikipedia/commons/3/39/Messy_storage_room_with_boxes.jpg",
     "0bd5f58287efdc237664a5053046b7f755980d5b", 1280, 960),
    ("abandoned-corridor.webp", "https://upload.wikimedia.org/wikipedia/commons/2/23/Abandonded_Vol_1_%28166993195%29.jpeg",
     "def242238371ef984ab8ddc49fa74472de8b612d", 2048, 1371),
)
def dimensions(path):
    data = json.loads(subprocess.check_output(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "json", str(path)]))
    stream = data["streams"][0]
    return stream["width"], stream["height"]

def main():
    with tempfile.TemporaryDirectory() as tmp:
        folder = Path(tmp)
        for name, url, expected, width, height in ASSETS:
            original = folder / (name + ".jpg")
            result = folder / name
            subprocess.run(["curl", "--fail", "--location", "--retry", "3", "--connect-timeout", "15", "--max-time", "90", "--user-agent", "MidnightHotlineAssetImporter/1.0 (licensed game assets; https://github.com/TeKatz/blackjack-casino)", "--output", str(original), url], check=True)
            actual = hashlib.sha1(original.read_bytes()).hexdigest()
            if actual != expected:
                raise RuntimeError(f"{name}: source SHA-1 mismatch {actual}")
            if dimensions(original) != (width, height):
                raise RuntimeError(f"{name}: source dimensions mismatch")
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(original), "-frames:v", "1", "-c:v", "libwebp", "-lossless", "1", "-compression_level", "6", str(result)], check=True)
            if dimensions(result) != (width, height):
                raise RuntimeError(f"{name}: unexpected output dimensions")
            print(f"{name}: verified {width}x{height}, {result.stat().st_size} bytes")
        # No writes to the repository until both files have been verified.
        for name, *_ in ASSETS:
            (OUT / name).write_bytes((folder / name).read_bytes())
        readme = OUT / "README.md"
        text = readme.read_text(encoding="utf-8")
        text = text.replace("Converted from the supplied image to a 480×360 compressed WebP.", "Converted from the checksum-verified 1280×960 Wikimedia original to lossless WebP, without resizing.")
        text = text.replace("Converted from the supplied image to a 640×428 compressed WebP.", "Converted from the checksum-verified 2048×1371 Wikimedia original to lossless WebP, without resizing.")
        readme.write_text(text, encoding="utf-8")

if __name__ == "__main__":
    main()
