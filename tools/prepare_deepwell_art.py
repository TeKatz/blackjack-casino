"""Prepare the supplied Deepwell v2 sheets without altering the original art pack."""
import argparse
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import binary_dilation, label


def clear_low_alpha(data):
    data[data[:, :, 3] < 9] = 0


def keep_climbers(data):
    # A translucent ambient cloud surrounds the bodies on the original. Retain
    # the connected figure and a small antialias margin, including the helmet lamp.
    for row in range(2):
        for col in range(3):
            frame = data[row * 512:(row + 1) * 512, col * 512:(col + 1) * 512]
            components, _ = label(frame[:, :, 3] >= 20)
            counts = np.bincount(components.ravel())
            counts[0] = 0
            authentic = binary_dilation(components == counts.argmax(), iterations=2)
            frame[~authentic] = 0


def remove_plant_matte(data):
    # Plants have a broad, low-opacity fringe. Use both opacity and relative
    # contrast so narrow leaf tips and white petals retain antialiased edges.
    for row in range(3):
        for col in range(4):
            if row == 2 and col == 3:
                continue  # The final cell is an intentionally translucent mist plume.
            frame = data[row * 362:(row + 1) * 362, col * 362:(col + 1) * 362]
            source = frame.astype(np.float32)
            alpha = source[:, :, 3]
            rgb = source[:, :, :3]
            lightness = np.max(rgb, axis=2)
            contrast = np.max(rgb, axis=2) - np.min(rgb, axis=2)
            threshold = np.clip(155 + .36 * (lightness - 138) - .30 * contrast, 104, 201)
            matte = np.clip((alpha - threshold) / 49, 0, 1)
            if row == 1 and col == 0:  # White daisies have bright, neutral petals.
                petal = (alpha > 182) & (rgb[:, :, 0] > 157) & (contrast < 89)
                matte[petal] = np.maximum(matte[petal], np.clip((alpha[petal] - 174) / 48, 0, 1))
            frame[:, :, 3] = np.round(alpha * matte).astype(np.uint8)
            frame[frame[:, :, 3] < 7] = 0


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    args = parser.parse_args()
    target = Path(__file__).resolve().parents[1] / "src/BlackjackCasino.Assets/Deepwell"
    for name in ("bird-flight", "deep-terrain-textures", "miner-climb", "miner-drill",
                 "vegetation-atmosphere", "deep-stations"):
        with Image.open(args.source / (name + ".png")) as image:
            if name == "deep-terrain-textures":
                image.convert("RGB").save(target / (name + ".png"), optimize=True)
                continue
            data = np.array(image.convert("RGBA"))
        clear_low_alpha(data)
        if name == "miner-climb":
            keep_climbers(data)
        if name == "vegetation-atmosphere":
            remove_plant_matte(data)
        Image.fromarray(data).save(target / (name + ".png"), optimize=True)


if __name__ == "__main__":
    main()
